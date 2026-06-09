import type { IncomingWebhookParserType, IncomingWebhookStatus } from "@linyo/database";

export class CreateIncomingWebhookDto {
  name!: string;
  status?: IncomingWebhookStatus;
  parserType?: IncomingWebhookParserType;
  fieldMappingJson!: Record<string, unknown>;
}
