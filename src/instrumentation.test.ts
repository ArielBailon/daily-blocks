import { beforeAll, describe, expect, it } from "vitest";
import { generateDayInput } from "@/lib/validation/day";
import { register } from "./instrumentation";

const message = (input: unknown) => generateDayInput.safeParse(input).error?.issues[0].message;
const range = { startTime: "06:30", endTime: "23:30" };

describe("register", () => {
  beforeAll(register);

  it("answers in Spanish where a validator has no message of its own", () => {
    expect(message({ ...range, presetId: 0 })).toBe(
      "Demasiado pequeño: se esperaba que número fuera >0"
    );
    expect(message(null)).toBe("Entrada inválida: se esperaba objeto, recibido nulo");
  });

  it("keeps the messages written by hand", () => {
    expect(message({ ...range, startTime: "06:15" })).toBe("Las horas deben terminar en :00 o :30");
  });
});
