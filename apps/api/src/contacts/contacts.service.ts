import { Contact, Prisma, prisma } from "@linyo/database";
import { BadRequestException, Injectable } from "@nestjs/common";
import { normalizePhone } from "../common/utils/phone-normalizer";

@Injectable()
export class ContactsService {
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
    if (!workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }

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
}
