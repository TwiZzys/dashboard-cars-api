-- CreateEnum
CREATE TYPE "VinStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "vin_checks" (
    "id" SERIAL NOT NULL,
    "listingId" INTEGER NOT NULL,
    "vin" TEXT NOT NULL,
    "status" "VinStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vin_checks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vin_checks_listingId_key" ON "vin_checks"("listingId");

-- AddForeignKey
ALTER TABLE "vin_checks" ADD CONSTRAINT "vin_checks_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
