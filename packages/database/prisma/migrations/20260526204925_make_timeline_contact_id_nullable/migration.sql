-- DropForeignKey
ALTER TABLE "timeline_events" DROP CONSTRAINT "timeline_events_contact_id_fkey";

-- AlterTable
ALTER TABLE "timeline_events" ALTER COLUMN "contact_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "timeline_events" ADD CONSTRAINT "timeline_events_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
