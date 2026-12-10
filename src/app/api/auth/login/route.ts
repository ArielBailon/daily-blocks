import { NextResponse } from "next/server";
import { attemptLogin, clientKey } from "@/lib/auth/login";
import { invalidBodyReply, loginReply, serverErrorReply, type LoginReply } from "@/lib/auth/login-reply";
import { createSessionCookie } from "@/lib/auth/session";
import { loginInput } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

function respond(reply: LoginReply) {
  const response = NextResponse.json(reply.body, { status: reply.status, headers: reply.headers });
  if (reply.cookieToken) response.cookies.set(createSessionCookie(reply.cookieToken));
  return response;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond(invalidBodyReply("JSON inválido"));
  }
  const parsed = loginInput.safeParse(body);
  if (!parsed.success) return respond(invalidBodyReply(parsed.error.issues[0].message));

  let result;
  try {
    result = await attemptLogin(parsed.data.password, clientKey(request));
  } catch {
    return respond(serverErrorReply());
  }
  return respond(loginReply(result, parsed.data.client === "native"));
}
