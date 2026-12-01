-- CreateTable
CREATE TABLE "DeloadWeek" (
    "id" SERIAL NOT NULL,
    "startDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeloadWeek_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeloadWeek_startDate_key" ON "DeloadWeek"("startDate");
