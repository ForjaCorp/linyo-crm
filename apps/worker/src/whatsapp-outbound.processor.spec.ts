import { type Conversation, type Message, type WhatsAppAccount, prisma } from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WhatsappOutboundProcessorService } from "./whatsapp-outbound.processor";

vi.mock("@linyo/database", () => ({
  prisma: {
    message: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    whatsAppAccount: {
      update: vi.fn(),
    },
  },
}));

describe("WhatsappOutboundProcessorService", () => {
  let service: WhatsappOutboundProcessorService;
  let providerMock: {
    getConnectionStatus: ReturnType<typeof vi.fn>;
    sendTextMessage: ReturnType<typeof vi.fn>;
  };

  const baseMessage = {
    id: "msg-1",
    workspaceId: "ws-1",
    status: "PENDING",
    direction: "OUTBOUND",
    content: "Olá!",
    providerMessageId: null,
    contactId: "contact-1",
    conversation: {
      id: "conv-1",
      workspaceId: "ws-1",
      whatsappAccountId: "acc-1",
      contactId: "contact-1",
      providerChatId: "5511999999999@s.whatsapp.net",
      contact: { workspaceId: "ws-1", phoneE164: "+5511999999999" },
    } as unknown as Conversation & { contact: { phoneE164: string } },
    contact: { workspaceId: "ws-1", phoneE164: "+5511999999999" },
    whatsappAccount: {
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: "CONNECTED",
    } as WhatsAppAccount,
  } as unknown as Message & {
    conversation: Conversation & { contact: { phoneE164: string } };
    whatsappAccount: WhatsAppAccount;
  };

  beforeEach(() => {
    providerMock = {
      getConnectionStatus: vi.fn(),
      sendTextMessage: vi.fn(),
    };
    service = new WhatsappOutboundProcessorService(providerMock as never);
    vi.clearAllMocks();
  });

  it("should ignore a missing message", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);

    await expect(
      service.processJob({
        messageId: "msg-missing",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("IGNORED_NOT_FOUND");

    expect(providerMock.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.message.update).not.toHaveBeenCalled();
  });

  it("does not send when the persisted WhatsApp account belongs to another workspace", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      whatsappAccount: { ...baseMessage.whatsappAccount, workspaceId: "ws-2" },
    } as Message);
    vi.mocked(prisma.message.update).mockResolvedValueOnce({ status: "FAILED" } as Message);

    await expect(service.processJob({ messageId: "msg-1", workspaceId: "ws-1" })).resolves.toBe(
      "FAILED_MISSING_CONTEXT",
    );

    expect(providerMock.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.message.update).toHaveBeenCalledWith({
      where: { id: "msg-1" },
      data: {
        status: "FAILED",
        failureReason: "Workspace mismatch in WhatsApp outbound context",
      },
    });
  });

  it("should ignore a message that is not PENDING", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      status: "SENT",
    } as unknown as Message & {
      conversation: Conversation & { contact: { phoneE164: string } };
      whatsappAccount: WhatsAppAccount;
    });

    await expect(
      service.processJob({
        messageId: "msg-1",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("IGNORED_ALREADY_SENT");

    expect(providerMock.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.message.update).not.toHaveBeenCalled();
  });

  it("should send the message and mark it as SENT with providerMessageId", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(baseMessage);
    providerMock.sendTextMessage.mockResolvedValueOnce({
      providerMessageId: "provider-1",
      rawPayload: { key: { id: "provider-1" } },
    });
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "SENT",
    } as Message);

    await expect(
      service.processJob({
        messageId: "msg-1",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("SENT");

    expect(providerMock.sendTextMessage).toHaveBeenCalledWith({
      instanceId: "inst-1",
      to: "5511999999999@s.whatsapp.net",
      text: "Olá!",
    });
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "msg-1" },
        data: expect.objectContaining({
          status: "SENT",
          providerMessageId: "provider-1",
        }),
      }),
    );
  });

  it("sends to the persisted LID JID unchanged", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      conversation: { ...baseMessage.conversation, providerChatId: "123456789012345@lid" },
    } as Message);
    providerMock.sendTextMessage.mockResolvedValueOnce({ rawPayload: {} });
    vi.mocked(prisma.message.update).mockResolvedValueOnce({ status: "SENT" } as Message);

    await expect(service.processJob({ messageId: "msg-1", workspaceId: "ws-1" })).resolves.toBe(
      "SENT",
    );
    expect(providerMock.sendTextMessage).toHaveBeenCalledWith({
      instanceId: "inst-1",
      to: "123456789012345@lid",
      text: "Olá!",
    });
  });

  it("should mark the message as FAILED on the last attempt when the provider throws", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(baseMessage);
    providerMock.sendTextMessage.mockRejectedValueOnce(new Error("Provider down"));
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "FAILED",
    } as Message);

    await expect(
      service.processJob(
        {
          messageId: "msg-1",
          workspaceId: "ws-1",
        },
        {
          attemptsMade: 2,
          opts: { attempts: 3 },
        } as never,
      ),
    ).resolves.toBe("FAILED_PROVIDER_ERROR");

    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "msg-1" },
        data: expect.objectContaining({
          status: "FAILED",
          failureReason: "Provider down",
        }),
      }),
    );
  });

  it("should mark the message as FAILED immediately and not retry when provider throws exists:false error", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(baseMessage);
    providerMock.sendTextMessage.mockRejectedValueOnce(
      new Error(
        'Evolution API error: 400 - {"status":400,"message":"The number does not exist on WhatsApp.","exists":false}',
      ),
    );
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "FAILED",
    } as Message);

    await expect(
      service.processJob(
        {
          messageId: "msg-1",
          workspaceId: "ws-1",
        },
        {
          attemptsMade: 0,
          opts: { attempts: 3 },
        } as never,
      ),
    ).resolves.toBe("FAILED_MISSING_DESTINATION");

    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "msg-1" },
        data: expect.objectContaining({
          status: "FAILED",
          failureReason: "Número não encontrado no WhatsApp.",
        }),
      }),
    );
  });

  it("should fail immediately when WhatsApp is disconnected", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      whatsappAccount: {
        ...(baseMessage.whatsappAccount as WhatsAppAccount),
        status: "DISCONNECTED",
      },
    } as unknown as Message & {
      conversation: Conversation & { contact: { phoneE164: string } };
      whatsappAccount: WhatsAppAccount;
    });
    providerMock.getConnectionStatus.mockResolvedValueOnce({ status: "DISCONNECTED" });
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "FAILED",
    } as Message);

    await expect(
      service.processJob({
        messageId: "msg-1",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("FAILED_NOT_CONNECTED");

    expect(providerMock.sendTextMessage).not.toHaveBeenCalled();
    expect(providerMock.getConnectionStatus).toHaveBeenCalledWith("inst-1");
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "msg-1" },
        data: expect.objectContaining({
          status: "FAILED",
          failureReason: "Não foi possível enviar. O WhatsApp está desconectado.",
        }),
      }),
    );
  });

  it("should revalidate a stale disconnected DB status before sending if the provider is connected", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      whatsappAccount: {
        ...(baseMessage.whatsappAccount as WhatsAppAccount),
        status: "DISCONNECTED",
      },
    } as unknown as Message & {
      conversation: Conversation & { contact: { phoneE164: string } };
      whatsappAccount: WhatsAppAccount;
    });
    providerMock.getConnectionStatus.mockResolvedValueOnce({ status: "CONNECTED" });
    providerMock.sendTextMessage.mockResolvedValueOnce({
      providerMessageId: "provider-1",
      rawPayload: { key: { id: "provider-1" } },
    });
    vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
      id: "acc-1",
      status: "CONNECTED",
    } as WhatsAppAccount);
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "SENT",
    } as Message);

    await expect(
      service.processJob({
        messageId: "msg-1",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("SENT");

    expect(providerMock.getConnectionStatus).toHaveBeenCalledWith("inst-1");
    expect(providerMock.sendTextMessage).toHaveBeenCalledWith({
      instanceId: "inst-1",
      to: "5511999999999@s.whatsapp.net",
      text: "Olá!",
    });
    expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
      where: { id: "acc-1" },
      data: { status: "CONNECTED" },
    });
  });

  it("should fail immediately when the message has no content", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      content: "   ",
    } as unknown as Message & {
      conversation: Conversation & { contact: { phoneE164: string } };
      whatsappAccount: WhatsAppAccount;
    });
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "FAILED",
    } as Message);

    await expect(
      service.processJob({
        messageId: "msg-1",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("FAILED_EMPTY_CONTENT");

    expect(providerMock.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "msg-1" },
        data: expect.objectContaining({
          status: "FAILED",
          failureReason: "Mensagem sem conteúdo para envio",
        }),
      }),
    );
  });

  it("should fail immediately when the conversation destination is missing", async () => {
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      ...baseMessage,
      conversation: {
        ...(baseMessage.conversation as Conversation),
        providerChatId: "",
      },
    } as unknown as Message & {
      conversation: Conversation & { contact: { phoneE164: string } };
      whatsappAccount: WhatsAppAccount;
    });
    vi.mocked(prisma.message.update).mockResolvedValueOnce({
      id: "msg-1",
      status: "FAILED",
    } as Message);

    await expect(
      service.processJob({
        messageId: "msg-1",
        workspaceId: "ws-1",
      }),
    ).resolves.toBe("FAILED_MISSING_DESTINATION");

    expect(providerMock.sendTextMessage).not.toHaveBeenCalled();
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "msg-1" },
        data: expect.objectContaining({
          status: "FAILED",
          failureReason: "Destino do WhatsApp não encontrado",
        }),
      }),
    );
  });
});
