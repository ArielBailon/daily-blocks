-- AlterTable
ALTER TABLE "FitnessSettings" ADD COLUMN     "returnAfterDays" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "WorkoutSession" ADD COLUMN     "elbowPain" INTEGER,
ADD COLUMN     "readinessEnergy" INTEGER,
ADD COLUMN     "readinessPain" INTEGER,
ADD COLUMN     "readinessSleep" INTEGER,
ADD COLUMN     "returnSession" INTEGER;
