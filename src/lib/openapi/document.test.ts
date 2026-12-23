import { describe, expect, it } from "vitest";
import { WRITE_WARNING } from "./common";
import { openApiDocument } from "./document";

const V1 = [
  "bodyweight",
  "progression",
  "progression-status",
  "routine",
  "sessions",
  "summary",
  "volume",
].map((name) => `/api/v1/fitness/${name}`);

const operation = (path: string) => openApiDocument.paths![path].get!;
const responses = (path: string) => Object.keys(operation(path).responses!).sort();

const operations = () =>
  Object.entries(openApiDocument.paths!).flatMap(([path, item]) =>
    (["get", "post", "put", "patch", "delete"] as const).flatMap((method) => {
      const op = item[method];
      return op ? [{ method, path, op }] : [];
    }),
  );

describe("openApiDocument", () => {
  it("is OpenAPI 3.1 with the 7 fitness read endpoints, GET only", () => {
    expect(openApiDocument.openapi).toMatch(/^3\.1/);
    const v1 = Object.keys(openApiDocument.paths!).filter((p) => p.startsWith("/api/v1/"));
    expect(v1.sort()).toEqual(V1);
    for (const path of V1) expect(Object.keys(openApiDocument.paths![path])).toEqual(["get"]);
  });

  it("documents the progression parameters from the validation schema", () => {
    const params = operation("/api/v1/fitness/progression").parameters;
    expect(params).toContainEqual(
      expect.objectContaining({ in: "query", name: "exercise", required: true }),
    );
    expect(params).toContainEqual(
      expect.objectContaining({
        in: "query",
        name: "limit",
        schema: expect.objectContaining({ type: "integer", minimum: 1, maximum: 200 }),
      }),
    );
    expect(params).not.toContainEqual(expect.objectContaining({ name: "limit", required: true }));
  });

  it("marks date parameters with the date format", () => {
    for (const [path, names] of [
      ["sessions", ["from", "to"]],
      ["bodyweight", ["from", "to"]],
      ["volume", ["week"]],
    ] as const) {
      for (const name of names) {
        expect(operation(`/api/v1/fitness/${path}`).parameters).toContainEqual(
          expect.objectContaining({
            name,
            schema: expect.objectContaining({ type: "string", format: "date" }),
          }),
        );
      }
    }
  });

  it("documents the errors of each endpoint", () => {
    for (const name of ["summary", "routine", "progression-status"]) {
      expect(responses(`/api/v1/fitness/${name}`)).toEqual(["200", "401", "500"]);
    }
    for (const name of ["sessions", "bodyweight", "volume"]) {
      expect(responses(`/api/v1/fitness/${name}`)).toEqual(["200", "400", "401", "500"]);
    }
    expect(responses("/api/v1/fitness/progression")).toEqual(["200", "400", "401", "404", "500"]);
  });

  // The table in src/lib/auth/gate.ts: login and deliver are public, API_READ_TOKEN opens
  // only the read API, and a session opens everything.
  it("says what opens each endpoint", () => {
    const READ = [...V1, "/api/days", "/api/arc/stats"];
    // QStash signs its calls to deliver; the PC token only uploads usage.
    const PUBLIC = ["/api/auth/login", "/api/push/deliver"];
    const PC = ["put /api/usage/rules", "put /api/usage/days/{date}/{device}"];
    for (const { method, path, op } of operations()) {
      const schemes = op.security!.map((s) => Object.keys(s)[0]);
      const expected =
        PUBLIC.includes(path)
          ? []
          : [
              "session",
              "sessionToken",
              ...(READ.includes(path) ? ["readToken"] : []),
              ...(PC.includes(`${method} ${path}`) ? ["usageToken"] : []),
            ];
      expect(schemes, `${method} ${path}`).toEqual(expected);
      if (expected.length > 0) expect(op.responses, path).toHaveProperty("401");
    }
  });

  it("warns on every endpoint that writes, and only there", () => {
    for (const { method, path, op } of operations()) {
      const writes = method !== "get" && !path.startsWith("/api/auth/");
      expect(op.description?.startsWith(WRITE_WARNING) ?? false, `${method} ${path}`).toBe(writes);
    }
    expect(WRITE_WARNING).toBe("**Cambia datos reales.**");
  });

  it("shows both forms of the focus body and that extra fields are rejected", () => {
    const body = openApiDocument.paths!["/api/focus/sessions"].post!.requestBody;
    const text = JSON.stringify(body);
    expect(text).toContain('"additionalProperties":false');
    expect(body).toMatchObject({
      content: {
        "application/json": {
          schema: {
            oneOf: [
              {
                properties: {
                  preset: { const: "CUSTOM" },
                  workMinutes: { minimum: 5, maximum: 120 },
                  breakMinutes: { minimum: 0, maximum: 30 },
                },
              },
              { properties: { preset: { enum: ["CLASSIC", "DEEP_2", "DEEP_3"] } } },
            ],
          },
        },
      },
    });
  });

  // Clients ignore unknown fields (docs/mobile-api.md), so responses stay open.
  it("does not forbid additional properties in responses", () => {
    const responses = operations().map(({ op }) => op.responses);
    const text = JSON.stringify([responses, openApiDocument.components]);
    expect(text).not.toContain('"additionalProperties":false');
  });
});
