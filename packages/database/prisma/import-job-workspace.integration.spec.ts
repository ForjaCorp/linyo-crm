import { type Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const prisma = new PrismaClient();
const workspaceIds: string[] = [];
const userIds: string[] = [];

beforeAll(async () => {
  await prisma.$connect();
});
afterAll(async () => {
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("spreadsheet import workspace constraints", () => {
  it("rejects attaching a row from another workspace to an import job", async () => {
    const suffix = crypto.randomUUID();
    const [user, first, second] = await Promise.all([
      prisma.user.create({
        data: {
          name: "Import Admin",
          email: `admin-${suffix}@example.test`,
          supabaseUserId: `user-${suffix}`,
        },
      }),
      prisma.workspace.create({ data: { name: "Import A", slug: `import-a-${suffix}` } }),
      prisma.workspace.create({ data: { name: "Import B", slug: `import-b-${suffix}` } }),
    ]);
    userIds.push(user.id);
    workspaceIds.push(first.id, second.id);
    const job = await prisma.importJob.create({
      data: {
        workspaceId: first.id,
        uploadedByUserId: user.id,
        fileKey: `workspaces/${first.id}/imports/${suffix}.csv`,
        fileName: "leads.csv",
        totalRows: 1,
        columnMapping: {},
      },
    });

    await expect(
      prisma.importJobRow.create({
        data: {
          workspaceId: second.id,
          importJobId: job.id,
          rowNumber: 2,
          rawData: { telefone: "82999999999" },
        },
      }),
    ).rejects.toMatchObject({
      code: "P2003",
    } satisfies Partial<Prisma.PrismaClientKnownRequestError>);
  });

  it("rejects linking a contact tag across workspaces", async () => {
    const suffix = crypto.randomUUID();
    const [first, second] = await Promise.all([
      prisma.workspace.create({ data: { name: "Tags A", slug: `tags-a-${suffix}` } }),
      prisma.workspace.create({ data: { name: "Tags B", slug: `tags-b-${suffix}` } }),
    ]);
    workspaceIds.push(first.id, second.id);
    const [contact, tag] = await Promise.all([
      prisma.contact.create({
        data: { workspaceId: first.id, name: "João", phoneE164: "+5582999999999" },
      }),
      prisma.tag.create({ data: { workspaceId: first.id, name: "Campanha" } }),
    ]);

    await expect(
      prisma.contactTag.create({
        data: { workspaceId: second.id, contactId: contact.id, tagId: tag.id },
      }),
    ).rejects.toMatchObject({
      code: "P2003",
    } satisfies Partial<Prisma.PrismaClientKnownRequestError>);
  });
});
