import { decryptWebhookSecret, encryptWebhookSecret } from "@linyo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("webhook secret encryption", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("encrypts and decrypts with the shared API/worker key", () => {
    vi.stubEnv("WEBHOOK_SIGNING_SECRET", "test-key-with-more-than-thirty-two-bytes");
    const secret = "a generated webhook signing secret";
    const encrypted = encryptWebhookSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptWebhookSecret(encrypted)).toBe(secret);
  });

  it("rejects missing keys and tampered ciphertext", () => {
    vi.stubEnv("WEBHOOK_SIGNING_SECRET", "short");
    expect(() => encryptWebhookSecret("secret")).toThrow("at least 32 bytes");
    vi.stubEnv("WEBHOOK_SIGNING_SECRET", "test-key-with-more-than-thirty-two-bytes");
    const encrypted = encryptWebhookSecret("secret");
    expect(() => decryptWebhookSecret(`${encrypted.slice(0, -2)}00`)).toThrow();
  });
});
