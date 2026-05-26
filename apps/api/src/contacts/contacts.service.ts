import { Contact, Prisma, WorkspaceRole, prisma } from "@linyo/database";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { normalizePhone } from "../common/utils/phone-normalizer";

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
      phone: string;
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
  ): Promise<Contact> {
    if (!data.workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }

    const client = tx || prisma;
    const normalizedPhone = normalizePhone(data.phone);

    // Find an active contact in the workspace with the same phone
    const existing = await client.contact.findFirst({
      where: {
        workspaceId: data.workspaceId,
        phoneE164: normalizedPhone,
        deletedAt: null,
      },
    });

    if (existing) {
      const updateData: Prisma.ContactUpdateInput = {};

      // Safe update: only fill fields that are currently empty (null or undefined) in the database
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

      // Always update last event and last source to the newest values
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

      // Only perform update if there is any field to change
      if (Object.keys(updateData).length > 0) {
        return await client.contact.update({
          where: { id: existing.id },
          data: updateData,
        });
      }

      return existing;
    }

    // Create a new contact
    return await client.contact.create({
      data: {
        workspaceId: data.workspaceId,
        name: data.name,
        phoneE164: normalizedPhone,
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
