import { describe, expect, it } from "vitest";
import { ResourceType } from "@/generated/prisma/enums";
import { RESOURCE_TYPES, RESOURCE_TYPE_LABELS } from "./resource-types";

describe("resource types", () => {
  it("are the ones in the database", () => {
    expect([...RESOURCE_TYPES]).toEqual(Object.values(ResourceType));
  });

  it("are labelled in this order", () => {
    expect(RESOURCE_TYPES.map((type) => RESOURCE_TYPE_LABELS[type])).toEqual([
      "Estudio",
      "Guía",
      "Artículo",
      "Otro",
    ]);
  });
});
