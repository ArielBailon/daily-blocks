// In the same order as the EntertainmentType enum in prisma/schema.prisma.
// Client components import from here instead of the generated Prisma client.

export const ENTERTAINMENT_TYPES = ["SERIES", "MOVIE", "ANIME", "MANGA", "OTHER"] as const;

export type EntertainmentType = (typeof ENTERTAINMENT_TYPES)[number];

export const ENTERTAINMENT_TYPE_LABELS: Record<EntertainmentType, string> = {
  SERIES: "Serie",
  MOVIE: "Película",
  ANIME: "Anime",
  MANGA: "Manga",
  OTHER: "Otro",
};
