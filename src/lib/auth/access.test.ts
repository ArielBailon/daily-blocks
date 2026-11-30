import { describe, expect, it } from "vitest";
import { classifyRequest, parseBearer, safeNext } from "./access";

describe("classifyRequest", () => {
  it.each([
    "/login",
    "/api/auth/login",
    "/api/push/deliver",
    "/manifest.webmanifest",
    "/sw.js",
    "/offline.html",
    "/favicon.ico",
    "/icon/192",
    "/icon/512",
    "/apple-icon",
    "/apple-icon-abc123.png",
  ])("%s is public", (path) => {
    expect(classifyRequest("GET", path)).toBe("public");
  });

  it.each(["/api/v1/fitness/summary", "/api/v1/fitness/sessions", "/api/days", "/api/arc/stats"])(
    "GET %s is the read API",
    (path) => {
      expect(classifyRequest("GET", path)).toBe("readApi");
    }
  );

  it.each([
    ["GET", "/"],
    ["GET", "/fitness"],
    ["GET", "/api/days/2026-11-30/blocks"],
    ["POST", "/api/days/2026-11-30/generate"],
    ["POST", "/api/v1/fitness/summary"],
    ["DELETE", "/api/days"],
    ["POST", "/api/auth/logout"],
    ["GET", "/api/fitness/sessions"],
    ["GET", "/loginx"],
  ])("%s %s is protected", (method, path) => {
    expect(classifyRequest(method, path)).toBe("protected");
  });
});

describe("parseBearer", () => {
  it("reads the token", () => {
    expect(parseBearer("Bearer abc123")).toBe("abc123");
    expect(parseBearer("bearer abc123")).toBe("abc123");
  });

  it.each([null, "", "Basic abc", "Bearer", "Bearer a b"])("rejects %s", (h) => {
    expect(parseBearer(h)).toBeNull();
  });
});

describe("safeNext", () => {
  it("keeps a same-origin path with its query", () => {
    expect(safeNext("/fitness?x=1")).toBe("/fitness?x=1");
  });

  it.each([null, "", "//evil.com", "/\\evil.com", "https://evil.com", "fitness", "/a\\b"])(
    "falls back to / for %s",
    (raw) => {
      expect(safeNext(raw)).toBe("/");
    }
  );
});
