import { WorkspaceRole } from "@linyo/database";
import { describe, expect, it, vi } from "vitest";
import { DealsController } from "./deals.controller";
import { DealsService } from "./deals.service";

describe("DealsController", () => {
  const makeController = () => {
    const service = {
      listDeals: vi.fn(),
      getDealById: vi.fn(),
    } as unknown as DealsService;

    return {
      controller: new DealsController(service),
      service,
    };
  };

  const user = { id: "user-1" };
  const workspace = { id: "workspace-1" };
  const req = { membership: { role: WorkspaceRole.SELLER } };

  it("uses workspace from guard for deal list and ignores external workspaceId", async () => {
    const { controller, service } = makeController();

    await controller.listDeals(
      workspace as never,
      user as never,
      req as never,
      {
        status: "open",
        pipelineId: "pipeline-1",
        contactId: "contact-1",
        page: "3",
        pageSize: "25",
        workspaceId: "workspace-malicious",
      } as {
        status: string;
        pipelineId: string;
        contactId: string;
        page: string;
        pageSize: string;
        workspaceId: string;
      },
    );

    expect(service.listDeals).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      userId: "user-1",
      role: WorkspaceRole.SELLER,
      status: "OPEN",
      pipelineId: "pipeline-1",
      contactId: "contact-1",
      page: 3,
      pageSize: 25,
    });
  });

  it("uses workspace from guard for deal detail", async () => {
    const { controller, service } = makeController();

    await controller.getDealById("deal-1", workspace as never, user as never, req as never);

    expect(service.getDealById).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      userId: "user-1",
      role: WorkspaceRole.SELLER,
      dealId: "deal-1",
    });
  });
});
