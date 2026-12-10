import type { LoginResult } from "./login";

// The login endpoint's HTTP contract (feature 41), kept free of Next imports so
// it is testable. The route only turns a reply into a NextResponse.

export type LoginReply = {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
  // Set the session cookie to this token (web login only).
  cookieToken?: string;
};

export function invalidBodyReply(error: string): LoginReply {
  return { status: 400, body: { error, code: "INVALID_BODY" } };
}

export function serverErrorReply(): LoginReply {
  return { status: 500, body: { error: "No se pudo iniciar sesión", code: "SERVER_ERROR" } };
}

export function loginReply(result: LoginResult, native: boolean): LoginReply {
  if (result.ok) {
    if (native) {
      return {
        status: 200,
        body: { token: result.session.token, expiresAt: result.session.expiresAt },
        headers: { "Cache-Control": "no-store" },
      };
    }
    return { status: 200, body: { ok: true }, cookieToken: result.session.token };
  }

  switch (result.code) {
    case "INVALID":
      return { status: 401, body: { error: "Contraseña incorrecta", code: "INVALID" } };
    case "LOCKED":
      return {
        status: 429,
        body: {
          error: `Demasiados intentos. Intenta de nuevo en ${result.retryAfterMin} min.`,
          code: "LOCKED",
          retryAfterMin: result.retryAfterMin,
        },
        headers: { "Retry-After": String(result.retryAfterMin * 60) },
      };
    case "NOT_CONFIGURED":
      return {
        status: 503,
        body: { error: "La autenticación no está configurada", code: "NOT_CONFIGURED" },
      };
  }
}
