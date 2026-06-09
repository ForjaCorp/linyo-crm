import { EvolutionWhatsAppProvider, WHATSAPP_PROVIDER } from "@linyo/whatsapp-provider";
import { Module } from "@nestjs/common";
import { IncomingWebhookEventsProcessorService } from "./incoming-webhook-events.processor";
import { WhatsappOutboundProcessorService } from "./whatsapp-outbound.processor";
import { WorkerService } from "./worker.service";

@Module({
  imports: [],
  providers: [
    WorkerService,
    WhatsappOutboundProcessorService,
    IncomingWebhookEventsProcessorService,
    {
      provide: WHATSAPP_PROVIDER,
      useClass: EvolutionWhatsAppProvider,
    },
  ],
})
export class WorkerModule {}
