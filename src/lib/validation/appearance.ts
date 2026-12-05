import { z } from "zod";
import { HEX_RE } from "@/lib/appearance/palette";

const color = z
  .string("Color inválido: usa #rrggbb")
  .trim()
  .toLowerCase()
  .regex(HEX_RE, "Color inválido: usa #rrggbb");

// User palette (38a): all three colors, nothing else. Low contrast is allowed;
// the Ajustes meter only warns.
export const appearanceInput = z
  .object({ background: color, foreground: color, accent: color })
  .strict();
