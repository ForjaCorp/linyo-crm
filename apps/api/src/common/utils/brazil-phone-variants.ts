export function buildBrazilPhoneVariants(phone: string): string[] {
  const normalized = phone.trim();

  if (!normalized.startsWith("+55")) {
    return [normalized];
  }

  const digits = normalized.slice(1);

  if (!/^55\d{10,11}$/.test(digits)) {
    return [normalized];
  }

  const ddd = digits.slice(2, 4);
  const local = digits.slice(4);

  if (ddd.startsWith("0")) {
    return [normalized];
  }

  const variants = new Set<string>([normalized]);

  if (local.length === 8 && local.startsWith("9")) {
    variants.add(`+55${ddd}9${local}`);
  }

  if (local.length === 9 && local.startsWith("9")) {
    variants.add(`+55${ddd}${local.slice(1)}`);
  }

  return [...variants];
}
