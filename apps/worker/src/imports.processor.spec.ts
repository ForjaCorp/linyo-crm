import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock, workerMock } = vi.hoisted(() => {
  const txMock = {
    importJobRow: { updateMany: vi.fn() },
    importJob: { update: vi.fn() },
    contact: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    leadEvent: { create: vi.fn() },
    tag: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
    contactTag: { createMany: vi.fn() },
    note: { create: vi.fn() },
    deal: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    dealTouchpoint: { create: vi.fn() },
    pipeline: { findFirst: vi.fn() },
  };
  const prismaMock = {
    importJob: { findFirst: vi.fn(), updateMany: vi.fn() },
    importJobRow: { findMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(async (callback: (tx: typeof txMock) => Promise<unknown>) =>
      callback(txMock),
    ),
  };
  const workerMock = { on: vi.fn(), close: vi.fn().mockResolvedValue(undefined) };
  return { prismaMock, txMock, workerMock };
});

vi.mock("@linyo/database", () => ({
  prisma: prismaMock,
  Prisma: {
    PrismaClientKnownRequestError: class extends Error {},
    PrismaClientInitializationError: class extends Error {},
    PrismaClientUnknownRequestError: class extends Error {},
  },
  DealStatus: { OPEN: "OPEN" },
  ImportJobRowStatus: {
    PENDING: "PENDING",
    PROCESSING: "PROCESSING",
    PROCESSED: "PROCESSED",
    ERROR: "ERROR",
    DUPLICATE: "DUPLICATE",
  },
  ImportJobStatus: { PROCESSING: "PROCESSING", COMPLETED: "COMPLETED", FAILED: "FAILED" },
  IngestionMethod: { SPREADSHEET_IMPORT: "SPREADSHEET_IMPORT" },
  SourceChannel: { UNKNOWN: "UNKNOWN" },
  SourcePlatform: { UNKNOWN: "UNKNOWN", OTHER: "OTHER", META_ADS: "META_ADS" },
  StageType: { OPEN: "OPEN" },
  TouchpointType: { CREATED_FROM: "CREATED_FROM", REENTRY: "REENTRY" },
}));
vi.mock("bullmq", () => ({ Worker: vi.fn(() => workerMock) }));

import { ImportsProcessor } from "./imports.processor";

describe("ImportsProcessor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REDIS_URL = "redis://localhost:6379";
    prismaMock.importJob.findFirst.mockResolvedValue({
      status: "PROCESSING",
      columnMapping: {
        phone: "telefone",
        name: "nome",
        source: "origem",
        campaign: "campanha",
        tags: "tags",
        notes: "notas",
        dealValue: "valor",
      },
      createDeals: true,
      uploadedByUserId: "user-1",
    });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      {
        id: "row-1",
        rowNumber: 2,
        rawData: {
          telefone: "82999999999",
          nome: "João",
          origem: "meta ads",
          campanha: "Turma 1",
          tags: "Quente, Evento",
          notas: "Retornar",
          valor: "1.234,50",
        },
        status: "PENDING",
      },
    ]);
    prismaMock.importJob.updateMany.mockResolvedValue({ count: 1 });
    txMock.importJobRow.updateMany.mockResolvedValue({ count: 1 });
    txMock.importJob.update.mockResolvedValue({});
    txMock.contact.findMany.mockResolvedValue([]);
    txMock.contact.create.mockResolvedValue({ id: "contact-1", firstLeadEventId: null });
    txMock.contact.update.mockResolvedValue({});
    txMock.leadEvent.create.mockResolvedValue({ id: "event-1" });
    txMock.tag.findFirst.mockResolvedValue(null);
    txMock.tag.create.mockResolvedValue({ id: "tag-1" });
    txMock.contactTag.createMany.mockResolvedValue({ count: 1 });
    txMock.note.create.mockResolvedValue({ id: "note-1" });
    txMock.deal.findFirst.mockResolvedValue(null);
    txMock.pipeline.findFirst.mockResolvedValue({ id: "pipeline-1", stages: [{ id: "stage-1" }] });
    txMock.deal.create.mockResolvedValue({ id: "deal-1" });
    txMock.dealTouchpoint.create.mockResolvedValue({ id: "touchpoint-1" });
  });

  it("scopes the job, rows and contact lookup to the queued workspace", async () => {
    const processor = new ImportsProcessor();
    await processor.process({
      data: { importJobId: "import-1", workspaceId: "workspace-1" },
    } as never);

    expect(prismaMock.importJob.findFirst).toHaveBeenCalledWith({
      where: { id: "import-1", workspaceId: "workspace-1" },
    });
    expect(prismaMock.importJobRow.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: "workspace-1", importJobId: "import-1" } }),
    );
    expect(txMock.contact.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-1" }) }),
    );
    expect(txMock.leadEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workspaceId: "workspace-1",
          ingestionMethod: "SPREADSHEET_IMPORT",
        }),
      }),
    );
    expect(txMock.importJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId_id: { workspaceId: "workspace-1", id: "import-1" } },
        data: expect.objectContaining({ successCount: { increment: 1 } }),
      }),
    );
    expect(txMock.tag.create).toHaveBeenCalledTimes(2);
    expect(txMock.note.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workspaceId: "workspace-1",
          createdByUserId: "user-1",
          content: "Retornar",
        }),
      }),
    );
    expect(txMock.deal.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ value: 1234.5, pipelineId: "pipeline-1" }),
      }),
    );
    expect(txMock.importJobRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ dealId: "deal-1" }) }),
    );
  });

  it("marks an invalid phone as a row error and continues the job", async () => {
    prismaMock.importJobRow.findMany.mockResolvedValue([
      { id: "row-1", rowNumber: 2, rawData: { telefone: "123" }, status: "PENDING" },
    ]);
    const processor = new ImportsProcessor();
    await processor.process({
      data: { importJobId: "import-1", workspaceId: "workspace-1" },
    } as never);

    expect(txMock.importJobRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "row-1",
          workspaceId: "workspace-1",
          importJobId: "import-1",
          status: { in: ["PENDING", "PROCESSING"] },
        },
        data: expect.objectContaining({
          status: "ERROR",
          errorMessage: expect.stringContaining("Telefone inválido"),
        }),
      }),
    );
    expect(txMock.contact.create).not.toHaveBeenCalled();
  });

  it("applies selected bulk tags to every imported contact without treating them as columns", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({
      status: "PROCESSING",
      columnMapping: { phone: "telefone", __bulkTagIds: ["tag-1"] },
      createDeals: false,
      uploadedByUserId: "user-1",
    });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      { id: "r1", rowNumber: 2, rawData: { telefone: "82999999999" } },
      { id: "r2", rowNumber: 3, rawData: { telefone: "81988888888" } },
    ]);
    txMock.tag.findMany.mockResolvedValue([{ id: "tag-1" }]);

    const processor = new ImportsProcessor();
    await processor.process({ data: { importJobId: "i1", workspaceId: "workspace-1" } } as never);

    expect(txMock.tag.findMany).toHaveBeenCalledTimes(2);
    expect(txMock.contactTag.createMany).toHaveBeenCalledWith({
      data: [{ workspaceId: "workspace-1", contactId: "contact-1", tagId: "tag-1" }],
      skipDuplicates: true,
    });
    expect(txMock.contactTag.createMany).toHaveBeenCalledTimes(2);
  });

  it("skips missing, completed and not-yet-confirmed jobs", async () => {
    const processor = new ImportsProcessor();
    prismaMock.importJob.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: "COMPLETED" })
      .mockResolvedValueOnce({ status: "UPLOADED" });
    const job = { data: { importJobId: "i1", workspaceId: "ws1" } } as never;
    await processor.process(job);
    await processor.process(job);
    await processor.process(job);
    expect(prismaMock.importJobRow.findMany).not.toHaveBeenCalled();
    expect(prismaMock.importJob.updateMany).not.toHaveBeenCalled();
  });

  it("marks repeated spreadsheet phones as duplicates and updates progress once", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({
      status: "PROCESSING",
      columnMapping: { phone: "telefone", name: "nome" },
      createDeals: false,
      uploadedByUserId: "u1",
    });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      { id: "r1", rowNumber: 2, rawData: { telefone: "82999999999", nome: "Ana" } },
      { id: "r2", rowNumber: 3, rawData: { telefone: "+5582999999999", nome: "Ana 2" } },
    ]);
    const processor = new ImportsProcessor();
    await processor.process({ data: { importJobId: "i1", workspaceId: "ws1" } } as never);
    expect(txMock.importJobRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "DUPLICATE" }) }),
    );
    expect(txMock.importJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ duplicateCount: { increment: 1 } }),
      }),
    );
    expect(txMock.contact.create).toHaveBeenCalledOnce();
  });

  it("reuses an existing contact and open deal without overwriting populated fields", async () => {
    txMock.contact.findMany.mockResolvedValue([
      {
        id: "contact-old",
        phoneE164: "+5582999999999",
        name: "Ana",
        email: "ana@example.test",
        firstLeadEventId: "old-event",
      },
    ]);
    txMock.contact.update.mockResolvedValue({ id: "contact-old", firstLeadEventId: "old-event" });
    txMock.deal.findFirst.mockResolvedValue({ id: "deal-old" });
    const processor = new ImportsProcessor();
    await processor.process({ data: { importJobId: "i1", workspaceId: "workspace-1" } } as never);
    expect(txMock.contact.create).not.toHaveBeenCalled();
    expect(txMock.contact.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ lastSource: "META_ADS" }) }),
    );
    expect(txMock.deal.update).toHaveBeenCalledWith({
      where: { id: "deal-old", workspaceId: "workspace-1" },
      data: { lastTouchLeadEventId: "event-1" },
    });
    expect(txMock.dealTouchpoint.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ touchpointType: "REENTRY" }) }),
    );
  });

  it("records malformed emails and invalid opportunity values as row errors", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({
      status: "PROCESSING",
      columnMapping: { phone: "telefone", email: "email", dealValue: "valor" },
      createDeals: true,
      uploadedByUserId: "u1",
    });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      {
        id: "r1",
        rowNumber: 2,
        rawData: { telefone: "82999999999", email: "invalid", valor: "1" },
      },
      {
        id: "r2",
        rowNumber: 3,
        rawData: { telefone: "81988888888", email: "ana@example.test", valor: "-1" },
      },
    ]);
    const processor = new ImportsProcessor();
    await processor.process({ data: { importJobId: "i1", workspaceId: "ws1" } } as never);
    expect(txMock.importJobRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "ERROR", errorMessage: "E-mail inválido." }),
      }),
    );
    expect(txMock.importJobRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "ERROR",
          errorMessage: "Valor da oportunidade inválido.",
        }),
      }),
    );
    expect(txMock.contact.create).toHaveBeenCalledOnce();
  });

  it("registers and closes the BullMQ worker and finalizes jobs after retries", async () => {
    const processor = new ImportsProcessor();
    processor.onModuleInit();
    expect(workerMock.on).toHaveBeenCalledWith("failed", expect.any(Function));
    await processor.onModuleDestroy();
    expect(workerMock.close).toHaveBeenCalledOnce();

    prismaMock.importJobRow.updateMany.mockResolvedValue({ count: 2 });
    await (
      processor as unknown as {
        failJob(data: { importJobId: string; workspaceId: string }): Promise<void>;
      }
    ).failJob({ importJobId: "i1", workspaceId: "ws1" });
    expect(prismaMock.importJobRow.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ workspaceId: "ws1", importJobId: "i1" }),
      }),
    );
    expect(prismaMock.importJob.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "FAILED", errorCount: { increment: 2 } }),
      }),
    );
  });
});
