import { Module } from "@nestjs/common";
import { IncomingWebhooksModule } from "./incoming-webhooks/incoming-webhooks.module";
import { OutgoingWebhooksModule } from "./outgoing-webhooks/outgoing-webhooks.module";

@Module({
  imports: [IncomingWebhooksModule, OutgoingWebhooksModule],
})
export class IntegrationsModule {}
