import { describe, expect, it } from "vitest";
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

describe("openApiDocument", () => {
  it("is OpenAPI 3.1 with the 7 fitness read endpoints, GET only", () => {
    expect(openApiDocument.openapi).toMatch(/^3\.1/);
    expect(Object.keys(openApiDocument.paths!).sort()).toEqual(V1);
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

  // Clients ignore unknown fields (docs/mobile-api.md), so objects stay open.
  it("does not forbid additional properties", () => {
    expect(JSON.stringify(openApiDocument)).not.toContain('"additionalProperties":false');
  });
});
