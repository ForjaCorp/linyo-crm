import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { passportJwtSecret } from "jwks-rsa";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AuthService, type SupabaseJwtPayload } from "./auth.service";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authService: AuthService) {
    const jwksUrl = process.env.SUPABASE_JWKS_URL;
    const jwtSecret = process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET;

    if (!jwksUrl && !jwtSecret) {
      throw new Error(
        "Either SUPABASE_JWKS_URL or SUPABASE_JWT_SECRET/JWT_SECRET must be defined in environment variables",
      );
    }

    // Dynamically build strategy options based on the available verification strategy
    const options = {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      ...(jwksUrl
        ? {
            secretOrKeyProvider: passportJwtSecret({
              cache: true,
              rateLimit: true,
              jwksRequestsPerMinute: 5,
              jwksUri: jwksUrl,
            }),
            algorithms: ["RS256", "ES256"],
          }
        : {
            secretOrKey: jwtSecret,
            algorithms: ["HS256"],
          }),
    };

    // biome-ignore lint/suspicious/noExplicitAny: Passport Strategy Options are cast to avoid library-specific type mismatches
    super(options as any);
  }

  async validate(payload: SupabaseJwtPayload) {
    // Passport verifies signature and expiration due to ignoreExpiration: false.
    // We synchronize the user JIT on first successful request.
    try {
      const user = await this.authService.validateOrCreateUser(payload);
      return user;
    } catch (error) {
      // Log the real cause in development so we can diagnose without exposing details to the client.
      if (process.env.NODE_ENV !== "production") {
        console.error("[JwtStrategy] validateOrCreateUser failed:", error);
      }
      throw new UnauthorizedException("User verification failed");
    }
  }
}
