-- CreateTable
CREATE TABLE "AppearanceSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "background" TEXT NOT NULL,
    "foreground" TEXT NOT NULL,
    "accent" TEXT NOT NULL,

    CONSTRAINT "AppearanceSettings_pkey" PRIMARY KEY ("id")
);
