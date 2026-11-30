-- CreateEnum
CREATE TYPE "ScheduledPushStatus" AS ENUM ('SCHEDULED', 'SENT', 'CANCELLED');

-- CreateTable
CREATE TABLE "ScheduledPush" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "payload" JSONB NOT NULL,
    "ttlSec" INTEGER NOT NULL DEFAULT 60,
    "providerMessageId" TEXT,
    "status" "ScheduledPushStatus" NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScheduledPush_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushDailyCount" (
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PushDailyCount_pkey" PRIMARY KEY ("day")
);

-- CreateIndex
CREATE UNIQUE INDEX "ScheduledPush_key_key" ON "ScheduledPush"("key");
