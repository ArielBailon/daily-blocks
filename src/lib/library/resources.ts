import { prisma } from "@/lib/prisma";
import type { CreateResourceInput, UpdateResourceInput } from "@/lib/validation/library";
import { isMissingRow } from "./missing-row";
import type { ResourceType } from "./resource-types";

export type Resource = {
  id: number;
  link: string;
  type: ResourceType;
};

// Oldest first, like the books.
export function listResources(): Promise<Resource[]> {
  return prisma.resource.findMany({ orderBy: { id: "asc" } });
}

export function createResource(input: CreateResourceInput): Promise<Resource> {
  return prisma.resource.create({ data: input });
}

// Null when the row no longer exists.
export async function updateResource(
  id: number,
  input: UpdateResourceInput
): Promise<Resource | null> {
  try {
    return await prisma.resource.update({ where: { id }, data: input });
  } catch (error) {
    if (isMissingRow(error)) return null;
    throw error;
  }
}

// False when the row no longer exists.
export async function deleteResource(id: number): Promise<boolean> {
  try {
    await prisma.resource.delete({ where: { id } });
    return true;
  } catch (error) {
    if (isMissingRow(error)) return false;
    throw error;
  }
}
