import { WorkspaceRole } from "@linyo/database";
import { describe, expect, it, vi } from "vitest";
import { ContactsController } from "./contacts.controller";
import { ContactsService } from "./contacts.service";

describe("ContactsController", () => {
  const makeController = () => {
    const service = {
      createTag: vi.fn(),
      listContactTags: vi.fn(),
      setContactTags: vi.fn(),
      listContacts: vi.fn(),
      getContactById: vi.fn(),
      mergeContacts: vi.fn(),
    } as unknown as ContactsService;

    return {
      controller: new ContactsController(service),
      service,
    };
  };

  const user = { id: "user-1" };

  const workspace = { id: "workspace-1" };
  const req = { membership: { role: WorkspaceRole.MANAGER } };

  it("creates a tag using the active workspace", async () => {
    const { controller, service } = makeController();

    await controller.createTag(workspace as never, { name: " Quente " });

    expect(service.createTag).toHaveBeenCalledWith("workspace-1", " Quente ");
  });

  it("rejects empty and oversized tag names", async () => {
    const { controller, service } = makeController();

    await expect(controller.createTag(workspace as never, { name: "  " })).rejects.toThrow(
      "Informe um nome de tag de até 50 caracteres",
    );
    await expect(
      controller.createTag(workspace as never, { name: "x".repeat(51) }),
    ).rejects.toThrow("Informe um nome de tag de até 50 caracteres");
    expect(service.createTag).not.toHaveBeenCalled();
  });

  it("passes authenticated seller context when reading contact tags", async () => {
    const { controller, service } = makeController();

    await controller.listContactTags(
      "contact-1",
      workspace as never,
      user as never,
      {
        membership: { role: WorkspaceRole.SELLER },
      } as never,
    );

    expect(service.listContactTags).toHaveBeenCalledWith(
      { workspaceId: "workspace-1", userId: "user-1", role: WorkspaceRole.SELLER },
      "contact-1",
    );
  });

  it("passes authenticated seller context when replacing contact tags", async () => {
    const { controller, service } = makeController();

    await controller.setContactTags(
      "contact-1",
      workspace as never,
      user as never,
      {
        membership: { role: WorkspaceRole.SELLER },
      } as never,
      { tagIds: ["tag-1"] },
    );

    expect(service.setContactTags).toHaveBeenCalledWith(
      { workspaceId: "workspace-1", userId: "user-1", role: WorkspaceRole.SELLER },
      "contact-1",
      ["tag-1"],
    );
  });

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

  it("uses workspace from guard for contact merge and ignores external workspaceId", async () => {
    const { controller, service } = makeController();

    await controller.mergeContact(
      "11111111-1111-4111-8111-111111111111",
      {
        targetContactId: "22222222-2222-4222-8222-222222222222",
      } as never,
      workspace as never,
      user as never,
      req as never,
    );

    expect(service.mergeContacts).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      sourceId: "11111111-1111-4111-8111-111111111111",
      targetContactId: "22222222-2222-4222-8222-222222222222",
      userId: "user-1",
      role: WorkspaceRole.MANAGER,
    });
  });

  it("rejects merge bodies with extra fields", async () => {
    const { controller, service } = makeController();

    await expect(
      controller.mergeContact(
        "11111111-1111-4111-8111-111111111111",
        {
          targetContactId: "22222222-2222-4222-8222-222222222222",
          workspaceId: "workspace-malicious",
        } as never,
        workspace as never,
        user as never,
        req as never,
      ),
    ).rejects.toThrow("O corpo deve conter apenas targetContactId");

    expect(service.mergeContacts).not.toHaveBeenCalled();
  });
});
