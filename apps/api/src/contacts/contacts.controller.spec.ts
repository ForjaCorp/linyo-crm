import { WorkspaceRole } from "@linyo/database";
import { describe, expect, it, vi } from "vitest";
import { ContactsController } from "./contacts.controller";
import { ContactsService } from "./contacts.service";

describe("ContactsController", () => {
  const makeController = () => {
    const service = {
      listContacts: vi.fn(),
      getContactById: vi.fn(),
    } as unknown as ContactsService;

    return {
      controller: new ContactsController(service),
      service,
    };
  };

  const user = { id: "user-1" };

  const workspace = { id: "workspace-1" };
  const req = { membership: { role: WorkspaceRole.MANAGER } };

  it("uses workspace from guard for contact list and ignores external workspaceId", async () => {
    const { controller, service } = makeController();

    await controller.listContacts(
      workspace as never,
      user as never,
      req as never,
      {
        search: "joao",
        page: "2",
        pageSize: "15",
        workspaceId: "workspace-malicious",
      } as {
        search: string;
        page: string;
        pageSize: string;
        workspaceId: string;
      },
    );

    expect(service.listContacts).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      userId: "user-1",
      role: WorkspaceRole.MANAGER,
      search: "joao",
      page: 2,
      pageSize: 15,
    });
  });

  it("uses workspace from guard for contact detail", async () => {
    const { controller, service } = makeController();

    await controller.getContactById("contact-1", workspace as never, user as never, req as never);

    expect(service.getContactById).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      userId: "user-1",
      role: WorkspaceRole.MANAGER,
      contactId: "contact-1",
    });
  });
});
