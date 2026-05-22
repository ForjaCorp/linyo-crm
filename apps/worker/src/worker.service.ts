import { Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { Logger } from "@nestjs/common";

@Injectable()
export class WorkerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(WorkerService.name);

  onApplicationBootstrap() {
    this.logger.log("WorkerService initialized and ready to consume jobs.");
  }
}
