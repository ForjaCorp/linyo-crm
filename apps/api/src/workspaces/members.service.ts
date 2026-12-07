import { createHash, randomBytes } from "node:crypto";
import { WorkspaceRole, prisma } from "@linyo/database";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const roles = Object.values(WorkspaceRole);

@Injectable()
export class MembersService {
  async list(workspaceId: string) {
    const [members, invites] = await Promise.all([
      prisma.workspaceMember.findMany({
        where: { workspaceId },
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      }),
      prisma.workspaceInvite.findMany({
        where: {
          workspaceId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return { members, invites };
  }

  async invite(workspaceId: string, createdById: string, emailInput: string, role: WorkspaceRole) {
    if (typeof emailInput !== "string") {
      throw new BadRequestException("Informe um e-mail válido");
    }
    const email = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("Informe um e-mail válido");
    }
    if (!roles.includes(role)) {
      throw new BadRequestException("Papel inválido");
    }

    const invitedUser = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });
    if (invitedUser) {
      const member = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: invitedUser.id } },
      });
      if (member?.status === "active") {
        throw new ConflictException("Esta pessoa já participa do workspace");
      }
    }

    const token = randomBytes(32).toString("base64url");
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.workspaceInvite.updateMany({
        where: { workspaceId, email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.workspaceInvite.create({
        data: {
          workspaceId,
          email,
          role,
          tokenHash: this.hashToken(token),
          expiresAt: new Date(now.getTime() + INVITE_LIFETIME_MS),
          createdById,
        },
      });
    });

    return { token, email, role, expiresAt: new Date(now.getTime() + INVITE_LIFETIME_MS) };
  }

  async accept(token: string, userId: string, userEmail: string) {
    if (typeof token !== "string" || !token || token.length > 128) {
      throw new BadRequestException("Convite inválido ou expirado");
    }
    const invite = await prisma.workspaceInvite.findUnique({
      where: { tokenHash: this.hashToken(token) },
    });
    const now = new Date();
    if (!invite || invite.acceptedAt || invite.revokedAt || invite.expiresAt <= now) {
      throw new ConflictException("Convite inválido, expirado ou já utilizado");
    }
    if (invite.email !== userEmail.trim().toLowerCase()) {
      throw new ForbiddenException("Entre com o e-mail para o qual o convite foi enviado");
    }

    await prisma.$transaction(
      async (tx) => {
        const consumed = await tx.workspaceInvite.updateMany({
          where: {
            id: invite.id,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          data: { acceptedAt: now },
        });
        if (consumed.count !== 1) {
          throw new ConflictException("Convite inválido, expirado ou já utilizado");
        }

        await tx.workspaceMember.upsert({
          where: {
            workspaceId_userId: { workspaceId: invite.workspaceId, userId },
          },
          create: {
            workspaceId: invite.workspaceId,
            userId,
            role: invite.role,
            status: "active",
          },
          update: { role: invite.role, status: "active" },
        });
      },
      { isolationLevel: "Serializable" },
    );

    return { workspaceId: invite.workspaceId };
  }

  async changeRole(workspaceId: string, memberId: string, role: WorkspaceRole) {
    if (!roles.includes(role)) {
      throw new BadRequestException("Papel inválido");
    }
    return prisma.$transaction(
      async (tx) => {
        const member = await tx.workspaceMember.findFirst({
          where: { id: memberId, workspaceId, status: "active" },
        });
        if (!member) throw new NotFoundException("Membro não encontrado neste workspace");
        if (member.role === WorkspaceRole.ADMIN && role !== WorkspaceRole.ADMIN) {
          const owners = await tx.workspaceMember.count({
            where: { workspaceId, role: WorkspaceRole.ADMIN, status: "active" },
          });
          if (owners <= 1) {
            throw new ConflictException("O workspace precisa manter pelo menos um administrador");
          }
        }
        return tx.workspaceMember.update({ where: { id: memberId }, data: { role } });
      },
      { isolationLevel: "Serializable" },
    );
  }

  async remove(workspaceId: string, memberId: string) {
    return prisma.$transaction(
      async (tx) => {
        const member = await tx.workspaceMember.findFirst({
          where: { id: memberId, workspaceId, status: "active" },
        });
        if (!member) throw new NotFoundException("Membro não encontrado neste workspace");
        if (member.role === WorkspaceRole.ADMIN) {
          const owners = await tx.workspaceMember.count({
            where: { workspaceId, role: WorkspaceRole.ADMIN, status: "active" },
          });
          if (owners <= 1) {
            throw new ConflictException("O último administrador não pode ser removido");
          }
        }
        return tx.workspaceMember.update({ where: { id: memberId }, data: { status: "disabled" } });
      },
      { isolationLevel: "Serializable" },
    );
  }

  private hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }
}
