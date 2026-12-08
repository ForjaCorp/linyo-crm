import { Deal, DealStatus, Pipeline, PipelineStage, WorkspaceRole, prisma } from "@linyo/database";
import { Injectable } from "@nestjs/common";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";

export interface GetBoardParams {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

export type DealWithContact = Deal & {
  contact: {
    id: string;
    name: string;
    phoneE164: string | null;
    email: string | null;
  };
};

export type PipelineStageWithDeals = PipelineStage & {
  deals: DealWithContact[];
};

export interface BoardResult {
  pipeline: Pipeline;
  stages: PipelineStageWithDeals[];
}

@Injectable()
export class PipelinesService {
  constructor(
    private readonly commercialWorkspaceInitializationService: CommercialWorkspaceInitializationService,
  ) {}

  async getDefaultBoard(params: GetBoardParams): Promise<BoardResult> {
    const { workspaceId, userId, role } = params;

    // 1. Idempotently initialize the workspace to ensure pipeline/stages exist
    const pipeline =
      await this.commercialWorkspaceInitializationService.initializeWorkspace(workspaceId);

    // 2. Fetch stages ordered by position
    const stages = await prisma.pipelineStage.findMany({
      where: {
        workspaceId,
        pipelineId: pipeline.id,
        deletedAt: null,
      },
      orderBy: {
        position: "asc",
      },
    });

    // 3. Fetch only OPEN deals for this pipeline (excludes WON, LOST, DISCARDED)
    const deals = await prisma.deal.findMany({
      where: {
        workspaceId,
        pipelineId: pipeline.id,
        status: DealStatus.OPEN,
        deletedAt: null,
        // SELLER can only see their own deals
        ...(role === WorkspaceRole.SELLER ? { ownerId: userId } : {}),
      },
      include: {
        contact: {
          select: {
            id: true,
            name: true,
            phoneE164: true,
            email: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc", // Default sorting for deals inside columns
      },
    });

    // 4. Group deals by stage
    const stagesWithDeals: PipelineStageWithDeals[] = stages.map((stage) => {
      return {
        ...stage,
        deals: deals.filter((deal) => deal.pipelineStageId === stage.id) as DealWithContact[],
      };
    });

    return {
      pipeline,
      stages: stagesWithDeals,
    };
  }
}
