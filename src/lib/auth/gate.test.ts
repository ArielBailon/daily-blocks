import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { decideAccess, type GateConfig, type GateRequest } from "./gate";
import { SESSION_MAX_AGE_S, issueSession } from "./session";

const SECRET = "a".repeat(32);
const READ_TOKEN = "read-token-123";
const NOW = Date.UTC(2026, 11, 10, 15);
const CONFIG: GateConfig = { sessionSecret: SECRET, sessionVersion: 1, readToken: READ_TOKEN };

const session = issueSession(SECRET, 1, NOW).token;
const expired = issueSession(SECRET, 1, NOW - SESSION_MAX_AGE_S * 1000).token;
const otherSecret = issueSession("b".repeat(32), 1, NOW).token;
const versionOne = issueSession(SECRET, 1, NOW).token;

function req(over: Partial<GateRequest>): GateRequest {
  return { method: "GET", pathname: "/", cookie: undefined, authorization: null, ...over };
}
const bearer = (t: string) => `Bearer ${t}`;
const decide = (over: Partial<GateRequest>, config = CONFIG) => decideAccess(req(over), config, NOW);

describe("decideAccess: session cookie (web)", () => {
  it("allows pages and API with a valid cookie", () => {
    expect(decide({ cookie: session })).toBe("allow");
    expect(decide({ method: "POST", pathname: "/api/blocks/1", cookie: session })).toBe("allow");
  });

  it("sends /login home with a valid cookie and shows it without one", () => {
    expect(decide({ pathname: "/login", cookie: session })).toBe("home");
    expect(decide({ pathname: "/login" })).toBe("allow");
  });

  it("does not send /login home for a Bearer (the page only follows the cookie)", () => {
    expect(decide({ pathname: "/login", authorization: bearer(session) })).toBe("allow");
  });
});

describe("decideAccess: session Bearer (native)", () => {
  it.each(["GET", "POST", "PATCH", "PUT", "DELETE"])("allows %s on protected API", (method) => {
    expect(
      decide({ method, pathname: "/api/fitness/sessions/7", authorization: bearer(session) })
    ).toBe("allow");
  });

  it("allows the read API and pages too", () => {
    expect(decide({ pathname: "/api/days", authorization: bearer(session) })).toBe("allow");
    expect(decide({ pathname: "/fitness", authorization: bearer(session) })).toBe("allow");
  });

  it("accepts the scheme in any case", () => {
    expect(decide({ pathname: "/api/presets", authorization: `bearer ${session}` })).toBe("allow");
  });

  it("allows logout with the Bearer", () => {
    expect(
      decide({ method: "POST", pathname: "/api/auth/logout", authorization: bearer(session) })
    ).toBe("allow");
  });

  it.each([
    ["expired", expired],
    ["signed with another secret", otherSecret],
    ["malformed", "not-a-token"],
    ["tampered", session.replace(/^./, "x")],
  ])("rejects a %s token: 401 on API, login on pages", (_label, token) => {
    expect(
      decide({ method: "POST", pathname: "/api/fitness/sessions", authorization: bearer(token) })
    ).toBe("unauthorized");
    expect(decide({ pathname: "/api/days", authorization: bearer(token) })).toBe("unauthorized");
    expect(decide({ pathname: "/fitness", authorization: bearer(token) })).toBe("login");
  });

  it("rejects a token revoked by raising SESSION_VERSION", () => {
    const config = { ...CONFIG, sessionVersion: 2 };
    expect(decide({ pathname: "/api/presets", authorization: bearer(versionOne) }, config)).toBe(
      "unauthorized"
    );
    expect(decide({ cookie: versionOne }, config)).toBe("login");
  });

  it("accepts a pre-41 token without sv while SESSION_VERSION is 1", () => {
    const data = Buffer.from(
      JSON.stringify({ v: 1, iat: NOW / 1000, exp: NOW / 1000 + 60 })
    ).toString("base64url");
    const legacy = `${data}.${createHmac("sha256", SECRET).update(data).digest("base64url")}`;
    expect(decide({ pathname: "/api/presets", authorization: bearer(legacy) })).toBe("allow");
  });

  it("fails closed when SESSION_VERSION is invalid", () => {
    const config = { ...CONFIG, sessionVersion: null };
    expect(decide({ pathname: "/api/presets", authorization: bearer(session) }, config)).toBe(
      "unauthorized"
    );
    expect(decide({ cookie: session }, config)).toBe("login");
  });

  it("gives 401 on API without any credential", () => {
    expect(decide({ method: "DELETE", pathname: "/api/days/2026-12-10" })).toBe("unauthorized");
  });
});

describe("decideAccess: API_READ_TOKEN (agent)", () => {
  it("allows GET on the read API", () => {
    expect(decide({ pathname: "/api/v1/fitness/sessions", authorization: bearer(READ_TOKEN) })).toBe(
      "allow"
    );
    expect(decide({ pathname: "/api/arc/stats", authorization: bearer(READ_TOKEN) })).toBe("allow");
  });

  it("rejects writes and non-read routes", () => {
    expect(
      decide({ method: "POST", pathname: "/api/days", authorization: bearer(READ_TOKEN) })
    ).toBe("unauthorized");
    expect(decide({ pathname: "/api/presets", authorization: bearer(READ_TOKEN) })).toBe(
      "unauthorized"
    );
    expect(decide({ pathname: "/fitness", authorization: bearer(READ_TOKEN) })).toBe("login");
  });

  it("is off when API_READ_TOKEN is unset", () => {
    const config = { ...CONFIG, readToken: null };
    expect(decide({ pathname: "/api/days", authorization: bearer(READ_TOKEN) }, config)).toBe(
      "unauthorized"
    );
  });
});

describe("decideAccess: public routes", () => {
  it.each(["/api/auth/login", "/api/push/deliver", "/sw.js", "/manifest.webmanifest", "/icon/192"])(
    "allows %s without credentials",
    (pathname) => {
      expect(decide({ method: "POST", pathname })).toBe("allow");
    }
  );
});
