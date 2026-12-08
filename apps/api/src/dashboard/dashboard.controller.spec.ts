import { WorkspaceRole } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { ROLES_KEY } from "../auth/roles.decorator";
import { DashboardController } from "./dashboard.controller";
import { DashboardService } from "./dashboard.service";

describe("DashboardController", () => {
  it("restricts workspace reports to admins and managers", () => {
    expect(Reflect.getMetadata(ROLES_KEY, DashboardController)).toEqual([
      WorkspaceRole.ADMIN,
      WorkspaceRole.MANAGER,
    ]);
  });

  it("rejects invalid or reversed report periods", () => {
    const service = { getReports: vi.fn() } as unknown as DashboardService;
    const controller = new DashboardController(service);

    expect(() =>
      controller.getReports({ id: "workspace-a" } as never, "invalid", "2026-12-01"),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.getReports({ id: "workspace-a" } as never, "2026-12-02", "2026-12-01"),
    ).toThrow(BadRequestException);
    expect(service.getReports).not.toHaveBeenCalled();
  });

  it("uses the workspace resolved by the guard", () => {
    const service = {
      getReports: vi.fn().mockResolvedValue({ leads: 2 }),
    } as unknown as DashboardService;
    const controller = new DashboardController(service);

    controller.getReports(
      { id: "workspace-authorized" } as never,
      "2026-11-01T00:00:00.000Z",
      "2026-12-01T00:00:00.000Z",
    );

    expect(service.getReports).toHaveBeenCalledWith({
      workspaceId: "workspace-authorized",
      from: new Date("2026-11-01T00:00:00.000Z"),
      to: new Date("2026-12-01T00:00:00.000Z"),
      timeZone: "UTC",
    });
  });

  it("rejects unknown timezones", () => {
    const service = { getReports: vi.fn() } as unknown as DashboardService;
    const controller = new DashboardController(service);
    expect(() =>
      controller.getReports(
        { id: "workspace-a" } as never,
        "2026-11-01T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "Mars/Olympus",
      ),
    ).toThrow(BadRequestException);
    expect(service.getReports).not.toHaveBeenCalled();
  });
});
