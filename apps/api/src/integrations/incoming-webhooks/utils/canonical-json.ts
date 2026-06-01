import * as crypto from "node:crypto";

export function getCanonicalString(val: unknown): string {
  if (val === null) return "null";
  if (typeof val !== "object") {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    return `[${val.map(getCanonicalString).join(",")}]`;
  }
  const obj = val as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  const pairs = sortedKeys.map((key) => {
    return `${JSON.stringify(key)}:${getCanonicalString(obj[key])}`;
  });
  return `{${pairs.join(",")}}`;
}

export function getCanonicalHash(val: unknown): string {
  const canonicalStr = getCanonicalString(val);
  return crypto.createHash("sha256").update(canonicalStr).digest("hex");
}
