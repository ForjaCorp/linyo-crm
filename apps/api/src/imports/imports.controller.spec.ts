import { describe, expect, it, vi } from "vitest";
import { ImportsController } from "./imports.controller";

describe("ImportsController", () => {
  const service = {
    upload: vi.fn(),
    list: vi.fn(),
    errorReport: vi.fn(),
    get: vi.fn(),
    mapColumns: vi.fn(),
    confirm: vi.fn(),
  };
  const controller = new ImportsController(service as never);

  it("requires a file and passes workspace and user context to upload", async () => {
    expect(() => controller.upload(undefined, { id: "ws-1" }, { user: { id: "user-1" } })).toThrow(
      "Selecione um arquivo",
    );
    const file = { originalname: "leads.csv", buffer: Buffer.from("phone\n82999999999") };
    await controller.upload(file, { id: "ws-1" }, { user: { id: "user-1" } });
    expect(service.upload).toHaveBeenCalledWith("ws-1", "user-1", file);
  });

  it("scopes list, detail, mapping and confirmation to the active workspace", async () => {
    controller.list({ id: "ws-1" });
    controller.get("job-1", { id: "ws-1" });
    controller.map("job-1", { mapping: { phone: "telefone" }, createDeals: true }, { id: "ws-1" });
    controller.confirm("job-1", { id: "ws-1" });
    expect(service.list).toHaveBeenCalledWith("ws-1");
    expect(service.get).toHaveBeenCalledWith("ws-1", "job-1");
    expect(service.mapColumns).toHaveBeenCalledWith(
      "ws-1",
      "job-1",
      { phone: "telefone" },
      true,
      [],
    );
    expect(service.confirm).toHaveBeenCalledWith("ws-1", "job-1");
  });

  it("rejects malformed bulk tag identifiers", () => {
    vi.clearAllMocks();
    expect(() =>
      controller.map("job-1", { mapping: { phone: "telefone" }, bulkTagIds: [4] }, { id: "ws-1" }),
    ).toThrow("bulkTagIds deve ser uma lista");
    expect(service.mapColumns).not.toHaveBeenCalled();
  });

  it("sends a downloadable CSV with attachment headers", async () => {
    service.errorReport.mockResolvedValue("\uFEFFLinha,Erro\r\n");
    const response = { setHeader: vi.fn(), send: vi.fn() };
    await controller.errorReport("job-1", { id: "ws-1" }, response as never);
    expect(service.errorReport).toHaveBeenCalledWith("ws-1", "job-1");
    expect(response.setHeader).toHaveBeenNthCalledWith(
      1,
      "Content-Type",
      "text/csv; charset=utf-8",
    );
    expect(response.setHeader).toHaveBeenNthCalledWith(
      2,
      "Content-Disposition",
      'attachment; filename="import-job-1-errors.csv"',
    );
    expect(response.send).toHaveBeenCalledWith("\uFEFFLinha,Erro\r\n");
  });
});
