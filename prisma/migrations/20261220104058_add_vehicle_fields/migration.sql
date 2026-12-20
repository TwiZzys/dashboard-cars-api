/*
  Warnings:

  - Added the required column `plateNumber` to the `listings` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "VehicleCategory" AS ENUM ('CAR', 'MOTORCYCLE', 'TRUCK', 'BUS');

-- AlterTable
ALTER TABLE "listings" ADD COLUMN     "batteryRange" INTEGER,
ADD COLUMN     "category" "VehicleCategory" NOT NULL DEFAULT 'CAR',
ADD COLUMN     "color" TEXT,
ADD COLUMN     "engineVolume" INTEGER,
ADD COLUMN     "hasGasEquipment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "importCountry" TEXT,
ADD COLUMN     "isCustomsCleared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isImported" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isNew" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "plateNumber" TEXT NOT NULL,
ADD COLUMN     "viewsCount" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "transmission" DROP NOT NULL,
ALTER COLUMN "bodyType" DROP NOT NULL;
