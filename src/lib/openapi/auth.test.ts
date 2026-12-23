import { describe, expect, it } from "vitest";
import { invalidBodyReply, loginReply, serverErrorReply } from "@/lib/auth/login-reply";
import { loginResponses } from "./auth";

const session = { token: "t", expiresAt: "2027-01-09T18:00:00.000Z" };

describe("login response schemas", () => {
  it.each([
    [200, loginReply({ ok: true, session }, false)],
    [200, loginReply({ ok: true, session }, true)],
    [400, invalidBodyReply("JSON inválido")],
    [401, loginReply({ ok: false, code: "INVALID" }, true)],
    [429, loginReply({ ok: false, code: "LOCKED", retryAfterMin: 5 }, true)],
    [500, serverErrorReply()],
    [503, loginReply({ ok: false, code: "NOT_CONFIGURED" }, true)],
  ])("describes the %i reply", (status, reply) => {
    expect(reply.status).toBe(status);
    const schema = loginResponses[String(status) as keyof typeof loginResponses];
    expect(schema.parse(reply.body)).toEqual(reply.body);
  });
});
