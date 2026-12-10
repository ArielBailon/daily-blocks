import { describe, expect, it } from "vitest";
import { loginInput } from "./auth";

const firstError = (body: unknown) => {
  const parsed = loginInput.safeParse(body);
  return parsed.success ? null : parsed.error.issues[0].message;
};

describe("loginInput", () => {
  it("accepts the web body without client", () => {
    expect(loginInput.parse({ password: "x" })).toEqual({ password: "x" });
  });

  it("accepts client native", () => {
    expect(loginInput.parse({ password: "x", client: "native" })).toEqual({
      password: "x",
      client: "native",
    });
  });

  it("ignores extra keys", () => {
    expect(loginInput.parse({ password: "x", extra: 1 })).toEqual({ password: "x" });
  });

  it.each(["web", "NATIVE", "", 1, null])("rejects client %s", (client) => {
    expect(firstError({ password: "x", client })).toBe("Cliente no válido");
  });

  it("rejects a missing or empty password", () => {
    expect(firstError({})).toBe("Escribe la contraseña");
    expect(firstError({ password: "" })).toBe("Escribe la contraseña");
  });

  it("rejects a password over 200 characters", () => {
    expect(firstError({ password: "x".repeat(201) })).toBe("La contraseña es demasiado larga");
  });

  it.each([null, "x", 3, []])("rejects the non-object body %s", (body) => {
    expect(firstError(body)).toBe("Cuerpo inválido");
  });
});
