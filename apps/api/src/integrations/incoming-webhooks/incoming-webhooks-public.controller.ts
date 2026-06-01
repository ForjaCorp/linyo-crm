import type { IncomingHttpHeaders } from "node:http";
import { BadRequestException, Body, Controller, Headers, Param, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import { IncomingWebhooksService } from "./incoming-webhooks.service";

@Controller("v1/webhooks/incoming")
export class IncomingWebhooksPublicController {
  constructor(private readonly service: IncomingWebhooksService) {}

  @Post(":token")
  async receive(
    @Param("token") token: string,
    @Body() payload: unknown,
    @Headers() headers: IncomingHttpHeaders,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{
    accepted?: boolean;
    duplicate?: boolean;
    eventId: string;
    status: string;
  }> {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new BadRequestException("Payload deve ser um objeto JSON válido");
    }

    const result = await this.service.receiveWebhook(
      token,
      payload as Record<string, unknown>,
      headers,
    );

    if (result.duplicate) {
      res.status(200);
      return {
        duplicate: true,
        eventId: result.eventId,
        status: result.status,
      };
    }

    res.status(202);
    return {
      accepted: true,
      eventId: result.eventId,
      status: result.status,
    };
  }
}
