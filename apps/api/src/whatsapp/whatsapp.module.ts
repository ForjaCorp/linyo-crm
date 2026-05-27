import { Module } from "@nestjs/common";
import { ContactsModule } from "../contacts/contacts.module";
import { EvolutionWhatsAppProvider } from "./providers/evolution-whatsapp.provider";
import { WHATSAPP_PROVIDER } from "./providers/whatsapp-provider.interface";
import { WebhooksController } from "./webhooks.controller";
import { WebhooksService } from "./webhooks.service";
import { WhatsappAccountsController } from "./whatsapp-accounts.controller";
import { WhatsappAccountsService } from "./whatsapp-accounts.service";

@Module({
  imports: [ContactsModule],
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
