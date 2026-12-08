import { Contact, User, Workspace, WorkspaceMember, WorkspaceRole } from "@linyo/database";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { ContactListResult, ContactsService, MergeContactsResult } from "./contacts.service";
import { MergeContactDto } from "./dto/merge-contact.dto";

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

  @Post("tags")
  @Roles(WorkspaceRole.ADMIN)
  async createTag(@ActiveWorkspace() workspace: Workspace, @Body() body: { name?: unknown }) {
    if (typeof body?.name !== "string" || !body.name.trim() || body.name.trim().length > 50) {
      throw new BadRequestException("Informe um nome de tag de até 50 caracteres");
    }
    return this.contactsService.createTag(workspace.id, body.name);
  }

  @Get("tags")
  listTags(@ActiveWorkspace() workspace: Workspace) {
    return this.contactsService.listTags(workspace.id);
  }

  @Get(":id/tags")
  listContactTags(
    @Param("id") contactId: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ) {
    return this.contactsService.listContactTags(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      contactId,
    );
  }

  @Put(":id/tags")
  async setContactTags(
    @Param("id") contactId: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: { tagIds?: unknown },
  ) {
    if (!Array.isArray(body?.tagIds) || body.tagIds.some((id) => typeof id !== "string")) {
      throw new BadRequestException("tagIds deve ser uma lista de identificadores");
    }
    return this.contactsService.setContactTags(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      contactId,
      body.tagIds,
    );
  }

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

  @Post(":sourceId/merge")
  @Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER)
  async mergeContact(
    @Param("sourceId") sourceId: string,
    @Body() body: MergeContactDto,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<MergeContactsResult> {
    this.ensureMergeContactBody(body);

    return this.contactsService.mergeContacts({
      workspaceId: workspace.id,
      sourceId,
      targetContactId: body.targetContactId,
      userId: user.id,
      role: req.membership.role,
    });
  }

  private ensureMergeContactBody(body: MergeContactDto): void {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new BadRequestException("Corpo da requisição inválido");
    }

    const keys = Object.keys(body as unknown as Record<string, unknown>);
    if (keys.length !== 1 || keys[0] !== "targetContactId") {
      throw new BadRequestException("O corpo deve conter apenas targetContactId");
    }

    if (!body.targetContactId || typeof body.targetContactId !== "string") {
      throw new BadRequestException("targetContactId é obrigatório");
    }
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
