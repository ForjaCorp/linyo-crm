import { Injectable, InternalServerErrorException, UnauthorizedException } from "@nestjs/common";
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
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      const diagnosticError = error as {
        code?: unknown;
        meta?: { target?: unknown };
      } | null;
      const code =
        typeof diagnosticError?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(diagnosticError.code)
          ? diagnosticError.code
          : undefined;
      const target = diagnosticError?.meta?.target;
      const metaTarget =
        Array.isArray(target) &&
        target.length <= 5 &&
        target.every(
          (field) => typeof field === "string" && /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/.test(field),
        )
          ? target
          : undefined;
      const errorType =
        error instanceof Error && /^[A-Za-z][A-Za-z0-9_$]{0,63}$/.test(error.name)
          ? error.name
          : "UnknownError";

      // Keep credentials, JWT claims, and raw database messages out of server logs.
      console.error("[JwtStrategy] User sync failed", {
        errorType,
        ...(code ? { code } : {}),
        ...(metaTarget ? { metaTarget } : {}),
      });

      // Database and other internal failures must not be misreported as invalid auth.
      throw new InternalServerErrorException("User verification failed");
    }
  }
}
