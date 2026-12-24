import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  createBookInput,
  createEntertainmentInput,
  createResourceInput,
  parseRowId,
  updateBookInput,
  updateEntertainmentInput,
  updateResourceInput,
} from "./library";

function message(schema: z.ZodType, input: unknown): string | null {
  const parsed = schema.safeParse(input);
  return parsed.success ? null : parsed.error.issues[0].message;
}

describe("createBookInput", () => {
  it("needs only a title, and trims it", () => {
    expect(createBookInput.parse({ title: " Deep Work " })).toEqual({ title: "Deep Work" });
    expect(message(createBookInput, {})).toBe("El título debe ser texto");
    for (const title of ["", "   "]) {
      expect(message(createBookInput, { title })).toBe("El título no puede estar vacío");
    }
  });

  it("measures the 200 characters of each text after trimming", () => {
    const longest = "a".repeat(200);
    expect(createBookInput.parse({ title: ` ${longest} `, author: ` ${longest} ` })).toEqual({
      title: longest,
      author: longest,
    });
    expect(message(createBookInput, { title: `${longest}a` })).toBe(
      "El título no puede superar 200 caracteres"
    );
    expect(message(createBookInput, { title: "A", author: `${longest}a` })).toBe(
      "El autor no puede superar 200 caracteres"
    );
  });

  it("accepts an empty author", () => {
    expect(createBookInput.parse({ title: "A", author: " " })).toEqual({ title: "A", author: "" });
    expect(message(createBookInput, { title: "A", author: null })).toBe("El autor debe ser texto");
  });

  it.each([0, 10, null])("accepts the rating %s", (rating) => {
    expect(createBookInput.parse({ title: "A", rating })).toEqual({ title: "A", rating });
  });

  it.each([-1, 11, 7.5, "8"])("rejects the rating %s", (rating) => {
    expect(message(createBookInput, { title: "A", rating })).toBe(
      "El rating debe ser un entero de 0 a 10"
    );
  });

  it("rejects a read mark that is not a boolean", () => {
    expect(message(createBookInput, { title: "A", read: "sí" })).toBe(
      "Leído debe ser verdadero o falso"
    );
  });
});

describe("updateBookInput", () => {
  it("accepts each field on its own", () => {
    for (const input of [
      { title: "A" },
      { author: "" },
      { read: false },
      { rating: null },
      { rating: 0 },
    ]) {
      expect(updateBookInput.parse(input)).toEqual(input);
    }
  });

  it("rejects a body without known fields", () => {
    for (const input of [{}, { pages: 300 }]) {
      expect(message(updateBookInput, input)).toBe("No hay cambios que guardar");
    }
  });

  it("does not blank the title", () => {
    expect(message(updateBookInput, { title: " " })).toBe("El título no puede estar vacío");
  });
});

describe("createEntertainmentInput", () => {
  const dark = { title: "Dark", type: "SERIES" };

  it("needs a title and a type", () => {
    expect(createEntertainmentInput.parse(dark)).toEqual(dark);
    expect(message(createEntertainmentInput, { type: "SERIES" })).toBe("El título debe ser texto");
    expect(message(createEntertainmentInput, { ...dark, title: " " })).toBe(
      "El título no puede estar vacío"
    );
    for (const type of [undefined, null, "", "Serie", "PODCAST"]) {
      expect(message(createEntertainmentInput, { ...dark, type })).toBe("Tipo inválido");
    }
  });

  it("measures the 2000 characters of the opinion after trimming, and keeps its lines", () => {
    const opinion = `Buena.\n\n${"a".repeat(1992)}`;
    expect(createEntertainmentInput.parse({ ...dark, opinion: ` ${opinion}\n` })).toEqual({
      ...dark,
      opinion,
    });
    expect(message(createEntertainmentInput, { ...dark, opinion: `${opinion}a` })).toBe(
      "La opinión no puede superar 2000 caracteres"
    );
    expect(message(createEntertainmentInput, { ...dark, opinion: null })).toBe(
      "La opinión debe ser texto"
    );
  });

  it.each([0, 10, null])("accepts the rating %s", (rating) => {
    expect(createEntertainmentInput.parse({ ...dark, rating })).toEqual({ ...dark, rating });
  });

  it.each([11, 7.5])("rejects the rating %s", (rating) => {
    expect(message(createEntertainmentInput, { ...dark, rating })).toBe(
      "El rating debe ser un entero de 0 a 10"
    );
  });

  it("rejects a watched mark that is not a boolean", () => {
    expect(message(createEntertainmentInput, { ...dark, watched: 1 })).toBe(
      "Vista debe ser verdadero o falso"
    );
  });
});

describe("updateEntertainmentInput", () => {
  it("accepts each field on its own", () => {
    for (const input of [
      { title: "Dark" },
      { type: "ANIME" },
      { watched: false },
      { rating: null },
      { opinion: "" },
    ]) {
      expect(updateEntertainmentInput.parse(input)).toEqual(input);
    }
  });

  it("rejects a body without known fields, and an empty type", () => {
    for (const input of [{}, { author: "A" }]) {
      expect(message(updateEntertainmentInput, input)).toBe("No hay cambios que guardar");
    }
    expect(message(updateEntertainmentInput, { type: null })).toBe("Tipo inválido");
  });
});

describe("createResourceInput", () => {
  const guide = { link: "https://nextjs.org/docs", type: "GUIDE" };

  it("needs a link and a type, and trims the link", () => {
    expect(createResourceInput.parse({ ...guide, link: ` ${guide.link}\n` })).toEqual(guide);
    expect(message(createResourceInput, { type: "GUIDE" })).toBe("El link debe ser texto");
    expect(message(createResourceInput, { ...guide, link: " " })).toBe(
      "El link no puede estar vacío"
    );
    for (const type of [undefined, null, "", "Guía", "VIDEO"]) {
      expect(message(createResourceInput, { ...guide, type })).toBe("Tipo inválido");
    }
  });

  it("rejects a link that is not http or https", () => {
    expect(message(createResourceInput, { ...guide, link: "javascript:alert(1)" })).toBe(
      "El link debe ser una dirección http:// o https://"
    );
  });
});

describe("updateResourceInput", () => {
  it("accepts each field on its own", () => {
    for (const input of [{ link: "http://a.com" }, { type: "OTHER" }]) {
      expect(updateResourceInput.parse(input)).toEqual(input);
    }
  });

  it("rejects a body without known fields, and a bad link", () => {
    for (const input of [{}, { title: "A" }]) {
      expect(message(updateResourceInput, input)).toBe("No hay cambios que guardar");
    }
    expect(message(updateResourceInput, { link: "" })).toBe("El link no puede estar vacío");
  });
});

describe("parseRowId", () => {
  it("accepts only ids the column can hold", () => {
    expect(parseRowId("1")).toBe(1);
    expect(parseRowId("2147483647")).toBe(2147483647);
    for (const raw of ["0", "-1", "1.5", "abc", "", "2147483648"]) {
      expect(parseRowId(raw), raw).toBeNull();
    }
  });
});
