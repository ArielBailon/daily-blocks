import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openApiDocument } from "./document";
import { PENDING } from "./pending";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

// The document does not describe itself.
const EXCLUDED = ["GET /api/openapi.json"];

function routeEndpoints(): string[] {
  const files = readdirSync("src/app/api", { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith("/route.ts"));
  return files.flatMap((file) => {
    const path = `/api/${file.replace(/\/route\.ts$/, "")}`;
    const source = readFileSync(`src/app/api/${file}`, "utf8");
    const methods = METHODS.filter((m) =>
      new RegExp(`^export (async )?(function|const) ${m}\\b`, "m").test(source),
    );
    if (methods.length === 0) throw new Error(`No HTTP method found in ${file}`);
    return methods.map((m) => `${m} ${path}`);
  });
}

function documentedEndpoints(): string[] {
  return Object.entries(openApiDocument.paths ?? {}).flatMap(([path, item]) =>
    METHODS.filter((m) => m.toLowerCase() in item).map(
      (m) => `${m} ${path.replace(/\{(\w+)\}/g, "[$1]")}`,
    ),
  );
}

function coverageProblems(routes: string[], documented: string[], pending: string[]): string[] {
  const known = new Set([...documented, ...pending]);
  return [
    ...routes.filter((e) => !known.has(e)).map((e) => `${e}: neither documented nor pending`),
    ...pending
      .filter((e) => documented.includes(e))
      .map((e) => `${e}: documented, remove it from PENDING`),
    ...[...known].filter((e) => !routes.includes(e)).map((e) => `${e}: no such route`),
  ];
}

describe("OpenAPI coverage", () => {
  it("documents every endpoint or lists it as pending", () => {
    const routes = routeEndpoints().filter((e) => !EXCLUDED.includes(e));
    expect(coverageProblems(routes, documentedEndpoints(), PENDING)).toEqual([]);
  });

  it("names the endpoint in each kind of mismatch", () => {
    expect(coverageProblems(["GET /api/a"], [], [])).toEqual([
      "GET /api/a: neither documented nor pending",
    ]);
    expect(coverageProblems(["GET /api/a"], ["GET /api/a"], ["GET /api/a"])).toEqual([
      "GET /api/a: documented, remove it from PENDING",
    ]);
    expect(coverageProblems([], ["GET /api/a"], ["PUT /api/b"])).toEqual([
      "GET /api/a: no such route",
      "PUT /api/b: no such route",
    ]);
  });
});
