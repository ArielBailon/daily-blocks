import { describe, expect, it } from "vitest";
import { classifyRequest, isUsageUpload, parseBearer, safeNext } from "./access";

describe("isUsageUpload", () => {
  it.each([
    ["PUT", "/api/usage/days/2026-12-16/pc"],
    ["PUT", "/api/usage/rules"],
  ])("%s %s is a PC usage upload", (method, path) => {
    expect(isUsageUpload(method, path)).toBe(true);
  });

  it.each([
    ["PUT", "/api/usage/days/2026-12-16/phone"],
    ["GET", "/api/usage/days/2026-12-16/pc"],
    ["POST", "/api/usage/rules"],
    ["GET", "/api/usage/rules"],
    ["PUT", "/api/usage/days/2026-12-16/pc/"],
    ["PUT", "/api/usage/days//pc"],
    ["PUT", "/api/usage/days/a/b/pc"],
    ["PUT", "/api/usage/rules/1"],
  ])("%s %s is not", (method, path) => {
    expect(isUsageUpload(method, path)).toBe(false);
  });

  it("leaves the usage routes out of the read API", () => {
    expect(classifyRequest("GET", "/api/usage/days/2026-12-16")).toBe("protected");
    expect(classifyRequest("GET", "/api/usage/rules")).toBe("protected");
  });
});

describe("classifyRequest", () => {
  it.each([
    "/login",
    "/api/auth/login",
    "/api/push/deliver",
    "/manifest.webmanifest",
    "/sw.js",
    "/offline.html",
    "/favicon.ico",
    "/icon/192.png",
    "/icon/512.png",
    "/apple-icon.png",
  ])("%s is public", (path) => {
    expect(classifyRequest("GET", path)).toBe("public");
  });

  it.each(["/api/v1/fitness/summary", "/api/v1/fitness/sessions", "/api/days"])(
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
    ["GET", "/api/arc/stats"],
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
