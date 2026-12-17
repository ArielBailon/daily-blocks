import { NextResponse, type NextRequest } from "next/server";
import { readAuthConfig } from "@/lib/auth/config";
import { UNAUTHORIZED_BODY, decideAccess } from "@/lib/auth/gate";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { isApiPath } from "@/lib/auth/access";
import { isOutdatedClient, parseMinVersion, upgradeRequiredBody } from "@/lib/client-version";

// Guards every page and route handler (no database call). The decision lives
// in lib/auth/gate: session cookie or session Bearer anywhere, API_READ_TOKEN
// only for GET on the read API, USAGE_PC_TOKEN only for the PC usage PUTs.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Too-old Android build (44): checked before auth, so even login answers
  // with the upgrade message. Only API routes; the web never sends X-Client.
  if (isApiPath(pathname)) {
    const minVersion = parseMinVersion(process.env.MIN_ANDROID_VERSION_CODE);
    if (minVersion !== null && isOutdatedClient(request.headers.get("x-client"), minVersion)) {
      return NextResponse.json(upgradeRequiredBody(minVersion), { status: 426 });
    }
  }
  const decision = decideAccess(
    {
      method: request.method,
      pathname,
      cookie: request.cookies.get(SESSION_COOKIE)?.value,
      authorization: request.headers.get("authorization"),
    },
    readAuthConfig(),
    Date.now()
  );

  switch (decision) {
    case "allow":
      return NextResponse.next();
    case "home":
      return NextResponse.redirect(new URL("/", request.url));
    case "unauthorized":
      return NextResponse.json(UNAUTHORIZED_BODY, { status: 401 });
    case "login": {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname + search);
      return NextResponse.redirect(login);
    }
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
