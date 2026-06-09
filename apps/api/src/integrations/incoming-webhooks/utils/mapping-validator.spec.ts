import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { validateFieldMapping } from "./mapping-validator";

describe("validateFieldMapping", () => {
  it("should pass for valid minimal mapping config", () => {
    const valid = {
      contact: {
        phone: "lead.phone_number",
      },
    };
    expect(() => validateFieldMapping(valid)).not.toThrow();
  });

  it("should pass for valid full mapping config with contact and leadEvent literal fields", () => {
    const valid = {
      contact: {
        phone: "lead.phone",
        name: "lead.name",
        email: "lead.email_address",
      },
      leadEvent: {
        eventType: "my_event_type",
        sourcePlatform: "ACTIVE_CAMPAIGN",
        sourceChannel: "WHATSAPP",
      },
    };
    expect(() => validateFieldMapping(valid)).not.toThrow();
  });

  it("should fail if mapping is null or undefined", () => {
    expect(() => validateFieldMapping(null)).toThrow(BadRequestException);
    expect(() => validateFieldMapping(undefined)).toThrow(BadRequestException);
  });

  it("should fail if mapping is not an object", () => {
    expect(() => validateFieldMapping([])).toThrow(BadRequestException);
    expect(() => validateFieldMapping("invalid")).toThrow(BadRequestException);
    expect(() => validateFieldMapping(123)).toThrow(BadRequestException);
  });

  it("should fail if mapping contains unexpected root keys", () => {
    const invalid = {
      contact: { phone: "phone" },
      unexpectedKey: "value",
    };
    expect(() => validateFieldMapping(invalid)).toThrow(BadRequestException);
  });

  it("should fail if contact object is missing or invalid", () => {
    const invalid1 = { leadEvent: { eventType: "test" } };
    const invalid2 = { contact: "not-an-object" };
    expect(() => validateFieldMapping(invalid1)).toThrow(BadRequestException);
    expect(() => validateFieldMapping(invalid2)).toThrow(BadRequestException);
  });

  it("should fail if contact.phone is missing or not a string", () => {
    const invalid1 = { contact: {} };
    const invalid2 = { contact: { phone: 123 } };
    const invalid3 = { contact: { phone: "   " } };
    expect(() => validateFieldMapping(invalid1)).toThrow(BadRequestException);
    expect(() => validateFieldMapping(invalid2)).toThrow(BadRequestException);
    expect(() => validateFieldMapping(invalid3)).toThrow(BadRequestException);
  });

  it("should fail if contact fields contain invalid dot-path characters", () => {
    const invalid = {
      contact: {
        phone: "lead.phone; DROP TABLE users",
      },
    };
    expect(() => validateFieldMapping(invalid)).toThrow(BadRequestException);
  });

  it("should fail if contact object contains unexpected fields", () => {
    const invalid = {
      contact: {
        phone: "phone",
        customField: "value",
      },
    };
    expect(() => validateFieldMapping(invalid)).toThrow(BadRequestException);
  });

  it("should fail if leadEvent is not an object", () => {
    const invalid = {
      contact: { phone: "phone" },
      leadEvent: "not-an-object",
    };
    expect(() => validateFieldMapping(invalid)).toThrow(BadRequestException);
  });

  it("should fail if leadEvent contains unexpected fields", () => {
    const invalid = {
      contact: { phone: "phone" },
      leadEvent: {
        eventType: "event",
        unexpected: "value",
      },
    };
    expect(() => validateFieldMapping(invalid)).toThrow(BadRequestException);
  });

  it("should fail if leadEvent fields are not strings or empty", () => {
    const invalid1 = {
      contact: { phone: "phone" },
      leadEvent: {
        eventType: "",
      },
    };
    const invalid2 = {
      contact: { phone: "phone" },
      leadEvent: {
        eventType: 123,
      },
    };
    expect(() => validateFieldMapping(invalid1)).toThrow(BadRequestException);
    expect(() => validateFieldMapping(invalid2)).toThrow(BadRequestException);
  });
});
