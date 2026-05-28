// Load monorepo root .env before NestJS initializes any module.
// process.cwd() is the repo root when running via `pnpm --filter` from the monorepo root.
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
require("dotenv").config({ path: require("node:path").resolve(process.cwd(), ".env") });

import { NestFactory } from "@nestjs/core";
import { json, urlencoded } from "express";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
  });

  // Evolution webhooks can exceed the default 100kb parser limit when they
  // include richer metadata/base64 payloads. Keep a moderate limit for the
  // webhook route and a smaller global limit for the rest of the API.
  app.use("/v1/webhooks/evolution", json({ limit: "2mb" }));
  app.use("/v1/webhooks/evolution", urlencoded({ extended: true, limit: "2mb" }));
  app.use(json({ limit: "1mb" }));
  app.use(urlencoded({ extended: true, limit: "1mb" }));
  app.enableCors();
  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
