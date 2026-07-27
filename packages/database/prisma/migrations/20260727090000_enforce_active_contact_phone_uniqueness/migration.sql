CREATE UNIQUE INDEX "contacts_workspace_id_phone_e164_unique_active"
ON "contacts" ("workspace_id", "phone_e164")
WHERE "deleted_at" IS NULL;
