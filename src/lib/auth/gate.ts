import { classifyRequest, isApiPath, isUsageUpload, parseBearer } from "./access";
import type { AuthConfig } from "./config";
import { safeEqual, verifySession } from "./session";

// The proxy's access decision, free of Next imports so it is testable.
// A session (signed cookie or, since feature 41, the same token as
// `Authorization: Bearer`) opens every protected route; API_READ_TOKEN opens
// only GET on the read API; USAGE_PC_TOKEN (46a) opens only the PC usage PUTs.

export type GateRequest = {
  method: string;
  pathname: string;
  cookie: string | undefined;
  authorization: string | null;
};

export type GateDecision = "allow" | "home" | "unauthorized" | "login";

export type GateConfig = Pick<
  AuthConfig,
  "sessionSecret" | "sessionVersion" | "readToken" | "usageToken"
>;

export const UNAUTHORIZED_BODY = { error: "No autorizado", code: "UNAUTHORIZED" } as const;

function isSession(token: string | null | undefined, config: GateConfig, nowMs: number): boolean {
  return (
    config.sessionSecret !== null &&
    config.sessionVersion !== null &&
    verifySession(token, config.sessionSecret, config.sessionVersion, nowMs)
  );
}

export function decideAccess(req: GateRequest, config: GateConfig, nowMs: number): GateDecision {
  const cookieSession = isSession(req.cookie, config, nowMs);

  // The login page only reacts to the browser cookie, as before.
  if (req.pathname === "/login") return cookieSession ? "home" : "allow";

  const access = classifyRequest(req.method, req.pathname);
  if (access === "public" || cookieSession) return "allow";

  const bearer = parseBearer(req.authorization);
  if (isSession(bearer, config, nowMs)) return "allow";

  if (access === "readApi" && config.readToken && bearer && safeEqual(bearer, config.readToken)) {
    return "allow";
  }

  if (
    config.usageToken &&
    bearer &&
    isUsageUpload(req.method, req.pathname) &&
    safeEqual(bearer, config.usageToken)
  ) {
    return "allow";
  }

  return isApiPath(req.pathname) ? "unauthorized" : "login";
}
