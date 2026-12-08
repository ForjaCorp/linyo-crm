import { describe, expect, it, vi } from "vitest";
import { AutomationsController } from "./automations.controller";
import { AutomationsModule } from "./automations.module";

describe("AutomationsController", () => {
  it("passes the active workspace through each route", async () => {
    const service = {
      list: vi.fn().mockResolvedValue([]),
      options: vi.fn().mockResolvedValue({}),
      create: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue({}),
      remove: vi.fn().mockResolvedValue({}),
      executions: vi.fn().mockResolvedValue([]),
    };
    const controller = new AutomationsController(service as never);
    const workspace = { id: "workspace-a" } as never;
    await controller.list(workspace);
    await controller.options(workspace);
    await controller.create(workspace, { name: "Regra", trigger: "CONTACT_CREATED", actions: [] });
    await controller.update(workspace, "rule-a", { isActive: true });
    await controller.remove(workspace, "rule-a");
    await controller.executions(workspace, "rule-a");
    expect(service.list).toHaveBeenCalledWith("workspace-a");
    expect(service.options).toHaveBeenCalledWith("workspace-a");
    expect(service.create).toHaveBeenCalledWith("workspace-a", expect.any(Object));
    expect(service.update).toHaveBeenCalledWith("workspace-a", "rule-a", { isActive: true });
    expect(service.remove).toHaveBeenCalledWith("workspace-a", "rule-a");
    expect(service.executions).toHaveBeenCalledWith("workspace-a", "rule-a");
    expect(AutomationsModule).toBeDefined();
  });
});
