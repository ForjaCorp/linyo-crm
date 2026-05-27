import { MessageType } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";

export interface EvolutionWebhookPayload {
  event: string;
  instance: string;
  data: Record<string, unknown>;
}

export interface ParsedInboundMessage {
  instance: string;
  providerMessageId: string;
  phone: string;
  remoteJid: string;
  content: string;
  messageType: MessageType;
  occurredAt: Date;
  rawPayload: Record<string, unknown>;
  pushName?: string;
}

export function parseEvolutionPayload(payload: unknown): ParsedInboundMessage | null {
  if (!payload || typeof payload !== "object") {
    throw new BadRequestException("Invalid payload structure");
  }

  const payloadObj = payload as Record<string, unknown>;

  const instance = payloadObj.instance;
  if (typeof instance !== "string" || !instance) {
    throw new BadRequestException("Missing instance ID in payload");
  }

  // Handle messages-upsert event (typically used for inbound messages)
  if (payloadObj.event !== "messages.upsert") {
    return null; // Ignore other events for now
  }

  const data = payloadObj.data as Record<string, unknown>;
  if (!data || typeof data !== "object") {
    return null;
  }

  const messageData = data.message as Record<string, unknown> | undefined;
  const key = data.key as Record<string, unknown> | undefined;

  if (!messageData || !key) {
    return null; // Missing data structure
  }

  if (key.fromMe) {
    return null; // Outbound messages are not processed as inbound webhook in this phase
  }

  const remoteJid = key.remoteJid as string | undefined;
  const providerMessageId = key.id as string | undefined;

  if (!remoteJid || !providerMessageId) {
    throw new BadRequestException("Missing required message fields (remoteJid or id)");
  }

  // Ignore groups, broadcasts, or anything that isn't a direct chat
  if (
    remoteJid.includes("@g.us") ||
    remoteJid.includes("status@broadcast") ||
    !remoteJid.includes("@s.whatsapp.net")
  ) {
    return null;
  }

  const rawType = (data.messageType as string) || "conversation";

  // Try to extract text content
  let content = "";
  if (typeof messageData.conversation === "string") {
    content = messageData.conversation;
  } else {
    const extendedTextMessage = messageData.extendedTextMessage as
      | Record<string, unknown>
      | undefined;
    if (extendedTextMessage && typeof extendedTextMessage.text === "string") {
      content = extendedTextMessage.text;
    }
  }

  const pushName = (data.pushName as string) || "";

  const ts1 = messageData.messageTimestamp as number | undefined;
  const ts2 = data.messageTimestamp as number | undefined;
  const ts = ts1 || ts2;
  const occurredAt = ts ? new Date(ts > 1e11 ? ts : ts * 1000) : new Date();

  if (!remoteJid || !providerMessageId) {
    throw new BadRequestException("Missing required message fields (remoteJid or id)");
  }

  const phone = remoteJid.split("@")[0];

  return {
    instance,
    providerMessageId,
    phone,
    remoteJid,
    content,
    messageType: mapMessageType(rawType),
    occurredAt,
    rawPayload: payloadObj,
    pushName,
  };
}

function mapMessageType(type: string): MessageType {
  const t = type.toLowerCase();
  if (t.includes("text") || t === "conversation" || t === "extendedtextmessage") return "TEXT";
  if (t.includes("image")) return "IMAGE";
  if (t.includes("video")) return "VIDEO";
  if (t.includes("audio") || t.includes("ptt")) return "AUDIO";
  if (t.includes("document")) return "DOCUMENT";
  return "OTHER";
}
