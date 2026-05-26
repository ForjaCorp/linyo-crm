import { Prisma, TimelineEvent, prisma } from "@linyo/database";
import { BadRequestException, Injectable } from "@nestjs/common";

export interface CreateTimelineEventData {
  workspaceId: string;
  /**
   * Contact associated with this timeline event.
   * Optional — timeline events may be workspace-level without a specific contact.
   * When provided, must be a valid contact_id within the workspace.
   */
  contactId?: string;
  /** Deal associated with this timeline event (optional). */
  dealId?: string;
  /** Conversation associated with this timeline event (optional). */
  conversationId?: string;
  /**
   * Who performed the action. Options: 'user', 'contact', 'system', 'automation'.
   * Defaults to 'system' if not provided.
   */
  actorType?: string;
  /** User ID of the actor, when actorType = 'user'. */
  actorUserId?: string;
  /** Structured event type identifier, e.g. 'contact.created', 'deal.created', 'deal.won'. */
  eventType: string;
  /** Short human-readable title for the timeline event. */
  title: string;
  /** Optional longer description, may include textual notes or observations. */
  description?: string;
  /** Arbitrary structured metadata as JSON. */
  metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class TimelineService {
  /**
   * Creates a new timeline_event record, workspace-scoped.
   *
   * Rules:
   * - workspaceId is required.
   * - contactId is optional: timeline events may be workspace-level without a contact.
   * - dealId and actorUserId are optional.
   * - actorType defaults to 'system'.
   * - metadata can hold any structured JSON for rich display or future automations.
   * - description may be used to persist textual notes/observations from lead flows.
   * - Supports optional Prisma transaction client.
   */
  async createEvent(
    data: CreateTimelineEventData,
    tx?: Prisma.TransactionClient,
  ): Promise<TimelineEvent> {
    if (!data.workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }

    const client = tx ?? prisma;

    return await client.timelineEvent.create({
      data: {
        workspaceId: data.workspaceId,
        contactId: data.contactId ?? null,
        dealId: data.dealId ?? null,
        conversationId: data.conversationId ?? null,
        actorType: data.actorType ?? "system",
        actorUserId: data.actorUserId ?? null,
        eventType: data.eventType,
        title: data.title,
        description: data.description ?? null,
        metadata: data.metadata ?? Prisma.JsonNull,
      },
    });
  }
}
