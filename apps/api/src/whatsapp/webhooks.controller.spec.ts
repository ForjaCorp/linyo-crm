import { ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";

import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WebhooksController } from "./webhooks.controller";
import { WebhooksService } from "./webhooks.service";

describe("WebhooksController", () => {
  let controller: WebhooksController;
  let serviceMock: {
    handleInboundMessage: ReturnType<typeof vi.fn>;
    handleConnectionUpdate: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    serviceMock = {
      handleInboundMessage: vi.fn(),
      handleConnectionUpdate: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [WebhooksController],
      providers: [{ provide: WebhooksService, useValue: serviceMock }],
    }).compile();

    controller = module.get<WebhooksController>(WebhooksController);
    vi.clearAllMocks();

    // biome-ignore lint/performance/noDelete: process.env properties must be deleted, setting to undefined coerces to string "undefined"
    delete process.env.EVOLUTION_WEBHOOK_SECRET;
    process.env.EVOLUTION_WEBHOOK_SECRET = "secret123";
  });

  it("should process valid payload and return success", async () => {
    const payload = {
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Hello" },
        key: { remoteJid: "5511999999999@s.whatsapp.net", id: "msg-1" },
      },
    };

    const req = { headers: { apikey: "secret123" } } as unknown as Request;

    const result = await controller.handleWebhook(req, payload);

    expect(result).toEqual({ success: true });
    expect(serviceMock.handleInboundMessage).toHaveBeenCalled();
  });

  it("should route connection update payloads to the connection handler", async () => {
    const payload = {
      event: "connection.update",
      instance: "inst-1",
      data: {
        instance: "inst-1",
        state: "open",
      },
    };

    const req = { headers: { apikey: "secret123" } } as unknown as Request;

    const result = await controller.handleWebhook(req, payload);

    expect(result).toEqual({ success: true });
    expect(serviceMock.handleConnectionUpdate).toHaveBeenCalled();
    expect(serviceMock.handleInboundMessage).not.toHaveBeenCalled();
  });

  it("should ignore unsupported events and still return success", async () => {
    const payload = {
      event: "presence.update",
      instance: "inst-1",
      data: {},
    };

    const req = { headers: { apikey: "secret123" } } as unknown as Request;

    const result = await controller.handleWebhook(req, payload);

    expect(result).toEqual({ success: true });
    expect(serviceMock.handleInboundMessage).not.toHaveBeenCalled();
    expect(serviceMock.handleConnectionUpdate).not.toHaveBeenCalled();
  });

  it("should enforce webhook secret if configured", async () => {
    process.env.EVOLUTION_WEBHOOK_SECRET = "secret123";

    const payload = {
      event: "messages.upsert",
      instance: "inst-1",
    };

    const reqNoAuth = { headers: {} } as unknown as Request;
    await expect(controller.handleWebhook(reqNoAuth, payload)).rejects.toThrow(
      UnauthorizedException,
    );

    const reqAuth = { headers: { "x-webhook-secret": "secret123" } } as unknown as Request;
    // Missing required fields throws BadRequest in parser now, but we just want to ensure it passes auth
    // Wait, the parser will throw BadRequest because `data` is missing.
    // Let's pass a valid payload.
    const validPayload = {
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Hello" },
        key: { remoteJid: "5511999999999@s.whatsapp.net", id: "msg-1" },
      },
    };
    const result = await controller.handleWebhook(reqAuth, validPayload);
    expect(result).toEqual({ success: true });
  });

  it("should fail closed when the webhook secret is not configured", async () => {
    // biome-ignore lint/performance/noDelete: process.env properties must be deleted to simulate missing configuration
    delete process.env.EVOLUTION_WEBHOOK_SECRET;
    const payload = {
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Hello" },
        key: { remoteJid: "5511999999999@s.whatsapp.net", id: "msg-1" },
      },
    };

    await expect(
      controller.handleWebhook({ headers: {} } as unknown as Request, payload),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(serviceMock.handleInboundMessage).not.toHaveBeenCalled();
  });

  it("should not process if payload is missing key fields, but should return success handled by parser (ignore group chat)", async () => {
    const payload = {
      event: "messages.upsert",
      instance: "inst-1",
      data: {
        message: { conversation: "Hello" },
        key: { remoteJid: "123456789@g.us", id: "msg-1" },
      },
    };

    const req = { headers: { apikey: "secret123" } } as unknown as Request;
    const result = await controller.handleWebhook(req, payload);

    expect(result).toEqual({ success: true });
    expect(serviceMock.handleInboundMessage).not.toHaveBeenCalled();
  });
});
