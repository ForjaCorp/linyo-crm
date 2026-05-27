import { InternalServerErrorException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EvolutionWhatsAppProvider } from "./evolution-whatsapp.provider";

describe("EvolutionWhatsAppProvider", () => {
  let provider: EvolutionWhatsAppProvider;

  beforeEach(async () => {
    process.env.EVOLUTION_API_URL = "http://localhost:8080";
    process.env.EVOLUTION_API_KEY = "test-api-key";

    const module: TestingModule = await Test.createTestingModule({
      providers: [EvolutionWhatsAppProvider],
    }).compile();

    provider = module.get<EvolutionWhatsAppProvider>(EvolutionWhatsAppProvider);

    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // biome-ignore lint/performance/noDelete: test cleanup
    delete process.env.EVOLUTION_API_URL;
    // biome-ignore lint/performance/noDelete: test cleanup
    delete process.env.EVOLUTION_API_KEY;
  });

  describe("getConnectionStatus", () => {
    it('should map "open" to CONNECTED', async () => {
      (global.fetch as Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ instance: { state: "open" } }),
      });

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("CONNECTED");
    });

    it("should return ERROR on network failure", async () => {
      (global.fetch as Mock).mockRejectedValueOnce(new Error("Network error"));

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("ERROR");
    });
  });

  describe("createOrConnectInstance", () => {
    it("should create instance and return status", async () => {
      (global.fetch as Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          instance: { instanceName: "test-instance", status: "connecting" },
        }),
      });

      const result = await provider.createOrConnectInstance("test-instance");
      expect(result.instanceId).toBe("test-instance");
      expect(result.status).toBe("CONNECTING");
    });

    it("should throw exception on API error", async () => {
      (global.fetch as Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => "Bad Request",
      });

      await expect(provider.createOrConnectInstance("test-instance")).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe("getQRCode", () => {
    it("should return base64 qr code", async () => {
      (global.fetch as Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ base64: "data:image/png;base64,abc" }),
      });

      const result = await provider.getQRCode("test-instance");
      expect(result.base64).toBe("data:image/png;base64,abc");
    });
  });

  describe("sendTextMessage", () => {
    it("should send text and return messageId and rawPayload", async () => {
      (global.fetch as Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ key: { id: "msg-123" }, status: "PENDING" }),
      });

      const result = await provider.sendTextMessage({
        instanceId: "test-instance",
        to: "5511999999999",
        text: "Hello!",
      });

      expect(result.providerMessageId).toBe("msg-123");
      expect(result.rawPayload).toEqual({
        key: { id: "msg-123" },
        status: "PENDING",
      });
    });
  });
});
