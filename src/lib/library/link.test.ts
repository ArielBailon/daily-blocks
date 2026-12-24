import { describe, expect, it } from "vitest";
import { linkError } from "./link";

describe("linkError", () => {
  it.each([
    "http://a.com",
    "https://nextjs.org/docs?a=1&b=ñ#top",
    "HTTPS://EXAMPLE.COM/A",
    "http://localhost:3000",
    "  https://a.com\n",
  ])("accepts %j", (link) => {
    expect(linkError(link)).toBeNull();
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript://a.com/%0aalert(1)",
    "data:text/html,hola",
    "ftp://a.com",
    "mailto:a@b.com",
    "youtube.com/watch",
    "//a.com",
    "https:a.com",
    "https://",
    "https://a.com/x mira esto",
    "https://a.com/x\nhttps://b.com",
    "Mira https://a.com",
    "https://a.com:puerto",
  ])("rejects %j", (link) => {
    expect(linkError(link)).toBe("El link debe ser una dirección http:// o https://");
  });

  it("rejects an empty link", () => {
    for (const link of ["", "  \n"]) expect(linkError(link)).toBe("El link no puede estar vacío");
  });

  it("measures the 2048 characters after trimming", () => {
    const longest = "https://a.com/".padEnd(2048, "a");
    expect(linkError(` ${longest} `)).toBeNull();
    expect(linkError(`${longest}a`)).toBe("El link no puede superar 2048 caracteres");
  });
});
