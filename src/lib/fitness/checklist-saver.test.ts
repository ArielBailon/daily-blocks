import { describe, expect, it } from "vitest";
import { createChecklistSaver, type MarkBody, type MarkResult } from "./checklist-saver";

// Server double: each request waits until the test settles it.
function setup() {
  const requests: { body: MarkBody; settle: (result: MarkResult) => void }[] = [];
  const saver = createChecklistSaver(
    (body) => new Promise((resolve) => requests.push({ body, settle: resolve }))
  );
  return { requests, saver };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createChecklistSaver", () => {
  it("sends the body of the mark", async () => {
    const { requests, saver } = setup();
    void saver.mark("entrada", "tijeras-brazos", true);
    await tick();
    expect(requests.map((r) => r.body)).toEqual([
      { list: "entrada", itemId: "tijeras-brazos", checked: true },
    ]);
  });

  it("sends the next mark only after the previous one answered, in call order", async () => {
    const { requests, saver } = setup();
    const first = saver.mark("entrada", "tijeras-brazos", true);
    const second = saver.mark("entrada", "tijeras-brazos", false);
    await tick();
    expect(requests).toHaveLength(1);

    requests[0].settle({ ok: true });
    expect(await first).toEqual({ ok: true });
    await tick();
    expect(requests.map((r) => r.body.checked)).toEqual([true, false]);

    requests[1].settle({ ok: true });
    expect(await second).toEqual({ ok: true });
  });

  it("returns a failure and still sends the next mark", async () => {
    const { requests, saver } = setup();
    const first = saver.mark("salida", "pectoral", true);
    const second = saver.mark("salida", "hombro-posterior", true);
    await tick();
    requests[0].settle({ ok: false, error: "Sin conexión. No se guardó la marca." });
    expect(await first).toEqual({ ok: false, error: "Sin conexión. No se guardó la marca." });

    await tick();
    expect(requests).toHaveLength(2);
    expect(requests[1].body).toEqual({ list: "salida", itemId: "hombro-posterior", checked: true });
    requests[1].settle({ ok: true });
    expect(await second).toEqual({ ok: true });
  });
});
