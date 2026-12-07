import { randomUUID } from "node:crypto";
import { ImportJobRowStatus, ImportJobStatus, prisma } from "@linyo/database";
import { R2Storage } from "@linyo/shared";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";
import { buildBrazilPhoneVariants } from "../common/utils/brazil-phone-variants";
import { normalizePhone } from "../common/utils/phone-normalizer";
import { buildImportErrorCsv } from "./csv-report";
import { ImportsQueue } from "./imports.queue";
import { parseSpreadsheet } from "./spreadsheet-parser";

export type ImportMapping = Record<string, string>;
const MAPPABLE_FIELDS = [
  "phone",
  "name",
  "email",
  "source",
  "campaign",
  "notes",
  "dealValue",
] as const;

@Injectable()
export class ImportsService implements OnModuleDestroy {
  constructor(private readonly queue: ImportsQueue) {}

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }

  async upload(
    workspaceId: string,
    userId: string,
    file: { originalname: string; buffer: Buffer },
  ) {
    if (file.originalname.length > 200)
      throw new BadRequestException("O nome do arquivo deve ter no máximo 200 caracteres.");
    const spreadsheet = parseSpreadsheet(file.buffer, file.originalname);
    const id = randomUUID();
    const fileKey = `workspaces/${workspaceId}/imports/${id}/${file.originalname.replace(/[^\p{L}\p{N}._-]/gu, "_")}`;
    let storage: R2Storage;
    try {
      storage = new R2Storage();
      await storage.put(
        fileKey,
        file.buffer,
        file.originalname.toLowerCase().endsWith(".xlsx")
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "text/csv; charset=utf-8",
      );
    } catch {
      throw new ServiceUnavailableException(
        "Não foi possível armazenar a planilha. Confira a configuração de arquivos.",
      );
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.importJob.create({
          data: {
            id,
            workspaceId,
            uploadedByUserId: userId,
            fileKey,
            fileName: file.originalname,
            totalRows: spreadsheet.rows.length,
            columnMapping: {},
            createDeals: false,
          },
        });
        for (let index = 0; index < spreadsheet.rows.length; index += 5000) {
          await tx.importJobRow.createMany({
            data: spreadsheet.rows.slice(index, index + 5000).map((row, rowIndex) => ({
              workspaceId,
              importJobId: id,
              rowNumber: index + rowIndex + 2,
              rawData: this.rowObject(spreadsheet.headers, row),
            })),
          });
        }
      });
    } catch (error) {
      await storage.delete(fileKey).catch(() => undefined);
      throw error;
    }
    return {
      id,
      fileName: file.originalname,
      headers: spreadsheet.headers,
      totalRows: spreadsheet.rows.length,
      status: ImportJobStatus.UPLOADED,
    };
  }

  async mapColumns(
    workspaceId: string,
    importJobId: string,
    mapping: ImportMapping,
    createDeals: boolean,
  ) {
    const job = await this.findJob(workspaceId, importJobId);
    if (job.status !== ImportJobStatus.UPLOADED)
      throw new BadRequestException(
        "O mapeamento só pode ser alterado antes de iniciar a importação.",
      );
    if (!mapping || typeof mapping !== "object" || Array.isArray(mapping) || !mapping.phone)
      throw new BadRequestException("Mapeie uma coluna para telefone.");
    for (const [field, header] of Object.entries(mapping)) {
      if (
        !(MAPPABLE_FIELDS as readonly string[]).includes(field) ||
        typeof header !== "string" ||
        !header.trim()
      )
        throw new BadRequestException("Mapeamento inválido.");
    }
    const rows = await prisma.importJobRow.findMany({
      where: { workspaceId, importJobId },
      orderBy: { rowNumber: "asc" },
    });
    const seen = new Set<string>();
    const validPhones: string[] = [];
    let duplicates = 0;
    let errors = 0;
    for (const row of rows) {
      const raw = row.rawData as Record<string, string>;
      for (const header of Object.values(mapping))
        if (!(header in raw))
          throw new BadRequestException("Uma coluna mapeada não existe na planilha.");
      const mapped = Object.fromEntries(
        Object.entries(mapping).map(([field, header]) => [field, raw[header]?.trim() ?? ""]),
      );
      try {
        if (!mapped.phone) throw new Error("Telefone obrigatório.");
        const phone = normalizePhone(mapped.phone);
        const variants = buildBrazilPhoneVariants(phone);
        mapped.phone = phone;
        if (variants.some((variant) => seen.has(variant))) {
          duplicates += 1;
        } else {
          for (const variant of variants) seen.add(variant);
          validPhones.push(phone);
        }
      } catch (error) {
        errors += 1;
      }
    }
    const allVariants = [...new Set(validPhones.flatMap(buildBrazilPhoneVariants))];
    const existingVariants = new Set<string>();
    for (let index = 0; index < allVariants.length; index += 500) {
      const contacts = await prisma.contact.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          phoneE164: { in: allVariants.slice(index, index + 500) },
        },
        select: { phoneE164: true },
      });
      for (const contact of contacts) existingVariants.add(contact.phoneE164);
    }
    const existingCount = validPhones.filter((phone) =>
      buildBrazilPhoneVariants(phone).some((variant) => existingVariants.has(variant)),
    ).length;
    await prisma.importJob.update({
      where: { id: importJobId, workspaceId },
      data: { columnMapping: mapping, createDeals, duplicateCount: duplicates, errorCount: errors },
    });
    const validRows = rows.length - duplicates - errors;
    return {
      totalRows: rows.length,
      validRows,
      newCount: validRows - existingCount,
      existingCount,
      duplicateCount: duplicates,
      errorCount: errors,
    };
  }

  async confirm(workspaceId: string, importJobId: string) {
    const job = await this.findJob(workspaceId, importJobId);
    if (
      job.status !== ImportJobStatus.UPLOADED ||
      !job.columnMapping ||
      !(job.columnMapping as ImportMapping).phone
    )
      throw new BadRequestException("Revise o mapeamento antes de confirmar.");
    if (job.totalRows - job.errorCount - job.duplicateCount < 1)
      throw new BadRequestException("A importação não tem linhas válidas para processar.");
    const claimed = await prisma.importJob.updateMany({
      where: { id: importJobId, workspaceId, status: ImportJobStatus.UPLOADED },
      data: {
        status: ImportJobStatus.PROCESSING,
        startedAt: new Date(),
        processedRows: 0,
        successCount: 0,
        errorCount: 0,
        duplicateCount: 0,
      },
    });
    if (!claimed.count) throw new BadRequestException("A importação já foi iniciada.");
    try {
      await this.queue.enqueue({ importJobId, workspaceId });
    } catch {
      await prisma.importJob.updateMany({
        where: { id: importJobId, workspaceId, status: ImportJobStatus.PROCESSING },
        data: { status: ImportJobStatus.UPLOADED, startedAt: null },
      });
      throw new ServiceUnavailableException(
        "Não foi possível iniciar o processamento. Tente novamente.",
      );
    }
    return { id: importJobId, status: ImportJobStatus.PROCESSING };
  }

  async list(workspaceId: string) {
    return prisma.importJob.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        fileName: true,
        status: true,
        totalRows: true,
        processedRows: true,
        successCount: true,
        errorCount: true,
        duplicateCount: true,
        createdAt: true,
        finishedAt: true,
      },
    });
  }

  async get(workspaceId: string, importJobId: string): Promise<unknown> {
    const job = await this.findJob(workspaceId, importJobId);
    const rows = await prisma.importJobRow.findMany({
      where: { workspaceId, importJobId },
      orderBy: { rowNumber: "asc" },
      take: 100,
      select: { rowNumber: true, status: true, errorMessage: true, rawData: true },
    });
    return {
      id: job.id,
      fileName: job.fileName,
      status: job.status,
      totalRows: job.totalRows,
      processedRows: job.processedRows,
      successCount: job.successCount,
      errorCount: job.errorCount,
      duplicateCount: job.duplicateCount,
      createdAt: job.createdAt,
      finishedAt: job.finishedAt,
      rows,
    };
  }

  async errorReport(workspaceId: string, importJobId: string): Promise<string> {
    await this.findJob(workspaceId, importJobId);
    const rows = await prisma.importJobRow.findMany({
      where: {
        workspaceId,
        importJobId,
        status: { in: [ImportJobRowStatus.ERROR, ImportJobRowStatus.DUPLICATE] },
      },
      orderBy: { rowNumber: "asc" },
      select: { rowNumber: true, errorMessage: true, rawData: true },
    });
    return buildImportErrorCsv(
      rows.map((row) => ({
        rowNumber: row.rowNumber,
        errorMessage: row.errorMessage ?? "Linha ignorada.",
        rawData: row.rawData,
      })),
    );
  }

  private async findJob(workspaceId: string, id: string) {
    const job = await prisma.importJob.findFirst({ where: { id, workspaceId } });
    if (!job) throw new NotFoundException("Importação não encontrada.");
    return job;
  }

  private rowObject(headers: string[], row: string[]): Record<string, string> {
    return Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]));
  }
}
