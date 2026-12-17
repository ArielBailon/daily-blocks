// Which requests need a session. Kept free of Next imports so it is testable
// and the proxy only orchestrates.

export type Access = "public" | "readApi" | "protected";

const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  // 30c: the route verifies the QStash signature itself.
  "/api/push/deliver",
  "/manifest.webmanifest",
  "/sw.js",
  "/offline.html",
  "/favicon.ico",
]);

const PUBLIC_PREFIXES = ["/icon/", "/apple-icon"];

// Read API reachable with `Authorization: Bearer <API_READ_TOKEN>` (GET only).
function isReadApi(pathname: string): boolean {
  return (
    pathname.startsWith("/api/v1/fitness/") ||
    pathname === "/api/days" ||
    pathname === "/api/arc/stats"
  );
}

export function classifyRequest(method: string, pathname: string): Access {
  if (PUBLIC_PATHS.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    return "public";
  }
  if (method === "GET" && isReadApi(pathname)) return "readApi";
  return "protected";
}

// The only requests USAGE_PC_TOKEN opens (46a): the PC uploading its day and
// its category rules. Everything else with that token stays unauthorized.
const PC_DAY_UPLOAD = /^\/api\/usage\/days\/[^/]+\/pc$/;

export function isUsageUpload(method: string, pathname: string): boolean {
  return method === "PUT" && (pathname === "/api/usage/rules" || PC_DAY_UPLOAD.test(pathname));
}

export const isApiPath = (pathname: string) => pathname.startsWith("/api/");

export function parseBearer(header: string | null): string | null {
  const match = header?.match(/^Bearer\s+(\S+)\s*$/i);
  return match ? match[1] : null;
}

// Same-origin path to return to after login; anything else falls back to "/".
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  if (/[\u0000-\u001f\\]/.test(raw)) return "/";
  return raw;
}
