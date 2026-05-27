import { EvolutionWhatsAppProvider, WHATSAPP_PROVIDER } from "@linyo/whatsapp-provider";
import { Module } from "@nestjs/common";
import { WhatsappOutboundProcessorService } from "./whatsapp-outbound.processor";
import { WorkerService } from "./worker.service";

@Module({
  imports: [],
  providers: [
    WorkerService,
    WhatsappOutboundProcessorService,
    {
      provide: WHATSAPP_PROVIDER,
      useClass: EvolutionWhatsAppProvider,
    },
  ],
})
export class WorkerModule {}
