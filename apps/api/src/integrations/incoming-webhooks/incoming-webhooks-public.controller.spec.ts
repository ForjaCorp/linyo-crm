import { IncomingWebhookEventStatus } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import type { Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IncomingWebhooksPublicController } from "./incoming-webhooks-public.controller";
import { IncomingWebhooksService } from "./incoming-webhooks.service";

describe("IncomingWebhooksPublicController", () => {
  let controller: IncomingWebhooksPublicController;
  let service: IncomingWebhooksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IncomingWebhooksPublicController],
      providers: [
        {
          provide: IncomingWebhooksService,
          useValue: {
            receiveWebhook: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<IncomingWebhooksPublicController>(IncomingWebhooksPublicController);
    service = module.get<IncomingWebhooksService>(IncomingWebhooksService);
    vi.clearAllMocks();
  });

  const mockResponse = () => {
    const res = {} as unknown as Response;
    res.status = vi.fn().mockReturnValue(res);
    return res;
  };

  it("should accept valid JSON objects, including empty object {}", async () => {
    const res = mockResponse();
    vi.mocked(service.receiveWebhook).mockResolvedValueOnce({
      accepted: true,
      eventId: "ev-1",
      status: IncomingWebhookEventStatus.RECEIVED,
    });

    const result = await controller.receive(
      "test-token",
      {}, // Empty object is valid
      { "content-type": "application/json" },
      res,
    );

    expect(service.receiveWebhook).toHaveBeenCalledWith(
      "test-token",
      {},
      { "content-type": "application/json" },
    );
    expect(res.status).toHaveBeenCalledWith(202);
    expect(result).toEqual({
      accepted: true,
      eventId: "ev-1",
      status: "RECEIVED",
    });
  });

  it("should throw BadRequestException (400) if payload is primitive, null or array", async () => {
    const res = mockResponse();

    // 1. Primitive string
    await expect(controller.receive("test-token", "some-string", {}, res)).rejects.toThrow(
      BadRequestException,
    );

    // 2. Null
    await expect(controller.receive("test-token", null, {}, res)).rejects.toThrow(
      BadRequestException,
    );

    // 3. Array
    await expect(controller.receive("test-token", [1, 2, 3], {}, res)).rejects.toThrow(
      BadRequestException,
    );

    expect(service.receiveWebhook).not.toHaveBeenCalled();
  });

  it("should return 200 OK and duplicate payload if service reports DUPLICATE", async () => {
    const res = mockResponse();
    vi.mocked(service.receiveWebhook).mockResolvedValueOnce({
      duplicate: true,
      eventId: "ev-dup",
      status: IncomingWebhookEventStatus.DUPLICATE,
    });

    const result = await controller.receive("test-token", { eventId: "dup-1" }, {}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(result).toEqual({
      duplicate: true,
      eventId: "ev-dup",
      status: "DUPLICATE",
    });
  });
});
