import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosave, type SaveStatus, type SetPayload } from "./autosave";

type Body = {
  cardioDone?: boolean;
  walk?: Record<string, number | null>;
  exercises?: { id: number; sets: SetPayload[] }[];
  exerciseNotes?: { exerciseId: number; notes: string | null }[];
};

// Server double: stores what arrives. Offline requests fail; with `hold` each
// request waits until the test settles it or its time limit runs out.
function setup() {
  const server = {
    online: true,
    hold: false,
    requests: [] as { body: Body; keepalive: boolean; settle: (ok: boolean) => void }[],
    exercises: {} as Record<number, SetPayload[]>,
    notes: {} as Record<number, string | null>,
    walk: {} as Record<string, number | null>,
    cardioDone: undefined as boolean | undefined,
  };
  function store(body: Body) {
    for (const e of body.exercises ?? []) server.exercises[e.id] = e.sets;
    for (const n of body.exerciseNotes ?? []) server.notes[n.exerciseId] = n.notes;
    Object.assign(server.walk, body.walk);
    if (body.cardioDone !== undefined) server.cardioDone = body.cardioDone;
  }
  const send = (body: object, keepalive: boolean, signal?: AbortSignal) =>
    new Promise<boolean>((resolve) => {
      const settle = (ok: boolean) => {
        if (ok) store(body as Body);
        resolve(ok);
      };
      server.requests.push({ body: body as Body, keepalive, settle });
      signal?.addEventListener("abort", () => settle(false));
      if (!server.hold) settle(server.online);
    });
  const statuses: SaveStatus[] = [];
  const autosave = createAutosave(send, (s) => statuses.push(s));
  return { server, autosave, statuses };
}

const sets = (n: number, weightKg = 40): SetPayload[] =>
  Array.from({ length: n }, () => ({ weightKg, reps: 10, completed: true }));

// Lets pending promises run without moving the debounce timer.
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  // The real one ignores fake timers.
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("createAutosave", () => {
  it("waits for the debounce and saves once", async () => {
    const { server, autosave, statuses } = setup();
    autosave.queue({ exercises: { 101: sets(1) } });
    autosave.queue({ exercises: { 101: sets(2) } });
    await vi.advanceTimersByTimeAsync(599);
    expect(server.requests).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(server.requests).toHaveLength(1);
    expect(server.exercises[101]).toHaveLength(2);
    expect(statuses).toEqual(["saving", "idle"]);
  });

  it("still saves after a flush with nothing pending", async () => {
    const { server, autosave } = setup();
    expect(await autosave.flush()).toBe(true);
    autosave.queue({ exercises: { 101: sets(1) } });
    await vi.advanceTimersByTimeAsync(600);
    expect(server.exercises[101]).toHaveLength(1);
  });

  it("keeps sets that failed offline when the app is hidden offline", async () => {
    const { server, autosave } = setup();
    server.online = false;
    autosave.queue({ exercises: { 101: sets(3) } });
    expect(await autosave.flush()).toBe(false);
    autosave.saveOnExit();
    await settle();

    server.online = true;
    autosave.queue({ exercises: { 102: sets(2) } });
    expect(await autosave.flush()).toBe(true);
    expect(server.exercises[101]).toHaveLength(3);
    expect(server.exercises[102]).toHaveLength(2);
  });

  it("sends what is left when the app comes back, without a new edit", async () => {
    const { server, autosave, statuses } = setup();
    server.online = false;
    autosave.queue({ exercises: { 101: sets(3) } });
    autosave.saveOnExit();
    await settle();
    expect(statuses.at(-1)).toBe("error");

    server.online = true;
    autosave.retry();
    await settle();
    expect(server.exercises[101]).toHaveLength(3);
    expect(statuses.at(-1)).toBe("idle");

    autosave.retry();
    await settle();
    expect(server.requests).toHaveLength(2);
  });

  it("reports unsaved changes after being hidden offline, so finishing is blocked", async () => {
    const { server, autosave } = setup();
    server.online = false;
    autosave.queue({ exercises: { 101: sets(3) } });
    autosave.saveOnExit();
    await settle();
    expect(await autosave.flush()).toBe(false);
  });

  it("sends at once and with keepalive on exit", () => {
    const { server, autosave } = setup();
    autosave.queue({ exercises: { 101: sets(1) } });
    autosave.saveOnExit();
    // Synchronous: a closing page runs nothing after this.
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0].keepalive).toBe(true);
  });

  it("does not send the same exit batch twice (hidden, then pagehide)", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1) } });
    autosave.saveOnExit();
    autosave.saveOnExit();
    expect(server.requests).toHaveLength(1);
  });

  it("ends with the newest value when hidden during a save that then fails", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1, 40) } });
    const first = autosave.flush();
    autosave.queue({ exercises: { 101: sets(1, 45) } });
    autosave.saveOnExit();
    expect(server.requests).toHaveLength(2);
    server.requests[1].settle(true);
    server.requests[0].settle(false);
    expect(await first).toBe(false);

    server.hold = false;
    await autosave.flush();
    expect(server.exercises[101][0].weightKg).toBe(45);
  });

  it("writes the newest value last when the exit copy lands before the older save", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1, 40) } });
    const run = autosave.flush();
    autosave.queue({ exercises: { 101: sets(1, 45) } });
    autosave.saveOnExit();
    server.hold = false;
    server.requests[1].settle(true);
    server.requests[0].settle(true);
    expect(await run).toBe(true);
    expect(server.exercises[101][0].weightKg).toBe(45);
  });

  it("does not send a new save while the exit copy is in flight", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1, 40) } });
    const run = autosave.flush();
    autosave.queue({ exercises: { 101: sets(1, 45) } });
    autosave.saveOnExit();
    autosave.queue({ exercises: { 101: sets(1, 50) } });
    server.requests[0].settle(true);
    await settle();
    expect(server.requests).toHaveLength(2);

    server.hold = false;
    server.requests[1].settle(true);
    expect(await run).toBe(true);
    expect(server.exercises[101][0].weightKg).toBe(50);
  });

  it("resends a value changed back while a save and the exit copy overlapped", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ cardioDone: true });
    const run = autosave.flush();
    autosave.queue({ cardioDone: false });
    autosave.saveOnExit();
    autosave.queue({ cardioDone: true });
    server.hold = false;
    server.requests[0].settle(true);
    server.requests[1].settle(true);
    expect(await run).toBe(true);
    expect(server.cardioDone).toBe(true);
  });

  it("sends an edit made during a save, without repeating what was confirmed", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ cardioDone: true, exercises: { 101: sets(1), 102: sets(1) } });
    const run = autosave.flush();
    autosave.queue({ exercises: { 102: sets(2) } });
    server.hold = false;
    server.requests[0].settle(true);
    expect(await run).toBe(true);
    expect(server.requests).toHaveLength(2);
    expect(server.requests[1].body).toEqual({ exercises: [{ id: 102, sets: sets(2) }] });
  });

  it("gives up on a save that never answers and sends the newest values next", async () => {
    const { server, autosave, statuses } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1, 40) } });
    void autosave.flush();
    autosave.queue({ exercises: { 101: sets(1, 45), 102: sets(2) } });
    // "Terminar" waits for the same save.
    const finish = vi.fn();
    void autosave.flush().then(finish);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(finish).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(finish).toHaveBeenCalledWith(false);
    expect(statuses.at(-1)).toBe("error");

    server.hold = false;
    expect(await autosave.flush()).toBe(true);
    expect(server.exercises[101][0].weightKg).toBe(45);
    expect(server.exercises[102]).toHaveLength(2);
  });

  it.each([
    ["the app comes back", (a: ReturnType<typeof createAutosave>) => a.retry()],
    ["an edit's wait ends", (a: ReturnType<typeof createAutosave>) => a.queue({ cardioDone: true })],
  ])("tries once more when %s during a save that then fails", async (_, ask) => {
    const { server, autosave, statuses } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1) } });
    void autosave.flush();
    await vi.advanceTimersByTimeAsync(9_000);
    ask(autosave);
    server.hold = false;
    await vi.advanceTimersByTimeAsync(11_000);
    expect(server.requests).toHaveLength(2);
    expect(server.exercises[101]).toHaveLength(1);
    expect(statuses.at(-1)).toBe("idle");
  });

  it("stops after that second try fails too", async () => {
    const { server, autosave, statuses } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1) } });
    void autosave.flush();
    autosave.retry();
    server.hold = false;
    server.online = false;
    server.requests[0].settle(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.requests).toHaveLength(2);
    expect(statuses.at(-1)).toBe("error");
  });

  it("gives up on an exit copy that never answers, so the queue goes on", async () => {
    const { server, autosave, statuses } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1, 40) } });
    void autosave.flush();
    autosave.queue({ exercises: { 101: sets(1, 45) } });
    autosave.saveOnExit();
    server.requests[0].settle(true);
    server.hold = false;
    await vi.advanceTimersByTimeAsync(19_999);
    expect(server.requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(server.requests).toHaveLength(3);
    expect(server.exercises[101][0].weightKg).toBe(45);
    expect(statuses.at(-1)).toBe("idle");
  });

  it("limits every request to 20 s: saves, exit saves and exit copies", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ cardioDone: true });
    autosave.saveOnExit();
    autosave.queue({ cardioDone: false });
    autosave.saveOnExit();
    server.hold = false;
    server.requests.forEach((r) => r.settle(true));
    await settle();
    expect(server.requests.map((r) => r.keepalive)).toEqual([true, true, true]);
    expect(vi.mocked(AbortSignal.timeout).mock.calls).toEqual([[20_000], [20_000], [20_000]]);
  });

  it("does not bring back an exercise removed during a failed save", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1), 102: sets(1) } });
    const run = autosave.flush();
    autosave.dropExercise(101);
    server.requests[0].settle(false);
    expect(await run).toBe(false);

    server.hold = false;
    await autosave.flush();
    expect(server.requests[1].body.exercises?.map((e) => e.id)).toEqual([102]);
  });

  it("keeps notes and walk values after a failure, newer ones first", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({
      exerciseNotes: { 7: "asiento 3", 8: null },
      walk: { speedKmh: 5, inclinePct: null },
    });
    const run = autosave.flush();
    autosave.queue({ exerciseNotes: { 7: "asiento 4" }, walk: { speedKmh: 6 } });
    server.requests[0].settle(false);
    expect(await run).toBe(false);

    server.hold = false;
    expect(await autosave.flush()).toBe(true);
    expect(server.notes).toEqual({ 7: "asiento 4", 8: null });
    expect(server.walk).toEqual({ speedKmh: 6, inclinePct: null });
  });
});
