import { type Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const prisma = new PrismaClient();
const phoneE164 = "+5582999999999";
const workspaceIds: string[] = [];

async function createWorkspace(name: string) {
  const workspace = await prisma.workspace.create({
    data: { name, slug: `${name.toLowerCase().replaceAll(" ", "-")}-${crypto.randomUUID()}` },
  });
  workspaceIds.push(workspace.id);
  return workspace;
}

beforeAll(async () => {
  await prisma.$connect();
});

afterAll(async () => {
  if (workspaceIds.length > 0) {
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }
  await prisma.$disconnect();
});

describe("contact workspace isolation", () => {
  it("allows the same phone number in different workspaces", async () => {
    const firstWorkspace = await createWorkspace("Clínica Norte");
    const secondWorkspace = await createWorkspace("Clínica Sul");

    await prisma.contact.create({
      data: { workspaceId: firstWorkspace.id, name: "João Silva", phoneE164 },
    });
    await prisma.contact.create({
      data: { workspaceId: secondWorkspace.id, name: "João Silva", phoneE164 },
    });

    await expect(
      prisma.contact.count({
        where: { workspaceId: { in: [firstWorkspace.id, secondWorkspace.id] }, phoneE164 },
      }),
    ).resolves.toBe(2);
  });

  it("rejects an active duplicate phone number inside the same workspace", async () => {
    const workspace = await createWorkspace("Clínica Centro");
    await prisma.contact.create({
      data: { workspaceId: workspace.id, name: "Maria Souza", phoneE164 },
    });

    await expect(
      prisma.contact.create({
        data: { workspaceId: workspace.id, name: "Maria Souza", phoneE164 },
      }),
    ).rejects.toMatchObject({
      code: "P2002",
    } satisfies Partial<Prisma.PrismaClientKnownRequestError>);
  });

  it("allows a phone number to be reused after the previous contact is soft-deleted", async () => {
    const workspace = await createWorkspace("Clínica Leste");
    const contact = await prisma.contact.create({
      data: { workspaceId: workspace.id, name: "Ana Lima", phoneE164 },
    });

    await prisma.contact.update({ data: { deletedAt: new Date() }, where: { id: contact.id } });

    await expect(
      prisma.contact.create({ data: { workspaceId: workspace.id, name: "Ana Lima", phoneE164 } }),
    ).resolves.toMatchObject({ workspaceId: workspace.id, phoneE164 });
  });
});
