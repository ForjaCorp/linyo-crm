import { User, Workspace, WorkspaceMember, WorkspaceRole } from "@linyo/database";
import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "./active-workspace.decorator";
import { MembersService } from "./members.service";
import { WorkspaceGuard } from "./workspace.guard";

class InviteMemberDto {
  email!: string;
  role!: WorkspaceRole;
}

class ChangeMemberRoleDto {
  role!: WorkspaceRole;
}

class AcceptInviteDto {
  token!: string;
}

@Controller("workspaces")
@UseGuards(SupabaseAuthGuard)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get("members")
  @UseGuards(WorkspaceGuard, RolesGuard)
  @Roles(WorkspaceRole.ADMIN)
  list(@ActiveWorkspace() workspace: Workspace) {
    return this.membersService.list(workspace.id);
  }

  @Post("members/invites")
  @UseGuards(WorkspaceGuard, RolesGuard)
  @Roles(WorkspaceRole.ADMIN)
  invite(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Body() body: InviteMemberDto,
  ) {
    return this.membersService.invite(workspace.id, user.id, body.email, body.role);
  }

  @Post("invitations/accept")
  accept(@CurrentUser() user: User, @Body() body: AcceptInviteDto) {
    return this.membersService.accept(body.token, user.id, user.email);
  }

  @Patch("members/:memberId/role")
  @UseGuards(WorkspaceGuard, RolesGuard)
  @Roles(WorkspaceRole.ADMIN)
  changeRole(
    @ActiveWorkspace() workspace: Workspace,
    @Param("memberId") memberId: string,
    @Body() body: ChangeMemberRoleDto,
  ) {
    return this.membersService.changeRole(workspace.id, memberId, body.role);
  }

  @Delete("members/:memberId")
  @UseGuards(WorkspaceGuard, RolesGuard)
  @Roles(WorkspaceRole.ADMIN)
  remove(@ActiveWorkspace() workspace: Workspace, @Param("memberId") memberId: string) {
    return this.membersService.remove(workspace.id, memberId);
  }
}
