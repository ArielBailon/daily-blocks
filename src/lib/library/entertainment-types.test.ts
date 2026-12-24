import { describe, expect, it } from "vitest";
import { EntertainmentType } from "@/generated/prisma/enums";
import { ENTERTAINMENT_TYPES, ENTERTAINMENT_TYPE_LABELS } from "./entertainment-types";

describe("entertainment types", () => {
  it("are the ones in the database", () => {
    expect([...ENTERTAINMENT_TYPES]).toEqual(Object.values(EntertainmentType));
  });

  it("are labelled in this order", () => {
    expect(ENTERTAINMENT_TYPES.map((type) => ENTERTAINMENT_TYPE_LABELS[type])).toEqual([
      "Serie",
      "Película",
      "Anime",
      "Manga",
      "Otro",
    ]);
  });
});
