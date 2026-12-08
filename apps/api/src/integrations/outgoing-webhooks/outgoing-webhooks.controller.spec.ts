import { OutgoingWebhookStatus } from "@linyo/database";
import { describe, expect, it, vi } from "vitest";
import { OutgoingWebhooksController } from "./outgoing-webhooks.controller";

describe("OutgoingWebhooksController", () => {
  const service = {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    listDeliveries: vi.fn(),
    getDelivery: vi.fn(),
  };
  const controller = new OutgoingWebhooksController(service as never);
  const workspace = { id: "workspace-a" } as never;

  it("delegates configuration and delivery routes with the selected workspace", async () => {
    await controller.list(workspace);
    await controller.create(workspace, { id: "user-a" } as never, {
      name: "CRM",
      url: "https://hooks.example.org",
      events: ["deal.won"],
    });
    await controller.update(workspace, "hook-a", { status: OutgoingWebhookStatus.INACTIVE });
    await controller.remove(workspace, "hook-a");
    await controller.listDeliveries(workspace, "hook-a");
    await controller.listAllDeliveries(workspace);
    await controller.getDelivery(workspace, "delivery-a");

    expect(service.list).toHaveBeenCalledWith("workspace-a");
    expect(service.create).toHaveBeenCalledWith("workspace-a", "user-a", expect.any(Object));
    expect(service.update).toHaveBeenCalledWith("workspace-a", "hook-a", expect.any(Object));
    expect(service.remove).toHaveBeenCalledWith("workspace-a", "hook-a");
    expect(service.listDeliveries).toHaveBeenNthCalledWith(1, "workspace-a", "hook-a");
    expect(service.listDeliveries).toHaveBeenNthCalledWith(2, "workspace-a");
    expect(service.getDelivery).toHaveBeenCalledWith("workspace-a", "delivery-a");
  });
});
