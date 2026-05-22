import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { WorkerService } from "./worker.service";

describe("WorkerService", () => {
  let service: WorkerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WorkerService],
    }).compile();

    service = module.get<WorkerService>(WorkerService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });
});
