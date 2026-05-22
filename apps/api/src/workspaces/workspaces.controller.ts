import { User } from "@linyo/database";
import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { WorkspacesService } from "./workspaces.service";

export class CreateWorkspaceDto {
  name!: string;
  slug!: string;
}

@Controller("workspaces")
@UseGuards(SupabaseAuthGuard)
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Get()
  async getWorkspaces(@CurrentUser() user: User) {
    return this.workspacesService.getUserWorkspaces(user.id);
  }

  @Post()
  async createWorkspace(@CurrentUser() user: User, @Body() body: CreateWorkspaceDto) {
    return this.workspacesService.createWorkspace(user.id, body.name, body.slug);
  }
}
