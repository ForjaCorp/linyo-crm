import { Prisma, prisma } from "@linyo/database";
import {
  WHATSAPP_OUTBOUND_QUEUE_NAME,
  WHATSAPP_PROVIDER,
  type WhatsAppOutboundJobData,
  type WhatsAppProvider,
} from "@linyo/whatsapp-provider";
import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { type Job, Worker } from "bullmq";
import { setWorkerReady } from "./worker-readiness";

type WhatsAppOutboundProcessResult =
  | "SENT"
  | "FAILED_NOT_CONNECTED"
  | "FAILED_MISSING_DESTINATION"
  | "FAILED_EMPTY_CONTENT"
  | "FAILED_PROVIDER_ERROR"
  | "FAILED_MISSING_CONTEXT"
  | "IGNORED_ALREADY_SENT"
  | "IGNORED_NOT_FOUND";

function resolveRedisUrl(): string {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL is missing.");
  }
  return redisUrl;
}

@Injectable()
export class WhatsappOutboundProcessorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsappOutboundProcessorService.name);
  private worker: Worker<WhatsAppOutboundJobData> | null = null;

  constructor(@Inject(WHATSAPP_PROVIDER) private readonly whatsappProvider: WhatsAppProvider) {}

  onModuleInit(): void {
    this.worker = new Worker<WhatsAppOutboundJobData>(
      WHATSAPP_OUTBOUND_QUEUE_NAME,
      async (job) => this.processJob(job.data, job),
      {
        connection: { url: resolveRedisUrl() },
      },
    );

    this.worker.on("completed", (job, result: WhatsAppOutboundProcessResult) => {
      this.logger.log(`Processed outbound WhatsApp job ${job.id}: ${result}`);
    });

    this.worker.on("ready", () => setWorkerReady("whatsapp-outbound", true));
    this.worker.on("error", (error) => {
      setWorkerReady("whatsapp-outbound", false);
      this.logger.error(`Outbound WhatsApp worker connection error: ${error.message}`, error.stack);
    });

    this.worker.on("failed", (job, error) => {
      this.logger.error(
        `Failed outbound WhatsApp job ${job?.id ?? "unknown"}: ${error.message}`,
        error.stack,
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    setWorkerReady("whatsapp-outbound", false);
  }

  async processJob(
    data: WhatsAppOutboundJobData,
    job?: Pick<Job<WhatsAppOutboundJobData>, "attemptsMade" | "opts">,
  ): Promise<WhatsAppOutboundProcessResult> {
    const message = await prisma.message.findFirst({
      where: { id: data.messageId, workspaceId: data.workspaceId },
      include: {
        contact: true,
        conversation: {
          include: {
            contact: true,
          },
        },
        whatsappAccount: true,
      },
    });

    if (!message || message.status !== "PENDING" || message.direction !== "OUTBOUND") {
      return message ? "IGNORED_ALREADY_SENT" : "IGNORED_NOT_FOUND";
    }

    if (!message.conversation || !message.whatsappAccount) {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Conversation ou WhatsApp account não encontrados para envio",
        },
      });
      return "FAILED_MISSING_CONTEXT";
    }

    if (
      message.conversation.workspaceId !== data.workspaceId ||
      message.whatsappAccount.workspaceId !== data.workspaceId ||
      message.conversation.whatsappAccountId !== message.whatsappAccount.id ||
      message.conversation.contactId !== message.contactId ||
      message.contact?.workspaceId !== data.workspaceId ||
      message.conversation.contact.workspaceId !== data.workspaceId
    ) {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Workspace mismatch in WhatsApp outbound context",
        },
      });
      return "FAILED_MISSING_CONTEXT";
    }

    if (message.whatsappAccount.status !== "CONNECTED") {
      const liveStatus = await this.whatsappProvider.getConnectionStatus(
        message.whatsappAccount.evolutionInstanceId,
      );

      if (liveStatus.status === "CONNECTED") {
        await prisma.whatsAppAccount.update({
          where: { id: message.whatsappAccount.id },
          data: { status: "CONNECTED" },
        });
      } else {
        await prisma.whatsAppAccount.update({
          where: { id: message.whatsappAccount.id },
          data: { status: liveStatus.status },
        });

        await prisma.message.update({
          where: { id: message.id },
          data: {
            status: "FAILED",
            failureReason:
              liveStatus.status === "CONNECTING"
                ? "Não foi possível enviar. O WhatsApp ainda está conectando."
                : "Não foi possível enviar. O WhatsApp está desconectado.",
          },
        });
        return "FAILED_NOT_CONNECTED";
      }
    }

    if (!message.content?.trim()) {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Mensagem sem conteúdo para envio",
        },
      });
      return "FAILED_EMPTY_CONTENT";
    }

    const destination = message.conversation.providerChatId || "";

    if (!destination) {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Destino do WhatsApp não encontrado",
        },
      });
      return "FAILED_MISSING_DESTINATION";
    }

    try {
      const result = await this.whatsappProvider.sendTextMessage({
        instanceId: message.whatsappAccount.evolutionInstanceId,
        to: destination,
        text: message.content,
      });

      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "SENT",
          providerMessageId: result.providerMessageId ?? message.providerMessageId,
          rawPayload: result.rawPayload as Prisma.InputJsonValue,
          failureReason: null,
        },
      });
      return "SENT";
    } catch (error) {
      const failureReasonRaw =
        error instanceof Error ? error.message : "Failed to send WhatsApp message";

      const isDestinationNotFound =
        error instanceof Error &&
        (failureReasonRaw.includes('"exists":false') ||
          failureReasonRaw.includes('"exists": false') ||
          failureReasonRaw.includes("does not exist on WhatsApp") ||
          failureReasonRaw.includes("exists:false") ||
          failureReasonRaw.includes("exists: false"));

      if (isDestinationNotFound) {
        await prisma.message.update({
          where: { id: message.id },
          data: {
            status: "FAILED",
            failureReason: "Número não encontrado no WhatsApp.",
          },
        });
        return "FAILED_MISSING_DESTINATION";
      }

      const attempts = job?.opts.attempts ?? 1;
      const isLastAttempt = (job?.attemptsMade ?? 0) >= attempts - 1;
      const failureReason = failureReasonRaw;

      if (!isLastAttempt) {
        throw error;
      }

      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason,
        },
      });

      if (/connection closed|not connected|disconnected/i.test(failureReason)) {
        await prisma.whatsAppAccount.update({
          where: { id: message.whatsappAccount.id },
          data: { status: "DISCONNECTED" },
        });
        return "FAILED_NOT_CONNECTED";
      }

      return "FAILED_PROVIDER_ERROR";
    }
  }
}
