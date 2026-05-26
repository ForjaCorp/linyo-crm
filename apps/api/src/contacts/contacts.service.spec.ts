import { Contact, LostReason, PipelineStage, prisma } from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactsService } from "./contacts.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      contact: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    },
  };
});

describe("ContactsService", () => {
  let service: ContactsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ContactsService],
    }).compile();

    service = module.get<ContactsService>(ContactsService);
    vi.clearAllMocks();
  });

  it("should create a new contact when none exists in the workspace", async () => {
    const workspaceId = "ws-123";
    const phone = "82999999999";
    const normalizedPhone = "+5582999999999";

    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: "contact-uuid",
      workspaceId,
      name: "João Silva",
      phoneE164: normalizedPhone,
      email: "joao@example.com",
      originalSource: "Google",
      lastSource: "Google",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone,
      email: "joao@example.com",
      originalSource: "Google",
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: normalizedPhone,
        deletedAt: null,
      },
    });

    expect(prisma.contact.create).toHaveBeenCalledWith({
      data: {
        workspaceId,
        name: "João Silva",
        phoneE164: normalizedPhone,
        email: "joao@example.com",
        avatarUrl: null,
        ownerId: null,
        createdById: null,
        originalSource: "Google",
        lastSource: "Google",
        firstLeadEventId: null,
        lastLeadEventId: null,
        lastInteractionChannel: null,
        lastInteractionAt: null,
      },
    });

    expect(result.id).toBe("contact-uuid");
  });

  it("should safely update an existing contact without overwriting filled fields like name/email", async () => {
    const workspaceId = "ws-123";
    const phone = "82999999999";
    const normalizedPhone = "+5582999999999";

    const existingContact = {
      id: "contact-uuid",
      workspaceId,
      name: "João Silva",
      phoneE164: normalizedPhone,
      email: "joao@example.com",
      originalSource: "Google",
      lastSource: "Google",
      avatarUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;

    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(existingContact);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...existingContact,
      avatarUrl: "http://avatar.url",
      lastSource: "Facebook",
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva Novo", // Should not overwrite
      phone,
      email: "joao_novo@example.com", // Should not overwrite
      avatarUrl: "http://avatar.url", // Should update because existing was null
      originalSource: "Facebook", // Should update lastSource but preserve originalSource
    });

    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-uuid" },
      data: {
        avatarUrl: "http://avatar.url",
        lastSource: "Facebook",
      },
    });

    expect(result.id).toBe("contact-uuid");
  });

  it("should allow the same phone in a different workspace (workspace isolation)", async () => {
    const workspaceId1 = "ws-1";
    const workspaceId2 = "ws-2";
    const phone = "82999999999";
    const normalizedPhone = "+5582999999999";

    // Call 1 for Workspace 1: Contact doesn't exist
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: "contact-ws1",
      workspaceId: workspaceId1,
      name: "João Silva",
      phoneE164: normalizedPhone,
      deletedAt: null,
    } as unknown as Contact);

    const res1 = await service.createOrUpdateContact({
      workspaceId: workspaceId1,
      name: "João Silva",
      phone,
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId: workspaceId1,
        phoneE164: normalizedPhone,
        deletedAt: null,
      },
    });
    expect(res1.workspaceId).toBe(workspaceId1);

    // Call 2 for Workspace 2: Contact doesn't exist
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: "contact-ws2",
      workspaceId: workspaceId2,
      name: "João Silva",
      phoneE164: normalizedPhone,
      deletedAt: null,
    } as unknown as Contact);

    const res2 = await service.createOrUpdateContact({
      workspaceId: workspaceId2,
      name: "João Silva",
      phone,
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId: workspaceId2,
        phoneE164: normalizedPhone,
        deletedAt: null,
      },
    });
    expect(res2.workspaceId).toBe(workspaceId2);
  });

  it("should ignore soft-deleted contacts when checking for deduplication", async () => {
    const workspaceId = "ws-123";
    const phone = "82999999999";
    const normalizedPhone = "+5582999999999";

    // Mock search to return null (ignores soft-deleted because the query uses deletedAt: null)
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: "new-contact-uuid",
      workspaceId,
      name: "João Silva",
      phoneE164: normalizedPhone,
      deletedAt: null,
    } as unknown as Contact);

    await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone,
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: normalizedPhone,
        deletedAt: null,
      },
    });

    expect(prisma.contact.create).toHaveBeenCalled();
  });

  it("should preserve originalSource and firstLeadEventId when they already exist", async () => {
    const workspaceId = "ws-123";
    const phone = "82999999999";
    const normalizedPhone = "+5582999999999";

    const existingContact = {
      id: "contact-uuid",
      workspaceId,
      name: "João Silva",
      phoneE164: normalizedPhone,
      originalSource: "Google",
      firstLeadEventId: "event-1",
      lastLeadEventId: "event-1",
      lastSource: "Google",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;

    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(existingContact);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...existingContact,
      lastLeadEventId: "event-2",
      lastSource: "Instagram",
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone,
      originalSource: "Instagram",
      firstLeadEventId: "event-2",
      lastLeadEventId: "event-2",
    });

    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-uuid" },
      data: {
        lastLeadEvent: { connect: { id: "event-2" } },
        lastSource: "Instagram",
      },
    });

    expect(result.id).toBe("contact-uuid");
  });

  it("should update originalSource and firstLeadEventId if they are currently null", async () => {
    const workspaceId = "ws-123";
    const phone = "82999999999";
    const normalizedPhone = "+5582999999999";

    const existingContact = {
      id: "contact-uuid",
      workspaceId,
      name: "João Silva",
      phoneE164: normalizedPhone,
      originalSource: null,
      firstLeadEventId: null,
      lastLeadEventId: null,
      lastSource: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;

    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(existingContact);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...existingContact,
      originalSource: "Google",
      firstLeadEventId: "event-1",
      lastLeadEventId: "event-1",
      lastSource: "Google",
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone,
      originalSource: "Google",
      firstLeadEventId: "event-1",
      lastLeadEventId: "event-1",
    });

    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-uuid" },
      data: {
        originalSource: "Google",
        firstLeadEvent: { connect: { id: "event-1" } },
        lastLeadEvent: { connect: { id: "event-1" } },
        lastSource: "Google",
      },
    });

    expect(result.id).toBe("contact-uuid");
  });
});
