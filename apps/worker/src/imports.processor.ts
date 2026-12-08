import {
  DealStatus,
  ImportJobRowStatus,
  ImportJobStatus,
  IngestionMethod,
  Prisma,
  SourceChannel,
  SourcePlatform,
  StageType,
  TouchpointType,
  prisma,
} from "@linyo/database";
import {
  IMPORTS_QUEUE,
  type ImportJobData,
  buildBrazilPhoneVariants,
  normalizePhoneValue,
} from "@linyo/shared";
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { type Job, Worker } from "bullmq";
import { enqueueAutomationEvent } from "./automation-event-queue";

const redisUrl = () => {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL não configurada.");
  return process.env.REDIS_URL;
};

function resolveSource(value?: string): SourcePlatform {
  const normalized = value?.trim().toUpperCase().replace(/[ -]/g, "_");
  return Object.values(SourcePlatform).includes(normalized as SourcePlatform)
    ? (normalized as SourcePlatform)
    : normalized
      ? SourcePlatform.OTHER
      : SourcePlatform.UNKNOWN;
}

function parseValue(value?: string): number | undefined {
  if (!value?.trim()) return undefined;
  const normalized = value
    .replace(/R\$\s?/i, "")
    .replace(/\./g, "")
    .replace(",", ".")
    .trim();
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount < 0 || amount > 99_999_999.99)
    throw new Error("Valor da oportunidade inválido.");
  return amount;
}

@Injectable()
export class ImportsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ImportsProcessor.name);
  private worker: Worker<ImportJobData> | null = null;

  onModuleInit(): void {
    this.worker = new Worker<ImportJobData>(IMPORTS_QUEUE, (job) => this.process(job), {
      connection: { url: redisUrl() },
    });
    this.worker.on("failed", (job, error) => {
      this.logger.error(`Import ${job?.data.importJobId ?? "unknown"}: ${error.message}`);
      if (job && job.attemptsMade >= (job.opts.attempts ?? 1))
        void this.failJob(job.data).catch((failure) =>
          this.logger.error(
            `Could not finalize import ${job.data.importJobId}: ${failure instanceof Error ? failure.message : "unknown error"}`,
          ),
        );
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    this.worker = null;
  }

  async process(job: Job<ImportJobData>): Promise<void> {
    const { importJobId, workspaceId } = job.data;
    const importJob = await prisma.importJob.findFirst({ where: { id: importJobId, workspaceId } });
    if (!importJob || importJob.status === ImportJobStatus.COMPLETED) return;
    if (importJob.status !== ImportJobStatus.PROCESSING) return;
    const storedMapping = importJob.columnMapping as Record<string, unknown>;
    const bulkTagIds = Array.isArray(storedMapping.__bulkTagIds)
      ? storedMapping.__bulkTagIds.filter((id): id is string => typeof id === "string")
      : [];
    const mapping = Object.fromEntries(
      Object.entries(storedMapping).filter(([field]) => field !== "__bulkTagIds"),
    ) as Record<string, string>;
    const rows = await prisma.importJobRow.findMany({
      where: { workspaceId, importJobId },
      orderBy: { rowNumber: "asc" },
    });
    const seen = new Set<string>();
    for (const row of rows) {
      const raw = row.rawData as Record<string, string>;
      const mapped = Object.fromEntries(
        Object.entries(mapping).map(([field, header]) => [field, raw[header]?.trim() ?? ""]),
      ) as Record<string, string>;
      let phone: string;
      try {
        phone = normalizePhoneValue(mapped.phone ?? "");
      } catch (error) {
        await this.finishRow(
          workspaceId,
          importJobId,
          row.id,
          ImportJobRowStatus.ERROR,
          error instanceof Error ? error.message : "Telefone inválido.",
          mapped,
        );
        continue;
      }
      const variants = buildBrazilPhoneVariants(phone);
      if (variants.some((variant) => seen.has(variant))) {
        await this.finishRow(
          workspaceId,
          importJobId,
          row.id,
          ImportJobRowStatus.DUPLICATE,
          "Telefone repetido nesta planilha; somente a primeira ocorrência será processada.",
          mapped,
        );
        continue;
      }
      for (const variant of variants) seen.add(variant);
      await this.processRow(
        workspaceId,
        importJobId,
        row.id,
        row.rowNumber,
        phone,
        mapped,
        bulkTagIds,
        importJob.createDeals,
        importJob.uploadedByUserId,
      );
    }
    await prisma.importJob.updateMany({
      where: { id: importJobId, workspaceId, status: ImportJobStatus.PROCESSING },
      data: { status: ImportJobStatus.COMPLETED, finishedAt: new Date() },
    });
  }

  private async processRow(
    workspaceId: string,
    importJobId: string,
    rowId: string,
    rowNumber: number,
    phone: string,
    mapped: Record<string, string>,
    bulkTagIds: string[],
    createDeals: boolean,
    userId: string,
  ): Promise<void> {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const claim = await tx.importJobRow.updateMany({
          where: { id: rowId, workspaceId, importJobId, status: ImportJobRowStatus.PENDING },
          data: { status: ImportJobRowStatus.PROCESSING },
        });
        if (!claim.count) return null;
        const candidates = await tx.contact.findMany({
          where: {
            workspaceId,
            phoneE164: { in: buildBrazilPhoneVariants(phone) },
            deletedAt: null,
          },
        });
        const contact =
          candidates.find((candidate) => candidate.phoneE164 === phone) ?? candidates[0];
        const contactCreated = !contact;
        const name = mapped.name || mapped.email?.split("@")[0] || "Lead importado";
        if (mapped.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mapped.email))
          throw new Error("E-mail inválido.");
        const sourcePlatform = resolveSource(mapped.source);
        const finalContact = contact
          ? await tx.contact.update({
              where: { id: contact.id, workspaceId },
              data: {
                ...(contact.name ? {} : { name }),
                ...(contact.email || !mapped.email ? {} : { email: mapped.email }),
                lastSource: sourcePlatform,
              },
            })
          : await tx.contact.create({
              data: {
                workspaceId,
                phoneE164: phone,
                name,
                email: mapped.email || null,
                createdById: userId,
                originalSource: sourcePlatform,
                lastSource: sourcePlatform,
              },
            });
        const leadEvent = await tx.leadEvent.create({
          data: {
            workspaceId,
            contactId: finalContact.id,
            ingestionMethod: IngestionMethod.SPREADSHEET_IMPORT,
            eventType: "spreadsheet_imported",
            sourcePlatform,
            sourcePlatformRaw: sourcePlatform === SourcePlatform.OTHER ? mapped.source : null,
            sourceChannel: SourceChannel.UNKNOWN,
            campaignName: mapped.campaign || null,
            occurredAt: new Date(),
          },
        });
        await tx.contact.update({
          where: { id: finalContact.id, workspaceId },
          data: {
            ...(finalContact.firstLeadEventId ? {} : { firstLeadEventId: leadEvent.id }),
            lastLeadEventId: leadEvent.id,
          },
        });
        const tagNames = [
          ...new Set(
            (mapped.tags ?? "")
              .split(/[;,]/)
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        ];
        if (tagNames.length > 20 || tagNames.some((tag) => tag.length > 50))
          throw new Error("Use no máximo 20 tags, com até 50 caracteres cada.");
        for (const name of tagNames) {
          let tag = await tx.tag.findFirst({ where: { workspaceId, name, deletedAt: null } });
          if (!tag) tag = await tx.tag.create({ data: { workspaceId, name } });
          await tx.contactTag.createMany({
            data: [{ workspaceId, contactId: finalContact.id, tagId: tag.id }],
            skipDuplicates: true,
          });
        }
        if (bulkTagIds.length) {
          const tags = await tx.tag.findMany({
            where: { workspaceId, id: { in: bulkTagIds }, deletedAt: null },
            select: { id: true },
          });
          if (tags.length !== bulkTagIds.length)
            throw new Error("Uma tag selecionada não está mais disponível neste workspace.");
          await tx.contactTag.createMany({
            data: tags.map(({ id }) => ({ workspaceId, contactId: finalContact.id, tagId: id })),
            skipDuplicates: true,
          });
        }
        if (mapped.notes?.trim()) {
          if (mapped.notes.length > 5000)
            throw new Error("A observação deve ter até 5 mil caracteres.");
          await tx.note.create({
            data: {
              workspaceId,
              contactId: finalContact.id,
              createdByUserId: userId,
              content: mapped.notes.trim(),
            },
          });
        }
        const dealId = createDeals
          ? await this.upsertDeal(
              tx,
              workspaceId,
              finalContact.id,
              leadEvent.id,
              name,
              parseValue(mapped.dealValue),
            )
          : null;
        const savedRow = await tx.importJobRow.updateMany({
          where: { id: rowId, workspaceId, importJobId, status: ImportJobRowStatus.PROCESSING },
          data: {
            status: ImportJobRowStatus.PROCESSED,
            mappedData: mapped,
            contactId: finalContact.id,
            leadEventId: leadEvent.id,
            dealId,
            processedAt: new Date(),
            errorMessage: null,
          },
        });
        if (!savedRow.count)
          throw new Error("A linha da importação foi alterada durante o processamento.");
        await tx.importJob.update({
          where: { workspaceId_id: { workspaceId, id: importJobId } },
          data: { processedRows: { increment: 1 }, successCount: { increment: 1 } },
        });
        return { contactId: finalContact.id, leadEventId: leadEvent.id, contactCreated };
      });
      if (result) {
        if (result.contactCreated)
          await enqueueAutomationEvent({
            workspaceId,
            eventId: `contact-${result.contactId}`,
            eventType: "CONTACT_CREATED",
            contactId: result.contactId,
          });
        this.logger.debug(`Imported row ${rowNumber} for workspace ${workspaceId}`);
      }
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError ||
        error instanceof Prisma.PrismaClientInitializationError ||
        error instanceof Prisma.PrismaClientUnknownRequestError
      )
        throw error;
      await this.finishRow(
        workspaceId,
        importJobId,
        rowId,
        ImportJobRowStatus.ERROR,
        error instanceof Error ? error.message : "Não foi possível importar esta linha.",
        mapped,
      );
    }
  }

  private async upsertDeal(
    tx: Prisma.TransactionClient,
    workspaceId: string,
    contactId: string,
    leadEventId: string,
    name: string,
    value?: number,
  ): Promise<string> {
    const existing = await tx.deal.findFirst({
      where: { workspaceId, contactId, status: DealStatus.OPEN, deletedAt: null },
    });
    if (existing) {
      await tx.deal.update({
        where: { id: existing.id, workspaceId },
        data: { lastTouchLeadEventId: leadEventId },
      });
      await tx.dealTouchpoint.create({
        data: {
          workspaceId,
          dealId: existing.id,
          contactId,
          leadEventId,
          touchpointType: TouchpointType.REENTRY,
          occurredAt: new Date(),
        },
      });
      return existing.id;
    }
    const pipeline = await tx.pipeline.findFirst({
      where: { workspaceId, deletedAt: null },
      include: {
        stages: {
          where: { stageType: StageType.OPEN, deletedAt: null },
          orderBy: { position: "asc" },
          take: 1,
        },
      },
    });
    const stage = pipeline?.stages[0];
    if (!pipeline || !stage)
      throw new Error("O workspace não tem uma etapa aberta para criar oportunidades.");
    const deal = await tx.deal.create({
      data: {
        workspaceId,
        contactId,
        pipelineId: pipeline.id,
        pipelineStageId: stage.id,
        title: name,
        value: value ?? null,
        createdFromLeadEventId: leadEventId,
        firstTouchLeadEventId: leadEventId,
        lastTouchLeadEventId: leadEventId,
      },
    });
    await tx.dealTouchpoint.create({
      data: {
        workspaceId,
        dealId: deal.id,
        contactId,
        leadEventId,
        touchpointType: TouchpointType.CREATED_FROM,
        occurredAt: new Date(),
      },
    });
    return deal.id;
  }

  private async finishRow(
    workspaceId: string,
    importJobId: string,
    rowId: string,
    status: ImportJobRowStatus,
    message: string,
    mapped: Record<string, string>,
  ) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.importJobRow.updateMany({
        where: {
          id: rowId,
          workspaceId,
          importJobId,
          status: { in: [ImportJobRowStatus.PENDING, ImportJobRowStatus.PROCESSING] },
        },
        data: { status, mappedData: mapped, errorMessage: message, processedAt: new Date() },
      });
      if (!updated.count) return;
      await tx.importJob.update({
        where: { workspaceId_id: { workspaceId, id: importJobId } },
        data: {
          processedRows: { increment: 1 },
          ...(status === ImportJobRowStatus.DUPLICATE
            ? { duplicateCount: { increment: 1 } }
            : { errorCount: { increment: 1 } }),
        },
      });
    });
  }

  private async failJob(data: ImportJobData): Promise<void> {
    const job = await prisma.importJob.findFirst({
      where: {
        id: data.importJobId,
        workspaceId: data.workspaceId,
        status: ImportJobStatus.PROCESSING,
      },
    });
    if (!job) return;
    const failedRows = await prisma.importJobRow.updateMany({
      where: {
        workspaceId: data.workspaceId,
        importJobId: data.importJobId,
        status: { in: [ImportJobRowStatus.PENDING, ImportJobRowStatus.PROCESSING] },
      },
      data: {
        status: ImportJobRowStatus.ERROR,
        errorMessage: "O processamento foi interrompido após novas tentativas.",
        processedAt: new Date(),
      },
    });
    await prisma.importJob.updateMany({
      where: {
        id: data.importJobId,
        workspaceId: data.workspaceId,
        status: ImportJobStatus.PROCESSING,
      },
      data: {
        status: ImportJobStatus.FAILED,
        errorCount: { increment: failedRows.count },
        processedRows: { increment: failedRows.count },
        finishedAt: new Date(),
      },
    });
  }
}
