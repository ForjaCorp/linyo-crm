CREATE TABLE "note_attachments" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "note_attachments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "note_attachments_workspace_id_note_id_created_at_idx"
    ON "note_attachments"("workspace_id", "note_id", "created_at");

ALTER TABLE "note_attachments"
    ADD CONSTRAINT "note_attachments_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "note_attachments"
    ADD CONSTRAINT "note_attachments_note_id_fkey"
    FOREIGN KEY ("note_id") REFERENCES "notes"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
