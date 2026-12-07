import { normalizePhoneValue } from "@linyo/shared";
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
  try {
    return normalizePhoneValue(phone);
  } catch (error) {
    throw new BadRequestException(error instanceof Error ? error.message : "Telefone inválido");
  }
}
