import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { ContactsModule } from "./contacts/contacts.module";
import { DealsModule } from "./deals/deals.module";
import { LeadEventsModule } from "./lead-events/lead-events.module";
import { LeadsModule } from "./leads/leads.module";
import { TimelineModule } from "./timeline/timeline.module";
import { WorkspacesModule } from "./workspaces/workspaces.module";

@Module({
  imports: [
    AuthModule,
    WorkspacesModule,
    ContactsModule,
    LeadEventsModule,
    TimelineModule,
    DealsModule,
    LeadsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
