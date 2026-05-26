import { Contact, User, Workspace, WorkspaceMember, WorkspaceRole } from "@linyo/database";
import { Controller, Get, Param, Query, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { ContactListResult, ContactsService } from "./contacts.service";

interface ContactListQuery {
  search?: string;
  page?: string;
  pageSize?: string;
}

interface RequestWithMembership {
  membership: WorkspaceMember;
}

@Controller("v1/contacts")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  async listContacts(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Query() query: ContactListQuery,
  ): Promise<ContactListResult> {
    return this.contactsService.listContacts({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
      search: query.search,
      page: this.parsePositiveInt(query.page),
      pageSize: this.parsePositiveInt(query.pageSize),
    });
  }

  @Get(":id")
  async getContactById(
    @Param("id") contactId: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<Contact> {
    return this.contactsService.getContactById({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
      contactId,
    });
  }

  private parsePositiveInt(value?: string): number | undefined {
    if (!value) {
      return undefined;
    }

    if (!/^\d+$/.test(value)) {
      return undefined;
    }

    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      return undefined;
    }

    return parsed;
  }
}
