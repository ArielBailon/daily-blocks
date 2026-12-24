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

  // A removal whose answer the test gives.
  function remove(autosave: ReturnType<typeof createAutosave>, id: number) {
    let answer!: (ok: boolean) => void;
    const removal = autosave.removeExercise(id, () => new Promise((r) => (answer = r)));
    return { removal, answer: (ok: boolean) => answer(ok) };
  }

  it("does not send sets queued during a removal once it is confirmed", async () => {
    const { server, autosave } = setup();
    const { removal, answer } = remove(autosave, 101);
    autosave.queue({ exercises: { 101: sets(1) } });
    answer(true);
    expect(await removal).toBe(true);
    autosave.queue({ exercises: { 102: sets(1) } });
    await vi.advanceTimersByTimeAsync(600);
    expect(server.requests.flatMap((r) => r.body.exercises ?? []).map((e) => e.id)).toEqual([102]);
  });

  it("ignores sets queued after the removal is confirmed", async () => {
    const { server, autosave } = setup();
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    autosave.queue({ exercises: { 101: sets(1), 102: sets(1) } });
    await vi.advanceTimersByTimeAsync(600);
    expect(Object.keys(server.exercises)).toEqual(["102"]);
  });

  it("holds the sets of an exercise being removed, and sends the newest if it fails", async () => {
    const { server, autosave } = setup();
    autosave.queue({ exercises: { 101: sets(1, 40), 102: sets(1, 20) } });
    const { removal, answer } = remove(autosave, 101);
    autosave.queue({ exercises: { 101: sets(1, 36) } });
    // What an add or a day state change waits for.
    expect(await autosave.flush()).toBe(true);
    expect(Object.keys(server.exercises)).toEqual(["102"]);
    answer(false);
    await removal;
    await settle();
    expect(server.exercises[101][0].weightKg).toBe(36);
  });

  it("repeats a running save rejected for an exercise whose removal began after it", async () => {
    const { server, autosave } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1), 102: sets(1) } });
    const saved = autosave.flush();
    const { removal, answer } = remove(autosave, 101);
    server.hold = false;
    server.requests[0].settle(false);
    expect(await saved).toBe(true);
    expect(Object.keys(server.exercises)).toEqual(["102"]);
    answer(true);
    await removal;
    await settle();
    expect(server.requests).toHaveLength(2);
  });

  it("repeats a save rejected after the removal is confirmed, without the exercise", async () => {
    const { server, autosave, statuses } = setup();
    server.hold = true;
    autosave.queue({ exercises: { 101: sets(1), 102: sets(1) } });
    await vi.advanceTimersByTimeAsync(600);
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    server.hold = false;
    server.requests[0].settle(false);
    await settle();
    expect(server.requests).toHaveLength(2);
    expect(Object.keys(server.exercises)).toEqual(["102"]);
    expect(statuses.at(-1)).toBe("idle");
  });

  it("still saves the newest sets when the removal fails", async () => {
    const { server, autosave } = setup();
    autosave.queue({ exercises: { 101: sets(1, 40), 102: sets(1, 20) } });
    const first = remove(autosave, 101);
    const second = remove(autosave, 102);
    autosave.queue({ exercises: { 101: sets(1, 45) } });
    first.answer(false);
    second.answer(false);
    expect(await first.removal).toBe(false);
    expect(await second.removal).toBe(false);
    await vi.advanceTimersByTimeAsync(600);
    expect(server.exercises[101][0].weightKg).toBe(45);
    expect(server.exercises[102][0].weightKg).toBe(20);
  });

  // Exercise 7 is on cards 101 and 103.
  const cards = [
    { id: 101, exerciseId: 7 },
    { id: 102, exerciseId: 8 },
    { id: 103, exerciseId: 7 },
  ];

  it("discards the unsaved note of a removed exercise", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    server.online = false;
    autosave.queue({ exerciseNotes: { 7: "asiento 3", 8: "banco 2" } });
    await autosave.flush();
    server.online = true;
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    await settle();
    expect(server.requests.at(-1)?.body.exerciseNotes).toEqual([{ exerciseId: 8, notes: "banco 2" }]);
    expect(await autosave.flush()).toBe(true);
  });

  it("keeps the unsaved note when the removal fails", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    autosave.queue({ exerciseNotes: { 7: "asiento 3" } });
    const { removal, answer } = remove(autosave, 101);
    answer(false);
    await removal;
    autosave.saveOnExit();
    expect(server.notes).toEqual({ 7: "asiento 3" });
  });

  it("keeps the note while another card has the exercise, until that one is removed too", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards);
    server.online = false;
    autosave.queue({ exerciseNotes: { 7: "asiento 3" } });
    const first = remove(autosave, 101);
    first.answer(true);
    await first.removal;
    await settle();
    expect(server.requests.at(-1)?.body.exerciseNotes).toEqual([{ exerciseId: 7, notes: "asiento 3" }]);
    // The cards on screen may not have been updated yet.
    const second = remove(autosave, 103);
    server.requests = [];
    expect(await autosave.flush()).toBe(true);
    expect(server.requests).toHaveLength(0);
    second.answer(true);
    await second.removal;
    const sent = server.requests.length;
    expect(await autosave.flush()).toBe(true);
    expect(server.requests).toHaveLength(sent);
  });

  it("saves the new notes of a removed exercise that is added again, not the discarded one", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    autosave.queue({ exerciseNotes: { 7: "asiento 3" } });
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    autosave.setCards(cards.slice(1));
    expect(await autosave.flush()).toBe(true);
    expect(server.notes).toEqual({});
    autosave.queue({ exerciseNotes: { 7: "asiento 5" } });
    await vi.advanceTimersByTimeAsync(600);
    expect(server.notes).toEqual({ 7: "asiento 5" });
  });

  it("remembers a note confirmed since the watch began, after its card is removed", async () => {
    const { autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    autosave.queue({ exerciseNotes: { 8: "banco 2" } });
    await autosave.flush();
    const confirmed = autosave.watchNotes();
    autosave.queue({ exerciseNotes: { 7: "asiento 3" } });
    await autosave.flush();
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    // Not the one of exercise 8: it was confirmed before.
    expect(confirmed()).toEqual(new Map([[7, "asiento 3"]]));
  });

  it("remembers the confirmed note, not a later one that is discarded or fails", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    const confirmed = autosave.watchNotes();
    autosave.queue({ exerciseNotes: { 7: "asiento 3" } });
    await autosave.flush();
    server.online = false;
    autosave.queue({ exerciseNotes: { 7: "asiento 5", 8: "banco 2" } });
    expect(await autosave.flush()).toBe(false);
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    expect(confirmed()).toEqual(new Map([[7, "asiento 3"]]));
  });

  // Same exercise on 101 and 103: 103 is being substituted when 101 is edited and removed.
  async function noteWaiting() {
    const { server, autosave, statuses } = setup();
    autosave.setCards(cards);
    autosave.startReplace(103);
    autosave.queue({ exercises: { 102: sets(1) }, exerciseNotes: { 7: "asiento 3" } });
    const { removal, answer } = remove(autosave, 101);
    answer(true);
    await removal;
    await settle();
    autosave.setCards(cards.slice(1));
    return { server, autosave, statuses };
  }

  it("holds the note that only a card being substituted shows, and saves the rest", async () => {
    const { server, autosave, statuses } = await noteWaiting();
    expect(await autosave.flush()).toBe(true);
    autosave.saveOnExit();
    await settle();
    expect(server.exercises[102]).toHaveLength(1);
    expect(server.requests.some((r) => r.body.exerciseNotes)).toBe(false);
    expect(statuses.at(-1)).toBe("idle");
  });

  it("discards that note once the card is substituted, also if the exercise is added again", async () => {
    const { server, autosave } = await noteWaiting();
    autosave.endReplace(103, 9);
    await settle();
    // The new card reaches the screen later, and then the exercise is added again.
    autosave.setCards([cards[1], { id: 103, exerciseId: 9 }, { id: 104, exerciseId: 7 }]);
    autosave.queue({ cardioDone: true });
    expect(await autosave.flush()).toBe(true);
    expect(server.cardioDone).toBe(true);
    expect(server.requests.some((r) => r.body.exerciseNotes)).toBe(false);
  });

  it("saves that note if another card has the exercise when the card is substituted", async () => {
    const { server, autosave } = await noteWaiting();
    autosave.setCards([...cards.slice(1), { id: 104, exerciseId: 7 }]);
    autosave.endReplace(103, 9);
    await settle();
    expect(server.notes).toEqual({ 7: "asiento 3" });
  });

  it("saves that note without another edit if the substitution is rejected", async () => {
    const { server, autosave } = await noteWaiting();
    autosave.saveOnExit();
    autosave.endReplace(103, null);
    await settle();
    expect(server.notes).toEqual({ 7: "asiento 3" });
  });

  it("saves the note at once while a card that is not being substituted has the exercise", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards);
    autosave.startReplace(103);
    autosave.queue({ exerciseNotes: { 7: "asiento 3" } });
    expect(await autosave.flush()).toBe(true);
    expect(server.notes).toEqual({ 7: "asiento 3" });
  });

  it("leaves an exercise being removed out of the exit save", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    autosave.queue({
      exercises: { 101: sets(1), 102: sets(2) },
      exerciseNotes: { 7: "asiento 3", 8: "banco 2" },
    });
    const { removal, answer } = remove(autosave, 101);
    autosave.saveOnExit();
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0].keepalive).toBe(true);
    expect(Object.keys(server.exercises)).toEqual(["102"]);
    expect(server.notes).toEqual({ 8: "banco 2" });

    // The removal failed: nothing was lost.
    answer(false);
    await removal;
    await settle();
    expect(server.exercises[101]).toHaveLength(1);
    expect(server.notes[7]).toBe("asiento 3");
  });

  it("sends an exercise being removed on exit only once its removal failed", async () => {
    const { server, autosave } = setup();
    autosave.setCards(cards.slice(0, 2));
    server.hold = true;
    autosave.queue({ cardioDone: true });
    void autosave.flush();
    const { removal, answer } = remove(autosave, 101);
    autosave.queue({ exercises: { 101: sets(1), 102: sets(1) } });
    autosave.saveOnExit();
    expect(server.requests[1].body.exercises?.map((e) => e.id)).toEqual([102]);
    // The first save still runs, so only another exit copy can carry it.
    answer(false);
    await removal;
    autosave.saveOnExit();
    expect(server.requests[2].body.exercises?.map((e) => e.id)).toEqual([101, 102]);
  });

  it("keeps the shown error when a removal fails with nothing to save", async () => {
    const { server, autosave, statuses } = setup();
    const { removal, answer } = remove(autosave, 101);
    answer(false);
    await removal;
    await settle();
    expect(server.requests).toHaveLength(0);
    expect(statuses).toEqual([]);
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
