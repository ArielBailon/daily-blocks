-- AlterTable
ALTER TABLE "WorkoutSession" ADD COLUMN     "walkDistanceKm" DECIMAL(4,2),
ADD COLUMN     "walkDurationMin" INTEGER,
ADD COLUMN     "walkInclinePct" DECIMAL(3,1),
ADD COLUMN     "walkSpeedKmh" DECIMAL(3,1);
