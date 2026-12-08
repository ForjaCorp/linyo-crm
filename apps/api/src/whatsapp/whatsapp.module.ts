import { EvolutionWhatsAppProvider, WHATSAPP_PROVIDER } from "@linyo/whatsapp-provider";
import { Module } from "@nestjs/common";
import { AutomationsModule } from "../automations/automations.module";
import { ContactsModule } from "../contacts/contacts.module";
import { ConversationsModule } from "../conversations/conversations.module";
import { DealsModule } from "../deals/deals.module";
import { LeadEventsModule } from "../lead-events/lead-events.module";
import { MessagesModule } from "../messages/messages.module";
import { TimelineModule } from "../timeline/timeline.module";
import { WorkspacesModule } from "../workspaces/workspaces.module";
import { WebhooksController } from "./webhooks.controller";
import { WebhooksService } from "./webhooks.service";
import { WhatsappAccountsController } from "./whatsapp-accounts.controller";
import { WhatsappAccountsService } from "./whatsapp-accounts.service";

@Module({
  imports: [
    AutomationsModule,
    ContactsModule,
    ConversationsModule,
    MessagesModule,
    LeadEventsModule,
    DealsModule,
    TimelineModule,
    WorkspacesModule,
  ],
  controllers: [WhatsappAccountsController, WebhooksController],
  providers: [
    WhatsappAccountsService,
    WebhooksService,
    {
      provide: WHATSAPP_PROVIDER,
      useClass: EvolutionWhatsAppProvider,
    },
  ],
  exports: [WHATSAPP_PROVIDER, WhatsappAccountsService],
})
export class WhatsappModule {}
