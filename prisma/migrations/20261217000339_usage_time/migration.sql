-- CreateEnum
CREATE TYPE "UsageDevice" AS ENUM ('PHONE', 'PC');

-- CreateTable
CREATE TABLE "UsageDay" (
    "id" SERIAL NOT NULL,
    "device" "UsageDevice" NOT NULL,
    "date" DATE NOT NULL,
    "totalSeconds" INTEGER NOT NULL,
    "unlocks" INTEGER,
    "apps" JSONB NOT NULL,
    "categories" JSONB NOT NULL,
    "measuredAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageRules" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "rules" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageRules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UsageDay_device_date_key" ON "UsageDay"("device", "date");

