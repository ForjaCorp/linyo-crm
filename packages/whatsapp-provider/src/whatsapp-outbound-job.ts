export const WHATSAPP_OUTBOUND_QUEUE_NAME = "whatsapp-outbound";
export const WHATSAPP_OUTBOUND_JOB_NAME = "send-text-message";

export interface WhatsAppOutboundJobData {
  messageId: string;
  workspaceId: string;
}
