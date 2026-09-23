import { describe, expect, it } from "vitest";
import { isWhatsAppConnected } from "./whatsapp-status";

describe("isWhatsAppConnected", () => {
  it("recognizes a connected account in the accounts API response", () => {
    expect(isWhatsAppConnected([{ id: "account-1", status: "CONNECTED" }])).toBe(true);
  });

  it("recognizes a connected account even when it is not the first account", () => {
    expect(
      isWhatsAppConnected([
        { id: "account-1", status: "DISCONNECTED" },
        { id: "account-2", status: "CONNECTED" },
      ]),
    ).toBe(true);
  });

  it("supports the items envelope used by other account consumers", () => {
    expect(isWhatsAppConnected({ items: [{ id: "account-1", status: "CONNECTED" }] })).toBe(true);
  });

  it("supports a single account response", () => {
    expect(isWhatsAppConnected({ id: "account-1", status: "CONNECTED" })).toBe(true);
  });

  it("recognizes a connected status value", () => {
    expect(isWhatsAppConnected("CONNECTED")).toBe(true);
  });

  it("returns false when no connected account exists", () => {
    expect(isWhatsAppConnected([{ id: "account-1", status: "DISCONNECTED" }])).toBe(false);
  });
});
