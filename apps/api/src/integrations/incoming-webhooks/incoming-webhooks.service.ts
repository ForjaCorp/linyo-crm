import * as crypto from "node:crypto";
import { IncomingWebhook, IncomingWebhookStatus, Prisma, prisma } from "@linyo/database";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CreateIncomingWebhookDto } from "./dto/create-incoming-webhook.dto";
import { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";

export interface SafeIncomingWebhook extends Omit<IncomingWebhook, "tokenHash"> {
  tokenHash?: undefined;
}

@Injectable()
export class IncomingWebhooksService {
  private toSafeWebhook(webhook: IncomingWebhook): SafeIncomingWebhook {
    const { tokenHash, ...safe } = webhook;
    return safe as SafeIncomingWebhook;
  }

  async list(workspaceId: string): Promise<SafeIncomingWebhook[]> {
    const webhooks = await prisma.incomingWebhook.findMany({
      where: {
        workspaceId,
        deletedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return webhooks.map((w) => this.toSafeWebhook(w));
  }

  async create(
    workspaceId: string,
    userId: string,
    dto: CreateIncomingWebhookDto,
  ): Promise<{ webhook: SafeIncomingWebhook; token: string }> {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const tokenLast4 = token.slice(-4);

    const webhook = await prisma.incomingWebhook.create({
      data: {
        workspaceId,
        name: dto.name,
        status: dto.status || IncomingWebhookStatus.ACTIVE,
        parserType: dto.parserType || "JSON_MAPPING",
        fieldMappingJson: dto.fieldMappingJson
          ? (dto.fieldMappingJson as Prisma.InputJsonObject)
          : {},
        tokenHash,
        tokenLast4,
        createdById: userId,
      },
    });

    return {
      webhook: this.toSafeWebhook(webhook),
      token,
    };
  }

  async getById(workspaceId: string, id: string): Promise<SafeIncomingWebhook> {
    const webhook = await prisma.incomingWebhook.findFirst({
      where: {
        id,
        workspaceId,
        deletedAt: null,
      },
    });

    if (!webhook) {
      throw new NotFoundException("Webhook não encontrado");
    }

    return this.toSafeWebhook(webhook);
  }

  async update(
    workspaceId: string,
    id: string,
    userId: string,
    dto: UpdateIncomingWebhookDto,
  ): Promise<SafeIncomingWebhook> {
    // Check fields we are not allowed to update
    const keys = Object.keys(dto);
    const forbiddenKeys = ["tokenHash", "tokenLast4", "workspaceId", "createdById", "createdAt"];
    const hasForbidden = keys.some((k) => forbiddenKeys.includes(k));
    if (hasForbidden) {
      throw new BadRequestException("Não é permitido alterar campos sensíveis");
    }

    const existing = await prisma.incomingWebhook.findFirst({
      where: {
        id,
        workspaceId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundException("Webhook não encontrado");
    }

    const webhook = await prisma.incomingWebhook.update({
      where: {
        id,
      },
      data: {
        name: dto.name,
        status: dto.status,
        fieldMappingJson: dto.fieldMappingJson
          ? (dto.fieldMappingJson as Prisma.InputJsonObject)
          : undefined,
        updatedById: userId,
      },
    });

    return this.toSafeWebhook(webhook);
  }
}
