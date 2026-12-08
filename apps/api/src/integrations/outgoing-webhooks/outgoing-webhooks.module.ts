import { Module } from "@nestjs/common";
import { OutgoingWebhooksController } from "./outgoing-webhooks.controller";
import { OutgoingWebhooksService } from "./outgoing-webhooks.service";

@Module({
  controllers: [OutgoingWebhooksController],
  providers: [OutgoingWebhooksService],
  exports: [OutgoingWebhooksService],
})
export class OutgoingWebhooksModule {}
