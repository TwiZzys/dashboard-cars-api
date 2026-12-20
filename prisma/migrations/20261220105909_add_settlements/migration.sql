/*
  Warnings:

  - You are about to drop the column `city` on the `listings` table. All the data in the column will be lost.
  - Added the required column `settlementCode` to the `listings` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "SettlementType" AS ENUM ('CITY', 'SETTLEMENT', 'URBAN_SETTLEMENT', 'VILLAGE');

-- AlterTable
ALTER TABLE "listings" DROP COLUMN "city",
ADD COLUMN     "settlementCode" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "settlements" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SettlementType" NOT NULL,
    "oblast" TEXT NOT NULL,
    "raion" TEXT NOT NULL,
    "hromada" TEXT NOT NULL,

    CONSTRAINT "settlements_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "settlements_name_idx" ON "settlements"("name");

-- CreateIndex
CREATE INDEX "listings_settlementCode_idx" ON "listings"("settlementCode");

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_settlementCode_fkey" FOREIGN KEY ("settlementCode") REFERENCES "settlements"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
