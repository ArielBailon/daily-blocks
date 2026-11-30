import { NextResponse } from "next/server";
import { attemptLogin, clientKey } from "@/lib/auth/login";
import { jsonError, parseBody } from "@/lib/fitness/http";
import { loginInput } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsed = await parseBody(request, loginInput);
  if ("response" in parsed) return parsed.response;

  let result;
  try {
    result = await attemptLogin(parsed.data.password, clientKey(request));
  } catch {
    return jsonError("No se pudo iniciar sesión", 500);
  }

  if (result.ok) {
    const response = NextResponse.json({ ok: true });
    response.cookies.set(result.cookie);
    return response;
  }

  switch (result.code) {
    case "INVALID":
      return NextResponse.json({ error: "Contraseña incorrecta", code: "INVALID" }, { status: 401 });
    case "LOCKED":
      return NextResponse.json(
        {
          error: `Demasiados intentos. Intenta de nuevo en ${result.retryAfterMin} min.`,
          code: "LOCKED",
          retryAfterMin: result.retryAfterMin,
        },
        { status: 429, headers: { "Retry-After": String(result.retryAfterMin * 60) } }
      );
    case "NOT_CONFIGURED":
      return NextResponse.json(
        { error: "La autenticación no está configurada", code: "NOT_CONFIGURED" },
        { status: 503 }
      );
  }
}
