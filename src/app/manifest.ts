import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kairos",
    short_name: "Kairos",
    description: "Planificación diaria por bloques de tiempo",
    start_url: "/",
    display: "standalone",
    // The icon background, so the Android splash blends with the icon.
    background_color: "#0a0a0c",
    theme_color: "#0a0a0c",
    // Static files rendered from docs/brand/kairos-icon.svg; /icon/ is
    // public in the proxy so the install prompt can fetch them logged out.
    // ?v=2 changes the URLs so an installed app replaces the old D icon.
    icons: [
      { src: "/icon/192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
