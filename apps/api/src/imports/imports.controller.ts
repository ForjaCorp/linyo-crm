import { WorkspaceRole } from "@linyo/database";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { type ImportMapping, ImportsService } from "./imports.service";

type WorkspaceRequest = { user: { id: string } };

@Controller("v1/imports")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN)
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Post("upload")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  upload(
    @UploadedFile() file: { originalname: string; buffer: Buffer } | undefined,
    @ActiveWorkspace() workspace: { id: string },
    @Req() request: WorkspaceRequest,
  ) {
    if (!file) throw new BadRequestException("Selecione um arquivo CSV ou XLSX.");
    return this.importsService.upload(workspace.id, request.user.id, file);
  }

  @Get()
  list(@ActiveWorkspace() workspace: { id: string }) {
    return this.importsService.list(workspace.id);
  }

  @Get(":id/errors.csv")
  async errorReport(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: { id: string },
    @Res() response: Response,
  ) {
    const csv = await this.importsService.errorReport(workspace.id, id);
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", `attachment; filename="import-${id}-errors.csv"`);
    response.send(csv);
  }

  @Get(":id")
  get(@Param("id") id: string, @ActiveWorkspace() workspace: { id: string }): Promise<unknown> {
    return this.importsService.get(workspace.id, id);
  }

  @Patch(":id/mapping")
  map(
    @Param("id") id: string,
    @Body() body: { mapping: ImportMapping; createDeals?: boolean; bulkTagIds?: unknown },
    @ActiveWorkspace() workspace: { id: string },
  ) {
    if (
      body?.bulkTagIds !== undefined &&
      (!Array.isArray(body.bulkTagIds) ||
        body.bulkTagIds.some((tagId) => typeof tagId !== "string"))
    ) {
      throw new BadRequestException("bulkTagIds deve ser uma lista de identificadores.");
    }
    return this.importsService.mapColumns(
      workspace.id,
      id,
      body?.mapping,
      body?.createDeals === true,
      (body?.bulkTagIds as string[] | undefined) ?? [],
    );
  }

  @Post(":id/confirm")
  confirm(@Param("id") id: string, @ActiveWorkspace() workspace: { id: string }) {
    return this.importsService.confirm(workspace.id, id);
  }
}
