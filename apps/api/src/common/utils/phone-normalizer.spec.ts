import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { normalizePhone } from "./phone-normalizer";

describe("normalizePhone", () => {
  it("should normalize Brazilian formats properly using default BR country logic", () => {
    // (82) 99999-9999 -> +5582999999999
    expect(normalizePhone("(82) 99999-9999")).toBe("+5582999999999");

    // 82999999999 -> +5582999999999
    expect(normalizePhone("82999999999")).toBe("+5582999999999");

    // 5582999999999 -> +5582999999999
    expect(normalizePhone("5582999999999")).toBe("+5582999999999");
  });

  it("should preserve valid international numbers with + prefix", () => {
    // +1 415 555 2671 -> +14155552671
    expect(normalizePhone("+1 415 555 2671")).toBe("+14155552671");
    expect(normalizePhone("+5582999999999")).toBe("+5582999999999");
  });

  it("should fail for short numbers", () => {
    expect(() => normalizePhone("123")).toThrow(BadRequestException);
    expect(() => normalizePhone("1234567")).toThrow(BadRequestException);
  });

  it("should fail for empty or whitespace strings", () => {
    expect(() => normalizePhone("")).toThrow(BadRequestException);
    expect(() => normalizePhone("   ")).toThrow(BadRequestException);
  });

  it("should throw validation error when national number is missing DDD (8 or 9 digits)", () => {
    expect(() => normalizePhone("99999999")).toThrow(
      "Telefone inválido: DDD (código de área) é obrigatório para números nacionais",
    );
    expect(() => normalizePhone("999999999")).toThrow(
      "Telefone inválido: DDD (código de área) é obrigatório para números nacionais",
    );
  });
});
