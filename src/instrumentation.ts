import { z } from "zod";

// Next.js runs this once, before the server takes requests. API errors are
// shown as they are, so validators without their own message answer in Spanish.
export function register() {
  z.config(z.locales.es());
}
