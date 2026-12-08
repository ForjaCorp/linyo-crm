import { Module } from "@nestjs/common";
import { TasksNotesController } from "./tasks-notes.controller";
import { TasksNotesService } from "./tasks-notes.service";

@Module({ controllers: [TasksNotesController], providers: [TasksNotesService] })
export class TasksNotesModule {}
