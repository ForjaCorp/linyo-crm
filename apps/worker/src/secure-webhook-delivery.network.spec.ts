import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ request: vi.fn(), lookup: vi.fn() }));
vi.mock("node:https", () => ({ request: mocks.request }));
vi.mock("node:dns/promises", () => ({ lookup: mocks.lookup }));

import { postWebhookSecurely } from "./secure-webhook-delivery";

function setResponse(statusCode: number, location?: string) {
  mocks.request.mockImplementation((_url, _options, callback) => {
    const req = new EventEmitter() as EventEmitter & {
      write: ReturnType<typeof vi.fn>;
      end: () => void;
      destroy: (error: Error) => void;
    };
    req.write = vi.fn();
    req.destroy = (error) => req.emit("error", error);
    req.end = () => {
      const response = new EventEmitter() as EventEmitter & {
        statusCode: number;
        headers: Record<string, string>;
      };
      response.statusCode = statusCode;
      response.headers = location ? { location } : {};
      callback(response);
      queueMicrotask(() => response.emit("end"));
    };
    return req;
  });
}

describe("outgoing webhook DNS and redirect validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks a public hostname if any DNS answer is private", async () => {
    mocks.lookup.mockResolvedValue([
      { address: "8.8.8.8", family: 4 },
      { address: "10.0.0.4", family: 4 },
    ]);
    await expect(postWebhookSecurely("https://hook.example.org", {}, "secret")).rejects.toThrow(
      "política de rede",
    );
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("validates a redirect target before connecting to it", async () => {
    mocks.lookup.mockResolvedValue([{ address: "8.8.8.8", family: 4 }]);
    setResponse(302, "https://127.0.0.1/private");
    await expect(
      postWebhookSecurely("https://hook.example.org", { event: "deal.won" }, "secret"),
    ).rejects.toThrow("política de rede");
    expect(mocks.request).toHaveBeenCalledTimes(1);
  });
});
