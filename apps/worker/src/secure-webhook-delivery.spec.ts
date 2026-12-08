import { describe, expect, it, vi } from "vitest";
import { isPublicAddress, postWebhookSecurely, webhookRetryDelay } from "./secure-webhook-delivery";

describe("outgoing webhook network policy", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "8.8.8.8",
    "1.1.1.1",
  ])("classifies IPv4 address %s", (address) => {
    expect(isPublicAddress(address)).toBe(
      ![
        "127.0.0.1",
        "10.0.0.1",
        "172.16.0.1",
        "192.168.1.1",
        "169.254.169.254",
        "100.64.0.1",
      ].includes(address),
    );
  });

  it.each([
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "2001:db8::1",
    "2001:0::1",
    "2002:0808:0808::1",
    "2606:4700:4700::1111",
  ])("classifies IPv6 address %s", (address) =>
    expect(isPublicAddress(address)).toBe(address === "2606:4700:4700::1111"),
  );

  it("rejects HTTP and local targets before making a request", async () => {
    await expect(postWebhookSecurely("http://example.com/hook", {}, "secret")).rejects.toThrow(
      "somente HTTPS",
    );
    await expect(postWebhookSecurely("https://localhost/hook", {}, "secret")).rejects.toThrow(
      "local bloqueado",
    );
  });

  it("uses the documented retry delays", () => {
    expect([1, 2, 3, 4].map(webhookRetryDelay)).toEqual([60_000, 300_000, 1_800_000, 1_800_000]);
  });
});
