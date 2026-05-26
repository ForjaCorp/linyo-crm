import { PrismaClient, StageType } from "@prisma/client";

const prisma = new PrismaClient();

async function initializeWorkspace(workspaceId: string) {
  console.log(`Initializing workspace: ${workspaceId}...`);

  // 1. Find or create default pipeline "Funil Principal"
  let pipeline = await prisma.pipeline.findFirst({
    where: {
      workspaceId,
      isDefault: true,
      deletedAt: null,
    },
  });

  if (!pipeline) {
    pipeline = await prisma.pipeline.create({
      data: {
        workspaceId,
        name: "Funil Principal",
        isDefault: true,
      },
    });
    console.log(`  Created default pipeline "Funil Principal"`);
  } else {
    console.log(`  Found existing default pipeline "Funil Principal"`);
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
    const existingStage = await prisma.pipelineStage.findUnique({
      where: {
        pipelineId_key: {
          pipelineId,
          key: stage.key,
        },
      },
    });

    if (!existingStage) {
      await prisma.pipelineStage.create({
        data: {
          workspaceId,
          pipelineId,
          key: stage.key,
          name: stage.name,
          position: stage.position,
          stageType: stage.stageType,
        },
      });
      console.log(`    Created stage: ${stage.key} (${stage.name})`);
    } else {
      // Update name/position/type to ensure consistency
      await prisma.pipelineStage.update({
        where: { id: existingStage.id },
        data: {
          name: stage.name,
          position: stage.position,
          stageType: stage.stageType,
        },
      });
      console.log(`    Updated/Verified stage: ${stage.key} (${stage.name})`);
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
    const existingReason = await prisma.lostReason.findUnique({
      where: {
        workspaceId_key: {
          workspaceId,
          key: reason.key,
        },
      },
    });

    if (!existingReason) {
      await prisma.lostReason.create({
        data: {
          workspaceId,
          key: reason.key,
          name: reason.name,
          position: reason.position,
          isActive: true,
        },
      });
      console.log(`    Created lost reason: ${reason.key} (${reason.name})`);
    } else {
      await prisma.lostReason.update({
        where: { id: existingReason.id },
        data: {
          name: reason.name,
          position: reason.position,
        },
      });
      console.log(`    Updated/Verified lost reason: ${reason.key} (${reason.name})`);
    }
  }
}

async function main() {
  console.log("Running seed/backfill...");

  // Fetch all existing workspaces
  const workspaces = await prisma.workspace.findMany({
    where: { deletedAt: null },
  });

  for (const workspace of workspaces) {
    await initializeWorkspace(workspace.id);
  }

  console.log("Seed/backfill completed successfully!");
}

main()
  .catch((e) => {
    console.error("Error during seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
