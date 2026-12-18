import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { NavBar } from "@/components/layout/NavBar";
import { ActivityWatchProvider } from "@/components/activitywatch/ActivityWatchProvider";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { rootCss } from "@/lib/appearance/palette";
import { getAppearance } from "@/lib/appearance/settings";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kairos",
  description: "Planificación diaria por bloques de tiempo",
  // ?v=2: the K replaced the Depth30 D under the same paths, and browsers
  // cache favicons by URL; a new query makes them fetch the K.
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/icon/192.png?v=2", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-icon.png?v=2",
  },
  appleWebApp: {
    capable: true,
    title: "Kairos",
    statusBarStyle: "black",
  },
};

// The palette (38a) lives in the database, so every request reads it rather
// than baking the build-time value into prerendered pages.
export async function generateViewport(): Promise<Viewport> {
  await connection();
  const { background } = await getAppearance();
  return {
    themeColor: background,
    // Lets env(safe-area-inset-bottom) report the home-indicator inset in the installed app.
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const appearance = await getAppearance();
  return (
    <html lang="es" className="h-full antialiased">
      <head>
        {/* Server-applied palette: no flash. Only validated #rrggbb values reach this rule. */}
        <style id="appearance">{rootCss(appearance)}</style>
      </head>
      <body className="min-h-full flex flex-col">
        <ActivityWatchProvider>
          {children}
          <NavBar />
        </ActivityWatchProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
