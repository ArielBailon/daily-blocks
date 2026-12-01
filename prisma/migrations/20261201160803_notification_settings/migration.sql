-- CreateTable
CREATE TABLE "NotificationSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "blockLeadMin" INTEGER NOT NULL DEFAULT 5,
    "mutedTags" "BlockTag"[] DEFAULT ARRAY[]::"BlockTag"[],
    "timeZone" TEXT NOT NULL DEFAULT 'America/Guayaquil',

    CONSTRAINT "NotificationSettings_pkey" PRIMARY KEY ("id")
);
