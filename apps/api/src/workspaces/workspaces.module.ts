import { Module } from "@nestjs/common";
import { CommercialWorkspaceInitializationService } from "./commercial-workspace-initialization.service";
import { MembersController } from "./members.controller";
import { MembersService } from "./members.service";
import { WorkspacesController } from "./workspaces.controller";
import { WorkspacesService } from "./workspaces.service";

@Module({
  controllers: [WorkspacesController, MembersController],
  providers: [WorkspacesService, MembersService, CommercialWorkspaceInitializationService],
  exports: [WorkspacesService, CommercialWorkspaceInitializationService],
})
export class WorkspacesModule {}
