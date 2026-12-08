import * as crypto from "node:crypto";
import { OutgoingWebhookStatus, Prisma, prisma } from "@linyo/database";
import { encryptWebhookSecret } from "@linyo/shared";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  CreateOutgoingWebhookDto,
  UpdateOutgoingWebhookDto,
  validateOutgoingWebhookInput,
} from "./outgoing-webhooks.dto";

@Injectable()
export class OutgoingWebhooksService {
  async list(workspaceId: string) {
    return prisma.outgoingWebhook.findMany({
      where: { workspaceId },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async create(workspaceId: string, userId: string, dto: CreateOutgoingWebhookDto) {
    validateOutgoingWebhookInput(dto);
    if (typeof dto.name !== "string" || typeof dto.url !== "string" || !Array.isArray(dto.events))
      throw new BadRequestException("Nome, URL e eventos são obrigatórios.");
    const plainSecret = crypto.randomBytes(32).toString("hex");
    const webhook = await prisma.outgoingWebhook.create({
      data: {
        workspaceId,
        createdById: userId,
        name: dto.name.trim(),
        url: dto.url,
        events: dto.events,
        signingSecret: encryptWebhookSecret(plainSecret),
      },
    });
    const { signingSecret: _encrypted, ...safe } = webhook;
    return { webhook: safe, signingSecret: plainSecret };
  }

  async update(workspaceId: string, id: string, dto: UpdateOutgoingWebhookDto) {
    validateOutgoingWebhookInput(dto);
    const existing = await prisma.outgoingWebhook.findFirst({
      where: { id, workspaceId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Webhook não encontrado.");
    return prisma.outgoingWebhook.update({
      where: { id },
      data: { name: dto.name?.trim(), url: dto.url, events: dto.events, status: dto.status },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async remove(workspaceId: string, id: string) {
    const result = await prisma.outgoingWebhook.updateMany({
      where: { id, workspaceId },
      data: { status: OutgoingWebhookStatus.INACTIVE },
    });
    if (!result.count) throw new NotFoundException("Webhook não encontrado.");
    return { deleted: true };
  }

  async listDeliveries(workspaceId: string, webhookId?: string) {
    if (
      webhookId &&
      !(await prisma.outgoingWebhook.findFirst({
        where: { id: webhookId, workspaceId },
        select: { id: true },
      }))
    )
      throw new NotFoundException("Webhook não encontrado.");
    return prisma.outgoingWebhookDelivery.findMany({
      where: { workspaceId, ...(webhookId ? { outgoingWebhookId: webhookId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        outgoingWebhookId: true,
        eventType: true,
        apiVersion: true,
        status: true,
        attemptCount: true,
        lastAttemptAt: true,
        nextRetryAt: true,
        responseStatusCode: true,
        responseBody: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
        attempts: {
          select: {
            id: true,
            attemptNumber: true,
            attemptedAt: true,
            responseStatusCode: true,
            responseBody: true,
            errorMessage: true,
          },
          orderBy: { attemptNumber: "asc" },
        },
      },
    });
  }

  async getDelivery(
    workspaceId: string,
    id: string,
  ): Promise<Prisma.OutgoingWebhookDeliveryGetPayload<{ include: { attempts: true } }>> {
    const delivery = await prisma.outgoingWebhookDelivery.findFirst({
      where: { id, workspaceId },
      include: { attempts: { orderBy: { attemptNumber: "asc" } } },
    });
    if (!delivery) throw new NotFoundException("Entrega não encontrada.");
    return delivery;
  }
}
