import { Prisma, TimelineEvent, prisma } from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TimelineService } from "./timeline.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      timelineEvent: {
        create: vi.fn(),
      },
    },
  };
});

describe("TimelineService", () => {
  let service: TimelineService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TimelineService],
    }).compile();

    service = module.get<TimelineService>(TimelineService);
    vi.clearAllMocks();
  });

  it("should create a workspace-level event with no contactId or dealId", async () => {
    const workspaceId = "ws-1";

    vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({
      id: "tl-1",
      workspaceId,
      contactId: null,
      dealId: null,
      conversationId: null,
      actorType: "system",
      actorUserId: null,
      eventType: "workspace.setup",
      title: "Workspace configurado",
      description: null,
      metadata: null,
      createdAt: new Date(),
    } as unknown as TimelineEvent);

    const result = await service.createEvent({
      workspaceId,
      eventType: "workspace.setup",
      title: "Workspace configurado",
    });

    expect(prisma.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId,
        contactId: null,
        dealId: null,
        actorType: "system",
        eventType: "workspace.setup",
        title: "Workspace configurado",
      }),
    });
    expect(result.id).toBe("tl-1");
  });

  it("should create a timeline event with contactId", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";

    vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({
      id: "tl-2",
      workspaceId,
      contactId,
      dealId: null,
      conversationId: null,
      actorType: "system",
      actorUserId: null,
      eventType: "contact.created",
      title: "Contato criado",
      description: null,
      metadata: null,
      createdAt: new Date(),
    } as unknown as TimelineEvent);

    const result = await service.createEvent({
      workspaceId,
      contactId,
      eventType: "contact.created",
      title: "Contato criado",
    });

    expect(prisma.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId,
        contactId,
        eventType: "contact.created",
      }),
    });
    expect(result.id).toBe("tl-2");
  });

  it("should create a timeline event with dealId", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";
    const dealId = "deal-1";

    vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({
      id: "tl-3",
      workspaceId,
      contactId,
      dealId,
      conversationId: null,
      actorType: "system",
      actorUserId: null,
      eventType: "deal.created",
      title: "Oportunidade criada",
      description: null,
      metadata: null,
      createdAt: new Date(),
    } as unknown as TimelineEvent);

    const result = await service.createEvent({
      workspaceId,
      contactId,
      dealId,
      eventType: "deal.created",
      title: "Oportunidade criada",
    });

    expect(prisma.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId,
        contactId,
        dealId,
        eventType: "deal.created",
      }),
    });
    expect(result.id).toBe("tl-3");
  });

  it("should create a timeline event with actorUserId and actorType = user", async () => {
    const workspaceId = "ws-1";
    const actorUserId = "user-1";

    vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({
      id: "tl-4",
      workspaceId,
      contactId: null,
      dealId: null,
      conversationId: null,
      actorType: "user",
      actorUserId,
      eventType: "note.created",
      title: "Nota adicionada",
      description: null,
      metadata: null,
      createdAt: new Date(),
    } as unknown as TimelineEvent);

    const result = await service.createEvent({
      workspaceId,
      actorType: "user",
      actorUserId,
      eventType: "note.created",
      title: "Nota adicionada",
    });

    expect(prisma.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorType: "user",
        actorUserId,
        contactId: null,
      }),
    });
    expect(result.id).toBe("tl-4");
  });

  it("should save description and metadata in the event", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";
    const description = "Lead informou interesse em plano anual";
    const metadata = {
      source: "meta_ads",
      campaign: "Curso X - Maio",
      manual_notes: "Muito interessado",
    };

    vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({
      id: "tl-5",
      workspaceId,
      contactId,
      dealId: null,
      conversationId: null,
      actorType: "system",
      actorUserId: null,
      eventType: "lead_event.created",
      title: "Lead captado",
      description,
      metadata,
      createdAt: new Date(),
    } as unknown as TimelineEvent);

    const result = await service.createEvent({
      workspaceId,
      contactId,
      eventType: "lead_event.created",
      title: "Lead captado",
      description,
      metadata,
    });

    expect(prisma.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description,
        metadata,
      }),
    });
    expect(result.id).toBe("tl-5");
  });

  it("should throw BadRequestException when workspaceId is missing", async () => {
    await expect(
      service.createEvent({
        workspaceId: "",
        eventType: "contact.created",
        title: "Contato criado",
      }),
    ).rejects.toThrow("O workspace_id é obrigatório");

    expect(prisma.timelineEvent.create).not.toHaveBeenCalled();
  });

  it("should use provided transaction client instead of global prisma", async () => {
    const workspaceId = "ws-1";

    const mockTx = {
      timelineEvent: {
        create: vi.fn().mockResolvedValueOnce({
          id: "tl-tx",
          workspaceId,
          contactId: null,
          dealId: null,
          conversationId: null,
          actorType: "system",
          actorUserId: null,
          eventType: "contact.created",
          title: "Contato criado",
          description: null,
          metadata: null,
          createdAt: new Date(),
        } as unknown as TimelineEvent),
      },
    } as unknown as Prisma.TransactionClient;

    const result = await service.createEvent(
      {
        workspaceId,
        eventType: "contact.created",
        title: "Contato criado",
      },
      mockTx,
    );

    expect(mockTx.timelineEvent.create).toHaveBeenCalled();
    // Global prisma should NOT have been called
    expect(prisma.timelineEvent.create).not.toHaveBeenCalled();
    expect(result.id).toBe("tl-tx");
  });
});
