import { Module } from "@nestjs/common";
import { CommercialWorkspaceInitializationService } from "./commercial-workspace-initialization.service";
import { WorkspacesController } from "./workspaces.controller";
import { WorkspacesService } from "./workspaces.service";

@Module({
  controllers: [WorkspacesController],
  providers: [WorkspacesService, CommercialWorkspaceInitializationService],
  exports: [WorkspacesService, CommercialWorkspaceInitializationService],
})
export class WorkspacesModule {}
