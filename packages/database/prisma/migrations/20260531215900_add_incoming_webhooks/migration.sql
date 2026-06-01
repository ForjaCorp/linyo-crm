-- CreateEnum
CREATE TYPE "IncomingWebhookStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "IncomingWebhookParserType" AS ENUM ('JSON_MAPPING');

-- CreateEnum
CREATE TYPE "IncomingWebhookEventStatus" AS ENUM ('RECEIVED', 'QUEUED', 'PROCESSING', 'PROCESSED', 'IGNORED', 'FAILED', 'DUPLICATE');

-- CreateTable
CREATE TABLE "incoming_webhooks" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "IncomingWebhookStatus" NOT NULL DEFAULT 'ACTIVE',
    "token_hash" TEXT NOT NULL,
    "token_last4" VARCHAR(4) NOT NULL,
    "parser_type" "IncomingWebhookParserType" NOT NULL DEFAULT 'JSON_MAPPING',
    "field_mapping_json" JSONB NOT NULL,
    "created_by_id" UUID NOT NULL,
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "incoming_webhooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incoming_webhook_events" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "incoming_webhook_id" UUID NOT NULL,
    "external_event_id" TEXT,
    "dedupe_key" TEXT NOT NULL,
    "status" "IncomingWebhookEventStatus" NOT NULL DEFAULT 'RECEIVED',
    "received_at" TIMESTAMP(3) NOT NULL,
    "processed_at" TIMESTAMP(3),
    "payload_json" JSONB NOT NULL,
    "headers_json" JSONB,
    "normalized_payload_json" JSONB,
    "error_code" TEXT,
    "error_message" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "contact_id" UUID,
    "lead_event_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incoming_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "incoming_webhooks_token_hash_key" ON "incoming_webhooks"("token_hash");

-- CreateIndex
CREATE INDEX "incoming_webhooks_workspace_id_status_idx" ON "incoming_webhooks"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "incoming_webhooks_workspace_id_created_at_idx" ON "incoming_webhooks"("workspace_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "incoming_webhook_events_incoming_webhook_id_dedupe_key_key" ON "incoming_webhook_events"("incoming_webhook_id", "dedupe_key");

-- CreateIndex
CREATE INDEX "incoming_webhook_events_workspace_id_status_received_at_idx" ON "incoming_webhook_events"("workspace_id", "status", "received_at");

-- CreateIndex
CREATE INDEX "incoming_webhook_events_workspace_id_external_event_id_idx" ON "incoming_webhook_events"("workspace_id", "external_event_id");

-- AddForeignKey
ALTER TABLE "incoming_webhooks" ADD CONSTRAINT "incoming_webhooks_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incoming_webhooks" ADD CONSTRAINT "incoming_webhooks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incoming_webhooks" ADD CONSTRAINT "incoming_webhooks_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incoming_webhook_events" ADD CONSTRAINT "incoming_webhook_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incoming_webhook_events" ADD CONSTRAINT "incoming_webhook_events_incoming_webhook_id_fkey" FOREIGN KEY ("incoming_webhook_id") REFERENCES "incoming_webhooks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incoming_webhook_events" ADD CONSTRAINT "incoming_webhook_events_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incoming_webhook_events" ADD CONSTRAINT "incoming_webhook_events_lead_event_id_fkey" FOREIGN KEY ("lead_event_id") REFERENCES "lead_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;
