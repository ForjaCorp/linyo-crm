import { Contact, WorkspaceRole, prisma } from "@linyo/database";
import { NotFoundException } from "@nestjs/common";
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
});
