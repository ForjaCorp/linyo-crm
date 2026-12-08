import { describe, expect, it } from "vitest";
import { parseEvolutionPayload } from "./evolution-webhook.dto";

describe("parseEvolutionPayload", () => {
  it("should accept fromMe messages and expose the flag", () => {
    const parsed = parseEvolutionPayload({
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Olá" },
        key: {
          remoteJid: "5511999999999@s.whatsapp.net",
          id: "msg-1",
          fromMe: true,
        },
        messageType: "conversation",
        messageTimestamp: 1716804000,
        pushName: "Contato",
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.event).toBe("messages.upsert");
    if (parsed?.event === "messages.upsert") {
      expect(parsed.fromMe).toBe(true);
      expect(parsed.providerMessageId).toBe("msg-1");
      expect(parsed.messageType).toBe("TEXT");
    }
  });

  it("should keep non-text messages safe and parsed", () => {
    const parsed = parseEvolutionPayload({
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: {
          imageMessage: {
            caption: "Imagem enviada",
          },
        },
        key: {
          remoteJid: "5511999999999@s.whatsapp.net",
          id: "msg-2",
          fromMe: true,
        },
        messageType: "imageMessage",
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.event).toBe("messages.upsert");
    if (parsed?.event === "messages.upsert") {
      expect(parsed.fromMe).toBe(true);
      expect(parsed.messageType).toBe("IMAGE");
      expect(parsed.content).toBe("");
    }
  });

  it("should parse connection update events", () => {
    const parsed = parseEvolutionPayload({
      event: "connection.update",
      instance: "inst-1",
      data: {
        instance: "inst-1",
        state: "open",
        statusReason: 200,
        profileName: "Contato",
        profilePictureUrl: null,
        wuid: "5511999999999@s.whatsapp.net",
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.event).toBe("connection.update");
    if (parsed?.event === "connection.update") {
      expect(parsed.instance).toBe("inst-1");
      expect(parsed.state).toBe("open");
      expect(parsed.statusReason).toBe(200);
    }
  });

  it("accepts LID direct chats without treating the identifier as a phone", () => {
    const parsed = parseEvolutionPayload({
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Oi" },
        key: { remoteJid: "123456789012345@lid", id: "lid-msg-1" },
        pushName: "Pessoa",
      },
    });

    expect(parsed).toMatchObject({
      event: "messages.upsert",
      phone: null,
      whatsappLid: "123456789012345",
      remoteJid: "123456789012345@lid",
    });
  });

  it("extracts a phone and LID when Evolution provides both identifiers", () => {
    const parsed = parseEvolutionPayload({
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Oi" },
        key: {
          remoteJid: "5511999999999@s.whatsapp.net",
          remoteJidAlt: "123456789012345@lid",
          id: "lid-alt-msg-1",
        },
      },
    });

    expect(parsed).toMatchObject({ phone: "5511999999999", whatsappLid: "123456789012345" });
  });

  it("should ignore unsupported events", () => {
    const parsed = parseEvolutionPayload({
      event: "presence.update",
      instance: "inst-1",
      data: {},
    });

    expect(parsed).toBeNull();
  });
});
