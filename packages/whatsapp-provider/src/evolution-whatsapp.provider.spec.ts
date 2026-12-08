import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EvolutionWhatsAppProvider } from "./evolution-whatsapp.provider";

describe("EvolutionWhatsAppProvider", () => {
  let provider: EvolutionWhatsAppProvider;

  beforeEach(() => {
    process.env.EVOLUTION_API_URL = "http://localhost:8080";
    process.env.EVOLUTION_API_KEY = "test-api-key";
    process.env.EVOLUTION_WEBHOOK_URL = "http://localhost:4000/v1/webhooks/evolution";

    provider = new EvolutionWhatsAppProvider();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // biome-ignore lint/performance/noDelete: test cleanup
    delete process.env.EVOLUTION_API_URL;
    // biome-ignore lint/performance/noDelete: test cleanup
    delete process.env.EVOLUTION_API_KEY;
    // biome-ignore lint/performance/noDelete: test cleanup
    delete process.env.EVOLUTION_WEBHOOK_URL;
  });

  describe("getConnectionStatus", () => {
    it('should map "open" to CONNECTED', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => [{ name: "test-instance", connectionStatus: "open" }],
      } as Response);

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("CONNECTED");
    });

    it("should fall back to connectionState when fetchInstances has stale disconnect metadata", async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [
            {
              name: "test-instance",
              connectionStatus: "open",
              disconnectionAt: "2026-05-28T14:47:06.197Z",
              disconnectionReasonCode: 401,
            },
          ],
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ instance: { state: "close" } }),
        } as Response);

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("DISCONNECTED");
    });

    it("should fall back to connectionState when fetchInstances does not contain the instance", async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [],
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ instance: { state: "connecting" } }),
        } as Response);

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("CONNECTING");
    });

    it("should return ERROR on network failure", async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error("Network error"));

      const result = await provider.getConnectionStatus("test-instance");
      expect(result.status).toBe("ERROR");
    });
  });

  describe("createOrConnectInstance", () => {
    it("should create instance, configure webhook and return status", async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            instance: { instanceName: "test-instance", status: "connecting" },
          }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: async () => ({
            id: "webhook-1",
            enabled: true,
          }),
        } as Response);

      const result = await provider.createOrConnectInstance("test-instance");

      expect(result.instanceId).toBe("test-instance");
      expect(result.status).toBe("CONNECTING");
      expect(global.fetch).toHaveBeenNthCalledWith(
        1,
        "http://localhost:8080/instance/create",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            instanceName: "test-instance",
            token: "test-instance",
            qrcode: true,
            integration: "WHATSAPP-BAILEYS",
          }),
        }),
      );
      expect(global.fetch).toHaveBeenNthCalledWith(
        2,
        "http://localhost:8080/webhook/set/test-instance",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            webhook: {
              enabled: true,
              url: "http://localhost:4000/v1/webhooks/evolution",
              webhookByEvents: false,
              webhookBase64: false,
              events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
            },
          }),
        }),
      );
    });

    it("should not configure webhook when EVOLUTION_WEBHOOK_URL is missing", async () => {
      process.env.EVOLUTION_WEBHOOK_URL = "";

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          instance: { instanceName: "test-instance", status: "connecting" },
        }),
      } as Response);

      const result = await provider.createOrConnectInstance("test-instance");

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(vi.mocked(global.fetch)).toHaveBeenCalledWith(
        "http://localhost:8080/instance/create",
        expect.objectContaining({
          method: "POST",
        }),
      );
      expect(result.instanceId).toBe("test-instance");
      expect(result.status).toBe("CONNECTING");
    });

    it("should propagate webhook setup failure", async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            instance: { instanceName: "test-instance", status: "connecting" },
          }),
        } as Response)
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          text: async () => JSON.stringify({ message: "Webhook error" }),
        } as Response);

      await expect(provider.createOrConnectInstance("test-instance")).rejects.toThrow(
        'Evolution API error: 500 - {"message":"Webhook error"}',
      );
      expect(global.fetch).toHaveBeenCalledTimes(2);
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

  describe("disconnectInstance", () => {
    it("should call Evolution logout route", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        status: 204,
        text: async () => "",
      } as Response);

      await provider.disconnectInstance("test-instance");

      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:8080/instance/logout/test-instance",
        expect.objectContaining({
          method: "DELETE",
        }),
      );
    });

    it("should ignore 404 when the instance does not exist", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => JSON.stringify({ message: "Instance not found" }),
      } as Response);

      await expect(provider.disconnectInstance("test-instance")).resolves.toBeUndefined();
    });

    it("should ignore 400 when the instance is already not connected", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ message: "The instance is not connected" }),
      } as Response);

      await expect(provider.disconnectInstance("test-instance")).resolves.toBeUndefined();
    });

    it("should ignore connection closed errors when disconnecting already closed instances", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () =>
          JSON.stringify({
            status: 500,
            error: "Internal Server Error",
            response: { message: ["Error: Connection Closed"] },
          }),
      } as Response);

      await expect(provider.disconnectInstance("test-instance")).resolves.toBeUndefined();
    });
  });

  describe("reliability operations", () => {
    it("deletes and recreates the existing Evolution instance when resetting", async () => {
      vi.mocked(global.fetch)
        .mockResolvedValueOnce({ ok: true, status: 204, text: async () => "" } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ instance: { instanceName: "test-instance", status: "connecting" } }),
        } as Response)
        .mockResolvedValueOnce({ ok: true, status: 204, text: async () => "" } as Response);
      await expect(provider.resetInstance("test-instance")).resolves.toMatchObject({
        instanceId: "test-instance",
        status: "CONNECTING",
      });
      expect(global.fetch).toHaveBeenNthCalledWith(
        1,
        "http://localhost:8080/instance/delete/test-instance",
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    it("extracts recent message records from Evolution response", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ messages: { records: [{ key: { id: "m1" } }] } }),
      } as Response);
      await expect(provider.getRecentMessages("test-instance", 100)).resolves.toEqual([
        { key: { id: "m1" } },
      ]);
      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:8080/chat/findMessages/test-instance",
        expect.objectContaining({ method: "POST" }),
      );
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

    it("passes an LID JID through to Evolution unchanged", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ key: { id: "msg-lid" } }),
      } as Response);

      await provider.sendTextMessage({
        instanceId: "test-instance",
        to: "123456789012345@lid",
        text: "Oi",
      });

      const [, request] = vi.mocked(global.fetch).mock.calls.at(-1) ?? [];
      expect(JSON.parse(String(request?.body))).toEqual({
        number: "123456789012345@lid",
        text: "Oi",
      });
    });
  });
});
