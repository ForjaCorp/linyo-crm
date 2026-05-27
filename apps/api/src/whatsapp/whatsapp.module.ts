import { Module } from "@nestjs/common";
import { EvolutionWhatsAppProvider } from "./providers/evolution-whatsapp.provider";
import { WHATSAPP_PROVIDER } from "./providers/whatsapp-provider.interface";
import { WhatsappAccountsController } from "./whatsapp-accounts.controller";
import { WhatsappAccountsService } from "./whatsapp-accounts.service";

@Module({
  controllers: [WhatsappAccountsController],
  providers: [
    WhatsappAccountsService,
    {
      provide: WHATSAPP_PROVIDER,
      useClass: EvolutionWhatsAppProvider,
    },
  ],
  exports: [WHATSAPP_PROVIDER, WhatsappAccountsService],
})
export class WhatsappModule {}
