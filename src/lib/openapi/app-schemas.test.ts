import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type { GET as getDays } from "@/app/api/days/route";
import type { POST as generateDay } from "@/app/api/days/[date]/generate/route";
import type { PATCH as patchBlock } from "@/app/api/days/[date]/blocks/[id]/route";
import type { DayDto } from "@/lib/day-view";
import type { CoverageInfo, FocusSessionDto } from "@/lib/focus/types";
import type { Book } from "@/lib/library/books";
import type { Entertainment } from "@/lib/library/entertainment";
import type { Resource } from "@/lib/library/resources";
import type { Preset } from "@/lib/presets";
import { blockResponse, dayResponse, daysResponse, generateResponse } from "./days";
import { focusSession, startResponse } from "./focus";
import { bookResponse, entertainmentResponse, resourceResponse } from "./library";
import { presetResponse } from "./presets";
import { docExample, type RouteBody, type Same } from "./test-helpers";

// Compile-time check: `true` stops type-checking when schema and code differ.
const SAME_AS_CODE: {
  day: Same<z.infer<typeof dayResponse>, DayDto & { focusSession: FocusSessionDto | null }>;
  days: Same<z.infer<typeof daysResponse>, RouteBody<typeof getDays>>;
  generate: Same<z.infer<typeof generateResponse>, RouteBody<typeof generateDay>>;
  block: Same<z.infer<typeof blockResponse>, RouteBody<typeof patchBlock>>;
  book: Same<z.infer<typeof bookResponse>, Book>;
  entertainment: Same<z.infer<typeof entertainmentResponse>, Entertainment>;
  resource: Same<z.infer<typeof resourceResponse>, Resource>;
  preset: Same<z.infer<typeof presetResponse>, Preset>;
  focus: Same<z.infer<typeof focusSession>, FocusSessionDto>;
  start: Same<z.infer<typeof startResponse>, { session: FocusSessionDto; coverage: CoverageInfo }>;
} = {
  day: true,
  days: true,
  generate: true,
  block: true,
  book: true,
  entertainment: true,
  resource: true,
  preset: true,
  focus: true,
  start: true,
};

describe("app response schemas", () => {
  it.each<[string, z.ZodType, RegExp]>([
    ["day", dayResponse, /^### `GET \/api\/days\/\[date\]`$/m],
    ["days", daysResponse, /^### `GET \/api\/days`$/m],
    ["generate", generateResponse, /^### `POST \/api\/days\/\[date\]\/generate`$/m],
    ["focus", focusSession, /^`FocusSessionDto`:$/m],
  ])("matches the documented example of %s", (name, schema, anchor) => {
    expect(SAME_AS_CODE).toHaveProperty(name, true);
    const example = docExample("docs/mobile-api.md", anchor);
    // Unknown keys are stripped by parse, so equality also rejects extra fields.
    expect(schema.parse(example)).toEqual(example);
  });
});
