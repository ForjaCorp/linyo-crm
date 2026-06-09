import * as crypto from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import {
  type IncomingWebhook,
  type IncomingWebhookEvent,
  IncomingWebhookEventStatus,
  IncomingWebhookStatus,
  Prisma,
  prisma,
} from "@linyo/database";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { CreateIncomingWebhookDto } from "./dto/create-incoming-webhook.dto";
import type { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";
import { getCanonicalHash } from "./utils/canonical-json";
import { sanitizeHeaders } from "./utils/header-sanitizer";
import { validateFieldMapping } from "./utils/mapping-validator";
import { maskSensitiveJson } from "./utils/mask-sensitive-json";

import { IncomingWebhookEventsQueueService } from "./incoming-webhook-events.queue";

export interface SafeIncomingWebhook extends Omit<IncomingWebhook, "tokenHash"> {
  tokenHash?: undefined;
}

@Injectable()
export class IncomingWebhooksService {
  constructor(private readonly queueService: IncomingWebhookEventsQueueService) {}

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
    validateFieldMapping(dto.fieldMappingJson);

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const tokenLast4 = token.slice(-4);

    const webhook = await prisma.incomingWebhook.create({
      data: {
        workspaceId,
        name: dto.name,
        status: dto.status || IncomingWebhookStatus.ACTIVE,
        parserType: dto.parserType || "JSON_MAPPING",
        fieldMappingJson: dto.fieldMappingJson as Prisma.InputJsonObject,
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

    if (dto.fieldMappingJson !== undefined) {
      validateFieldMapping(dto.fieldMappingJson);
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

  async delete(workspaceId: string, id: string, userId: string): Promise<SafeIncomingWebhook> {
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
      where: { id },
      data: {
        deletedAt: new Date(),
        status: IncomingWebhookStatus.INACTIVE,
        updatedById: userId,
      },
    });

    return this.toSafeWebhook(webhook);
  }

  async listEvents(
    workspaceId: string,
    webhookId: string,
    page = 1,
    pageSize = 10,
  ): Promise<{
    items: Omit<IncomingWebhookEvent, "payloadJson" | "headersJson">[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const webhook = await prisma.incomingWebhook.findFirst({
      where: {
        id: webhookId,
        workspaceId,
        deletedAt: null,
      },
    });

    if (!webhook) {
      throw new NotFoundException("Webhook não encontrado");
    }

    const p = Math.max(1, page);
    const take = Math.max(1, Math.min(100, pageSize));
    const skip = (p - 1) * take;

    const [items, total] = await Promise.all([
      prisma.incomingWebhookEvent.findMany({
        where: {
          workspaceId,
          incomingWebhookId: webhookId,
        },
        select: {
          id: true,
          workspaceId: true,
          incomingWebhookId: true,
          externalEventId: true,
          dedupeKey: true,
          status: true,
          receivedAt: true,
          processedAt: true,
          attemptCount: true,
          errorCode: true,
          errorMessage: true,
          contactId: true,
          leadEventId: true,
          normalizedPayloadJson: true,
          createdAt: true,
        },
        orderBy: {
          receivedAt: "desc",
        },
        skip,
        take,
      }),
      prisma.incomingWebhookEvent.count({
        where: {
          workspaceId,
          incomingWebhookId: webhookId,
        },
      }),
    ]);

    return {
      items,
      total,
      page: p,
      pageSize: take,
    };
  }

  async getEventDetail(workspaceId: string, eventId: string): Promise<IncomingWebhookEvent> {
    const event = await prisma.incomingWebhookEvent.findFirst({
      where: {
        id: eventId,
        workspaceId,
      },
    });

    if (!event) {
      throw new NotFoundException("Evento não encontrado");
    }

    return {
      ...event,
      payloadJson: maskSensitiveJson(event.payloadJson),
      headersJson: maskSensitiveJson(event.headersJson),
    } as IncomingWebhookEvent;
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
      const status = existingEvent.status;
      if (
        status === IncomingWebhookEventStatus.QUEUED ||
        status === IncomingWebhookEventStatus.PROCESSING ||
        status === IncomingWebhookEventStatus.PROCESSED ||
        status === IncomingWebhookEventStatus.IGNORED ||
        status === IncomingWebhookEventStatus.DUPLICATE
      ) {
        return {
          duplicate: true,
          eventId: existingEvent.id,
          status: IncomingWebhookEventStatus.DUPLICATE,
        };
      }

      if (
        status === IncomingWebhookEventStatus.FAILED &&
        existingEvent.errorCode === "ENQUEUE_FAILED"
      ) {
        try {
          await this.queueService.enqueueEvent({
            eventId: existingEvent.id,
            workspaceId: webhook.workspaceId,
          });

          await prisma.incomingWebhookEvent.update({
            where: { id: existingEvent.id },
            data: {
              status: IncomingWebhookEventStatus.QUEUED,
              errorCode: null,
              errorMessage: null,
            },
          });

          return {
            accepted: true,
            eventId: existingEvent.id,
            status: IncomingWebhookEventStatus.QUEUED,
          };
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : "Re-enqueuing failed";
          await prisma.incomingWebhookEvent.update({
            where: { id: existingEvent.id },
            data: {
              status: IncomingWebhookEventStatus.FAILED,
              errorCode: "ENQUEUE_FAILED",
              errorMessage: errMsg,
            },
          });
          throw error;
        }
      }
    }

    let event: IncomingWebhookEvent;
    try {
      event = await prisma.incomingWebhookEvent.create({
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
          const status = existing.status;
          if (
            status === IncomingWebhookEventStatus.QUEUED ||
            status === IncomingWebhookEventStatus.PROCESSING ||
            status === IncomingWebhookEventStatus.PROCESSED ||
            status === IncomingWebhookEventStatus.IGNORED ||
            status === IncomingWebhookEventStatus.DUPLICATE
          ) {
            return {
              duplicate: true,
              eventId: existing.id,
              status: IncomingWebhookEventStatus.DUPLICATE,
            };
          }

          if (
            status === IncomingWebhookEventStatus.FAILED &&
            existing.errorCode === "ENQUEUE_FAILED"
          ) {
            try {
              await this.queueService.enqueueEvent({
                eventId: existing.id,
                workspaceId: webhook.workspaceId,
              });

              await prisma.incomingWebhookEvent.update({
                where: { id: existing.id },
                data: {
                  status: IncomingWebhookEventStatus.QUEUED,
                  errorCode: null,
                  errorMessage: null,
                },
              });

              return {
                accepted: true,
                eventId: existing.id,
                status: IncomingWebhookEventStatus.QUEUED,
              };
            } catch (retryError) {
              const errMsg =
                retryError instanceof Error ? retryError.message : "Re-enqueuing failed";
              await prisma.incomingWebhookEvent.update({
                where: { id: existing.id },
                data: {
                  status: IncomingWebhookEventStatus.FAILED,
                  errorCode: "ENQUEUE_FAILED",
                  errorMessage: errMsg,
                },
              });
              throw retryError;
            }
          }
        }
      }
      throw error;
    }

    try {
      await this.queueService.enqueueEvent({
        eventId: event.id,
        workspaceId: webhook.workspaceId,
      });

      const updated = await prisma.incomingWebhookEvent.update({
        where: { id: event.id },
        data: {
          status: IncomingWebhookEventStatus.QUEUED,
        },
      });

      return {
        accepted: true,
        eventId: updated.id,
        status: IncomingWebhookEventStatus.QUEUED,
      };
    } catch (enqueueError) {
      const errMsg = enqueueError instanceof Error ? enqueueError.message : "Enqueuing failed";
      await prisma.incomingWebhookEvent.update({
        where: { id: event.id },
        data: {
          status: IncomingWebhookEventStatus.FAILED,
          errorCode: "ENQUEUE_FAILED",
          errorMessage: errMsg,
        },
      });
      throw enqueueError;
    }
  }
}
