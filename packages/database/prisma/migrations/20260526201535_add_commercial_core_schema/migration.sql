-- CreateEnum
CREATE TYPE "IngestionMethod" AS ENUM ('MANUAL', 'SPREADSHEET_IMPORT', 'WEBHOOK', 'WHATSAPP_MESSAGE', 'API', 'SYSTEM');

-- CreateEnum
CREATE TYPE "SourcePlatform" AS ENUM ('META_ADS', 'GOOGLE_ADS', 'LINKEDIN_ADS', 'INSTAGRAM', 'WHATSAPP', 'REFERRAL', 'EVENT', 'ORGANIC', 'DIRECT', 'COLD_OUTREACH', 'CHECKOUT', 'UNKNOWN', 'OTHER');

-- CreateEnum
CREATE TYPE "SourceChannel" AS ENUM ('PAID_SOCIAL', 'PAID_SEARCH', 'ORGANIC_SOCIAL', 'ORGANIC_SEARCH', 'WHATSAPP', 'REFERRAL', 'DIRECT', 'EVENT', 'EMAIL', 'UNKNOWN', 'OTHER');

-- CreateEnum
CREATE TYPE "DealStatus" AS ENUM ('OPEN', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "TouchpointType" AS ENUM ('CREATED_FROM', 'FIRST_TOUCH', 'LAST_TOUCH', 'REENTRY', 'MANUAL_LINK');

-- CreateEnum
CREATE TYPE "StageType" AS ENUM ('OPEN', 'WON', 'LOST');

-- CreateTable
CREATE TABLE "contacts" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone_e164" TEXT NOT NULL,
    "email" TEXT,
    "avatar_url" TEXT,
    "owner_id" UUID,
    "created_by_id" UUID,
    "original_source" TEXT,
    "last_source" TEXT,
    "first_lead_event_id" UUID,
    "last_lead_event_id" UUID,
    "last_interaction_channel" TEXT,
    "last_interaction_at" TIMESTAMP(3),
    "whatsapp_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "opt_in_source" TEXT,
    "opt_in_at" TIMESTAMP(3),
    "opt_out" BOOLEAN NOT NULL DEFAULT false,
    "opt_out_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_events" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "deal_id" UUID,
    "ingestion_method" "IngestionMethod" NOT NULL,
    "event_type" TEXT NOT NULL,
    "source_platform" "SourcePlatform" NOT NULL DEFAULT 'UNKNOWN',
    "source_channel" "SourceChannel" NOT NULL DEFAULT 'UNKNOWN',
    "source_platform_raw" TEXT,
    "source_channel_raw" TEXT,
    "source_detail" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "campaign_id" TEXT,
    "campaign_name" TEXT,
    "adset_id" TEXT,
    "adset_name" TEXT,
    "adgroup_id" TEXT,
    "adgroup_name" TEXT,
    "ad_id" TEXT,
    "ad_name" TEXT,
    "creative_id" TEXT,
    "creative_name" TEXT,
    "keyword" TEXT,
    "placement" TEXT,
    "device" TEXT,
    "network" TEXT,
    "click_id" TEXT,
    "gclid" TEXT,
    "fbclid" TEXT,
    "li_fat_id" TEXT,
    "form_id" TEXT,
    "form_name" TEXT,
    "external_lead_id" TEXT,
    "landing_page_url" TEXT,
    "referrer_url" TEXT,
    "ctwa_clid" TEXT,
    "ctwa_payload" JSONB,
    "conversion_data" JSONB,
    "entry_point_conversion_source" TEXT,
    "entry_point_conversion_app" TEXT,
    "external_ad_reply" TEXT,
    "ad_referral_raw" JSONB,
    "raw_payload" JSONB,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deals" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "pipeline_id" UUID NOT NULL,
    "pipeline_stage_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "value" DECIMAL(10,2),
    "currency" TEXT NOT NULL DEFAULT 'BRL',
    "status" "DealStatus" NOT NULL DEFAULT 'OPEN',
    "owner_id" UUID,
    "created_by_id" UUID,
    "created_from_lead_event_id" UUID,
    "first_touch_lead_event_id" UUID,
    "last_touch_lead_event_id" UUID,
    "source_platform" "SourcePlatform" NOT NULL DEFAULT 'UNKNOWN',
    "source_channel" "SourceChannel" NOT NULL DEFAULT 'UNKNOWN',
    "source_platform_raw" TEXT,
    "source_channel_raw" TEXT,
    "source_detail" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "campaign_id" TEXT,
    "campaign_name" TEXT,
    "adset_id" TEXT,
    "adset_name" TEXT,
    "adgroup_id" TEXT,
    "adgroup_name" TEXT,
    "ad_id" TEXT,
    "ad_name" TEXT,
    "creative_id" TEXT,
    "creative_name" TEXT,
    "won_at" TIMESTAMP(3),
    "lost_at" TIMESTAMP(3),
    "lost_reason_id" UUID,
    "lost_reason_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_touchpoints" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "lead_event_id" UUID NOT NULL,
    "touchpoint_type" "TouchpointType" NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_touchpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipelines" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "pipelines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipeline_stages" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "pipeline_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "stage_type" "StageType" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "pipeline_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_reasons" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lost_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timeline_events" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "deal_id" UUID,
    "conversation_id" UUID,
    "actor_type" TEXT NOT NULL,
    "actor_user_id" UUID,
    "event_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timeline_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contacts_workspace_id_phone_e164_idx" ON "contacts"("workspace_id", "phone_e164");

-- CreateIndex
CREATE INDEX "contacts_workspace_id_email_idx" ON "contacts"("workspace_id", "email");

-- CreateIndex
CREATE INDEX "contacts_workspace_id_owner_id_idx" ON "contacts"("workspace_id", "owner_id");

-- CreateIndex
CREATE INDEX "contacts_workspace_id_last_interaction_at_idx" ON "contacts"("workspace_id", "last_interaction_at");

-- CreateIndex
CREATE INDEX "lead_events_workspace_id_contact_id_occurred_at_idx" ON "lead_events"("workspace_id", "contact_id", "occurred_at");

-- CreateIndex
CREATE INDEX "lead_events_workspace_id_deal_id_occurred_at_idx" ON "lead_events"("workspace_id", "deal_id", "occurred_at");

-- CreateIndex
CREATE INDEX "lead_events_workspace_id_source_platform_occurred_at_idx" ON "lead_events"("workspace_id", "source_platform", "occurred_at");

-- CreateIndex
CREATE INDEX "lead_events_workspace_id_campaign_id_idx" ON "lead_events"("workspace_id", "campaign_id");

-- CreateIndex
CREATE INDEX "lead_events_workspace_id_campaign_name_idx" ON "lead_events"("workspace_id", "campaign_name");

-- CreateIndex
CREATE INDEX "lead_events_workspace_id_external_lead_id_idx" ON "lead_events"("workspace_id", "external_lead_id");

-- CreateIndex
CREATE INDEX "deals_workspace_id_pipeline_stage_id_status_idx" ON "deals"("workspace_id", "pipeline_stage_id", "status");

-- CreateIndex
CREATE INDEX "deals_workspace_id_owner_id_status_idx" ON "deals"("workspace_id", "owner_id", "status");

-- CreateIndex
CREATE INDEX "deals_workspace_id_contact_id_idx" ON "deals"("workspace_id", "contact_id");

-- CreateIndex
CREATE INDEX "deals_workspace_id_created_at_idx" ON "deals"("workspace_id", "created_at");

-- CreateIndex
CREATE INDEX "deals_workspace_id_won_at_idx" ON "deals"("workspace_id", "won_at");

-- CreateIndex
CREATE INDEX "deals_workspace_id_lost_at_idx" ON "deals"("workspace_id", "lost_at");

-- CreateIndex
CREATE INDEX "deals_workspace_id_source_platform_idx" ON "deals"("workspace_id", "source_platform");

-- CreateIndex
CREATE INDEX "deals_workspace_id_campaign_id_idx" ON "deals"("workspace_id", "campaign_id");

-- CreateIndex
CREATE INDEX "deal_touchpoints_workspace_id_deal_id_occurred_at_idx" ON "deal_touchpoints"("workspace_id", "deal_id", "occurred_at");

-- CreateIndex
CREATE INDEX "deal_touchpoints_workspace_id_contact_id_occurred_at_idx" ON "deal_touchpoints"("workspace_id", "contact_id", "occurred_at");

-- CreateIndex
CREATE INDEX "deal_touchpoints_workspace_id_lead_event_id_idx" ON "deal_touchpoints"("workspace_id", "lead_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_touchpoints_deal_id_lead_event_id_key" ON "deal_touchpoints"("deal_id", "lead_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "pipeline_stages_pipeline_id_key_key" ON "pipeline_stages"("pipeline_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "lost_reasons_workspace_id_key_key" ON "lost_reasons"("workspace_id", "key");

-- CreateIndex
CREATE INDEX "timeline_events_workspace_id_contact_id_created_at_idx" ON "timeline_events"("workspace_id", "contact_id", "created_at");

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_first_lead_event_id_fkey" FOREIGN KEY ("first_lead_event_id") REFERENCES "lead_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_last_lead_event_id_fkey" FOREIGN KEY ("last_lead_event_id") REFERENCES "lead_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_events" ADD CONSTRAINT "lead_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_events" ADD CONSTRAINT "lead_events_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_events" ADD CONSTRAINT "lead_events_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_pipeline_stage_id_fkey" FOREIGN KEY ("pipeline_stage_id") REFERENCES "pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_created_from_lead_event_id_fkey" FOREIGN KEY ("created_from_lead_event_id") REFERENCES "lead_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_first_touch_lead_event_id_fkey" FOREIGN KEY ("first_touch_lead_event_id") REFERENCES "lead_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_last_touch_lead_event_id_fkey" FOREIGN KEY ("last_touch_lead_event_id") REFERENCES "lead_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_lost_reason_id_fkey" FOREIGN KEY ("lost_reason_id") REFERENCES "lost_reasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_touchpoints" ADD CONSTRAINT "deal_touchpoints_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_touchpoints" ADD CONSTRAINT "deal_touchpoints_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_touchpoints" ADD CONSTRAINT "deal_touchpoints_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_touchpoints" ADD CONSTRAINT "deal_touchpoints_lead_event_id_fkey" FOREIGN KEY ("lead_event_id") REFERENCES "lead_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipelines" ADD CONSTRAINT "pipelines_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_reasons" ADD CONSTRAINT "lost_reasons_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_events" ADD CONSTRAINT "timeline_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_events" ADD CONSTRAINT "timeline_events_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_events" ADD CONSTRAINT "timeline_events_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_events" ADD CONSTRAINT "timeline_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Custom Partial Unique Indices
CREATE UNIQUE INDEX "contacts_workspace_id_phone_e164_key" ON "contacts"("workspace_id", "phone_e164") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "deals_workspace_id_contact_id_pipeline_id_key" ON "deals"("workspace_id", "contact_id", "pipeline_id") WHERE "status" = 'OPEN' AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "pipelines_workspace_id_is_default_key" ON "pipelines"("workspace_id") WHERE "is_default" = true AND "deleted_at" IS NULL;
