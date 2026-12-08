CREATE TYPE "OutgoingWebhookStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "OutgoingWebhookDeliveryStatus" AS ENUM ('PENDING', 'DELIVERED', 'RETRYING', 'FAILED');

CREATE TABLE "outgoing_webhooks" (
  "id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "events" TEXT[] NOT NULL,
  "signing_secret" TEXT NOT NULL,
  "status" "OutgoingWebhookStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_by_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "outgoing_webhooks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "outgoing_webhooks_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "outgoing_webhooks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "outgoing_webhook_deliveries" (
  "id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "outgoing_webhook_id" UUID NOT NULL,
  "source_event_id" UUID,
  "event_type" TEXT NOT NULL,
  "api_version" TEXT NOT NULL DEFAULT 'v1',
  "payload" JSONB NOT NULL,
  "status" "OutgoingWebhookDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "last_attempt_at" TIMESTAMP(3),
  "next_retry_at" TIMESTAMP(3),
  "response_status_code" INTEGER,
  "response_body" TEXT,
  "error_message" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "outgoing_webhook_deliveries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "outgoing_webhook_deliveries_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "outgoing_webhook_deliveries_outgoing_webhook_id_fkey" FOREIGN KEY ("outgoing_webhook_id") REFERENCES "outgoing_webhooks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "outgoing_webhook_deliveries_source_event_id_fkey" FOREIGN KEY ("source_event_id") REFERENCES "timeline_events"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "outgoing_webhooks_workspace_id_status_idx" ON "outgoing_webhooks"("workspace_id", "status");
CREATE INDEX "outgoing_webhook_deliveries_workspace_id_created_at_idx" ON "outgoing_webhook_deliveries"("workspace_id", "created_at");
CREATE INDEX "outgoing_webhook_deliveries_workspace_id_status_next_retry__idx" ON "outgoing_webhook_deliveries"("workspace_id", "status", "next_retry_at");
CREATE INDEX "outgoing_webhook_deliveries_outgoing_webhook_id_created_at_idx" ON "outgoing_webhook_deliveries"("outgoing_webhook_id", "created_at");
CREATE UNIQUE INDEX "outgoing_webhook_deliveries_outgoing_webhook_id_source_even_key" ON "outgoing_webhook_deliveries"("outgoing_webhook_id", "source_event_id");

CREATE TABLE "outgoing_webhook_attempts" (
  "id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "delivery_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL,
  "attempted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "response_status_code" INTEGER,
  "response_body" TEXT,
  "error_message" TEXT,
  CONSTRAINT "outgoing_webhook_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "outgoing_webhook_attempts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "outgoing_webhook_attempts_delivery_id_fkey" FOREIGN KEY ("delivery_id") REFERENCES "outgoing_webhook_deliveries"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "outgoing_webhook_attempts_delivery_id_attempt_number_key" ON "outgoing_webhook_attempts"("delivery_id", "attempt_number");
CREATE INDEX "outgoing_webhook_attempts_workspace_id_attempted_at_idx" ON "outgoing_webhook_attempts"("workspace_id", "attempted_at");
