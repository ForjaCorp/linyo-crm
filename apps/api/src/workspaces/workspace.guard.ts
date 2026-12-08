import { prisma } from "@linyo/database";
import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

@Injectable()
export class WorkspaceGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException("User not authenticated");
    }

    const workspaceId = request.headers["x-workspace-id"];

    if (!workspaceId) {
      throw new BadRequestException("Missing x-workspace-id header");
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(workspaceId)) {
      throw new BadRequestException("Invalid x-workspace-id format");
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: user.id,
        },
      },
      include: {
        workspace: true,
      },
    });

    if (
      !membership ||
      membership.status !== "active" ||
      !["active", "trialing"].includes(membership.workspace.status) ||
      membership.workspace.deletedAt
    ) {
      throw new ForbiddenException("You do not belong to this active workspace");
    }

    // Attach workspace and membership context to the request
    request.workspace = membership.workspace;
    request.membership = membership;

    return true;
  }
}
