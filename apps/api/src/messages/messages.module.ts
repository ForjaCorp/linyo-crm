import { Module } from "@nestjs/common";
import { ConversationsModule } from "../conversations/conversations.module";
import { MessagesController } from "./messages.controller";
import { MessagesService } from "./messages.service";
import { WhatsappOutboundQueueService } from "./whatsapp-outbound.queue";

@Module({
  imports: [ConversationsModule],
  controllers: [MessagesController],
  providers: [MessagesService, WhatsappOutboundQueueService],
  exports: [MessagesService],
})
export class MessagesModule {}
