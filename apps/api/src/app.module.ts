import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { AutomationsModule } from "./automations/automations.module";
import { ContactsModule } from "./contacts/contacts.module";
import { ConversationsModule } from "./conversations/conversations.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { DealsModule } from "./deals/deals.module";
import { ImportsModule } from "./imports/imports.module";
import { IntegrationsModule } from "./integrations/integrations.module";
import { LeadEventsModule } from "./lead-events/lead-events.module";
import { LeadsModule } from "./leads/leads.module";
import { LostReasonsModule } from "./lost-reasons/lost-reasons.module";
import { MessagesModule } from "./messages/messages.module";
import { PipelinesModule } from "./pipelines/pipelines.module";
import { SearchModule } from "./search/search.module";
import { TasksNotesModule } from "./tasks-notes/tasks-notes.module";
import { TimelineModule } from "./timeline/timeline.module";
import { WhatsappModule } from "./whatsapp/whatsapp.module";
import { WorkspacesModule } from "./workspaces/workspaces.module";

@Module({
  imports: [
    AuthModule,
    AutomationsModule,
    WorkspacesModule,
    ContactsModule,
    LeadEventsModule,
    TimelineModule,
    TasksNotesModule,
    DealsModule,
    DashboardModule,
    LeadsModule,
    PipelinesModule,
    LostReasonsModule,
    ConversationsModule,
    MessagesModule,
    SearchModule,
    IntegrationsModule,
    ImportsModule,
    WhatsappModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
