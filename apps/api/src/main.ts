// Load monorepo root .env before NestJS initializes any module.
// process.cwd() is the repo root when running via `pnpm --filter` from the monorepo root.
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
require("dotenv").config({ path: require("node:path").resolve(process.cwd(), ".env") });

import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
