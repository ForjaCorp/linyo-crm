import { Module } from "@nestjs/common";
import { EvolutionWhatsAppProvider } from "./providers/evolution-whatsapp.provider";
import { WHATSAPP_PROVIDER } from "./providers/whatsapp-provider.interface";

@Module({
  providers: [
    {
      provide: WHATSAPP_PROVIDER,
      useClass: EvolutionWhatsAppProvider,
    },
  ],
  exports: [WHATSAPP_PROVIDER],
})
export class WhatsappModule {}
