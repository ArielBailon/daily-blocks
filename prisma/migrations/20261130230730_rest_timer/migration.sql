-- AlterTable
ALTER TABLE "WorkoutSession" ADD COLUMN     "restTimerEndsAt" TIMESTAMP(3),
ADD COLUMN     "restTimerStartedAt" TIMESTAMP(3),
ADD COLUMN     "restTimerVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "SetLog" ADD COLUMN     "restSecActual" INTEGER;

