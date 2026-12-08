CREATE TABLE "automations" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "condition" JSONB,
    "actions" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "automations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "automation_executions" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "automation_id" UUID NOT NULL,
    "event_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "contact_id" UUID,
    "deal_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error_message" TEXT,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "automation_executions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "automations_workspace_id_is_active_idx" ON "automations"("workspace_id", "is_active");
CREATE UNIQUE INDEX "automations_workspace_id_id_key" ON "automations"("workspace_id", "id");
CREATE INDEX "automation_executions_workspace_id_created_at_idx" ON "automation_executions"("workspace_id", "created_at");
CREATE INDEX "automation_executions_workspace_id_status_created_at_idx" ON "automation_executions"("workspace_id", "status", "created_at");
CREATE UNIQUE INDEX "automation_executions_automation_id_event_id_key" ON "automation_executions"("automation_id", "event_id");

ALTER TABLE "automations" ADD CONSTRAINT "automations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_workspace_id_automation_id_fkey" FOREIGN KEY ("workspace_id", "automation_id") REFERENCES "automations"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
