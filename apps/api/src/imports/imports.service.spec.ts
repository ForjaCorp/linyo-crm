import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock } = vi.hoisted(() => {
  const txMock = { importJob: { create: vi.fn() }, importJobRow: { createMany: vi.fn() } };
  return {
    txMock,
    prismaMock: {
      importJob: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
      importJobRow: { findMany: vi.fn(), updateMany: vi.fn(), createMany: vi.fn() },
      contact: { findMany: vi.fn() },
      tag: { findMany: vi.fn() },
      $transaction: vi.fn(async (callback: (tx: typeof txMock) => Promise<unknown>) =>
        callback(txMock),
      ),
    },
  };
});

vi.mock("@linyo/database", () => ({
  prisma: prismaMock,
  ImportJobRowStatus: { ERROR: "ERROR", DUPLICATE: "DUPLICATE" },
  ImportJobStatus: { UPLOADED: "UPLOADED", PROCESSING: "PROCESSING" },
}));
import { ImportsService } from "./imports.service";

describe("ImportsService workspace isolation and lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not return an import belonging to another workspace", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue(null);
    const service = new ImportsService({} as never);
    await expect(service.get("workspace-b", "import-from-a")).rejects.toMatchObject({
      status: 404,
    });
    expect(prismaMock.importJob.findFirst).toHaveBeenCalledWith({
      where: { id: "import-from-a", workspaceId: "workspace-b" },
    });
    expect(prismaMock.importJobRow.findMany).not.toHaveBeenCalled();
  });

  it("validates mandatory phone mapping and deduplicates normalized phones in the preview", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({ id: "i1", status: "UPLOADED" });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      { id: "r1", rowNumber: 2, rawData: { Celular: "82999999999" } },
      { id: "r2", rowNumber: 3, rawData: { Celular: "+5582999999999" } },
      { id: "r3", rowNumber: 4, rawData: { Celular: "123" } },
    ]);
    prismaMock.contact.findMany.mockResolvedValue([{ phoneE164: "+5582999999999" }]);
    const service = new ImportsService({} as never);
    await expect(service.mapColumns("workspace-a", "i1", {}, false)).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      service.mapColumns("workspace-a", "i1", { phone: "Celular" }, false),
    ).resolves.toMatchObject({
      validRows: 1,
      newCount: 0,
      existingCount: 1,
      duplicateCount: 1,
      errorCount: 1,
    });
    expect(prismaMock.contact.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-a" }) }),
    );
  });

  it("rejects mappings to unknown spreadsheet headers", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({ id: "i1", status: "UPLOADED" });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      { id: "r1", rowNumber: 2, rawData: { phone: "82999999999" } },
    ]);
    const service = new ImportsService({} as never);
    await expect(
      service.mapColumns("workspace-a", "i1", { phone: "missing" }, false),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("validates bulk tags against the active workspace and stores their IDs with the mapping", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({ id: "i1", status: "UPLOADED" });
    prismaMock.importJobRow.findMany.mockResolvedValue([
      { id: "r1", rowNumber: 2, rawData: { telefone: "82999999999" } },
    ]);
    prismaMock.contact.findMany.mockResolvedValue([]);
    prismaMock.tag.findMany.mockResolvedValue([{ id: "tag-a" }]);
    const service = new ImportsService({} as never);

    await expect(
      service.mapColumns("workspace-a", "i1", { phone: "telefone" }, false, ["tag-a"]),
    ).resolves.toMatchObject({ validRows: 1 });
    expect(prismaMock.tag.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["tag-a"] }, workspaceId: "workspace-a", deletedAt: null },
      select: { id: true },
    });
    expect(prismaMock.importJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          columnMapping: { phone: "telefone", __bulkTagIds: ["tag-a"] },
          createDeals: false,
          duplicateCount: 0,
          errorCount: 0,
        },
      }),
    );
  });

  it("rejects bulk tags from another workspace", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({ id: "i1", status: "UPLOADED" });
    prismaMock.tag.findMany.mockResolvedValue([]);
    const service = new ImportsService({} as never);
    await expect(
      service.mapColumns("workspace-a", "i1", { phone: "telefone" }, false, ["tag-b"]),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("parses a CSV upload and stores parsed rows in the authorized workspace", async () => {
    const service = new ImportsService({} as never);
    const result = await service.upload("workspace-a", "user-a", {
      originalname: "leads.csv",
      buffer: Buffer.from("nome,telefone\nAna,82999999999"),
    });
    expect(result).toMatchObject({
      fileName: "leads.csv",
      headers: ["nome", "telefone"],
      totalRows: 1,
      status: "UPLOADED",
    });
    expect(txMock.importJobRow.createMany).toHaveBeenCalledWith({
      data: [
        {
          workspaceId: "workspace-a",
          importJobId: result.id,
          rowNumber: 2,
          rawData: { nome: "Ana", telefone: "82999999999" },
        },
      ],
    });
  });

  it("rejects oversized file names before database writes", async () => {
    const service = new ImportsService({} as never);
    await expect(
      service.upload("workspace-a", "user-a", {
        originalname: `${"a".repeat(201)}.csv`,
        buffer: Buffer.from("phone\n82999999999"),
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("lists jobs, returns workspace scoped detail and builds an error report", async () => {
    const job = {
      id: "i1",
      fileName: "list.csv",
      status: "UPLOADED",
      totalRows: 2,
      processedRows: 0,
      successCount: 0,
      errorCount: 1,
      duplicateCount: 0,
      createdAt: new Date(),
      finishedAt: null,
    };
    prismaMock.importJob.findMany.mockResolvedValue([job]);
    prismaMock.importJob.findFirst.mockResolvedValue(job);
    prismaMock.importJobRow.findMany
      .mockResolvedValueOnce([
        { rowNumber: 2, status: "ERROR", errorMessage: "=1+1", rawData: { name: "Ana" } },
      ])
      .mockResolvedValueOnce([
        { rowNumber: 2, status: "ERROR", errorMessage: "=1+1", rawData: { name: "Ana" } },
      ]);
    const service = new ImportsService({} as never);
    await expect(service.list("workspace-a")).resolves.toEqual([job]);
    await expect(service.get("workspace-a", "i1")).resolves.toMatchObject({
      id: "i1",
      rows: [{ rowNumber: 2 }],
    });
    await expect(service.errorReport("workspace-a", "i1")).resolves.toContain('"\'=1+1"');
    expect(prismaMock.importJob.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: "workspace-a" } }),
    );
  });

  it("enqueues confirmed imports and restores uploaded state after a queue error", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({
      status: "UPLOADED",
      columnMapping: { phone: "telefone" },
      totalRows: 2,
      errorCount: 1,
      duplicateCount: 0,
    });
    prismaMock.importJob.updateMany.mockResolvedValue({ count: 1 });
    const queue = { enqueue: vi.fn().mockResolvedValue({}), close: vi.fn() };
    const service = new ImportsService(queue as never);
    await expect(service.confirm("workspace-a", "i1")).resolves.toEqual({
      id: "i1",
      status: "PROCESSING",
    });
    expect(queue.enqueue).toHaveBeenCalledWith({ importJobId: "i1", workspaceId: "workspace-a" });
    queue.enqueue.mockRejectedValueOnce(new Error("Redis unavailable"));
    await expect(service.confirm("workspace-a", "i1")).rejects.toMatchObject({ status: 503 });
    expect(prismaMock.importJob.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { status: "UPLOADED", startedAt: null } }),
    );
  });

  it("does not enqueue imports without valid lines and closes its queue on shutdown", async () => {
    prismaMock.importJob.findFirst.mockResolvedValue({
      status: "UPLOADED",
      columnMapping: { phone: "telefone" },
      totalRows: 1,
      errorCount: 1,
      duplicateCount: 0,
    });
    const queue = { enqueue: vi.fn(), close: vi.fn() };
    const service = new ImportsService(queue as never);
    await expect(service.confirm("workspace-a", "i1")).rejects.toMatchObject({ status: 400 });
    expect(queue.enqueue).not.toHaveBeenCalled();
    await service.onModuleDestroy();
    expect(queue.close).toHaveBeenCalledOnce();
  });
});
