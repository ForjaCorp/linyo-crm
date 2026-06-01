import type { IncomingHttpHeaders } from "node:http";

export function sanitizeHeaders(headers: IncomingHttpHeaders): Record<string, string> {
  const sensitiveHeaders = [
    "authorization",
    "cookie",
    "set-cookie",
    "x-api-key",
    "x-linyo-signature",
    "proxy-authorization",
    "token",
    "secret",
    "password",
  ];

  const sanitized: Record<string, string> = {};

  for (const key of Object.keys(headers)) {
    const lowerKey = key.toLowerCase();
    if (!sensitiveHeaders.includes(lowerKey)) {
      const val = headers[key];
      if (val !== undefined) {
        if (Array.isArray(val)) {
          sanitized[key] = val.join(", ");
        } else {
          sanitized[key] = String(val);
        }
      }
    }
  }

  return sanitized;
}
