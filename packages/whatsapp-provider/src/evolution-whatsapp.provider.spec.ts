import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EvolutionWhatsAppProvider } from "./evolution-whatsapp.provider";

describe("EvolutionWhatsAppProvider", () => {
  let provider: EvolutionWhatsAppProvider;

  beforeEach(() => {
    process.env.EVOLUTION_API_URL = "http://localhost:8080";
    process.env.EVOLUTION_API_KEY = "test-api-key";

    provider = new EvolutionWhatsAppProvider();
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
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ instance: { state: "open" } }),
      } as Response);

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("CONNECTED");
    });

    it("should return ERROR on network failure", async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error("Network error"));

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("ERROR");
    });
  });

  describe("createOrConnectInstance", () => {
    it("should create instance and return status", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          instance: { instanceName: "test-instance", status: "connecting" },
        }),
      } as Response);

      const result = await provider.createOrConnectInstance("test-instance");
      expect(result.instanceId).toBe("test-instance");
      expect(result.status).toBe("CONNECTING");
    });
  });

  describe("getQRCode", () => {
    it("should return base64 qr code", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ base64: "data:image/png;base64,abc" }),
      } as Response);

      const result = await provider.getQRCode("test-instance");
      expect(result).toBeDefined();
      expect(result.qrCode).toBe("data:image/png;base64,abc");
      expect(result.pairingCode).toBeNull();
    });
  });

  describe("sendTextMessage", () => {
    it("should send text and return messageId and rawPayload", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ key: { id: "msg-123" }, status: "PENDING" }),
      } as Response);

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
