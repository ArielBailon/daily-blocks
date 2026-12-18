-- AlterTable
ALTER TABLE "WorkoutSession" ADD COLUMN     "entryChecked" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "exitChecked" TEXT[] DEFAULT ARRAY[]::TEXT[];
