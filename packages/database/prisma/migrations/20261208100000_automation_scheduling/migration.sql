ALTER TABLE "automations" ADD COLUMN "trigger_config" JSONB;
ALTER TABLE "automation_executions" ADD COLUMN "next_action_index" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "deals_workspace_id_status_updated_at_idx"
  ON "deals"("workspace_id", "status", "updated_at");
