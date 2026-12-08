import { Module } from "@nestjs/common";
import { ImportsController } from "./imports.controller";
import { ImportsQueue } from "./imports.queue";
import { ImportsService } from "./imports.service";

@Module({ controllers: [ImportsController], providers: [ImportsService, ImportsQueue] })
export class ImportsModule {}
