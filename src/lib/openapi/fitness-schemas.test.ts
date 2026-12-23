import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type { POST as postDeload } from "@/app/api/fitness/deload/route";
import type { GET as getHistory } from "@/app/api/fitness/sessions/route";
import type { BodyWeightDto, GoalDto } from "@/lib/fitness/body";
import type { FitnessSettingsValues } from "@/lib/fitness/params";
import type { RestOpResponse } from "@/lib/fitness/rest-timer";
import type { SessionSummary } from "@/lib/fitness/session-summary";
import type { ChecklistDto, SessionDto } from "@/lib/fitness/sessions";
import type { DashboardView, ProgressView, WorkoutView } from "@/lib/fitness/views";
import { openApiDocument } from "./document";
import { deloadResponse, weightsResponse } from "./fitness-body";
import {
  dashboardResponse,
  historyResponse,
  progressResponse,
  sessionSummaryResponse,
} from "./fitness-history";
import { settingsResponse } from "./fitness-settings";
import { goal } from "./fitness-v1";
import {
  checklistResponse,
  restResponse,
  sessionResponse,
  workoutResponse,
} from "./fitness-workout";
import { docExample, type RouteBody, type Same } from "./test-helpers";

// Compile-time check: `true` stops type-checking when schema and code differ.
const SAME_AS_CODE: {
  workout: Same<z.infer<typeof workoutResponse>, WorkoutView>;
  session: Same<z.infer<typeof sessionResponse>, SessionDto>;
  checklist: Same<z.infer<typeof checklistResponse>, ChecklistDto>;
  rest: Same<z.infer<typeof restResponse>, RestOpResponse>;
  dashboard: Same<z.infer<typeof dashboardResponse>, DashboardView>;
  history: Same<z.infer<typeof historyResponse>, RouteBody<typeof getHistory>>;
  summary: Same<z.infer<typeof sessionSummaryResponse>, SessionSummary>;
  progress: Same<z.infer<typeof progressResponse>, ProgressView>;
  weights: Same<z.infer<typeof weightsResponse>, { entries: BodyWeightDto[] }>;
  goal: Same<z.infer<typeof goal>, GoalDto>;
  deload: Same<z.infer<typeof deloadResponse>, RouteBody<typeof postDeload>>;
  settings: Same<z.infer<typeof settingsResponse>, FitnessSettingsValues>;
} = {
  workout: true,
  session: true,
  checklist: true,
  rest: true,
  dashboard: true,
  history: true,
  summary: true,
  progress: true,
  weights: true,
  goal: true,
  deload: true,
  settings: true,
};

const op = (path: string, method: "get" | "post" | "put" | "patch" | "delete") =>
  openApiDocument.paths![`/api/fitness${path}`][method]!;
const bodySchema = (path: string, method: "post" | "put" | "patch") => {
  const body = op(path, method).requestBody as {
    content: Record<string, { schema: unknown }>;
  };
  return body.content["application/json"].schema;
};

describe("fitness response schemas", () => {
  it.each<[string, z.ZodType, RegExp]>([
    ["workout", workoutResponse, /^### `GET \/api\/fitness\/workout`$/m],
    ["session", sessionResponse, /^### `SessionDto`$/m],
    ["checklist", checklistResponse, /^### `GET \/api\/fitness\/sessions\/\[id\]\/checklist`$/m],
    ["rest", restResponse, /^\{ "op": "done"[^\n]*\n```$/m],
    ["dashboard", dashboardResponse, /^### `GET \/api\/fitness\/dashboard`$/m],
    ["history", historyResponse, /^### `GET \/api\/fitness\/sessions`$/m],
    ["summary", sessionSummaryResponse, /^### `GET \/api\/fitness\/sessions\/\[id\]\/summary`$/m],
    ["settings", settingsResponse, /^### `GET \/api\/fitness\/settings`$/m],
  ])("matches the documented example of %s", (name, schema, anchor) => {
    expect(SAME_AS_CODE).toHaveProperty(name, true);
    const example = docExample("docs/mobile-api.md", anchor);
    // Unknown keys are stripped by parse, so equality also rejects extra fields.
    expect(schema.parse(example)).toEqual(example);
  });
});

describe("fitness operations", () => {
  it("answers with the codes of each route", () => {
    const codes = (path: string, method: Parameters<typeof op>[1]) =>
      Object.keys(op(path, method).responses!).join(" ");
    const id = "/sessions/{id}";
    expect({
      workout: codes("/workout", "get"),
      dashboard: codes("/dashboard", "get"),
      progress: codes("/progress", "get"),
      goal: codes("/goal", "get"),
      settings: codes("/settings", "get"),
      history: codes("/sessions", "get"),
      weights: codes("/bodyweight", "get"),
      create: codes("/sessions", "post"),
      read: codes(id, "get"),
      readChecklist: codes(`${id}/checklist`, "get"),
      save: codes(id, "patch"),
      mark: codes(`${id}/checklist`, "put"),
      finish: codes(`${id}/finish`, "post"),
      rest: codes(`${id}/rest-timer`, "post"),
      discard: codes(`${id}/discard`, "post"),
      summary: codes(`${id}/summary`, "get"),
      remove: codes(id, "delete"),
      putWeight: codes("/bodyweight", "put"),
      patchGoal: codes("/goal", "patch"),
      putSettings: codes("/settings", "put"),
      deload: codes("/deload", "post"),
      cancelDeload: codes("/deload/{id}", "delete"),
    }).toEqual({
      workout: "200 401 500",
      dashboard: "200 401 500",
      progress: "200 401 500",
      goal: "200 401 500",
      settings: "200 401 500",
      history: "200 400 401 500",
      weights: "200 400 401 500",
      create: "201 400 401 404 409 500",
      read: "200 401 404 500",
      readChecklist: "200 401 404 500",
      save: "200 400 401 404 409 500",
      mark: "200 400 401 404 409 500",
      finish: "200 400 401 404 409 500",
      rest: "200 400 401 404 409 500",
      discard: "200 401 404 409 500",
      summary: "200 401 404 409 500",
      remove: "204 401 404 500",
      putWeight: "200 400 401 500",
      patchGoal: "200 400 401 500",
      putSettings: "200 400 401 500",
      deload: "200 201 401 409 500",
      cancelDeload: "200 401 404 409 500",
    });
  });

  it("limits the history page to 1..50", () => {
    expect(op("/sessions", "get").parameters).toContainEqual(
      expect.objectContaining({
        name: "limit",
        schema: expect.objectContaining({ type: "integer", minimum: 1, maximum: 50 }),
      }),
    );
  });

  it("describes what the client sends, not what the transforms produce", () => {
    const save = bodySchema("/sessions/{id}", "patch") as {
      properties: {
        exercises: { items: { properties: { sets: { items: Record<string, unknown> } } } };
      };
    };
    const set = save.properties.exercises.items.properties.sets.items;
    expect(set.required).toEqual(["weightKg", "reps", "completed"]);
    expect(set.properties).toMatchObject({ completedAt: { type: "string", format: "date-time" } });
  });

  it("lets finish go without a body and rejects unknown settings", () => {
    expect(op("/sessions/{id}/finish", "post").requestBody).toMatchObject({ required: false });
    expect(bodySchema("/sessions/{id}/finish", "post")).not.toHaveProperty("required");
    expect(bodySchema("/settings", "put")).toMatchObject({ additionalProperties: false });
  });

  it("shows both answers of a save and the three rest operations", () => {
    const save = JSON.stringify(op("/sessions/{id}", "patch").responses!["200"]);
    expect(save).toContain('"ok"');
    expect(save).toContain("#/components/schemas/WorkoutSession");
    expect(bodySchema("/sessions/{id}/rest-timer", "post")).toMatchObject({
      oneOf: ["done", "adjust", "skip"].map((name) => ({ properties: { op: { const: name } } })),
    });
  });
});
