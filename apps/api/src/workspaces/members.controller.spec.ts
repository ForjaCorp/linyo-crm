import { WorkspaceRole } from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MembersController } from "./members.controller";
import { MembersService } from "./members.service";

describe("MembersController", () => {
  const membersService = {
    list: vi.fn(),
    invite: vi.fn(),
    accept: vi.fn(),
    changeRole: vi.fn(),
    remove: vi.fn(),
  };
  const controller = new MembersController(membersService as unknown as MembersService);

  beforeEach(() => vi.clearAllMocks());

  it("lists members in the active workspace", () => {
    const workspace = { id: "workspace-a" };
    controller.list(workspace as never);
    expect(membersService.list).toHaveBeenCalledWith(workspace.id);
  });

  it("creates invitations for the active workspace and current user", () => {
    const workspace = { id: "workspace-a" };
    const user = { id: "admin-id" };
    const body = { email: "member@example.com", role: WorkspaceRole.SELLER };
    controller.invite(workspace as never, user as never, body);
    expect(membersService.invite).toHaveBeenCalledWith(
      workspace.id,
      user.id,
      body.email,
      body.role,
    );
  });

  it("accepts an invitation for the current user", () => {
    const user = { id: "user-id", email: "member@example.com" };
    const body = { token: "secret-token" };
    controller.accept(user as never, body);
    expect(membersService.accept).toHaveBeenCalledWith(body.token, user.id, user.email);
  });

  it("changes a role within the active workspace", () => {
    const workspace = { id: "workspace-a" };
    const body = { role: WorkspaceRole.MANAGER };
    controller.changeRole(workspace as never, "member-id", body);
    expect(membersService.changeRole).toHaveBeenCalledWith(workspace.id, "member-id", body.role);
  });

  it("removes a member within the active workspace", () => {
    const workspace = { id: "workspace-a" };
    controller.remove(workspace as never, "member-id");
    expect(membersService.remove).toHaveBeenCalledWith(workspace.id, "member-id");
  });
});
