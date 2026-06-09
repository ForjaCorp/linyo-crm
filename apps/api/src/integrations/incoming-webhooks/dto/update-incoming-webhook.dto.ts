import type { IncomingWebhookStatus } from "@linyo/database";

export class UpdateIncomingWebhookDto {
  name?: string;
  status?: IncomingWebhookStatus;
  fieldMappingJson?: Record<string, unknown>;
}
