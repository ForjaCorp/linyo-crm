import { User, Workspace, WorkspaceRole } from "@linyo/database";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { TasksNotesService } from "./tasks-notes.service";

interface RequestWithMembership {
  membership: { role: WorkspaceRole };
}
interface CreateNoteBody {
  content: string;
  contactId?: string;
  dealId?: string;
  conversationId?: string;
}
interface CreateTaskBody {
  title: string;
  description?: string;
  dueAt?: string;
  assignedToUserId?: string;
  contactId?: string;
  dealId?: string;
  conversationId?: string;
}

@Controller("v1")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class TasksNotesController {
  constructor(private readonly service: TasksNotesService) {}

  @Get("members")
  members(@ActiveWorkspace() workspace: Workspace) {
    return this.service.listMembers(workspace.id);
  }

  @Get("timeline")
  timeline(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Query() query: Record<string, string>,
  ): Promise<unknown> {
    return this.service.listTimeline(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      {
        contactId: query.contactId,
        dealId: query.dealId,
        conversationId: query.conversationId,
        category: query.category,
        page: positiveInt(query.page),
        pageSize: positiveInt(query.pageSize),
      },
    );
  }

  @Get("tasks")
  tasks(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Query("status") status?: string,
    @Query("contactId") contactId?: string,
  ) {
    return this.service.listTasks(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      status,
      contactId,
    );
  }

  @Post("notes")
  createNote(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: CreateNoteBody,
  ) {
    return this.service.createNote(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      body,
    );
  }

  @Patch("notes/:id")
  updateNote(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: { content: string },
  ) {
    return this.service.updateNote(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      id,
      body?.content,
    );
  }

  @Delete("notes/:id")
  deleteNote(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ) {
    return this.service.deleteNote(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      id,
    );
  }

  @Post("notes/:id/attachments")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  addNoteAttachment(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @UploadedFile()
    file: { originalname: string; mimetype: string; buffer: Buffer } | undefined,
  ) {
    return this.service.addNoteAttachment(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      id,
      file,
    );
  }

  @Get("notes/attachments/:id")
  async getNoteAttachment(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @Res() response: Response,
  ) {
    const attachment = await this.service.getNoteAttachment(workspace.id, id);
    const fallbackName = attachment.fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
    const encodedName = encodeURIComponent(attachment.fileName).replace(
      /['()*!]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    response.setHeader("Content-Type", attachment.mimeType);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader(
      "Content-Disposition",
      `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
    );
    response.send(attachment.data);
  }

  @Delete("notes/attachments/:id")
  deleteNoteAttachment(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ) {
    return this.service.deleteNoteAttachment(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      id,
    );
  }

  @Post("tasks")
  createTask(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: CreateTaskBody,
  ) {
    return this.service.createTask(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      body,
    );
  }

  @Patch("tasks/:id")
  updateTask(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: {
      title?: string;
      description?: string | null;
      dueAt?: string | null;
      assignedToUserId?: string | null;
      status?: string;
    },
  ) {
    return this.service.updateTask(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      id,
      body,
    );
  }

  @Delete("tasks/:id")
  deleteTask(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ) {
    return this.service.deleteTask(
      { workspaceId: workspace.id, userId: user.id, role: req.membership.role },
      id,
    );
  }
}

function positiveInt(value?: string): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return parsed > 0 ? parsed : undefined;
}
