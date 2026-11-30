import type { Metadata } from "next";
import { NotificationsCard } from "@/components/ajustes/NotificationsCard";
import { readVapidConfig } from "@/lib/notifications/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Ajustes · daily-blocks" };

export default function AjustesPage() {
  // Only the public key reaches the browser.
  const publicKey = readVapidConfig()?.publicKey ?? null;

  return (
    <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <h1 className="text-3xl font-bold">Ajustes</h1>
        <NotificationsCard publicKey={publicKey} />
      </div>
    </main>
  );
}
