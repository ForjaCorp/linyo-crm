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
  NotFoundException,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildBrazilPhoneVariants } from "../common/utils/brazil-phone-variants";
import { ContactsService } from "./contacts.service";

const BR_PHONE_WITHOUT_9 = "+557198765432";
const BR_PHONE_WITH_9 = "+5571998765432";
const US_PHONE = "+12025550123";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      contact: {
        count: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      leadEvent: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      deal: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      dealTouchpoint: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      timelineEvent: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      conversation: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      message: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      tag: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
      contactTag: { deleteMany: vi.fn(), createMany: vi.fn() },
      $transaction: vi.fn(),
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
    const phone = BR_PHONE_WITHOUT_9;
    const normalizedPhone = BR_PHONE_WITHOUT_9;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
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

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: {
          in: buildBrazilPhoneVariants(normalizedPhone),
        },
        deletedAt: null,
      },
    });

    expect(prisma.contact.create).toHaveBeenCalledWith({
      data: {
        workspaceId,
        name: "João Silva",
        phoneE164: normalizedPhone,
        whatsappLid: null,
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

  it("updates the workspace contact identified by a LID when its phone becomes known", async () => {
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-lid",
      workspaceId: "ws-a",
      name: "Pessoa",
      phoneE164: null,
      whatsappLid: "123456789012345",
      email: null,
      avatarUrl: null,
      ownerId: null,
      createdById: null,
      firstLeadEventId: null,
      originalSource: null,
    } as unknown as Contact);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({ id: "contact-lid" } as Contact);

    await service.createOrUpdateContact({
      workspaceId: "ws-a",
      name: "Pessoa",
      phone: "+5511999999999",
      whatsappLid: "123456789012345",
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-a",
        whatsappLid: "123456789012345",
        deletedAt: null,
      },
    });
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-lid" },
      data: expect.objectContaining({ phoneE164: "+5511999999999" }),
    });
    expect(prisma.contact.create).not.toHaveBeenCalled();
  });

  it("creates a workspace-scoped contact without storing a LID as its phone", async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({ id: "contact-new-lid" } as Contact);

    await service.createOrUpdateContact({
      workspaceId: "ws-b",
      name: "Número oculto",
      phone: null,
      whatsappLid: "987654321098765",
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: { workspaceId: "ws-b", whatsappLid: "987654321098765", deletedAt: null },
    });
    expect(prisma.contact.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "ws-b",
        phoneE164: null,
        whatsappLid: "987654321098765",
      }),
    });
  });

  it("rejects contact tags from another workspace", async () => {
    const tx = {
      contact: { findFirst: vi.fn().mockResolvedValue({ id: "contact-a" }) },
      tag: { findMany: vi.fn().mockResolvedValue([]) },
      contactTag: { deleteMany: vi.fn(), createMany: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce(
      async (callback) => callback(tx as never) as never,
    );

    await expect(
      service.setContactTags(
        { workspaceId: "workspace-a", userId: "manager-1", role: WorkspaceRole.MANAGER },
        "contact-a",
        ["tag-from-b"],
      ),
    ).rejects.toThrow("Uma ou mais tags não foram encontradas neste workspace");
    expect(tx.tag.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["tag-from-b"] }, workspaceId: "workspace-a", deletedAt: null },
      select: { id: true },
    });
    expect(tx.contactTag.deleteMany).not.toHaveBeenCalled();
  });

  it("creates a trimmed tag in the active workspace", async () => {
    vi.mocked(prisma.tag.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.tag.create).mockResolvedValueOnce({ id: "tag-a", name: "Quente" } as never);

    await expect(service.createTag("workspace-a", " Quente ")).resolves.toMatchObject({
      id: "tag-a",
      name: "Quente",
    });
    expect(prisma.tag.findFirst).toHaveBeenCalledWith({
      where: { workspaceId: "workspace-a", name: "Quente", deletedAt: null },
      select: { id: true },
    });
    expect(prisma.tag.create).toHaveBeenCalledWith({
      data: { workspaceId: "workspace-a", name: "Quente" },
    });
  });

  it("rejects a duplicate active tag in the same workspace", async () => {
    vi.mocked(prisma.tag.findFirst).mockResolvedValueOnce({ id: "tag-a" } as never);

    await expect(service.createTag("workspace-a", "Quente")).rejects.toThrow(
      "Já existe uma tag com esse nome",
    );
    expect(prisma.tag.create).not.toHaveBeenCalled();
  });

  it("prevents sellers from reading tags on contacts owned by another seller", async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);

    await expect(
      service.listContactTags(
        { workspaceId: "ws-a", userId: "seller-a", role: WorkspaceRole.SELLER },
        "contact-b",
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        id: "contact-b",
        workspaceId: "ws-a",
        deletedAt: null,
        ownerId: "seller-a",
      },
    });
    expect(prisma.tag.findMany).not.toHaveBeenCalled();
  });

  it("prevents sellers from changing tags on contacts owned by another seller", async () => {
    const tx = {
      contact: { findFirst: vi.fn().mockResolvedValue(null) },
      tag: { findMany: vi.fn() },
      contactTag: { deleteMany: vi.fn(), createMany: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce(
      async (callback) => callback(tx as never) as never,
    );

    await expect(
      service.setContactTags(
        { workspaceId: "ws-a", userId: "seller-a", role: WorkspaceRole.SELLER },
        "contact-b",
        ["tag-a"],
      ),
    ).rejects.toThrow(NotFoundException);
    expect(tx.contact.findFirst).toHaveBeenCalledWith({
      where: {
        id: "contact-b",
        workspaceId: "ws-a",
        deletedAt: null,
        ownerId: "seller-a",
      },
    });
    expect(tx.contactTag.deleteMany).not.toHaveBeenCalled();
  });

  it("should safely update an existing contact without overwriting filled fields like name/email", async () => {
    const workspaceId = "ws-123";
    const phone = BR_PHONE_WITHOUT_9;
    const normalizedPhone = BR_PHONE_WITHOUT_9;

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

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([existingContact]);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...existingContact,
      avatarUrl: "http://avatar.url",
      lastSource: "Facebook",
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva Novo",
      phone,
      email: "joao_novo@example.com",
      avatarUrl: "http://avatar.url",
      originalSource: "Facebook",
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
    const phone = BR_PHONE_WITHOUT_9;
    const normalizedPhone = BR_PHONE_WITHOUT_9;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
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

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: workspaceId1,
        phoneE164: {
          in: buildBrazilPhoneVariants(normalizedPhone),
        },
        deletedAt: null,
      },
    });
    expect(res1.workspaceId).toBe(workspaceId1);

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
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

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: workspaceId2,
        phoneE164: {
          in: buildBrazilPhoneVariants(normalizedPhone),
        },
        deletedAt: null,
      },
    });
    expect(res2.workspaceId).toBe(workspaceId2);
  });

  it("should ignore soft-deleted contacts when checking for deduplication", async () => {
    const workspaceId = "ws-123";
    const phone = BR_PHONE_WITHOUT_9;
    const normalizedPhone = BR_PHONE_WITHOUT_9;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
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

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: {
          in: buildBrazilPhoneVariants(normalizedPhone),
        },
        deletedAt: null,
      },
    });

    expect(prisma.contact.create).toHaveBeenCalled();
  });

  it("should preserve originalSource and firstLeadEventId when they already exist", async () => {
    const workspaceId = "ws-123";
    const phone = BR_PHONE_WITHOUT_9;
    const normalizedPhone = BR_PHONE_WITHOUT_9;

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

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([existingContact]);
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
    const phone = BR_PHONE_WITHOUT_9;
    const normalizedPhone = BR_PHONE_WITHOUT_9;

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

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([existingContact]);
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

  it("should reuse an existing Brazilian contact when the inbound phone arrives without the ninth digit", async () => {
    const workspaceId = "ws-123";
    const inboundPhone = BR_PHONE_WITHOUT_9;
    const existingPhone = BR_PHONE_WITH_9;

    const existingContact = {
      id: "contact-br-1",
      workspaceId,
      name: "João Silva",
      phoneE164: existingPhone,
      email: null,
      originalSource: null,
      lastSource: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([existingContact]);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...existingContact,
      originalSource: "WHATSAPP",
      lastSource: "WHATSAPP",
      lastInteractionChannel: "WHATSAPP",
      lastInteractionAt: new Date(),
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone: inboundPhone,
      originalSource: "WHATSAPP",
      lastInteractionChannel: "WHATSAPP",
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: {
          in: buildBrazilPhoneVariants(inboundPhone),
        },
        deletedAt: null,
      },
    });
    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(result.id).toBe("contact-br-1");
  });

  it("should reuse an existing Brazilian contact when the inbound phone arrives with the ninth digit", async () => {
    const workspaceId = "ws-123";
    const inboundPhone = BR_PHONE_WITH_9;
    const existingPhone = BR_PHONE_WITHOUT_9;

    const existingContact = {
      id: "contact-br-2",
      workspaceId,
      name: "João Silva",
      phoneE164: existingPhone,
      email: null,
      originalSource: null,
      lastSource: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([existingContact]);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...existingContact,
      originalSource: "WHATSAPP",
      lastSource: "WHATSAPP",
      lastInteractionChannel: "WHATSAPP",
      lastInteractionAt: new Date(),
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone: inboundPhone,
      originalSource: "WHATSAPP",
      lastInteractionChannel: "WHATSAPP",
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: {
          in: buildBrazilPhoneVariants(inboundPhone),
        },
        deletedAt: null,
      },
    });
    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(result.id).toBe("contact-br-2");
  });

  it("should not merge automatically when multiple contacts match Brazilian variants", async () => {
    const workspaceId = "ws-123";
    const inboundPhone = BR_PHONE_WITHOUT_9;
    const exactContact = {
      id: "contact-exact",
      workspaceId,
      name: "João Silva",
      phoneE164: inboundPhone,
      email: null,
      originalSource: null,
      lastSource: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;
    const variantContact = {
      id: "contact-variant",
      workspaceId,
      name: "João Silva",
      phoneE164: BR_PHONE_WITH_9,
      email: null,
      originalSource: null,
      lastSource: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([exactContact, variantContact]);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({
      ...exactContact,
      originalSource: "WHATSAPP",
      lastSource: "WHATSAPP",
    } as unknown as Contact);

    const result = await service.createOrUpdateContact({
      workspaceId,
      name: "João Silva",
      phone: inboundPhone,
      originalSource: "WHATSAPP",
    });

    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-exact" },
      data: {
        originalSource: "WHATSAPP",
        lastSource: "WHATSAPP",
      },
    });
    expect(result.id).toBe("contact-exact");
  });

  it("should not generate Brazilian variants for non-BR phones", async () => {
    const workspaceId = "ws-123";
    const phone = US_PHONE;

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.contact.create).mockResolvedValueOnce({
      id: "contact-us-1",
      workspaceId,
      name: "John Smith",
      phoneE164: phone,
      email: null,
      originalSource: null,
      lastSource: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Contact);

    await service.createOrUpdateContact({
      workspaceId,
      name: "John Smith",
      phone,
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId,
        phoneE164: {
          in: [phone],
        },
        deletedAt: null,
      },
    });
    expect(prisma.contact.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          phoneE164: phone,
        }),
      }),
    );
  });

  it("should not generate a variant for a Brazilian fixed-line number", async () => {
    const fixedLine = "+557112345678";

    expect(buildBrazilPhoneVariants(fixedLine)).toEqual([fixedLine]);
  });

  it("should not generate dangerous variants for invalid inputs", async () => {
    expect(buildBrazilPhoneVariants("invalid")).toEqual(["invalid"]);
    expect(buildBrazilPhoneVariants("+55")).toEqual(["+55"]);
  });

  it("should generate both Brazilian variants for a phone without the ninth digit", async () => {
    expect(buildBrazilPhoneVariants("+557198765432")).toEqual(["+557198765432", "+5571998765432"]);
  });

  it("should generate both Brazilian variants for a phone with the ninth digit", async () => {
    expect(buildBrazilPhoneVariants("+5571998765432")).toEqual(["+5571998765432", "+557198765432"]);
  });

  it("lists contacts scoped by workspace with pagination and ordering", async () => {
    const contacts = [
      { id: "contact-1", workspaceId: "ws-123", deletedAt: null },
      { id: "contact-2", workspaceId: "ws-123", deletedAt: null },
    ] as unknown as Contact[];

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce(contacts);
    vi.mocked(prisma.contact.count).mockResolvedValueOnce(2);

    const result = await service.listContacts({
      workspaceId: "ws-123",
      userId: "user-1",
      role: WorkspaceRole.MANAGER,
      page: 2,
      pageSize: 10,
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: 10,
      take: 10,
    });
    expect(prisma.contact.count).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
      },
    });
    expect(result.items).toEqual(contacts);
    expect(result.total).toBe(2);
  });

  it("searches contacts by name, phone or email", async () => {
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.contact.count).mockResolvedValueOnce(0);

    await service.listContacts({
      workspaceId: "ws-123",
      userId: "user-1",
      role: WorkspaceRole.ADMIN,
      search: "joao 82-9999",
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
        OR: [
          {
            name: {
              contains: "joao 82-9999",
              mode: "insensitive",
            },
          },
          {
            email: {
              contains: "joao 82-9999",
              mode: "insensitive",
            },
          },
          {
            phoneE164: {
              contains: "829999",
            },
          },
        ],
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: 0,
      take: 20,
    });
  });

  it("returns 404 when contact detail belongs to another workspace", async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);

    await expect(
      service.getContactById({
        workspaceId: "ws-123",
        userId: "user-1",
        role: WorkspaceRole.MANAGER,
        contactId: "contact-1",
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        id: "contact-1",
        workspaceId: "ws-123",
        deletedAt: null,
      },
    });
  });

  it("limits seller contact list to owned contacts", async () => {
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.contact.count).mockResolvedValueOnce(0);

    await service.listContacts({
      workspaceId: "ws-123",
      userId: "seller-1",
      role: WorkspaceRole.SELLER,
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
        ownerId: "seller-1",
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: 0,
      take: 20,
    });
  });

  it("limits seller contact detail to owned contacts", async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);

    await expect(
      service.getContactById({
        workspaceId: "ws-123",
        userId: "seller-1",
        role: WorkspaceRole.SELLER,
        contactId: "contact-1",
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: {
        id: "contact-1",
        workspaceId: "ws-123",
        deletedAt: null,
        ownerId: "seller-1",
      },
    });
  });

  describe("mergeContacts", () => {
    const mockMergeTransaction = (mockTransactionClient: Prisma.TransactionClient) => {
      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });
    };

    const buildContact = (overrides: Partial<Contact>): Contact =>
      ({
        id: "contact-id",
        workspaceId: "ws-123",
        name: "Contato",
        phoneE164: "+5582999999999",
        email: null,
        avatarUrl: null,
        ownerId: null,
        createdById: null,
        originalSource: null,
        lastSource: null,
        firstLeadEventId: null,
        lastLeadEventId: null,
        lastInteractionChannel: null,
        lastInteractionAt: null,
        whatsappOptIn: false,
        optInSource: null,
        optInAt: null,
        optOut: false,
        optOutAt: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        deletedAt: null,
        ...overrides,
      }) as Contact;

    it("should merge source into target for ADMIN and reassign related records", async () => {
      const workspaceId = "ws-123";
      const sourceId = "11111111-1111-4111-8111-111111111111";
      const targetId = "22222222-2222-4222-8222-222222222222";
      const source = buildContact({
        id: sourceId,
        name: "Fonte",
        phoneE164: "+5582999999999",
        originalSource: "WHATSAPP",
        lastSource: "WHATSAPP",
        whatsappOptIn: true,
        optOut: true,
        optOutAt: new Date("2026-01-04T10:00:00.000Z"),
        lastInteractionAt: new Date("2026-01-05T10:00:00.000Z"),
      });
      const target = buildContact({
        id: targetId,
        name: "Destino",
        phoneE164: "+5582888888888",
        email: "target@example.com",
        avatarUrl: "https://avatar.example.com/target.png",
        ownerId: "owner-target",
        createdById: "creator-target",
        originalSource: null,
        lastSource: null,
        whatsappOptIn: false,
        optOut: false,
        lastInteractionAt: new Date("2026-01-03T10:00:00.000Z"),
      });

      const sourceLeadEvents = [
        {
          id: "lead-source-1",
          contactId: source.id,
          occurredAt: new Date("2026-01-02T10:00:00.000Z"),
          sourcePlatform: "WHATSAPP",
        },
      ] as unknown as LeadEvent[];
      const targetLeadEvents = [
        {
          id: "lead-target-1",
          contactId: target.id,
          occurredAt: new Date("2026-01-06T10:00:00.000Z"),
          sourcePlatform: "REFERRAL",
        },
      ] as unknown as LeadEvent[];
      const sourceDeals = [
        {
          id: "deal-source-1",
          contactId: source.id,
          pipelineId: "pipeline-source",
          status: "OPEN",
        },
      ] as unknown as Deal[];
      const targetDeals = [
        {
          id: "deal-target-1",
          contactId: target.id,
          pipelineId: "pipeline-target",
          status: "OPEN",
        },
      ] as unknown as Deal[];
      const sourceDealTouchpoints = [
        {
          id: "touchpoint-source-1",
          contactId: source.id,
          dealId: "deal-source-1",
          leadEventId: "lead-source-1",
        },
      ] as unknown as DealTouchpoint[];
      const targetDealTouchpoints = [
        {
          id: "touchpoint-target-1",
          contactId: target.id,
          dealId: "deal-target-1",
          leadEventId: "lead-target-1",
        },
      ] as unknown as DealTouchpoint[];
      const sourceTimelineEvents = [
        {
          id: "timeline-source-1",
          contactId: source.id,
          createdAt: new Date("2026-01-02T12:00:00.000Z"),
        },
      ] as unknown as TimelineEvent[];
      const targetTimelineEvents = [
        {
          id: "timeline-target-1",
          contactId: target.id,
          createdAt: new Date("2026-01-06T12:00:00.000Z"),
        },
      ] as unknown as TimelineEvent[];
      const sourceConversations = [
        {
          id: "conversation-source-1",
          contactId: source.id,
          whatsappAccountId: "whatsapp-account-source",
          providerChatId: "chat-source",
          lastMessageAt: new Date("2026-01-02T13:00:00.000Z"),
        },
      ] as unknown as Conversation[];
      const targetConversations = [
        {
          id: "conversation-target-1",
          contactId: target.id,
          whatsappAccountId: "whatsapp-account-target",
          providerChatId: "chat-target",
          lastMessageAt: new Date("2026-01-06T13:00:00.000Z"),
        },
      ] as unknown as Conversation[];
      const sourceMessages = [
        {
          id: "message-source-1",
          contactId: source.id,
          occurredAt: new Date("2026-01-02T14:00:00.000Z"),
        },
      ] as unknown as Message[];
      const targetMessages = [
        {
          id: "message-target-1",
          contactId: target.id,
          occurredAt: new Date("2026-01-06T14:00:00.000Z"),
        },
      ] as unknown as Message[];

      const mockTransactionClient = {
        contact: {
          findFirst: vi.fn(async ({ where }) => {
            if (where.id === source.id) {
              return source;
            }
            if (where.id === target.id) {
              return target;
            }
            return null;
          }),
          update: vi.fn().mockResolvedValue({} as Contact),
        },
        leadEvent: {
          findMany: vi.fn(async ({ where }) => {
            if (where.contactId === source.id) {
              return sourceLeadEvents;
            }
            if (where.contactId === target.id) {
              return targetLeadEvents;
            }
            return [];
          }),
          updateMany: vi.fn(async ({ where }) => ({
            count: where.contactId === source.id ? sourceLeadEvents.length : 0,
          })),
        },
        deal: {
          findMany: vi.fn(async ({ where }) => {
            if (where.contactId === source.id) {
              return sourceDeals;
            }
            if (where.contactId === target.id) {
              return targetDeals;
            }
            return [];
          }),
          updateMany: vi.fn(async ({ where }) => ({
            count: where.contactId === source.id ? sourceDeals.length : 0,
          })),
        },
        dealTouchpoint: {
          findMany: vi.fn(async ({ where }) => {
            if (where.contactId === source.id) {
              return sourceDealTouchpoints;
            }
            if (where.contactId === target.id) {
              return targetDealTouchpoints;
            }
            return [];
          }),
          updateMany: vi.fn(async ({ where }) => ({
            count: where.contactId === source.id ? sourceDealTouchpoints.length : 0,
          })),
        },
        timelineEvent: {
          findMany: vi.fn(async ({ where }) => {
            if (where.contactId === source.id) {
              return sourceTimelineEvents;
            }
            if (where.contactId === target.id) {
              return targetTimelineEvents;
            }
            return [];
          }),
          updateMany: vi.fn(async ({ where }) => ({
            count: where.contactId === source.id ? sourceTimelineEvents.length : 0,
          })),
        },
        conversation: {
          findMany: vi.fn(async ({ where }) => {
            if (where.contactId === source.id) {
              return sourceConversations;
            }
            if (where.contactId === target.id) {
              return targetConversations;
            }
            return [];
          }),
          updateMany: vi.fn(async ({ where }) => ({
            count: where.contactId === source.id ? sourceConversations.length : 0,
          })),
        },
        message: {
          findMany: vi.fn(async ({ where }) => {
            if (where.contactId === source.id) {
              return sourceMessages;
            }
            if (where.contactId === target.id) {
              return targetMessages;
            }
            return [];
          }),
          updateMany: vi.fn(async ({ where }) => ({
            count: where.contactId === source.id ? sourceMessages.length : 0,
          })),
        },
      } as unknown as Prisma.TransactionClient;

      mockMergeTransaction(mockTransactionClient);

      const result = await service.mergeContacts({
        workspaceId,
        sourceId: source.id,
        targetContactId: target.id,
        userId: "user-admin",
        role: WorkspaceRole.ADMIN,
      });

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mockTransactionClient.contact.findFirst).toHaveBeenCalledWith({
        where: {
          id: source.id,
          workspaceId,
          deletedAt: null,
        },
      });
      expect(mockTransactionClient.contact.findFirst).toHaveBeenCalledWith({
        where: {
          id: target.id,
          workspaceId,
          deletedAt: null,
        },
      });
      expect(mockTransactionClient.conversation.updateMany).toHaveBeenCalledWith({
        where: {
          workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });
      expect(mockTransactionClient.message.updateMany).toHaveBeenCalledWith({
        where: {
          workspaceId,
          contactId: source.id,
        },
        data: {
          contactId: target.id,
        },
      });
      expect(mockTransactionClient.contact.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: target.id },
          data: expect.objectContaining({
            originalSource: "WHATSAPP",
            lastSource: "REFERRAL",
            firstLeadEvent: { connect: { id: "lead-source-1" } },
            lastLeadEvent: { connect: { id: "lead-target-1" } },
            optOut: true,
            whatsappOptIn: true,
            lastInteractionAt: expect.any(Date),
          }),
        }),
      );
      expect(mockTransactionClient.contact.update).toHaveBeenCalledWith({
        where: { id: source.id },
        data: {
          deletedAt: expect.any(Date),
        },
      });

      expect(result).toEqual({
        sourceContactId: source.id,
        targetContactId: target.id,
        merged: true,
        reassignedCounts: {
          leadEvents: sourceLeadEvents.length,
          deals: sourceDeals.length,
          dealTouchpoints: sourceDealTouchpoints.length,
          timelineEvents: sourceTimelineEvents.length,
          conversations: sourceConversations.length,
          messages: sourceMessages.length,
        },
        softDeletedSource: true,
      });
    });

    it("should return 403 for SELLER", async () => {
      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: "11111111-1111-4111-8111-111111111111",
          targetContactId: "22222222-2222-4222-8222-222222222222",
          userId: "seller-1",
          role: WorkspaceRole.SELLER,
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("should return 400 when sourceId equals targetContactId", async () => {
      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: "11111111-1111-4111-8111-111111111111",
          targetContactId: "11111111-1111-4111-8111-111111111111",
          userId: "user-admin",
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("should return 400 when targetContactId is not a valid UUID", async () => {
      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: "11111111-1111-4111-8111-111111111111",
          targetContactId: "not-a-uuid",
          userId: "user-admin",
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("should return 404 when source contact is not found in the workspace", async () => {
      const mockTransactionClient = {
        contact: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(
              buildContact({
                id: "22222222-2222-4222-8222-222222222222",
              }),
            ),
          update: vi.fn(),
        },
      } as unknown as Prisma.TransactionClient;

      mockMergeTransaction(mockTransactionClient);

      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: "11111111-1111-4111-8111-111111111111",
          targetContactId: "22222222-2222-4222-8222-222222222222",
          userId: "user-admin",
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("should return 409 when source and target have conversations in the same WhatsApp account", async () => {
      const source = buildContact({
        id: "11111111-1111-4111-8111-111111111111",
      });
      const target = buildContact({
        id: "22222222-2222-4222-8222-222222222222",
      });
      const sharedAccountId = "whatsapp-account-shared";

      const mockTransactionClient = {
        contact: {
          findFirst: vi.fn().mockResolvedValueOnce(source).mockResolvedValueOnce(target),
          update: vi.fn(),
        },
        leadEvent: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        deal: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        dealTouchpoint: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        timelineEvent: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        conversation: {
          findMany: vi
            .fn()
            .mockResolvedValueOnce([
              {
                id: "conversation-source-1",
                contactId: source.id,
                whatsappAccountId: sharedAccountId,
                providerChatId: "chat-source",
              },
            ] as unknown as Conversation[])
            .mockResolvedValueOnce([
              {
                id: "conversation-target-1",
                contactId: target.id,
                whatsappAccountId: sharedAccountId,
                providerChatId: "chat-target",
              },
            ] as unknown as Conversation[]),
          updateMany: vi.fn(),
        },
        message: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
      } as unknown as Prisma.TransactionClient;

      mockMergeTransaction(mockTransactionClient);

      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: source.id,
          targetContactId: target.id,
          userId: "user-admin",
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockTransactionClient.conversation.updateMany).not.toHaveBeenCalled();
      expect(mockTransactionClient.contact.update).not.toHaveBeenCalled();
    });

    it("should return 409 when source and target have OPEN deals in the same pipeline", async () => {
      const source = buildContact({
        id: "11111111-1111-4111-8111-111111111111",
      });
      const target = buildContact({
        id: "22222222-2222-4222-8222-222222222222",
      });
      const sharedPipelineId = "pipeline-shared";

      const mockTransactionClient = {
        contact: {
          findFirst: vi.fn().mockResolvedValueOnce(source).mockResolvedValueOnce(target),
          update: vi.fn(),
        },
        leadEvent: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        deal: {
          findMany: vi
            .fn()
            .mockResolvedValueOnce([
              {
                id: "deal-source-1",
                contactId: source.id,
                pipelineId: sharedPipelineId,
                status: "OPEN",
              },
            ] as unknown as Deal[])
            .mockResolvedValueOnce([
              {
                id: "deal-target-1",
                contactId: target.id,
                pipelineId: sharedPipelineId,
                status: "OPEN",
              },
            ] as unknown as Deal[]),
          updateMany: vi.fn(),
        },
        dealTouchpoint: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        timelineEvent: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        conversation: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        message: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
      } as unknown as Prisma.TransactionClient;

      mockMergeTransaction(mockTransactionClient);

      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: source.id,
          targetContactId: target.id,
          userId: "user-admin",
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockTransactionClient.deal.updateMany).not.toHaveBeenCalled();
      expect(mockTransactionClient.contact.update).not.toHaveBeenCalled();
    });

    it("should roll back if a later write fails", async () => {
      const source = buildContact({
        id: "11111111-1111-4111-8111-111111111111",
      });
      const target = buildContact({
        id: "22222222-2222-4222-8222-222222222222",
      });

      const mockTransactionClient = {
        contact: {
          findFirst: vi.fn().mockResolvedValueOnce(source).mockResolvedValueOnce(target),
          update: vi.fn(),
        },
        leadEvent: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        deal: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        dealTouchpoint: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn().mockRejectedValue(new Error("simulated failure")),
        },
        timelineEvent: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        conversation: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
        message: {
          findMany: vi.fn().mockResolvedValue([]),
          updateMany: vi.fn(),
        },
      } as unknown as Prisma.TransactionClient;

      mockMergeTransaction(mockTransactionClient);

      await expect(
        service.mergeContacts({
          workspaceId: "ws-123",
          sourceId: source.id,
          targetContactId: target.id,
          userId: "user-admin",
          role: WorkspaceRole.ADMIN,
        }),
      ).rejects.toThrow("simulated failure");

      expect(mockTransactionClient.contact.update).not.toHaveBeenCalled();
    });
  });
});
