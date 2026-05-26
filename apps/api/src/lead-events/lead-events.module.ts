import { Module } from "@nestjs/common";
import { LeadEventsService } from "./lead-events.service";

@Module({
  providers: [LeadEventsService],
  exports: [LeadEventsService],
})
export class LeadEventsModule {}
