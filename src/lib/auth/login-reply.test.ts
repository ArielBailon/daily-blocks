import { describe, expect, it } from "vitest";
import { invalidBodyReply, loginReply, serverErrorReply } from "./login-reply";

const session = { token: "data.sig", expiresAt: "2027-01-09T15:00:00.000Z" };

describe("loginReply", () => {
  it("returns the token as JSON for native clients, without a cookie", () => {
    expect(loginReply({ ok: true, session }, true)).toEqual({
      status: 200,
      body: { token: "data.sig", expiresAt: "2027-01-09T15:00:00.000Z" },
      headers: { "Cache-Control": "no-store" },
    });
  });

  it("keeps the web reply: { ok: true } and the cookie", () => {
    expect(loginReply({ ok: true, session }, false)).toEqual({
      status: 200,
      body: { ok: true },
      cookieToken: "data.sig",
    });
  });

  it.each([true, false])("wrong password is 401 INVALID (native %s)", (native) => {
    expect(loginReply({ ok: false, code: "INVALID" }, native)).toEqual({
      status: 401,
      body: { error: "Contraseña incorrecta", code: "INVALID" },
    });
  });

  it("lockout is 429 LOCKED with retryAfterMin and Retry-After in seconds", () => {
    expect(loginReply({ ok: false, code: "LOCKED", retryAfterMin: 15 }, true)).toEqual({
      status: 429,
      body: {
        error: "Demasiados intentos. Intenta de nuevo en 15 min.",
        code: "LOCKED",
        retryAfterMin: 15,
      },
      headers: { "Retry-After": "900" },
    });
  });

  it("missing configuration is 503 NOT_CONFIGURED", () => {
    expect(loginReply({ ok: false, code: "NOT_CONFIGURED" }, true)).toEqual({
      status: 503,
      body: { error: "La autenticación no está configurada", code: "NOT_CONFIGURED" },
    });
  });
});

describe("error replies", () => {
  it("invalid body is 400 INVALID_BODY with the message", () => {
    expect(invalidBodyReply("JSON inválido")).toEqual({
      status: 400,
      body: { error: "JSON inválido", code: "INVALID_BODY" },
    });
  });

  it("unexpected failure is 500 SERVER_ERROR", () => {
    expect(serverErrorReply()).toEqual({
      status: 500,
      body: { error: "No se pudo iniciar sesión", code: "SERVER_ERROR" },
    });
  });
});
