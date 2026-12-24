// In the same order as the ResourceType enum in prisma/schema.prisma.
// Client components import from here instead of the generated Prisma client.

export const RESOURCE_TYPES = ["STUDY", "GUIDE", "ARTICLE", "OTHER"] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  STUDY: "Estudio",
  GUIDE: "Guía",
  ARTICLE: "Artículo",
  OTHER: "Otro",
};
