-- CreateEnum
CREATE TYPE "ExerciseCategory" AS ENUM ('COMPOUND_MAIN', 'COMPOUND_SECONDARY', 'ISOLATION', 'SMALL');

-- CreateEnum
CREATE TYPE "Equipment" AS ENUM ('BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT');

-- CreateEnum
CREATE TYPE "ProgressionSpeed" AS ENUM ('FAST', 'NORMAL', 'SLOW', 'PROTECTED');

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "category" "ExerciseCategory",
ADD COLUMN     "equipment" "Equipment",
ADD COLUMN     "loadStep" DECIMAL(5,2),
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "progressionSpeed" "ProgressionSpeed" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "repMax" INTEGER,
ADD COLUMN     "repMin" INTEGER,
ADD COLUMN     "restSec" INTEGER,
ADD COLUMN     "substituteIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "targetRir" INTEGER;

-- AlterTable
ALTER TABLE "RoutineExercise" ADD COLUMN     "repMax" INTEGER,
ADD COLUMN     "repMin" INTEGER,
ADD COLUMN     "supersetGroup" TEXT;

-- AlterTable
ALTER TABLE "SessionExercise" ADD COLUMN     "repMax" INTEGER,
ADD COLUMN     "repMin" INTEGER,
ADD COLUMN     "supersetGroup" TEXT,
ADD COLUMN     "targetRir" INTEGER;

-- CreateTable
CREATE TABLE "FitnessSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "restCompoundMainSec" INTEGER NOT NULL DEFAULT 180,
    "restCompoundSecondarySec" INTEGER NOT NULL DEFAULT 150,
    "restIsolationSec" INTEGER NOT NULL DEFAULT 90,
    "restSmallSec" INTEGER NOT NULL DEFAULT 60,
    "loadStepBarbellKg" DECIMAL(5,2) NOT NULL DEFAULT 2.5,
    "loadStepDumbbellKg" DECIMAL(5,2) NOT NULL DEFAULT 2,
    "loadStepMachineKg" DECIMAL(5,2) NOT NULL DEFAULT 5,
    "loadStepCableKg" DECIMAL(5,2) NOT NULL DEFAULT 2.5,

    CONSTRAINT "FitnessSettings_pkey" PRIMARY KEY ("id")
);
