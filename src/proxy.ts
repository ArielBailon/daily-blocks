import { NextResponse, type NextRequest } from "next/server";
import { classifyRequest, isApiPath, parseBearer } from "@/lib/auth/access";
import { readAuthConfig } from "@/lib/auth/config";
import { SESSION_COOKIE, readSession, safeEqual } from "@/lib/auth/session";

// Guards every page and route handler. Verifies the signed session cookie
// (no database call) or, for GET on the read API, the Bearer API_READ_TOKEN.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = readSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    return hasSession ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  const access = classifyRequest(request.method, pathname);
  if (access === "public" || hasSession) return NextResponse.next();

  if (access === "readApi") {
    const { readToken } = readAuthConfig();
    const token = parseBearer(request.headers.get("authorization"));
    if (readToken && token && safeEqual(token, readToken)) return NextResponse.next();
  }

  if (isApiPath(pathname)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
