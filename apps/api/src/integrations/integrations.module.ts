import { Module } from "@nestjs/common";
import { IncomingWebhooksModule } from "./incoming-webhooks/incoming-webhooks.module";

@Module({
  imports: [IncomingWebhooksModule],
})
export class IntegrationsModule {}
