import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRowSaver, type SaveError } from "./row-saver";

type Fields = { title: string; author: string; read: boolean };

const OFFLINE: SaveError = { message: "Error al guardar el libro", canRetry: true };

function setup() {
  const sent: Partial<Fields>[] = [];
  const answers: ((error: SaveError | null) => void)[] = [];
  const results: (SaveError | null)[] = [];
  const saver = createRowSaver<Fields>(
    (fields) => {
      sent.push(fields);
      return new Promise((resolve) => answers.push(resolve));
    },
    (error) => results.push(error)
  );
  // Answers the oldest request still waiting.
  const answer = async (error: SaveError | null = null) => {
    answers.shift()!(error);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { saver, sent, results, answer };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createRowSaver", () => {
  it("waits 600 ms after the last keystroke", () => {
    const { saver, sent } = setup();
    saver.queue({ title: "D" });
    vi.advanceTimersByTime(599);
    saver.queue({ title: "Deep" });
    vi.advanceTimersByTime(599);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(sent).toEqual([{ title: "Deep" }]);
  });

  it("sends at once, with the text still waiting, and only once", async () => {
    const { saver, sent, answer } = setup();
    saver.queue({ title: "Deep" });
    saver.save({ read: true });
    expect(sent).toEqual([{ title: "Deep", read: true }]);
    await answer();
    vi.advanceTimersByTime(600);
    expect(sent).toHaveLength(1);
  });

  it("sends one at a time and merges what changed meanwhile", async () => {
    const { saver, sent, answer } = setup();
    saver.save({ read: true });
    saver.save({ read: false });
    saver.save({ author: "Cal" });
    expect(sent).toEqual([{ read: true }]);
    await answer();
    expect(sent).toEqual([{ read: true }, { read: false, author: "Cal" }]);
    await answer();
    expect(sent).toHaveLength(2);
  });

  it("keeps a failed change and sends it on retry", async () => {
    const { saver, sent, results, answer } = setup();
    saver.save({ title: "Deep" });
    await answer(OFFLINE);
    expect(results).toEqual([OFFLINE]);
    expect(sent).toHaveLength(1);
    saver.flush();
    expect(sent[1]).toEqual({ title: "Deep" });
    await answer();
    expect(results).toEqual([OFFLINE, null]);
  });

  it("carries a failed change with the next one, newest value first", async () => {
    const { saver, sent, answer } = setup();
    saver.save({ title: "Deep", read: true });
    saver.queue({ title: "Deep Work" });
    await answer(OFFLINE);
    saver.save({ author: "Cal" });
    expect(sent[1]).toEqual({ title: "Deep Work", read: true, author: "Cal" });
  });

  it("sends what is waiting when the row goes away", async () => {
    const { saver, sent, answer } = setup();
    saver.queue({ title: "Deep" });
    saver.flush();
    expect(sent).toEqual([{ title: "Deep" }]);
    saver.queue({ title: "Deep Work" });
    saver.flush();
    await answer();
    expect(sent[1]).toEqual({ title: "Deep Work" });
  });

  it("does not send a dropped field, also after the save carrying it fails", async () => {
    const { saver, sent, results, answer } = setup();
    saver.queue({ title: "D", author: "Cal" });
    saver.drop("title");
    vi.advanceTimersByTime(600);
    expect(sent).toEqual([{ author: "Cal" }]);
    await answer();

    saver.save({ title: "Deep" });
    saver.drop("title");
    await answer(OFFLINE);
    saver.flush();
    expect(sent).toHaveLength(2);
    expect(results.at(-1)).toBeNull();
  });

  it("sends nothing after the row is deleted", async () => {
    const { saver, sent, answer } = setup();
    saver.save({ read: true });
    saver.queue({ title: "Deep" });
    saver.discard();
    await answer();
    vi.advanceTimersByTime(600);
    expect(sent).toHaveLength(1);
  });
});
