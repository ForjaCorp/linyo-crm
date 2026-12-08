import { Module } from "@nestjs/common";
import { AutomationsModule } from "../automations/automations.module";
import { ContactsController } from "./contacts.controller";
import { ContactsService } from "./contacts.service";

@Module({
  controllers: [ContactsController],
  imports: [AutomationsModule],
  providers: [ContactsService],
  exports: [ContactsService],
})
export class ContactsModule {}
