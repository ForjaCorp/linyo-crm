import { Module } from "@nestjs/common";
import { IncomingWebhooksPublicController } from "./incoming-webhooks-public.controller";
import { IncomingWebhooksController } from "./incoming-webhooks.controller";
import { IncomingWebhooksService } from "./incoming-webhooks.service";

@Module({
  controllers: [IncomingWebhooksController, IncomingWebhooksPublicController],
  providers: [IncomingWebhooksService],
  exports: [IncomingWebhooksService],
})
export class IncomingWebhooksModule {}
