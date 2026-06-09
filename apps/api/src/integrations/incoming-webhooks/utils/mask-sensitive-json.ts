const SENSITIVE_KEYS = [
  "api_key",
  "apikey",
  "access_key",
  "secret_key",
  "private_key",
  "public_key",
  "client_secret",
  "password",
  "passwd",
  "pwd",
  "token",
  "secret",
  "authorization",
  "auth",
  "bearer",
  "cookie",
  "set-cookie",
  "cvv",
  "card",
  "credit",
];

export function maskSensitiveJson(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(maskSensitiveJson);
  }

  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const masked: Record<string, unknown> = {};

    for (const key of Object.keys(obj)) {
      const lowerKey = key.toLowerCase();
      const isSensitive = SENSITIVE_KEYS.some((sensitive) => lowerKey.includes(sensitive));

      if (isSensitive) {
        if (obj[key] !== null && obj[key] !== undefined) {
          if (typeof obj[key] === "object") {
            masked[key] = maskSensitiveJson(obj[key]);
          } else {
            masked[key] = "********";
          }
        } else {
          masked[key] = obj[key];
        }
      } else {
        masked[key] = maskSensitiveJson(obj[key]);
      }
    }

    return masked;
  }

  return value;
}
