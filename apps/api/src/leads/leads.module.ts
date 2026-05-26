import { Module } from "@nestjs/common";
import { ContactsModule } from "../contacts/contacts.module";
import { DealsModule } from "../deals/deals.module";
import { LeadEventsModule } from "../lead-events/lead-events.module";
import { TimelineModule } from "../timeline/timeline.module";
import { WorkspacesModule } from "../workspaces/workspaces.module";
import { LeadsController } from "./leads.controller";
import { LeadsService } from "./leads.service";

@Module({
  imports: [ContactsModule, LeadEventsModule, DealsModule, TimelineModule, WorkspacesModule],
  controllers: [LeadsController],
  providers: [LeadsService],
  exports: [LeadsService],
})
export class LeadsModule {}
