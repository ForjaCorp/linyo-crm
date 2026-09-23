import { createServer } from "node:http";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { areWorkersReady } from "./worker-readiness";
import { WorkerModule } from "./worker.module";

async function bootstrap() {
  const logger = new Logger("WorkerBootstrap");
  logger.log("Starting Linyo CRM Worker standalone application...");
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();

  const healthServer = createServer((request, response) => {
    if (request.method !== "GET" || request.url !== "/healthz") {
      response.writeHead(404).end();
      return;
    }

    const ready = areWorkersReady();
    response.writeHead(ready ? 200 : 503, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: ready ? "ok" : "not_ready" }));
  });

  healthServer.listen(4100, "127.0.0.1");
  healthServer.unref();
  logger.log("Linyo CRM Worker successfully started.");
}
bootstrap();
