import { prisma } from "@linyo/database";
import { WorkspaceRole } from "@linyo/database";
import { ConflictException, Injectable } from "@nestjs/common";

@Injectable()
export class WorkspacesService {
  async getUserWorkspaces(userId: string) {
    const memberships = await prisma.workspaceMember.findMany({
      where: {
        userId,
        status: "active",
      },
      include: {
        workspace: true,
      },
    });

    return memberships.map((membership) => ({
      ...membership.workspace,
      role: membership.role,
    }));
  }

  async createWorkspace(userId: string, name: string, slug: string) {
    // Check if slug is already taken
    const existing = await prisma.workspace.findUnique({
      where: { slug },
    });

    if (existing) {
      throw new ConflictException("A workspace with this slug already exists");
    }

    // Run creation and membership in a transaction
    return await prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name,
          slug,
          status: "active",
        },
      });

      const membership = await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId,
          role: WorkspaceRole.ADMIN,
          status: "active",
        },
      });

      return {
        ...workspace,
        role: membership.role,
      };
    });
  }
}
