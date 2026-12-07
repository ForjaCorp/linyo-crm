import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { parseEvolutionPayload } from "./dto/evolution-webhook.dto";
import { WebhooksService } from "./webhooks.service";

@Controller("v1/webhooks/evolution")
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly webhooksService: WebhooksService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handleWebhook(@Req() req: Request, @Body() payload: unknown) {
    const secret = process.env.EVOLUTION_WEBHOOK_SECRET;

    if (!secret) {
      throw new ServiceUnavailableException("Evolution webhook authentication is not configured");
    }

    const authHeader =
      req.headers["x-webhook-secret"] || req.headers.authorization || req.headers.apikey;
    if (authHeader !== secret && authHeader !== `Bearer ${secret}`) {
      throw new UnauthorizedException("Invalid webhook secret");
    }

    const parsed = parseEvolutionPayload(payload);

    if (parsed) {
      if (parsed.event === "messages.upsert") {
        await this.webhooksService.handleInboundMessage(parsed);
      } else if (parsed.event === "connection.update") {
        await this.webhooksService.handleConnectionUpdate(parsed);
      }
    }

    return { success: true };
  }
}
