-- DropForeignKey
ALTER TABLE "RoutineDayMobility" DROP CONSTRAINT "RoutineDayMobility_routineDayId_fkey";

-- AlterTable
ALTER TABLE "WorkoutSession" DROP COLUMN "cooldownChecked",
DROP COLUMN "warmupChecked";

-- DropTable
DROP TABLE "RoutineDayMobility";

-- DropEnum
DROP TYPE "MobilityType";

