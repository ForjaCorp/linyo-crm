import { WorkspaceRole } from "@linyo/database";
import { SetMetadata } from "@nestjs/common";

export const ROLES_KEY = "roles";
export const Roles = (...roles: WorkspaceRole[]) => SetMetadata(ROLES_KEY, roles);
