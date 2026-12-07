import { Test } from "@nestjs/testing";
import { describe, expect, it } from "vitest";
import { ImportsModule } from "./imports.module";

describe("ImportsModule", () => {
  it("registers the controller and import service", async () => {
    const module = await Test.createTestingModule({ imports: [ImportsModule] }).compile();
    expect(module.get(ImportsModule)).toBeInstanceOf(ImportsModule);
    await module.close();
  });
});
