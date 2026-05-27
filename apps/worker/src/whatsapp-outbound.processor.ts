import { Prisma, prisma } from "@linyo/database";
import {
  WHATSAPP_OUTBOUND_QUEUE_NAME,
  WHATSAPP_PROVIDER,
  type WhatsAppOutboundJobData,
  type WhatsAppProvider,
} from "@linyo/whatsapp-provider";
import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { type Job, Worker } from "bullmq";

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

    this.worker.on("completed", (job) => {
      this.logger.log(`Processed outbound WhatsApp job ${job.id}`);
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
  }

  async processJob(
    data: WhatsAppOutboundJobData,
    job?: Pick<Job<WhatsAppOutboundJobData>, "attemptsMade" | "opts">,
  ): Promise<void> {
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
      return;
    }

    if (!message.conversation || !message.whatsappAccount) {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Conversation ou WhatsApp account não encontrados para envio",
        },
      });
      return;
    }

    if (message.whatsappAccount.status !== "CONNECTED") {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Não foi possível enviar. O WhatsApp está desconectado.",
        },
      });
      return;
    }

    if (!message.content?.trim()) {
      await prisma.message.update({
        where: { id: message.id },
        data: {
          status: "FAILED",
          failureReason: "Mensagem sem conteúdo para envio",
        },
      });
      return;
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
      return;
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
    } catch (error) {
      const attempts = job?.opts.attempts ?? 1;
      const isLastAttempt = (job?.attemptsMade ?? 0) >= attempts - 1;
      const failureReason =
        error instanceof Error ? error.message : "Failed to send WhatsApp message";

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

      throw error;
    }
  }
}
