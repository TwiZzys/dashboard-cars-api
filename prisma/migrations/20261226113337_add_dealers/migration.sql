-- CreateEnum
CREATE TYPE "DealerBrand" AS ENUM ('VOLKSWAGEN', 'TOYOTA', 'RENAULT', 'SKODA', 'BMW', 'MERCEDES_BENZ', 'FORD', 'HYUNDAI', 'KIA', 'MAZDA', 'NISSAN', 'AUDI', 'OPEL', 'PEUGEOT', 'HONDA', 'LEXUS', 'SUBARU', 'MITSUBISHI', 'VOLVO', 'CHEVROLET', 'DACIA', 'CITROEN', 'FIAT', 'SEAT', 'SUZUKI', 'TESLA', 'BYD', 'CHERY', 'GEELY', 'LADA');

-- CreateEnum
CREATE TYPE "DealerStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "dealers" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "settlementCode" TEXT NOT NULL,
    "brands" "DealerBrand"[],
    "status" "DealerStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dealers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dealers_userId_key" ON "dealers"("userId");

-- CreateIndex
CREATE INDEX "dealers_status_settlementCode_idx" ON "dealers"("status", "settlementCode");

-- AddForeignKey
ALTER TABLE "dealers" ADD CONSTRAINT "dealers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealers" ADD CONSTRAINT "dealers_settlementCode_fkey" FOREIGN KEY ("settlementCode") REFERENCES "settlements"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
