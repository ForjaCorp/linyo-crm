export type WhatsAppProviderStatus = "CONNECTING" | "CONNECTED" | "DISCONNECTED" | "ERROR";

export interface WhatsAppConnectionStatus {
  status: WhatsAppProviderStatus;
}

export interface WhatsAppInstanceConnection {
  instanceId: string;
  status: WhatsAppProviderStatus;
}

export interface WhatsAppQRCode {
  qrCode: string | null;
  pairingCode?: string | null;
}

export interface WhatsAppMessageResult {
  providerMessageId?: string;
  rawPayload: Record<string, unknown>;
}

export interface SendTextMessageParams {
  instanceId: string;
  to: string;
  text: string;
}

export interface WhatsAppRecentMessage {
  key?: Record<string, unknown>;
  message?: Record<string, unknown>;
  messageTimestamp?: number | string;
  messageType?: string;
  pushName?: string;
  [key: string]: unknown;
}

export interface WhatsAppProvider {
  getConnectionStatus(instanceId: string): Promise<WhatsAppConnectionStatus>;
  createOrConnectInstance(instanceName: string): Promise<WhatsAppInstanceConnection>;
  getQRCode(instanceId: string): Promise<WhatsAppQRCode>;
  disconnectInstance(instanceName: string): Promise<void>;
  resetInstance(instanceName: string): Promise<WhatsAppInstanceConnection>;
  getRecentMessages(instanceId: string, limit: number): Promise<WhatsAppRecentMessage[]>;
  sendTextMessage(params: SendTextMessageParams): Promise<WhatsAppMessageResult>;
}

export const WHATSAPP_PROVIDER = Symbol("WHATSAPP_PROVIDER");
