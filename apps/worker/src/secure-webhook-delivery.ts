import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import type { LookupFunction } from "node:net";
import { isIP } from "node:net";

const RETRY_DELAYS = [60_000, 300_000, 1_800_000];
const MAX_REDIRECTS = 3;

function ipv4Number(address: string): number {
  return address.split(".").reduce((value, part) => ((value << 8) | Number(part)) >>> 0, 0);
}

function inV4Range(ip: number, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ip & mask) === (ipv4Number(base) & mask);
}

function ipv6Number(address: string): bigint {
  const [left, right = ""] = address.toLowerCase().split("::");
  const leftParts = left ? left.split(":") : [];
  let rightParts = right ? right.split(":") : [];
  const last = rightParts.at(-1);
  if (last?.includes(".")) {
    const ip = ipv4Number(last);
    rightParts = [...rightParts.slice(0, -1), (ip >>> 16).toString(16), (ip & 0xffff).toString(16)];
  }
  const parts = [
    ...leftParts,
    ...Array(Math.max(0, 8 - leftParts.length - rightParts.length)).fill("0"),
    ...rightParts,
  ];
  return parts.reduce((value, part) => (value << 16n) | BigInt(`0x${part || "0"}`), 0n);
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    const ip = ipv4Number(address);
    return ![
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10],
      ["127.0.0.0", 8],
      ["169.254.0.0", 16],
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.88.99.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 4],
      ["240.0.0.0", 4],
    ].some(([base, bits]) => inV4Range(ip, base as string, bits as number));
  }
  if (family !== 6 || address.includes("%")) return false;
  const ip = ipv6Number(address);
  const globalUnicast = ip >> 125n === 1n; // 2000::/3
  const first32 = ip >> 96n;
  const first16 = ip >> 112n;
  const isProtocolAssignment = first32 >> 9n === 0x20010000n >> 9n;
  return globalUnicast && !isProtocolAssignment && first32 !== 0x20010db8n && first16 !== 0x2002n;
}

async function resolvePublicAddress(hostname: string) {
  const family = isIP(hostname);
  const records = family
    ? [{ address: hostname, family }]
    : await lookup(hostname, { all: true, verbatim: true });
  if (!records.length || records.some((record) => !isPublicAddress(record.address))) {
    throw new Error("Destino bloqueado por política de rede.");
  }
  return records[0];
}

function sendOnce(
  url: URL,
  body: string,
  signature: string,
  address: { address: string; family: number },
  method = "POST",
  includeBody = true,
): Promise<{ status: number; body: string; location?: string }> {
  return new Promise((resolve, reject) => {
    const lookupPinned = ((
      hostname: string,
      _options: unknown,
      callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void,
    ) => {
      if (hostname.toLowerCase() !== url.hostname.toLowerCase())
        return callback(new Error("Host mismatch"), "", 0);
      callback(null, address.address, address.family);
    }) as LookupFunction;
    const req = request(
      url,
      {
        method,
        lookup: lookupPinned,
        timeout: 10_000,
        headers: includeBody
          ? {
              "content-type": "application/json",
              "content-length": Buffer.byteLength(body),
              "x-linyo-signature": signature,
              "user-agent": "Linyo-Webhook/1.0",
            }
          : { "user-agent": "Linyo-Webhook/1.0" },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        let exceededLimit = false;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 16_384) {
            exceededLimit = true;
            req.destroy(new Error("Resposta do destino excedeu 16 KB."));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          if (exceededLimit) return;
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
            location: res.headers.location,
          });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Tempo limite do destino excedido.")));
    req.on("error", reject);
    if (includeBody) req.write(body);
    req.end();
  });
}

export async function postWebhookSecurely(target: string, payload: unknown, secret: string) {
  const body = JSON.stringify(payload);
  const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  let url = new URL(target);
  let method = "POST";
  let includeBody = true;
  for (let redirects = 0; ; redirects += 1) {
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443")
    )
      throw new Error(
        "Destino ou redirect bloqueado: somente HTTPS público na porta padrão é permitido.",
      );
    if (
      ["localhost", "localhost.", "metadata.google.internal"].includes(
        url.hostname.toLowerCase(),
      ) ||
      /\.(local|internal|localhost|test|invalid|example)$/i.test(url.hostname)
    )
      throw new Error("Destino local bloqueado.");
    const address = await resolvePublicAddress(url.hostname);
    const response = await sendOnce(url, body, signature, address, method, includeBody);
    if (![301, 302, 303, 307, 308].includes(response.status) || !response.location) return response;
    if (redirects >= MAX_REDIRECTS) throw new Error("Limite de redirects excedido.");
    url = new URL(response.location, url);
    if ([301, 302, 303].includes(response.status)) {
      method = "GET";
      includeBody = false;
    }
  }
}

export function webhookRetryDelay(attemptsMade: number): number {
  return RETRY_DELAYS[Math.min(Math.max(attemptsMade - 1, 0), RETRY_DELAYS.length - 1)];
}
