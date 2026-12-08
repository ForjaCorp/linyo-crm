export const AUTOMATION_QUEUE = "crm-automations";

export interface AutomationEvent {
  workspaceId: string;
  eventId: string;
  eventType: "MESSAGE_RECEIVED" | "CONTACT_CREATED" | "DEAL_STAGE_CHANGED";
  contactId?: string;
  conversationId?: string;
  dealId?: string;
  stageId?: string;
  text?: string;
}
