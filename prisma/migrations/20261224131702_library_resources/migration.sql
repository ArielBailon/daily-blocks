-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('STUDY', 'GUIDE', 'ARTICLE', 'OTHER');

-- CreateTable
CREATE TABLE "Resource" (
    "id" SERIAL NOT NULL,
    "link" TEXT NOT NULL,
    "type" "ResourceType" NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

