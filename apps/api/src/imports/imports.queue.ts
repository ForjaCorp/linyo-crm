import { IMPORTS_JOB, IMPORTS_QUEUE, type ImportJobData } from "@linyo/shared";
import { type Job, Queue } from "bullmq";

function redisUrl(): string {
  const value = process.env.REDIS_URL;
  if (!value) throw new Error("REDIS_URL não configurada.");
  return value;
}

export class ImportsQueue {
  private queue: Queue<ImportJobData> | null = null;

  async enqueue(data: ImportJobData): Promise<Job<ImportJobData>> {
    this.queue ??= new Queue<ImportJobData>(IMPORTS_QUEUE, { connection: { url: redisUrl() } });
    return this.queue.add(IMPORTS_JOB, data, {
      jobId: data.importJobId,
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: 1000,
    });
  }

  async close(): Promise<void> {
    await this.queue?.close();
    this.queue = null;
  }
}
