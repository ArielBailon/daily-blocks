import type { Metadata } from "next";
import { AppearanceCard } from "@/components/ajustes/AppearanceCard";
import { BlockNotificationsCard } from "@/components/ajustes/BlockNotificationsCard";
import { NotificationsCard } from "@/components/ajustes/NotificationsCard";
import { TrainingSettingsCard } from "@/components/ajustes/TrainingSettingsCard";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { getAppearance } from "@/lib/appearance/settings";
import { getFitnessSettings } from "@/lib/fitness/settings";
import { getNotificationSettings } from "@/lib/notifications/block-settings";
import { readVapidConfig } from "@/lib/notifications/config";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Ajustes · Depth30" };

export default async function AjustesPage() {
  // Only the public key reaches the browser.
  const publicKey = readVapidConfig()?.publicKey ?? null;
  const [appearance, training, blockNotifications] = await Promise.all([
    getAppearance(),
    getFitnessSettings(),
    getNotificationSettings(),
  ]);

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
          <ScreenHeader title="Ajustes" />
          <AppearanceCard initial={appearance} />
          <NotificationsCard publicKey={publicKey} />
          <BlockNotificationsCard initial={blockNotifications} />
          <TrainingSettingsCard initial={training} />
        </div>
      </main>
    </ScreenTransition>
  );
}
