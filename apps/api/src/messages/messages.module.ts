import { Module, forwardRef } from "@nestjs/common";
import { ConversationsModule } from "../conversations/conversations.module";
import { MessagesController } from "./messages.controller";
import { MessagesService } from "./messages.service";
import { WhatsappOutboundQueueService } from "./whatsapp-outbound.queue";

@Module({
  imports: [forwardRef(() => ConversationsModule)],
  controllers: [MessagesController],
  providers: [MessagesService, WhatsappOutboundQueueService],
  exports: [MessagesService, WhatsappOutboundQueueService],
})
export class MessagesModule {}
