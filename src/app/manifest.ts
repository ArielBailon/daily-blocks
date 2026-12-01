import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Depth30",
    short_name: "Depth30",
    description: "Planificación diaria por bloques de tiempo",
    start_url: "/",
    display: "standalone",
    // Black like the logo, so the Android splash blends with the icon.
    background_color: "#000000",
    theme_color: "#171512",
    // Static files resized from assets/brand/depth30-official.png; /icon/ is
    // public in the proxy so the install prompt can fetch them logged out.
    icons: [
      { src: "/icon/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
