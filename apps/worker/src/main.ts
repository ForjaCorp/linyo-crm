import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { WorkerModule } from "./worker.module";

async function bootstrap() {
  const logger = new Logger("WorkerBootstrap");
  logger.log("Starting Linyo CRM Worker standalone application...");
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
  logger.log("Linyo CRM Worker successfully started.");
}
bootstrap();
