import * as crypto from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import {
  IncomingWebhook,
  IncomingWebhookEventStatus,
  IncomingWebhookStatus,
  Prisma,
  prisma,
} from "@linyo/database";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CreateIncomingWebhookDto } from "./dto/create-incoming-webhook.dto";
import { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";
import { getCanonicalHash } from "./utils/canonical-json";
import { sanitizeHeaders } from "./utils/header-sanitizer";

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

  async receiveWebhook(
    token: string,
    payload: Record<string, unknown>,
    headers: IncomingHttpHeaders,
  ): Promise<{
    accepted?: boolean;
    duplicate?: boolean;
    eventId: string;
    status: IncomingWebhookEventStatus;
  }> {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const webhook = await prisma.incomingWebhook.findFirst({
      where: {
        tokenHash,
        status: IncomingWebhookStatus.ACTIVE,
        deletedAt: null,
      },
    });

    if (!webhook) {
      throw new NotFoundException("Webhook não encontrado");
    }

    let externalEventId: string | null = null;
    const candidates = [payload.eventId, payload.id, payload.externalEventId];
    for (const candidate of candidates) {
      if (typeof candidate === "string" || typeof candidate === "number") {
        externalEventId = String(candidate);
        break;
      }
    }

    const dedupeKey = externalEventId
      ? `external:${externalEventId}`
      : `payload:${getCanonicalHash(payload)}`;

    const existingEvent = await prisma.incomingWebhookEvent.findUnique({
      where: {
        incomingWebhookId_dedupeKey: {
          incomingWebhookId: webhook.id,
          dedupeKey,
        },
      },
    });

    if (existingEvent) {
      return {
        duplicate: true,
        eventId: existingEvent.id,
        status: IncomingWebhookEventStatus.DUPLICATE,
      };
    }

    try {
      const event = await prisma.incomingWebhookEvent.create({
        data: {
          workspaceId: webhook.workspaceId,
          incomingWebhookId: webhook.id,
          externalEventId,
          dedupeKey,
          status: IncomingWebhookEventStatus.RECEIVED,
          receivedAt: new Date(),
          payloadJson: payload as Prisma.InputJsonObject,
          headersJson: sanitizeHeaders(headers) as Prisma.InputJsonObject,
          attemptCount: 0,
        },
      });

      return {
        accepted: true,
        eventId: event.id,
        status: IncomingWebhookEventStatus.RECEIVED,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await prisma.incomingWebhookEvent.findUnique({
          where: {
            incomingWebhookId_dedupeKey: {
              incomingWebhookId: webhook.id,
              dedupeKey,
            },
          },
        });
        if (existing) {
          return {
            duplicate: true,
            eventId: existing.id,
            status: IncomingWebhookEventStatus.DUPLICATE,
          };
        }
      }
      throw error;
    }
  }
}
