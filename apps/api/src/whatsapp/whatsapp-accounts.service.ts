import { randomUUID } from "node:crypto";
import { prisma } from "@linyo/database";
import { WHATSAPP_PROVIDER, type WhatsAppProvider } from "@linyo/whatsapp-provider";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { CreateWhatsAppAccountDto } from "./dto/create-whatsapp-account.dto";

@Injectable()
export class WhatsappAccountsService {
  constructor(@Inject(WHATSAPP_PROVIDER) private readonly whatsappProvider: WhatsAppProvider) {}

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

    const providerResult = await this.whatsappProvider.createOrConnectInstance(evolutionInstanceId);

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

    const shouldPreserveConnectedState =
      account.status === "CONNECTED" &&
      (result.status === "DISCONNECTED" || result.status === "CONNECTING");

    if (shouldPreserveConnectedState) {
      return account;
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

    return this.whatsappProvider.getQRCode(account.evolutionInstanceId);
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

    await this.whatsappProvider.disconnectInstance(account.evolutionInstanceId);

    return prisma.whatsAppAccount.update({
      where: { id: account.id },
      data: { status: "DISCONNECTED" },
    });
  }
}
