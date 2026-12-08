import { OutgoingWebhookStatus } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";

export const OUTGOING_WEBHOOK_EVENTS = [
  "contact.created",
  "contact.updated",
  "lead_event.created",
  "deal.created",
  "deal.stage_changed",
  "deal.won",
  "deal.lost",
  "conversation.created",
  "message.received",
  "message.sent",
  "task.created",
  "task.completed",
  "automation.webhook_called",
] as const;

export class CreateOutgoingWebhookDto {
  name!: string;
  url!: string;
  events!: string[];
}

export class UpdateOutgoingWebhookDto {
  name?: string;
  url?: string;
  events?: string[];
  status?: OutgoingWebhookStatus;
}

export function validateOutgoingWebhookInput(
  input: CreateOutgoingWebhookDto | UpdateOutgoingWebhookDto,
) {
  if (
    input.name !== undefined &&
    (typeof input.name !== "string" || !input.name.trim() || input.name.length > 100)
  )
    throw new BadRequestException("Informe um nome de até 100 caracteres.");
  if (input.url !== undefined) {
    let url: URL;
    try {
      url = new URL(input.url);
    } catch {
      throw new BadRequestException("Informe uma URL HTTPS válida.");
    }
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443")
    )
      throw new BadRequestException(
        "O destino deve usar HTTPS na porta padrão, sem credenciais na URL.",
      );
  }
  if (
    input.events !== undefined &&
    (!Array.isArray(input.events) ||
      input.events.length === 0 ||
      input.events.some(
        (event) =>
          !OUTGOING_WEBHOOK_EVENTS.includes(event as (typeof OUTGOING_WEBHOOK_EVENTS)[number]),
      ))
  )
    throw new BadRequestException("Selecione ao menos um evento válido.");
  if (
    "status" in input &&
    input.status !== undefined &&
    !Object.values(OutgoingWebhookStatus).includes(input.status)
  )
    throw new BadRequestException("Status de webhook inválido.");
}
