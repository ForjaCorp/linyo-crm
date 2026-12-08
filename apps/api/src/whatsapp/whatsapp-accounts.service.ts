import { randomUUID } from "node:crypto";
import { prisma } from "@linyo/database";
import { WHATSAPP_PROVIDER, type WhatsAppProvider } from "@linyo/whatsapp-provider";
import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { CreateWhatsAppAccountDto } from "./dto/create-whatsapp-account.dto";
import { parseEvolutionPayload } from "./dto/evolution-webhook.dto";
import { WebhooksService } from "./webhooks.service";

@Injectable()
export class WhatsappAccountsService {
  private readonly logger = new Logger(WhatsappAccountsService.name);

  constructor(
    @Inject(WHATSAPP_PROVIDER) private readonly whatsappProvider: WhatsAppProvider,
    private readonly webhooksService: WebhooksService,
  ) {}

  private isIdempotentDisconnectError(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error);

    return /not connected|connection closed|instance does not exist|404/i.test(message);
  }

  async listAccounts(workspaceId: string) {
    return prisma.whatsAppAccount.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
    });
  }

  async createOrConnectInstance(workspaceId: string, dto: CreateWhatsAppAccountDto) {
    // Decisão: Usar randomUUID garante unicidade global na Evolution API sem
    // depender do nome do workspace (que pode ter caracteres inválidos) e sem
    // correr risco de colisão de nomes idênticos entre tenants diferentes no mesmo provedor.
    const evolutionInstanceId = randomUUID();

    let providerResult: Awaited<ReturnType<WhatsAppProvider["createOrConnectInstance"]>>;

    try {
      providerResult = await this.whatsappProvider.createOrConnectInstance(evolutionInstanceId);
    } catch (error) {
      const errorType = error instanceof Error ? error.name : typeof error;
      const cause = error instanceof Error ? error.cause : undefined;
      const causeCode =
        cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string"
          ? cause.code
          : undefined;

      this.logger.error(
        `WhatsApp provider instance creation failed (${errorType}${causeCode ? `, causeCode=${causeCode}` : ""})`,
      );
      throw new ServiceUnavailableException(
        "O serviço de conexão do WhatsApp está temporariamente indisponível. Tente novamente em alguns instantes.",
      );
    }

    return prisma.whatsAppAccount.create({
      data: {
        workspaceId,
        name: dto.name,
        provider: "EVOLUTION",
        evolutionInstanceId: providerResult.instanceId,
        status: providerResult.status,
      },
    });
  }

  async checkStatus(workspaceId: string, accountId: string) {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { id: accountId, workspaceId },
    });

    if (!account) {
      throw new NotFoundException("WhatsApp account not found in this workspace");
    }

    const result = await this.whatsappProvider.getConnectionStatus(account.evolutionInstanceId);

    if (account.status === "DISCONNECTED" && result.status !== "ERROR") {
      return account;
    }

    if (account.status === "CONNECTED" && result.status !== "ERROR") {
      if (result.status === "CONNECTING" || result.status === "DISCONNECTED") {
        return account;
      }
    }

    if (result.status !== account.status) {
      return prisma.whatsAppAccount.update({
        where: { id: account.id },
        data: { status: result.status },
      });
    }

    return account;
  }

  async getQRCode(workspaceId: string, accountId: string) {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { id: accountId, workspaceId },
    });

    if (!account) {
      throw new NotFoundException("WhatsApp account not found in this workspace");
    }

    const shouldMarkConnecting = account.status !== "CONNECTED";

    if (shouldMarkConnecting) {
      await prisma.whatsAppAccount.update({
        where: { id: account.id },
        data: { status: "CONNECTING" },
      });
    }

    try {
      return await this.whatsappProvider.getQRCode(account.evolutionInstanceId);
    } catch (error) {
      if (shouldMarkConnecting) {
        await prisma.whatsAppAccount.update({
          where: { id: account.id },
          data: { status: "DISCONNECTED" },
        });
      }

      throw error;
    }
  }

  async disconnectAccount(workspaceId: string, accountId: string) {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { id: accountId, workspaceId },
    });

    if (!account) {
      throw new NotFoundException("WhatsApp account not found in this workspace");
    }

    if (account.status === "DISCONNECTED") {
      return account;
    }

    try {
      await this.whatsappProvider.disconnectInstance(account.evolutionInstanceId);
    } catch (error) {
      if (!this.isIdempotentDisconnectError(error)) {
        throw error;
      }
    }

    return prisma.whatsAppAccount.update({
      where: { id: account.id },
      data: { status: "DISCONNECTED" },
    });
  }

  async resetAccount(workspaceId: string, accountId: string) {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) throw new NotFoundException("WhatsApp account not found in this workspace");

    try {
      const result = await this.whatsappProvider.resetInstance(account.evolutionInstanceId);
      return prisma.whatsAppAccount.update({
        where: { id: account.id, workspaceId },
        data: { status: result.status },
      });
    } catch {
      throw new ServiceUnavailableException(
        "Não foi possível recriar a conexão do WhatsApp. Tente novamente em alguns instantes.",
      );
    }
  }

  async backfillRecentMessages(workspaceId: string, accountId: string) {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) throw new NotFoundException("WhatsApp account not found in this workspace");

    const records = await this.whatsappProvider.getRecentMessages(account.evolutionInstanceId, 100);
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    let processed = 0;
    for (const data of records) {
      const parsed = parseEvolutionPayload({
        event: "messages.upsert",
        instance: account.evolutionInstanceId,
        data,
      });
      if (!parsed || parsed.event !== "messages.upsert" || parsed.occurredAt.getTime() < cutoff)
        continue;
      await this.webhooksService.handleInboundMessage(parsed);
      processed += 1;
    }
    this.logger.log(
      `WhatsApp backfill account=${account.id} fetched=${records.length} processed=${processed}`,
    );
    return { fetched: records.length, processed, windowHours: 24 };
  }
}
