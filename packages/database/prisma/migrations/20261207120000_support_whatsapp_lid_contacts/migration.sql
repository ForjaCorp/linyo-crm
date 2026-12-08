ALTER TABLE "contacts" ALTER COLUMN "phone_e164" DROP NOT NULL;

ALTER TABLE "contacts" ADD COLUMN "whatsapp_lid" TEXT;

CREATE INDEX "contacts_workspace_id_whatsapp_lid_idx"
ON "contacts"("workspace_id", "whatsapp_lid");
