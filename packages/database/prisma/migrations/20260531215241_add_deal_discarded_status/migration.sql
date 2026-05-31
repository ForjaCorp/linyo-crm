-- CreateEnum
CREATE TYPE "DealDiscardReason" AS ENUM ('NOT_OPPORTUNITY', 'SPAM', 'PERSONAL', 'SUPPLIER', 'DUPLICATE', 'TEST', 'OTHER');

-- AlterEnum
ALTER TYPE "DealStatus" ADD VALUE 'DISCARDED';

-- AlterTable
ALTER TABLE "deals" ADD COLUMN     "discard_reason" "DealDiscardReason",
ADD COLUMN     "discarded_at" TIMESTAMP(3),
ADD COLUMN     "discarded_by_id" UUID;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_discarded_by_id_fkey" FOREIGN KEY ("discarded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
