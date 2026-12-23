import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type {
  DateRange,
  loadProgression,
  loadProgressionStatus,
  loadRoutine,
  loadSessionsRange,
  loadSummary,
  loadVolumeReport,
} from "@/lib/fitness/api-v1";
import type { BodyWeightDto } from "@/lib/fitness/body";
import * as schemas from "./fitness-v1";

type Loaded<T extends (...args: never[]) => Promise<unknown>> = NonNullable<Awaited<ReturnType<T>>>;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// Without weigh-ins both fields are null, which the inferred type misses
// because `latest[0]` is typed as always present.
type Summary = Omit<Loaded<typeof loadSummary>, "bodyWeight"> & {
  bodyWeight: { currentKg: number | null; lastEntryDate: string | null };
};

// Compile-time check: `true` stops type-checking when schema and loader differ.
const SAME_AS_LOADER: {
  summary: Same<z.infer<typeof schemas.summaryResponse>, Summary>;
  sessions: Same<
    z.infer<typeof schemas.sessionsResponse>,
    DateRange & { sessions: Loaded<typeof loadSessionsRange> }
  >;
  bodyweight: Same<
    z.infer<typeof schemas.bodyWeightResponse>,
    DateRange & { entries: BodyWeightDto[] }
  >;
  volume: Same<z.infer<typeof schemas.volumeResponse>, Loaded<typeof loadVolumeReport>>;
  progression: Same<z.infer<typeof schemas.progressionResponse>, Loaded<typeof loadProgression>>;
  routine: Same<z.infer<typeof schemas.routineResponse>, Loaded<typeof loadRoutine>>;
  "progression-status": Same<
    z.infer<typeof schemas.progressionStatusResponse>,
    Loaded<typeof loadProgressionStatus>
  >;
} = {
  summary: true,
  sessions: true,
  bodyweight: true,
  volume: true,
  progression: true,
  routine: true,
  "progression-status": true,
};

const SCHEMAS: Record<keyof typeof SAME_AS_LOADER, z.ZodType> = {
  summary: schemas.summaryResponse,
  sessions: schemas.sessionsResponse,
  bodyweight: schemas.bodyWeightResponse,
  volume: schemas.volumeResponse,
  progression: schemas.progressionResponse,
  routine: schemas.routineResponse,
  "progression-status": schemas.progressionStatusResponse,
};

const doc = readFileSync("docs/fitness-api.md", "utf8").replaceAll("\r\n", "\n");

// First ```json block after the endpoint's `GET ...` line.
function docExample(endpoint: string): unknown {
  const start = doc.search(new RegExp(`^\`GET /api/v1/fitness/${endpoint}[?\`]`, "m"));
  if (start < 0) throw new Error(`${endpoint} is not in docs/fitness-api.md`);
  return JSON.parse(doc.slice(start).match(/```json\n([\s\S]*?)```/)![1]);
}

describe("fitness v1 response schemas", () => {
  it("covers every schema in the compile-time check", () => {
    expect(Object.keys(SAME_AS_LOADER)).toEqual(Object.keys(SCHEMAS));
  });

  it.each(Object.entries(SCHEMAS))("matches the documented example of %s", (endpoint, schema) => {
    const example = docExample(endpoint);
    // Unknown keys are stripped by parse, so equality also rejects extra fields.
    expect(schema.parse(example)).toEqual(example);
  });
});
