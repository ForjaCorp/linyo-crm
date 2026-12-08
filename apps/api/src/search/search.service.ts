import { Prisma, WorkspaceRole, prisma } from "@linyo/database";
import { BadRequestException, Injectable } from "@nestjs/common";

const LIMIT = 5;

@Injectable()
export class SearchService {
  async search(params: {
    query: string;
    workspaceId: string;
    userId: string;
    role: WorkspaceRole;
  }) {
    if (!params.workspaceId) throw new BadRequestException("O workspace_id é obrigatório");

    const query = params.query.trim();
    const digits = query.replace(/\D/g, "");
    const contactWhere: Prisma.ContactWhereInput = {
      workspaceId: params.workspaceId,
      deletedAt: null,
      ...(params.role === WorkspaceRole.SELLER ? { ownerId: params.userId } : {}),
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
        ...(digits ? [{ phoneE164: { contains: digits } }] : []),
      ],
    };
    const dealWhere: Prisma.DealWhereInput = {
      workspaceId: params.workspaceId,
      deletedAt: null,
      ...(params.role === WorkspaceRole.SELLER ? { ownerId: params.userId } : {}),
      title: { contains: query, mode: "insensitive" },
    };
    const conversationWhere: Prisma.ConversationWhereInput = {
      workspaceId: params.workspaceId,
      ...(params.role === WorkspaceRole.SELLER
        ? { OR: [{ assigneeId: params.userId }, { assigneeId: null }] }
        : {}),
      contact: {
        workspaceId: params.workspaceId,
        deletedAt: null,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          ...(digits ? [{ phoneE164: { contains: digits } }] : []),
        ],
      },
    };

    const [contacts, deals, conversations] = await Promise.all([
      prisma.contact.findMany({
        where: contactWhere,
        select: { id: true, name: true, phoneE164: true, email: true },
        orderBy: { name: "asc" },
        take: LIMIT,
      }),
      prisma.deal.findMany({
        where: dealWhere,
        select: { id: true, title: true, contactId: true },
        orderBy: { updatedAt: "desc" },
        take: LIMIT,
      }),
      prisma.conversation.findMany({
        where: conversationWhere,
        select: { id: true, contactId: true, contact: { select: { name: true, phoneE164: true } } },
        orderBy: { lastMessageAt: "desc" },
        take: LIMIT,
      }),
    ]);

    return {
      contacts,
      deals,
      conversations: conversations.map(({ id, contactId, contact }) => ({
        id,
        contactId,
        contactName: contact.name,
        phoneE164: contact.phoneE164,
      })),
    };
  }
}
