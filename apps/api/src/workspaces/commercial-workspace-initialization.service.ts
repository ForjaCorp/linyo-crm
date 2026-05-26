import { Prisma, StageType, prisma } from "@linyo/database";
import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class CommercialWorkspaceInitializationService {
  private readonly logger = new Logger(CommercialWorkspaceInitializationService.name);

  async initializeWorkspace(workspaceId: string, tx?: Prisma.TransactionClient) {
    const client = tx || prisma;
    this.logger.log(`Idempotently initializing commercial workspace ${workspaceId}`);

    // 1. Find or create default pipeline "Funil Principal"
    let pipeline = await client.pipeline.findFirst({
      where: {
        workspaceId,
        isDefault: true,
        deletedAt: null,
      },
    });

    if (!pipeline) {
      pipeline = await client.pipeline.create({
        data: {
          workspaceId,
          name: "Funil Principal",
          isDefault: true,
        },
      });
      this.logger.log(`Created default pipeline "Funil Principal" for workspace ${workspaceId}`);
    }

    const pipelineId = pipeline.id;

    // 2. Idempotently upsert stages
    const standardStages = [
      { key: "new_lead", name: "Novo lead", position: 0, stageType: StageType.OPEN },
      { key: "in_service", name: "Em atendimento", position: 1, stageType: StageType.OPEN },
      { key: "qualified", name: "Qualificado", position: 2, stageType: StageType.OPEN },
      { key: "offer_sent", name: "Oferta enviada", position: 3, stageType: StageType.OPEN },
      { key: "won", name: "Ganho", position: 4, stageType: StageType.WON },
      { key: "lost", name: "Perdido", position: 5, stageType: StageType.LOST },
    ];

    for (const stage of standardStages) {
      const existingStage = await client.pipelineStage.findUnique({
        where: {
          pipelineId_key: {
            pipelineId,
            key: stage.key,
          },
        },
      });

      if (!existingStage) {
        await client.pipelineStage.create({
          data: {
            workspaceId,
            pipelineId,
            key: stage.key,
            name: stage.name,
            position: stage.position,
            stageType: stage.stageType,
          },
        });
        this.logger.log(`Created stage "${stage.name}" for workspace ${workspaceId}`);
      } else {
        await client.pipelineStage.update({
          where: { id: existingStage.id },
          data: {
            name: stage.name,
            position: stage.position,
            stageType: stage.stageType,
          },
        });
      }
    }

    // 3. Idempotently upsert lost reasons
    const standardLostReasons = [
      { key: "no_response", name: "Sem resposta", position: 0 },
      { key: "price", name: "Preço", position: 1 },
      { key: "no_interest", name: "Sem interesse", position: 2 },
      { key: "competitor", name: "Comprou de concorrente", position: 3 },
      { key: "no_fit", name: "Sem fit", position: 4 },
      { key: "duplicate", name: "Duplicado", position: 5 },
      { key: "other", name: "Outro", position: 6 },
    ];

    for (const reason of standardLostReasons) {
      const existingReason = await client.lostReason.findUnique({
        where: {
          workspaceId_key: {
            workspaceId,
            key: reason.key,
          },
        },
      });

      if (!existingReason) {
        await client.lostReason.create({
          data: {
            workspaceId,
            key: reason.key,
            name: reason.name,
            position: reason.position,
            isActive: true,
          },
        });
        this.logger.log(`Created lost reason "${reason.name}" for workspace ${workspaceId}`);
      } else {
        await client.lostReason.update({
          where: { id: existingReason.id },
          data: {
            name: reason.name,
            position: reason.position,
          },
        });
      }
    }

    return pipeline;
  }
}
