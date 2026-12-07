import { prisma } from "@linyo/database";
import { Injectable, UnauthorizedException } from "@nestjs/common";

export interface SupabaseJwtPayload {
  sub: string;
  email: string;
  user_metadata?: {
    name?: string;
    avatar_url?: string;
  };
}

@Injectable()
export class AuthService {
  async validateOrCreateUser(payload: SupabaseJwtPayload) {
    const supabaseUserId = payload.sub;
    const email = payload.email;
    const name = payload.user_metadata?.name || payload.email?.split("@")[0] || "User";
    const avatarUrl = payload.user_metadata?.avatar_url || null;

    if (!supabaseUserId || !email) {
      throw new UnauthorizedException("Invalid Supabase JWT payload");
    }

    // Find user locally by supabaseUserId
    let user = await prisma.user.findUnique({
      where: { supabaseUserId },
    });

    if (!user) {
      // Check if email already exists locally (e.g. if created by seed or pre-invited)
      user = await prisma.user.findUnique({
        where: { email },
      });

      if (user) {
        // Link supabaseUserId to existing user
        user = await prisma.user.update({
          where: { id: user.id },
          data: { supabaseUserId, name, avatarUrl },
        });
      } else {
        // Create user locally
        user = await prisma.user.create({
          data: {
            supabaseUserId,
            email,
            name,
            avatarUrl,
            status: "active",
          },
        });
      }
    }

    if (user.status !== "active") {
      throw new UnauthorizedException("User is not active");
    }

    return user;
  }
}
