import {
  IncomingWebhookEventStatus,
  IncomingWebhookStatus,
  IngestionMethod,
  Prisma,
  SourceChannel,
  SourcePlatform,
  prisma,
} from "@linyo/database";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { type Job, Worker } from "bullmq";
import { enqueueAutomationEvent } from "./automation-event-queue";
import { setWorkerReady } from "./worker-readiness";

export const INCOMING_WEBHOOK_EVENTS_QUEUE_NAME = "incoming-webhook-events";
export const INCOMING_WEBHOOK_EVENT_JOB_NAME = "process-event";

export interface IncomingWebhookEventJobData {
  eventId: string;
  workspaceId: string;
}

function resolveRedisUrl(): string {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL is missing.");
  }
  return redisUrl;
}

// Minimal local phone normalization helper to keep worker decoupled from apps/api
export function normalizePhone(phone: string): string {
  if (!phone || !phone.trim()) {
    throw new Error("Telefone é obrigatório");
  }

  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (digits.length < 8) {
    throw new Error("Telefone inválido: comprimento mínimo de 8 dígitos não atingido");
  }

  if (digits.length > 15) {
    throw new Error("Telefone inválido: comprimento máximo de 15 dígitos excedido");
  }

  if (hasPlus) {
    return `+${digits}`;
  }

  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    return `+${digits}`;
  }

  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }

  if (digits.length === 8 || digits.length === 9) {
    throw new Error("Telefone inválido: DDD (código de área) é obrigatório para números nacionais");
  }

  return `+${digits}`;
}

export function buildBrazilPhoneVariants(phone: string): string[] {
  const normalized = phone.trim();

  if (!normalized.startsWith("+55")) {
    return [normalized];
  }

  const digits = normalized.slice(1);

  if (!/^55\d{10,11}$/.test(digits)) {
    return [normalized];
  }

  const ddd = digits.slice(2, 4);
  const local = digits.slice(4);

  if (ddd.startsWith("0")) {
    return [normalized];
  }

  const variants = new Set<string>([normalized]);

  if (local.length === 8 && local.startsWith("9")) {
    variants.add(`+55${ddd}9${local}`);
  }

  if (local.length === 9 && local.startsWith("9")) {
    variants.add(`+55${ddd}${local.slice(1)}`);
  }

  return [...variants];
}

// Dot-path lookup helper
function getByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const parts = path.split(".");
  let current = obj as Record<string, unknown>;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== "object") {
      return undefined;
    }
    current = current[part] as Record<string, unknown>;
  }
  return current;
}

function getScalarByPath(obj: unknown, path: string): string | undefined {
  const val = getByPath(obj, path);
  if (val === null || val === undefined) return undefined;
  const type = typeof val;
  if (type === "string" || type === "number" || type === "boolean") {
    return String(val).trim();
  }
  return undefined;
}

function resolveLeadEventValue(payload: unknown, value: unknown): unknown {
  if (typeof value !== "string") return value;
  if (
    value.includes(".") ||
    (payload && typeof payload === "object" && value in (payload as Record<string, unknown>))
  ) {
    const pathVal = getByPath(payload, value);
    if (pathVal !== undefined) return pathVal;
  }
  return value;
}

@Injectable()
export class IncomingWebhookEventsProcessorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IncomingWebhookEventsProcessorService.name);
  private worker: Worker<IncomingWebhookEventJobData> | null = null;

  onModuleInit(): void {
    this.worker = new Worker<IncomingWebhookEventJobData>(
      INCOMING_WEBHOOK_EVENTS_QUEUE_NAME,
      async (job) => this.processJob(job.data),
      {
        connection: { url: resolveRedisUrl() },
      },
    );

    this.worker.on("completed", (job) => {
      this.logger.log(`Processed webhook job ${job.id}`);
    });

    this.worker.on("ready", () => setWorkerReady("incoming-webhooks", true));
    this.worker.on("error", (error) => {
      setWorkerReady("incoming-webhooks", false);
      this.logger.error(`Incoming webhook worker connection error: ${error.message}`, error.stack);
    });

    this.worker.on("failed", (job, error) => {
      this.logger.error(`Failed webhook job ${job?.id ?? "unknown"}: ${error.message}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    setWorkerReady("incoming-webhooks", false);
  }

  async processJob(data: IncomingWebhookEventJobData): Promise<string> {
    const { eventId, workspaceId } = data;

    // 1 & 2. Load Event & Webhook
    const initialEvent = await prisma.incomingWebhookEvent.findFirst({
      where: { id: eventId, workspaceId },
      include: { incomingWebhook: true },
    });

    if (!initialEvent || initialEvent.incomingWebhook?.workspaceId !== workspaceId) {
      this.logger.warn(`Event ${eventId} not found for workspace ${workspaceId}`);
      return "EVENT_NOT_FOUND";
    }

    const { status } = initialEvent;

    // 3 & 4. Pre-Checks & Idempotency
    if (
      status === IncomingWebhookEventStatus.PROCESSED ||
      status === IncomingWebhookEventStatus.IGNORED ||
      status === IncomingWebhookEventStatus.FAILED ||
      status === IncomingWebhookEventStatus.DUPLICATE
    ) {
      return `SKIPPED_ALREADY_${status}`;
    }

    if (
      status !== IncomingWebhookEventStatus.RECEIVED &&
      status !== IncomingWebhookEventStatus.QUEUED
    ) {
      return `SKIPPED_STATUS_${status}`;
    }

    // 5. Atomic Worker Claim
    const claimResult = await prisma.incomingWebhookEvent.updateMany({
      where: {
        id: eventId,
        workspaceId,
        status: { in: [IncomingWebhookEventStatus.RECEIVED, IncomingWebhookEventStatus.QUEUED] },
      },
      data: {
        status: IncomingWebhookEventStatus.PROCESSING,
        attemptCount: { increment: 1 },
      },
    });

    if (claimResult.count === 0) {
      return "SKIPPED_CLAIM_FAILED";
    }

    // 6. Reload Event after claim
    const event = await prisma.incomingWebhookEvent.findFirst({
      where: { id: eventId, workspaceId },
      include: { incomingWebhook: true },
    });

    if (!event) {
      return "EVENT_LOST";
    }

    const webhook = event.incomingWebhook;

    // 7. If webhook is inactive or deleted
    if (!webhook || webhook.status !== IncomingWebhookStatus.ACTIVE || webhook.deletedAt !== null) {
      await prisma.incomingWebhookEvent.update({
        where: { id: eventId },
        data: {
          status: IncomingWebhookEventStatus.IGNORED,
          errorCode: "WEBHOOK_INACTIVE",
          errorMessage: "Webhook inativo ou removido.",
          processedAt: new Date(),
        },
      });
      return "IGNORED_WEBHOOK_INACTIVE";
    }

    const payload = event.payloadJson as Record<string, unknown>;
    const mapping = (webhook.fieldMappingJson || {}) as Record<string, unknown>;
    const contactMap = mapping.contact as Record<string, unknown> | undefined;
    const leadEventMap = mapping.leadEvent as Record<string, unknown> | undefined;

    // 8 & 9 & 10. Apply parser and validate phone
    let phone: string | undefined;
    let name: string | undefined;
    let email: string | undefined;

    try {
      phone = getScalarByPath(payload, contactMap?.phone as string);
      name = getScalarByPath(payload, contactMap?.name as string);
      email = getScalarByPath(payload, contactMap?.email as string);
    } catch (parseError) {
      // Mapping parsing failed (mapping structure mismatch)
      await prisma.incomingWebhookEvent.update({
        where: { id: eventId },
        data: {
          status: IncomingWebhookEventStatus.IGNORED,
          errorCode: "INSUFFICIENT_CONTACT_DATA",
          errorMessage: "Payload não possui telefone suficiente para criar contato.",
          processedAt: new Date(),
        },
      });
      return "IGNORED_PARSING_FAILED";
    }

    if (!phone) {
      await prisma.incomingWebhookEvent.update({
        where: { id: eventId },
        data: {
          status: IncomingWebhookEventStatus.IGNORED,
          errorCode: "INSUFFICIENT_CONTACT_DATA",
          errorMessage: "Payload não possui telefone suficiente para criar contato.",
          processedAt: new Date(),
        },
      });
      return "IGNORED_INSUFFICIENT_DATA";
    }

    // 11. Run Transaction
    try {
      const normalizedPhone = normalizePhone(phone);
      const phoneVariants = buildBrazilPhoneVariants(normalizedPhone);

      // We resolve fallback name
      const fallbackName = name || email?.split("@")[0] || "Lead Webhook";

      // Resolve lead event mapping fields
      const rawEventType = resolveLeadEventValue(payload, leadEventMap?.eventType);
      const rawPlatform = resolveLeadEventValue(payload, leadEventMap?.sourcePlatform);
      const rawChannel = resolveLeadEventValue(payload, leadEventMap?.sourceChannel);

      const eventType = typeof rawEventType === "string" ? rawEventType : "webhook_received";
      const sourcePlatform = Object.values(SourcePlatform).includes(rawPlatform as SourcePlatform)
        ? (rawPlatform as SourcePlatform)
        : SourcePlatform.UNKNOWN;
      const sourceChannel = Object.values(SourceChannel).includes(rawChannel as SourceChannel)
        ? (rawChannel as SourceChannel)
        : SourceChannel.OTHER;

      let occurredAt = event.receivedAt;
      const rawOccurredAt = resolveLeadEventValue(payload, leadEventMap?.occurredAt);
      if (rawOccurredAt) {
        const parsed = new Date(String(rawOccurredAt));
        if (!Number.isNaN(parsed.getTime())) {
          occurredAt = parsed;
        }
      }

      const rawPayloadJson = event.payloadJson as Prisma.InputJsonValue;

      let createdContactId: string | null = null;
      const result = await prisma.$transaction(async (tx) => {
        // Safe Contact Upsert
        const candidates = await tx.contact.findMany({
          where: {
            workspaceId,
            phoneE164: { in: phoneVariants },
            deletedAt: null,
          },
        });

        let contactId: string;
        let matchedContact = candidates.find((c) => c.phoneE164 === normalizedPhone);
        if (!matchedContact && candidates.length > 0) {
          matchedContact = candidates[0];
        }

        if (matchedContact) {
          contactId = matchedContact.id;
          const updateData: Prisma.ContactUpdateInput = {};

          if (!matchedContact.name && fallbackName) {
            updateData.name = fallbackName;
          }
          if (!matchedContact.email && email) {
            updateData.email = email;
          }
          if (!matchedContact.originalSource && sourcePlatform) {
            updateData.originalSource = String(sourcePlatform);
          }

          updateData.lastSource = String(sourcePlatform);

          if (Object.keys(updateData).length > 0) {
            await tx.contact.update({
              where: { id: contactId },
              data: updateData,
            });
            await tx.timelineEvent?.create?.({
              data: {
                workspaceId,
                contactId,
                actorType: "system",
                eventType: "contact.updated",
                title: "Contato atualizado",
              },
            });
          }
        } else {
          const newContact = await tx.contact.create({
            data: {
              workspaceId,
              name: fallbackName,
              phoneE164: normalizedPhone,
              email: email || null,
              originalSource: String(sourcePlatform),
              lastSource: String(sourcePlatform),
            },
          });
          contactId = newContact.id;
          createdContactId = newContact.id;
          await tx.timelineEvent?.create?.({
            data: {
              workspaceId,
              contactId,
              actorType: "system",
              eventType: "contact.created",
              title: "Contato criado",
            },
          });
        }

        // Create LeadEvent
        const leadEvent = await tx.leadEvent.create({
          data: {
            workspaceId,
            contactId,
            ingestionMethod: IngestionMethod.WEBHOOK,
            eventType,
            sourcePlatform,
            sourceChannel,
            occurredAt,
            rawPayload: rawPayloadJson,
          },
        });
        await tx.timelineEvent?.create?.({
          data: {
            workspaceId,
            contactId,
            actorType: "system",
            eventType: "lead_event.created",
            title: "Nova entrada de lead",
            metadata: { leadEventId: leadEvent.id, ingestionMethod: IngestionMethod.WEBHOOK },
          },
        });

        // Update Contact with lastLeadEventId and firstLeadEventId if empty
        const finalContact = await tx.contact.findUnique({
          where: { id: contactId },
        });

        if (finalContact) {
          const contactUpdate: Prisma.ContactUpdateInput = {
            lastLeadEvent: { connect: { id: leadEvent.id } },
          };
          if (!finalContact.firstLeadEventId) {
            contactUpdate.firstLeadEvent = { connect: { id: leadEvent.id } };
          }
          await tx.contact.update({
            where: { id: contactId },
            data: contactUpdate,
          });
        }

        // Update Webhook Event status
        const updatedEvent = await tx.incomingWebhookEvent.update({
          where: { id: eventId },
          data: {
            status: IncomingWebhookEventStatus.PROCESSED,
            processedAt: new Date(),
            contactId,
            leadEventId: leadEvent.id,
          },
        });

        return updatedEvent;
      });

      if (createdContactId) {
        await enqueueAutomationEvent({
          workspaceId,
          eventId: `contact-${createdContactId}`,
          eventType: "CONTACT_CREATED",
          contactId: createdContactId,
        });
      }

      return `PROCESSED_EVENT_${result.id}`;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Internal processing error";
      await prisma.incomingWebhookEvent.update({
        where: { id: eventId },
        data: {
          status: IncomingWebhookEventStatus.FAILED,
          errorCode: "PROCESSING_FAILED",
          errorMessage: errMsg,
          processedAt: new Date(),
        },
      });
      return `FAILED_PROCESSING_${eventId}`;
    }
  }
}
