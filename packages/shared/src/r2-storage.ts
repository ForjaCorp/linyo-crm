import { createHash, createHmac } from "node:crypto";

export class R2Storage {
  private readonly endpoint: URL;
  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly bucket: string;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    const endpoint = env.R2_ENDPOINT;
    const accessKey = env.R2_ACCESS_KEY_ID;
    const secretKey = env.R2_SECRET_ACCESS_KEY;
    const bucket = env.R2_BUCKET_NAME;
    if (!endpoint || !accessKey || !secretKey || !bucket)
      throw new Error("Armazenamento de importações indisponível.");
    this.endpoint = new URL(endpoint);
    this.accessKey = accessKey;
    this.secretKey = secretKey;
    this.bucket = bucket;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.request("PUT", key, body, contentType);
  }

  async get(key: string): Promise<Buffer> {
    const response = await this.request("GET", key);
    return Buffer.from(await response.arrayBuffer());
  }

  async delete(key: string): Promise<void> {
    await this.request("DELETE", key);
  }

  private async request(
    method: string,
    key: string,
    body?: Buffer,
    contentType?: string,
  ): Promise<Response> {
    const safeKey = key.split("/").map(encodeURIComponent).join("/");
    const url = new URL(
      `${this.endpoint.pathname.replace(/\/$/, "")}/${encodeURIComponent(this.bucket)}/${safeKey}`,
      this.endpoint,
    );
    const payloadHash = createHash("sha256")
      .update(body ?? "")
      .digest("hex");
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const date = amzDate.slice(0, 8);
    const headers: Record<string, string> = {
      host: url.host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
    };
    if (contentType) headers["content-type"] = contentType;
    const signedHeaders = Object.keys(headers).sort().join(";");
    const canonicalHeaders = `${Object.keys(headers)
      .sort()
      .map((name) => `${name}:${headers[name].trim()}\n`)
      .join("")}`;
    const canonicalRequest = [
      method,
      url.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");
    const scope = `${date}/auto/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");
    const hmac = (keyBytes: Buffer | string, value: string) =>
      createHmac("sha256", keyBytes).update(value).digest();
    const signingKey = hmac(
      hmac(hmac(hmac(`AWS4${this.secretKey}`, date), "auto"), "s3"),
      "aws4_request",
    );
    const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
    headers.authorization = `AWS4-HMAC-SHA256 Credential=${this.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    const response = await fetch(url, { method, headers, body });
    if (!response.ok)
      throw new Error(`Falha no armazenamento de importações (HTTP ${response.status}).`);
    return response;
  }
}
