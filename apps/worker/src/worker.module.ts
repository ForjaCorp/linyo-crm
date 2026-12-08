import { EvolutionWhatsAppProvider, WHATSAPP_PROVIDER } from "@linyo/whatsapp-provider";
import { Module } from "@nestjs/common";
import { ImportsProcessor } from "./imports.processor";
import { IncomingWebhookEventsProcessorService } from "./incoming-webhook-events.processor";
import { OutgoingWebhooksProcessor } from "./outgoing-webhooks.processor";
import { WhatsappOutboundProcessorService } from "./whatsapp-outbound.processor";
import { WhatsappStatusReconciliationService } from "./whatsapp-status-reconciliation.service";
import { WorkerService } from "./worker.service";

@Module({
  imports: [],
  providers: [
    WorkerService,
    WhatsappOutboundProcessorService,
    IncomingWebhookEventsProcessorService,
    OutgoingWebhooksProcessor,
    ImportsProcessor,
    WhatsappStatusReconciliationService,
    {
      provide: WHATSAPP_PROVIDER,
      useClass: EvolutionWhatsAppProvider,
    },
  ],
})
export class WorkerModule {}
