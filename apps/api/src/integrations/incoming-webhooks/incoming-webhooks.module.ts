import { Module } from "@nestjs/common";
import { IncomingWebhookEventsQueueService } from "./incoming-webhook-events.queue";
import { IncomingWebhooksPublicController } from "./incoming-webhooks-public.controller";
import { IncomingWebhooksController } from "./incoming-webhooks.controller";
import { IncomingWebhooksService } from "./incoming-webhooks.service";

@Module({
  controllers: [IncomingWebhooksController, IncomingWebhooksPublicController],
  providers: [IncomingWebhooksService, IncomingWebhookEventsQueueService],
  exports: [IncomingWebhooksService, IncomingWebhookEventsQueueService],
})
export class IncomingWebhooksModule {}
