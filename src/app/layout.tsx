import type { Metadata, Viewport } from "next";
import { Lora } from "next/font/google";
import { NavBar } from "@/components/layout/NavBar";
import { ActivityWatchProvider } from "@/components/activitywatch/ActivityWatchProvider";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import "./globals.css";

const lora = Lora({
  variable: "--font-serif",
  subsets: ["latin"],
});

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

export const viewport: Viewport = {
  themeColor: "#171512",
  // Lets env(safe-area-inset-bottom) report the home-indicator inset in the installed app.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${lora.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ActivityWatchProvider>
          <NavBar />
          {children}
        </ActivityWatchProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
