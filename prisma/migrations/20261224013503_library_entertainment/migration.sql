-- CreateEnum
CREATE TYPE "EntertainmentType" AS ENUM ('SERIES', 'MOVIE', 'ANIME', 'MANGA', 'OTHER');

-- CreateTable
CREATE TABLE "Entertainment" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "type" "EntertainmentType" NOT NULL,
    "watched" BOOLEAN NOT NULL DEFAULT false,
    "rating" INTEGER,
    "opinion" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Entertainment_pkey" PRIMARY KEY ("id")
);

