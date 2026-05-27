import { Module } from "@nestjs/common";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
import { PipelinesController } from "./pipelines.controller";
import { PipelinesService } from "./pipelines.service";

@Module({
  controllers: [PipelinesController],
  providers: [PipelinesService, CommercialWorkspaceInitializationService],
  exports: [PipelinesService],
})
export class PipelinesModule {}
