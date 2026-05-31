import { Module, forwardRef } from "@nestjs/common";
import { DealsModule } from "../deals/deals.module";
import { LeadEventsModule } from "../lead-events/lead-events.module";
import { MessagesModule } from "../messages/messages.module";
import { TimelineModule } from "../timeline/timeline.module";
import { WorkspacesModule } from "../workspaces/workspaces.module";
import { ConversationsController } from "./conversations.controller";
import { ConversationsService } from "./conversations.service";

@Module({
  imports: [
    DealsModule,
    LeadEventsModule,
    TimelineModule,
    WorkspacesModule,
    forwardRef(() => MessagesModule),
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
