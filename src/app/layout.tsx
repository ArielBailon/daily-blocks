import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { NavBar } from "@/components/layout/NavBar";
import { ActivityWatchProvider } from "@/components/activitywatch/ActivityWatchProvider";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { rootCss } from "@/lib/appearance/palette";
import { getAppearance } from "@/lib/appearance/settings";
import "./globals.css";

export const metadata: Metadata = {
  title: "Depth30",
  description: "Planificación diaria por bloques de tiempo",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon/192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Depth30",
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
