import { describe, expect, it } from "vitest";
import { maskSensitiveJson } from "./mask-sensitive-json";

describe("maskSensitiveJson", () => {
  it("should return null, undefined, and primitive values as-is if no sensitive keys match", () => {
    expect(maskSensitiveJson(null)).toBeNull();
    expect(maskSensitiveJson(undefined)).toBeUndefined();
    expect(maskSensitiveJson(123)).toBe(123);
    expect(maskSensitiveJson("hello")).toBe("hello");
  });

  it("should mask sensitive values in simple flat object", () => {
    const payload = {
      name: "John Doe",
      email: "john@example.com",
      password: "secretpassword123",
      api_key: "my-super-secret-api-key",
      cvv: 123,
      creditCardNumber: "1234-5678-9012-3456",
      normalKey: "normalValue",
    };

    const expected = {
      name: "John Doe",
      email: "john@example.com",
      password: "********",
      api_key: "********",
      cvv: "********",
      creditCardNumber: "********",
      normalKey: "normalValue",
    };

    expect(maskSensitiveJson(payload)).toEqual(expected);
  });

  it("should perform case-insensitive checks on key names", () => {
    const payload = {
      APIKEY: "secret",
      Token: "token-value",
      Authorization: "Bearer token",
      normal: "hello",
    };

    const expected = {
      APIKEY: "********",
      Token: "********",
      Authorization: "********",
      normal: "hello",
    };

    expect(maskSensitiveJson(payload)).toEqual(expected);
  });

  it("should recursively mask values inside nested objects and arrays", () => {
    const payload = {
      user: {
        username: "john",
        secrets: {
          token: "xxx",
          backup_code: "1234",
        },
      },
      items: [
        { id: 1, secret_key: "abc" },
        { id: 2, secret_key: "def" },
      ],
    };

    const expected = {
      user: {
        username: "john",
        secrets: {
          token: "********",
          backup_code: "1234",
        },
      },
      items: [
        { id: 1, secret_key: "********" },
        { id: 2, secret_key: "********" },
      ],
    };

    expect(maskSensitiveJson(payload)).toEqual(expected);
  });

  it("should not mask values if the key name does not contain the sensitive substrings", () => {
    const payload = {
      key: "this-should-not-be-masked-since-key-alone-is-removed",
      keyboard: "qwerty",
      api: "not-sensitive",
    };

    expect(maskSensitiveJson(payload)).toEqual(payload);
  });
});
