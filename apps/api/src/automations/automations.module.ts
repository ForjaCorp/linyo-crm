import { Module } from "@nestjs/common";
import { AutomationEventQueue } from "./automation-event.queue";
import { AutomationsController } from "./automations.controller";
import { AutomationsService } from "./automations.service";

@Module({
  controllers: [AutomationsController],
  providers: [AutomationEventQueue, AutomationsService],
  exports: [AutomationEventQueue, AutomationsService],
})
export class AutomationsModule {}
