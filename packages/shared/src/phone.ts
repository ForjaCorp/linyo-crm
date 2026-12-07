export function normalizePhoneValue(phone: string): string {
  if (!phone?.trim()) throw new Error("Telefone é obrigatório");
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 8)
    throw new Error("Telefone inválido: comprimento mínimo de 8 dígitos não atingido");
  if (digits.length > 15)
    throw new Error("Telefone inválido: comprimento máximo de 15 dígitos excedido");
  if (hasPlus) return `+${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55"))
    return `+${digits}`;
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  if (digits.length === 8 || digits.length === 9)
    throw new Error("Telefone inválido: DDD (código de área) é obrigatório para números nacionais");
  return `+${digits}`;
}

export function buildBrazilPhoneVariants(phone: string): string[] {
  const normalized = phone.trim();
  if (!normalized.startsWith("+55")) return [normalized];
  const digits = normalized.slice(1);
  if (!/^55\d{10,11}$/.test(digits)) return [normalized];
  const ddd = digits.slice(2, 4);
  const local = digits.slice(4);
  if (ddd.startsWith("0")) return [normalized];
  const variants = new Set([normalized]);
  if (local.length === 8 && local.startsWith("9")) variants.add(`+55${ddd}9${local}`);
  if (local.length === 9 && local.startsWith("9")) variants.add(`+55${ddd}${local.slice(1)}`);
  return [...variants];
}
