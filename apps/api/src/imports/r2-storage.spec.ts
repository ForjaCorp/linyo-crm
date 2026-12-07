import { R2Storage } from "@linyo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("R2Storage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("signs object requests and keeps object paths encoded", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const storage = new R2Storage({
      R2_ENDPOINT: "https://account.r2.cloudflarestorage.com",
      R2_ACCESS_KEY_ID: "key-id",
      R2_SECRET_ACCESS_KEY: "secret",
      R2_BUCKET_NAME: "private-imports",
    } as NodeJS.ProcessEnv);
    await storage.put(
      "workspaces/ws/imports/id/file name.csv",
      Buffer.from("phone\n82999999999"),
      "text/csv",
    );
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.href).toContain("/private-imports/workspaces/ws/imports/id/file%20name.csv");
    expect(options.method).toBe("PUT");
    expect(new Headers(options.headers).get("authorization")).toContain(
      "AWS4-HMAC-SHA256 Credential=key-id/",
    );
  });

  it("fails closed when R2 credentials are not configured", () => {
    expect(() => new R2Storage({} as NodeJS.ProcessEnv)).toThrow(
      "Armazenamento de importações indisponível.",
    );
  });
});
