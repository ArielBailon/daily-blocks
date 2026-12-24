import { prisma } from "@/lib/prisma";
import type {
  CreateEntertainmentInput,
  UpdateEntertainmentInput,
} from "@/lib/validation/library";
import type { EntertainmentType } from "./entertainment-types";
import { isMissingRow } from "./missing-row";

export type Entertainment = {
  id: number;
  title: string;
  type: EntertainmentType;
  watched: boolean;
  rating: number | null;
  opinion: string;
};

// Oldest first, like the books.
export function listEntertainment(): Promise<Entertainment[]> {
  return prisma.entertainment.findMany({ orderBy: { id: "asc" } });
}

export function createEntertainment(input: CreateEntertainmentInput): Promise<Entertainment> {
  return prisma.entertainment.create({ data: input });
}

// Null when the row no longer exists.
export async function updateEntertainment(
  id: number,
  input: UpdateEntertainmentInput
): Promise<Entertainment | null> {
  try {
    return await prisma.entertainment.update({ where: { id }, data: input });
  } catch (error) {
    if (isMissingRow(error)) return null;
    throw error;
  }
}

// False when the row no longer exists.
export async function deleteEntertainment(id: number): Promise<boolean> {
  try {
    await prisma.entertainment.delete({ where: { id } });
    return true;
  } catch (error) {
    if (isMissingRow(error)) return false;
    throw error;
  }
}
