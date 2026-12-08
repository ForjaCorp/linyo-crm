import { MessageType } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";

export interface EvolutionWebhookPayload {
  event: string;
  instance: string;
  data: Record<string, unknown>;
}

export interface ParsedInboundMessage {
  event: "messages.upsert";
  instance: string;
  providerMessageId: string;
  phone: string | null;
  whatsappLid: string | null;
  remoteJid: string;
  fromMe: boolean;
  content: string;
  messageType: MessageType;
  occurredAt: Date;
  rawPayload: Record<string, unknown>;
  pushName?: string;
}

export interface ParsedConnectionUpdate {
  event: "connection.update";
  instance: string;
  state: string;
  statusReason?: number;
  profileName?: string;
  profilePictureUrl?: string | null;
  wuid?: string;
  rawPayload: Record<string, unknown>;
}

export type ParsedEvolutionEvent = ParsedInboundMessage | ParsedConnectionUpdate;

export function parseEvolutionPayload(payload: unknown): ParsedEvolutionEvent | null {
  if (!payload || typeof payload !== "object") {
    throw new BadRequestException("Invalid payload structure");
  }

  const payloadObj = payload as Record<string, unknown>;

  const event = payloadObj.event;
  if (event !== "messages.upsert" && event !== "connection.update") {
    return null; // Ignore other events for now
  }

  if (event === "messages.upsert") {
    return parseMessagesUpsertPayload(payloadObj);
  }

  return parseConnectionUpdatePayload(payloadObj);
}

function parseMessagesUpsertPayload(
  payloadObj: Record<string, unknown>,
): ParsedInboundMessage | null {
  const instance = payloadObj.instance;
  if (typeof instance !== "string" || !instance) {
    throw new BadRequestException("Missing instance ID in payload");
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

  const remoteJid = key.remoteJid as string | undefined;
  const remoteJidAlt = key.remoteJidAlt as string | undefined;
  const providerMessageId = key.id as string | undefined;
  const fromMe = key.fromMe === true;

  if (!remoteJid || !providerMessageId) {
    throw new BadRequestException("Missing required message fields (remoteJid or id)");
  }

  const directJids = [remoteJid, remoteJidAlt].filter(
    (jid): jid is string => typeof jid === "string",
  );

  // Ignore groups, broadcasts, or anything that isn't a direct chat
  if (
    directJids.some((jid) => jid.includes("@g.us") || jid.includes("status@broadcast")) ||
    !directJids.some((jid) => jid.endsWith("@s.whatsapp.net") || jid.endsWith("@lid"))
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

  const phoneJid = directJids.find((jid) => jid.endsWith("@s.whatsapp.net"));
  const lidJid = directJids.find((jid) => jid.endsWith("@lid"));
  const phone = phoneJid?.split("@")[0] ?? null;

  return {
    event: "messages.upsert",
    instance,
    providerMessageId,
    phone,
    whatsappLid: lidJid?.split("@")[0] ?? null,
    remoteJid,
    fromMe,
    content,
    messageType: mapMessageType(rawType),
    occurredAt,
    rawPayload: payloadObj,
    pushName,
  };
}

function parseConnectionUpdatePayload(payloadObj: Record<string, unknown>): ParsedConnectionUpdate {
  const instance = resolveConnectionInstance(payloadObj);
  if (!instance) {
    throw new BadRequestException("Missing instance ID in payload");
  }

  const data = payloadObj.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== "object") {
    throw new BadRequestException("Missing connection update data");
  }

  const state = data.state;
  if (typeof state !== "string" || !state) {
    throw new BadRequestException("Missing connection state in payload");
  }

  const statusReason = normalizeStatusReason(data.statusReason);
  const profileName = typeof data.profileName === "string" ? data.profileName : undefined;
  const profilePictureUrl =
    typeof data.profilePictureUrl === "string" ? data.profilePictureUrl : null;
  const wuid = typeof data.wuid === "string" ? data.wuid : undefined;

  return {
    event: "connection.update",
    instance,
    state,
    statusReason,
    profileName,
    profilePictureUrl,
    wuid,
    rawPayload: payloadObj,
  };
}

function resolveConnectionInstance(payloadObj: Record<string, unknown>): string | null {
  const topLevelInstance = payloadObj.instance;
  if (typeof topLevelInstance === "string" && topLevelInstance) {
    return topLevelInstance;
  }

  const data = payloadObj.data as Record<string, unknown> | undefined;
  const nestedInstance = data?.instance;
  if (typeof nestedInstance === "string" && nestedInstance) {
    return nestedInstance;
  }

  return null;
}

function normalizeStatusReason(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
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
