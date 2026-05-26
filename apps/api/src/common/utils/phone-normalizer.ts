import { BadRequestException } from "@nestjs/common";

/**
 * Sanitizes and normalizes phone numbers to E.164 format.
 * - Removes non-numeric characters.
 * - If starting with '+', keeps it.
 * - If no DDI is present and length matches Brazilian formats (10 or 11 digits with DDD), prepends '+55'.
 * - If length is 8 or 9 digits without '+', it is missing DDD; throws a validation error.
 * - Enforces a minimum length of 8 digits after sanitization.
 */
export function normalizePhone(phone: string): string {
  if (!phone || !phone.trim()) {
    throw new BadRequestException("Telefone é obrigatório");
  }

  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  // Rejeitar apenas números claramente inválidos (por exemplo, tamanho muito curto ou letras puras)
  if (digits.length < 8) {
    throw new BadRequestException(
      "Telefone inválido: comprimento mínimo de 8 dígitos não atingido",
    );
  }

  // Comprimento máximo aceitável para o padrão internacional E.164 é 15 dígitos
  if (digits.length > 15) {
    throw new BadRequestException("Telefone inválido: comprimento máximo de 15 dígitos excedido");
  }

  // 1. Se o telefone vier com `+`, parsear como internacional
  if (hasPlus) {
    return `+${digits}`;
  }

  // 2. Se vier sem `+`, assumir país padrão BR para o MVP:
  // Se já vier com DDI '55' (12 ou 13 dígitos), apenas adicionamos o '+'
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    return `+${digits}`;
  }

  // Se vier com 10 ou 11 dígitos, assumir formato nacional do Brasil (DDD + número) e aplicar DDI '+55'
  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }

  // Se vier com 8 ou 9 dígitos sem DDI/DDD, rejeitar pois falta o código de área
  if (digits.length === 8 || digits.length === 9) {
    throw new BadRequestException(
      "Telefone inválido: DDD (código de área) é obrigatório para números nacionais",
    );
  }

  // Fallback geral para qualquer outro número sem '+'
  return `+${digits}`;
}
