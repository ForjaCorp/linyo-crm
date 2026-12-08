import {
  Contact,
  Conversation,
  Deal,
  DealTouchpoint,
  LeadEvent,
  Message,
  Prisma,
  TimelineEvent,
  WorkspaceRole,
  prisma,
} from "@linyo/database";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { AutomationsService } from "../automations/automations.service";
import { buildBrazilPhoneVariants } from "../common/utils/brazil-phone-variants";
import { normalizePhone } from "../common/utils/phone-normalizer";

export interface MergeContactsParams {
  workspaceId: string;
  sourceId: string;
  targetContactId: string;
  userId: string;
  role: WorkspaceRole;
}

export interface MergeContactConflict {
  type: "conversation" | "deal";
  code: string;
  message: string;
  details: Record<string, unknown>;
}

export interface MergeContactReassignedCounts {
  leadEvents: number;
  deals: number;
  dealTouchpoints: number;
  timelineEvents: number;
  conversations: number;
  messages: number;
}

export interface MergeContactsResult {
  sourceContactId: string;
  targetContactId: string;
  merged: true;
  reassignedCounts: MergeContactReassignedCounts;
  softDeletedSource: true;
}

interface MergeContactsPreview {
  source: Contact;
  target: Contact;
  sourceLeadEvents: LeadEvent[];
  targetLeadEvents: LeadEvent[];
  sourceDeals: Deal[];
  targetDeals: Deal[];
  sourceDealTouchpoints: DealTouchpoint[];
  targetDealTouchpoints: DealTouchpoint[];
  sourceTimelineEvents: TimelineEvent[];
  targetTimelineEvents: TimelineEvent[];
  sourceConversations: Conversation[];
  targetConversations: Conversation[];
  sourceMessages: Message[];
  targetMessages: Message[];
  conflicts: MergeContactConflict[];
}

export interface ContactListParams {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface ContactListResult {
  items: Contact[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ContactDetailParams {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  contactId: string;
}

@Injectable()
export class ContactsService {
  constructor(@Optional() private readonly automations?: AutomationsService) {}
  private readonly logger = new Logger(ContactsService.name);

  listTags(workspaceId: string) {
    return prisma.tag.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    });
  }

  async listContactTags(
    actor: { workspaceId: string; userId: string; role: WorkspaceRole },
    contactId: string,
  ) {
    const contact = await prisma.contact.findFirst({
      where: {
        id: contactId,
        workspaceId: actor.workspaceId,
        deletedAt: null,
        ...(actor.role === WorkspaceRole.SELLER ? { ownerId: actor.userId } : {}),
      },
    });
    if (!contact) throw new NotFoundException("Contato não encontrado");
    return prisma.tag
      .findMany({
        where: { workspaceId: actor.workspaceId, deletedAt: null },
        include: { contacts: { where: { workspaceId: actor.workspaceId, contactId } } },
        orderBy: { name: "asc" },
      })
      .then((tags) =>
        tags.map(({ contacts, ...tag }) => ({ ...tag, applied: contacts.length > 0 })),
      );
  }

  async createTag(workspaceId: string, name: string) {
    const normalizedName = name.trim();
    const existing = await prisma.tag.findFirst({
      where: { workspaceId, name: normalizedName, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new ConflictException("Já existe uma tag com esse nome");
    return prisma.tag.create({ data: { workspaceId, name: normalizedName } });
  }

  async setContactTags(
    actor: { workspaceId: string; userId: string; role: WorkspaceRole },
    contactId: string,
    tagIds: string[],
  ) {
    const uniqueIds = [...new Set(tagIds)];
    return prisma.$transaction(async (tx) => {
      const contact = await tx.contact.findFirst({
        where: {
          id: contactId,
          workspaceId: actor.workspaceId,
          deletedAt: null,
          ...(actor.role === WorkspaceRole.SELLER ? { ownerId: actor.userId } : {}),
        },
      });
      if (!contact) throw new NotFoundException("Contato não encontrado");
      const tags = await tx.tag.findMany({
        where: { id: { in: uniqueIds }, workspaceId: actor.workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (tags.length !== uniqueIds.length)
        throw new NotFoundException("Uma ou mais tags não foram encontradas neste workspace");
      await tx.contactTag.deleteMany({ where: { workspaceId: actor.workspaceId, contactId } });
      if (uniqueIds.length)
        await tx.contactTag.createMany({
          data: uniqueIds.map((tagId) => ({ workspaceId: actor.workspaceId, contactId, tagId })),
        });
      return tx.tag.findMany({
        where: { workspaceId: actor.workspaceId, id: { in: uniqueIds } },
        orderBy: { name: "asc" },
      });
    });
  }

  async listContacts(params: ContactListParams): Promise<ContactListResult> {
    const page = this.normalizePage(params.page);
    const pageSize = this.normalizePageSize(params.pageSize);
    const where = this.buildListWhere(params);

    const [items, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.contact.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
    };
  }

  async getContactById(params: ContactDetailParams): Promise<Contact> {
    this.ensureWorkspaceId(params.workspaceId);

    const contact = await prisma.contact.findFirst({
      where: {
        id: params.contactId,
        workspaceId: params.workspaceId,
        deletedAt: null,
        ...(params.role === WorkspaceRole.SELLER ? { ownerId: params.userId } : {}),
      },
    });

    if (!contact) {
      throw new NotFoundException("Contato não encontrado");
    }

    return contact;
  }

  /**
   * Idempotently creates or safely updates a contact within a specific workspace.
   * - Normalizes the input phone number to E.164.
   * - Restricts deduplication strictly within the given workspace.
   * - Ignores soft-deleted contacts (where deletedAt is not null).
   * - Safe Update Rule: Only populates currently empty fields in the database. Preserves already filled fields.
   * - Updates lastLeadEventId and lastSource to the newest captação values.
   */
  async createOrUpdateContact(
    data: {
      workspaceId: string;
      name: string;
      phone?: string | null;
      whatsappLid?: string | null;
      email?: string;
      avatarUrl?: string;
      ownerId?: string;
      createdById?: string;
      originalSource?: string;
      firstLeadEventId?: string;
      lastLeadEventId?: string;
      lastInteractionChannel?: string;
      lastInteractionAt?: Date;
    },
    tx?: Prisma.TransactionClient,
    options: { emitAutomation?: boolean; onCreated?: (contact: Contact) => void } = {},
  ): Promise<Contact> {
    if (!data.workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }

    const client = tx || prisma;
    const normalizedPhone = data.phone ? normalizePhone(data.phone) : null;
    const candidates = normalizedPhone
      ? await client.contact.findMany({
          where: {
            workspaceId: data.workspaceId,
            phoneE164: { in: buildBrazilPhoneVariants(normalizedPhone) },
            deletedAt: null,
          },
        })
      : [];

    if (candidates.length > 1) {
      const exactMatch = candidates.find((candidate) => candidate.phoneE164 === normalizedPhone);

      this.logger.warn(
        `Found ${candidates.length} contact candidates for Brazilian phone variants in workspace ${data.workspaceId}; skipping auto-merge`,
      );

      if (exactMatch) {
        return await this.updateExistingContact(client, exactMatch, data);
      }
    }

    if (candidates.length === 1) {
      return await this.updateExistingContact(client, candidates[0], data);
    }

    if (data.whatsappLid) {
      const existingByLid = await client.contact.findFirst({
        where: { workspaceId: data.workspaceId, whatsappLid: data.whatsappLid, deletedAt: null },
      });
      if (existingByLid) return await this.updateExistingContact(client, existingByLid, data);
    }

    const contact = await client.contact.create({
      data: {
        workspaceId: data.workspaceId,
        name: data.name,
        phoneE164: normalizedPhone,
        whatsappLid: data.whatsappLid || null,
        email: data.email || null,
        avatarUrl: data.avatarUrl || null,
        ownerId: data.ownerId || null,
        createdById: data.createdById || null,
        originalSource: data.originalSource || null,
        lastSource: data.originalSource || null,
        firstLeadEventId: data.firstLeadEventId || null,
        lastLeadEventId: data.lastLeadEventId || null,
        lastInteractionChannel: data.lastInteractionChannel || null,
        lastInteractionAt: data.lastInteractionAt || null,
      },
    });
    await client.timelineEvent?.create?.({
      data: {
        workspaceId: data.workspaceId,
        contactId: contact.id,
        actorType: "system",
        eventType: "contact.created",
        title: "Contato criado",
      },
    });
    options.onCreated?.(contact);
    if (!tx && options.emitAutomation !== false && this.automations) {
      await this.automations.emit({
        workspaceId: data.workspaceId,
        eventId: `contact-${contact.id}`,
        eventType: "CONTACT_CREATED",
        contactId: contact.id,
      });
    }
    return contact;
  }

  private async updateExistingContact(
    client: Prisma.TransactionClient | typeof prisma,
    existing: Contact,
    data: {
      workspaceId: string;
      name: string;
      phone?: string | null;
      whatsappLid?: string | null;
      email?: string;
      avatarUrl?: string;
      ownerId?: string;
      createdById?: string;
      originalSource?: string;
      firstLeadEventId?: string;
      lastLeadEventId?: string;
      lastInteractionChannel?: string;
      lastInteractionAt?: Date;
    },
  ): Promise<Contact> {
    const updateData: Prisma.ContactUpdateInput = {};

    if (!existing.phoneE164 && data.phone) {
      updateData.phoneE164 = normalizePhone(data.phone);
    }
    if (!existing.whatsappLid && data.whatsappLid) {
      updateData.whatsappLid = data.whatsappLid;
    }

    if (!existing.name && data.name) {
      updateData.name = data.name;
    }
    if (!existing.email && data.email) {
      updateData.email = data.email;
    }
    if (!existing.avatarUrl && data.avatarUrl) {
      updateData.avatarUrl = data.avatarUrl;
    }
    if (!existing.ownerId && data.ownerId) {
      updateData.owner = { connect: { id: data.ownerId } };
    }
    if (!existing.createdById && data.createdById) {
      updateData.createdBy = { connect: { id: data.createdById } };
    }
    if (!existing.firstLeadEventId && data.firstLeadEventId) {
      updateData.firstLeadEvent = { connect: { id: data.firstLeadEventId } };
    }
    if (!existing.originalSource && data.originalSource) {
      updateData.originalSource = data.originalSource;
    }

    if (data.lastLeadEventId) {
      updateData.lastLeadEvent = { connect: { id: data.lastLeadEventId } };
    }
    if (data.originalSource) {
      updateData.lastSource = data.originalSource;
    }
    if (data.lastInteractionChannel) {
      updateData.lastInteractionChannel = data.lastInteractionChannel;
    }
    if (data.lastInteractionAt) {
      updateData.lastInteractionAt = data.lastInteractionAt;
    }

    if (Object.keys(updateData).length > 0) {
      const contact = await client.contact.update({
        where: { id: existing.id },
        data: updateData,
      });
      await client.timelineEvent?.create?.({
        data: {
          workspaceId: data.workspaceId,
          contactId: existing.id,
          actorType: "system",
          eventType: "contact.updated",
          title: "Contato atualizado",
        },
      });
      return contact;
    }

    return existing;
  }

  /**
   * Retrieves a contact by workspaceId and normalized phone number.
   * - Ignores soft-deleted contacts.
   */
  async findByPhone(
    workspaceId: string,
    phone: string,
    tx?: Prisma.TransactionClient,
  ): Promise<Contact | null> {
    this.ensureWorkspaceId(workspaceId);

    const client = tx || prisma;
    const normalizedPhone = normalizePhone(phone);

    return await client.contact.findFirst({
      where: {
        workspaceId,
        phoneE164: normalizedPhone,
        deletedAt: null,
      },
    });
  }

  async mergeContacts(params: MergeContactsParams): Promise<MergeContactsResult> {
    this.ensureWorkspaceId(params.workspaceId);
    this.ensureMergeUuid(params.sourceId, "sourceId");
    this.ensureMergeUuid(params.targetContactId, "targetContactId");

    if (params.role !== WorkspaceRole.ADMIN && params.role !== WorkspaceRole.MANAGER) {
      throw new ForbiddenException("Apenas ADMIN ou MANAGER podem mesclar contatos");
    }

    if (params.sourceId === params.targetContactId) {
      throw new BadRequestException("sourceId e targetContactId não podem ser iguais");
    }

    return await prisma.$transaction(async (tx) => {
      const [source, target] = await Promise.all([
        tx.contact.findFirst({
          where: {
            id: params.sourceId,
            workspaceId: params.workspaceId,
            deletedAt: null,
          },
        }),
        tx.contact.findFirst({
          where: {
            id: params.targetContactId,
            workspaceId: params.workspaceId,
            deletedAt: null,
          },
        }),
      ]);

      if (!source || !target) {
        throw new NotFoundException("Contato não encontrado");
      }

      const preview = await this.buildMergePreview(tx, params.workspaceId, source, target);

      if (preview.conflicts.length > 0) {
        throw new ConflictException({
          merged: false,
          conflicts: preview.conflicts,
        });
      }

      const mergedContactUpdate = this.buildMergedContactUpdate(preview);

      const leadEventsResult = await tx.leadEvent.updateMany({
        where: {
          workspaceId: params.workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });

      const dealsResult = await tx.deal.updateMany({
        where: {
          workspaceId: params.workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });

      const dealTouchpointsResult = await tx.dealTouchpoint.updateMany({
        where: {
          workspaceId: params.workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });

      const timelineEventsResult = await tx.timelineEvent.updateMany({
        where: {
          workspaceId: params.workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });

      const conversationsResult = await tx.conversation.updateMany({
        where: {
          workspaceId: params.workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });

      const messagesResult = await tx.message.updateMany({
        where: {
          workspaceId: params.workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });

      const shouldUpdateTarget = Object.keys(mergedContactUpdate).length > 0;
      if (shouldUpdateTarget) {
        await tx.contact.update({
          where: { id: target.id },
          data: mergedContactUpdate,
        });
      }

      await tx.contact.update({
        where: { id: source.id },
        data: {
          deletedAt: new Date(),
        },
      });

      return {
        sourceContactId: source.id,
        targetContactId: target.id,
        merged: true,
        reassignedCounts: {
          leadEvents: leadEventsResult.count,
          deals: dealsResult.count,
          dealTouchpoints: dealTouchpointsResult.count,
          timelineEvents: timelineEventsResult.count,
          conversations: conversationsResult.count,
          messages: messagesResult.count,
        },
        softDeletedSource: true,
      };
    });
  }

  private buildListWhere(params: ContactListParams): Prisma.ContactWhereInput {
    this.ensureWorkspaceId(params.workspaceId);

    const search = params.search?.trim();
    const digitsOnly = search?.replace(/\D/g, "");
    const ownerFilter = params.role === WorkspaceRole.SELLER ? { ownerId: params.userId } : {};

    return {
      workspaceId: params.workspaceId,
      deletedAt: null,
      ...ownerFilter,
      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                email: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              ...(digitsOnly
                ? [
                    {
                      phoneE164: {
                        contains: digitsOnly,
                      },
                    },
                  ]
                : []),
            ],
          }
        : {}),
    };
  }

  private ensureWorkspaceId(workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }
  }

  private ensureMergeUuid(value: string, fieldName: string) {
    if (!this.isUuid(value)) {
      throw new BadRequestException(`${fieldName} deve ser um UUID válido`);
    }
  }

  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }

  private async buildMergePreview(
    client: Prisma.TransactionClient | typeof prisma,
    workspaceId: string,
    source: Contact,
    target: Contact,
  ): Promise<MergeContactsPreview> {
    const [
      sourceLeadEvents,
      targetLeadEvents,
      sourceDeals,
      targetDeals,
      sourceDealTouchpoints,
      targetDealTouchpoints,
      sourceTimelineEvents,
      targetTimelineEvents,
      sourceConversations,
      targetConversations,
      sourceMessages,
      targetMessages,
    ] = await Promise.all([
      client.leadEvent.findMany({
        where: {
          workspaceId,
          contactId: source.id,
        },
        orderBy: {
          occurredAt: "asc",
        },
      }),
      client.leadEvent.findMany({
        where: {
          workspaceId,
          contactId: target.id,
        },
        orderBy: {
          occurredAt: "asc",
        },
      }),
      client.deal.findMany({
        where: {
          workspaceId,
          contactId: source.id,
        },
      }),
      client.deal.findMany({
        where: {
          workspaceId,
          contactId: target.id,
        },
      }),
      client.dealTouchpoint.findMany({
        where: {
          workspaceId,
          contactId: source.id,
        },
      }),
      client.dealTouchpoint.findMany({
        where: {
          workspaceId,
          contactId: target.id,
        },
      }),
      client.timelineEvent.findMany({
        where: {
          workspaceId,
          contactId: source.id,
        },
        orderBy: {
          createdAt: "asc",
        },
      }),
      client.timelineEvent.findMany({
        where: {
          workspaceId,
          contactId: target.id,
        },
        orderBy: {
          createdAt: "asc",
        },
      }),
      client.conversation.findMany({
        where: {
          workspaceId,
          contactId: source.id,
        },
      }),
      client.conversation.findMany({
        where: {
          workspaceId,
          contactId: target.id,
        },
      }),
      client.message.findMany({
        where: {
          workspaceId,
          contactId: source.id,
        },
        orderBy: {
          occurredAt: "asc",
        },
      }),
      client.message.findMany({
        where: {
          workspaceId,
          contactId: target.id,
        },
        orderBy: {
          occurredAt: "asc",
        },
      }),
    ]);

    const conflicts = this.detectMergeConflicts({
      sourceConversations,
      targetConversations,
      sourceDeals,
      targetDeals,
    });

    return {
      source,
      target,
      sourceLeadEvents,
      targetLeadEvents,
      sourceDeals,
      targetDeals,
      sourceDealTouchpoints,
      targetDealTouchpoints,
      sourceTimelineEvents,
      targetTimelineEvents,
      sourceConversations,
      targetConversations,
      sourceMessages,
      targetMessages,
      conflicts,
    };
  }

  private detectMergeConflicts(params: {
    sourceConversations: Conversation[];
    targetConversations: Conversation[];
    sourceDeals: Deal[];
    targetDeals: Deal[];
  }): MergeContactConflict[] {
    const conflicts: MergeContactConflict[] = [];

    const targetConversationsByAccount = new Map(
      params.targetConversations.map((conversation) => [
        conversation.whatsappAccountId,
        conversation,
      ]),
    );

    for (const sourceConversation of params.sourceConversations) {
      const targetConversation = targetConversationsByAccount.get(
        sourceConversation.whatsappAccountId,
      );

      if (targetConversation) {
        conflicts.push({
          type: "conversation",
          code: "DUPLICATE_WHATSAPP_ACCOUNT",
          message: "source e target já possuem conversa na mesma conta WhatsApp",
          details: {
            whatsappAccountId: sourceConversation.whatsappAccountId,
            sourceConversationId: sourceConversation.id,
            targetConversationId: targetConversation.id,
          },
        });
      }
    }

    const sourceOpenDealsByPipeline = new Map(
      params.sourceDeals
        .filter((deal) => deal.status === "OPEN")
        .map((deal) => [deal.pipelineId, deal]),
    );

    for (const targetDeal of params.targetDeals) {
      if (targetDeal.status !== "OPEN") {
        continue;
      }

      const sourceDeal = sourceOpenDealsByPipeline.get(targetDeal.pipelineId);
      if (sourceDeal) {
        conflicts.push({
          type: "deal",
          code: "OPEN_DEAL_SAME_PIPELINE",
          message: "source e target já possuem deal OPEN no mesmo pipeline",
          details: {
            pipelineId: targetDeal.pipelineId,
            sourceDealId: sourceDeal.id,
            targetDealId: targetDeal.id,
          },
        });
      }
    }

    return conflicts;
  }

  private buildMergedContactUpdate(preview: MergeContactsPreview): Prisma.ContactUpdateInput {
    const updateData: Prisma.ContactUpdateInput = {};

    if (!this.hasText(preview.target.name) && this.hasText(preview.source.name)) {
      updateData.name = preview.source.name;
    }

    if (!preview.target.email && preview.source.email) {
      updateData.email = preview.source.email;
    }

    if (!preview.target.avatarUrl && preview.source.avatarUrl) {
      updateData.avatarUrl = preview.source.avatarUrl;
    }

    if (!preview.target.ownerId && preview.source.ownerId) {
      updateData.owner = { connect: { id: preview.source.ownerId } };
    }

    if (!preview.target.createdById && preview.source.createdById) {
      updateData.createdBy = { connect: { id: preview.source.createdById } };
    }

    if (!preview.target.originalSource && preview.source.originalSource) {
      updateData.originalSource = preview.source.originalSource;
    }

    if (!preview.target.lastInteractionChannel && preview.source.lastInteractionChannel) {
      updateData.lastInteractionChannel = preview.source.lastInteractionChannel;
    }

    if (!preview.target.whatsappOptIn && preview.source.whatsappOptIn) {
      updateData.whatsappOptIn = true;
    }

    if (!preview.target.optInSource && preview.source.optInSource) {
      updateData.optInSource = preview.source.optInSource;
    }

    if (!preview.target.optInAt && preview.source.optInAt) {
      updateData.optInAt = preview.source.optInAt;
    }

    const mergedOptOut = preview.target.optOut || preview.source.optOut;
    updateData.optOut = mergedOptOut;

    const mergedOptOutAt =
      preview.target.optOutAt ?? preview.source.optOutAt ?? (mergedOptOut ? new Date() : null);
    updateData.optOutAt = mergedOptOutAt;

    const mergedLeadEvents = [...preview.sourceLeadEvents, ...preview.targetLeadEvents].sort(
      (left, right) => left.occurredAt.getTime() - right.occurredAt.getTime(),
    );

    if (mergedLeadEvents.length > 0) {
      const firstLeadEvent = mergedLeadEvents[0];
      const lastLeadEvent = mergedLeadEvents[mergedLeadEvents.length - 1];

      updateData.firstLeadEvent = { connect: { id: firstLeadEvent.id } };
      updateData.lastLeadEvent = { connect: { id: lastLeadEvent.id } };

      const derivedLastSource = String(lastLeadEvent.sourcePlatform);
      if (derivedLastSource && derivedLastSource !== "UNKNOWN") {
        updateData.lastSource = derivedLastSource;
      } else if (!preview.target.lastSource && preview.source.lastSource) {
        updateData.lastSource = preview.source.lastSource;
      }

      if (!preview.target.originalSource && preview.source.originalSource) {
        updateData.originalSource = preview.source.originalSource;
      }
    } else {
      if (!preview.target.lastSource && preview.source.lastSource) {
        updateData.lastSource = preview.source.lastSource;
      }
    }

    const latestInteractionAt = this.latestDate(
      preview.target.lastInteractionAt,
      preview.source.lastInteractionAt,
      ...preview.sourceMessages.map((message) => message.occurredAt),
      ...preview.targetMessages.map((message) => message.occurredAt),
      ...preview.sourceLeadEvents.map((leadEvent) => leadEvent.occurredAt),
      ...preview.targetLeadEvents.map((leadEvent) => leadEvent.occurredAt),
      ...preview.sourceTimelineEvents.map((timelineEvent) => timelineEvent.createdAt),
      ...preview.targetTimelineEvents.map((timelineEvent) => timelineEvent.createdAt),
      ...preview.sourceConversations
        .map((conversation) => conversation.lastMessageAt)
        .filter((value): value is Date => Boolean(value)),
      ...preview.targetConversations
        .map((conversation) => conversation.lastMessageAt)
        .filter((value): value is Date => Boolean(value)),
    );

    if (latestInteractionAt) {
      updateData.lastInteractionAt = latestInteractionAt;
    }

    return updateData;
  }

  private hasText(value?: string | null): value is string {
    return Boolean(value && value.trim().length > 0);
  }

  private latestDate(...values: Array<Date | null | undefined>): Date | null {
    const validDates = values.filter((value): value is Date => Boolean(value));
    if (validDates.length === 0) {
      return null;
    }

    return validDates.reduce((latest, current) =>
      current.getTime() > latest.getTime() ? current : latest,
    );
  }

  private normalizePage(page?: number): number {
    if (!page || Number.isNaN(page) || page < 1) {
      return 1;
    }

    return Math.floor(page);
  }

  private normalizePageSize(pageSize?: number): number {
    if (!pageSize || Number.isNaN(pageSize) || pageSize < 1) {
      return 20;
    }

    return Math.min(Math.floor(pageSize), 100);
  }
}
