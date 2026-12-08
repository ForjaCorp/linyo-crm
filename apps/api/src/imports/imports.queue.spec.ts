import { beforeEach, describe, expect, it, vi } from "vitest";

const { queueMock } = vi.hoisted(() => ({ queueMock: { add: vi.fn(), close: vi.fn() } }));
vi.mock("bullmq", () => ({ Queue: vi.fn(() => queueMock) }));

import { Queue } from "bullmq";
import { ImportsQueue } from "./imports.queue";

describe("ImportsQueue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REDIS_URL = "redis://localhost:6379";
    queueMock.add.mockResolvedValue({ id: "job-1" });
    queueMock.close.mockResolvedValue(undefined);
  });

  it("enqueues an idempotently named workspace job and closes the queue", async () => {
    const queue = new ImportsQueue();
    const data = { importJobId: "import-1", workspaceId: "workspace-1" };
    await expect(queue.enqueue(data)).resolves.toEqual({ id: "job-1" });
    await queue.enqueue(data);
    expect(Queue).toHaveBeenCalledOnce();
    expect(Queue).toHaveBeenCalledWith("import-processing-queue", {
      connection: { url: "redis://localhost:6379" },
    });
    expect(queueMock.add).toHaveBeenCalledWith(
      "process-import",
      data,
      expect.objectContaining({ jobId: "import-1", attempts: 3 }),
    );
    await queue.close();
    expect(queueMock.close).toHaveBeenCalledOnce();
  });

  it("requires a Redis URL before creating a queue", async () => {
    process.env.REDIS_URL = "";
    await expect(
      new ImportsQueue().enqueue({ importJobId: "i1", workspaceId: "ws1" }),
    ).rejects.toThrow("REDIS_URL não configurada");
    expect(Queue).not.toHaveBeenCalled();
  });
});
