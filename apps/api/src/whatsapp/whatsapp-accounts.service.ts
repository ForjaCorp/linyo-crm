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

@Injectable()
export class WhatsappAccountsService {
  private readonly logger = new Logger(WhatsappAccountsService.name);

  constructor(@Inject(WHATSAPP_PROVIDER) private readonly whatsappProvider: WhatsAppProvider) {}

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
}
