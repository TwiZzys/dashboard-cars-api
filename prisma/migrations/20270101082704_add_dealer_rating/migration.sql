-- DropIndex
DROP INDEX "dealers_status_settlementCode_idx";

-- AlterTable
ALTER TABLE "dealers" ADD COLUMN     "avgRating" DOUBLE PRECISION,
ADD COLUMN     "reviewsCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "dealers_status_reviewsCount_avgRating_settlementCode_idx" ON "dealers"("status", "reviewsCount", "avgRating", "settlementCode");
