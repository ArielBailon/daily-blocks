export const MAX_LINK = 2048;

// Why a link cannot be saved, or null when it can. The browser and the server
// share it. Opening a saved link must never run code, as a `javascript:` one would.
export function linkError(text: string): string | null {
  const link = text.trim();
  if (link === "") return "El link no puede estar vacío";
  if (link.length > MAX_LINK) return `El link no puede superar ${MAX_LINK} caracteres`;
  return /^https?:\/\/\S+$/i.test(link) && URL.canParse(link)
    ? null
    : "El link debe ser una dirección http:// o https://";
}
