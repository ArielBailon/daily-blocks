import { describe, expect, it } from "vitest";
import { deloadSignal, inDeloadWeek, nextWeekStart, readinessScore } from "./deload";
import { addDays } from "./week";

// 2026-12-02 is a Wednesday; the next week starts on Monday 2026-12-07.
const today = "2026-12-02";
const none = { stalled: [], checks: [], weeks: [], sessions: [] };

describe("readinessScore", () => {
  it("averages sleep, energy and inverted pain", () => {
    expect(readinessScore({ sleep: 5, energy: 5, pain: 1 })).toBe(5);
    expect(readinessScore({ sleep: 1, energy: 1, pain: 5 })).toBe(1);
    expect(readinessScore({ sleep: 2, energy: 3, pain: 4 })).toBeCloseTo(7 / 3);
  });
});

describe("nextWeekStart", () => {
  it("is the Monday after the current ISO week", () => {
    expect(nextWeekStart("2026-12-06")).toBe("2026-12-07"); // Sunday
    expect(nextWeekStart("2026-12-07")).toBe("2026-12-14"); // Monday
    expect(nextWeekStart(today)).toBe("2026-12-07");
  });
});

describe("inDeloadWeek", () => {
  it("covers Monday to Sunday of any scheduled week", () => {
    const weeks = [{ startDate: "2026-10-05" }, { startDate: "2026-12-07" }];
    expect(inDeloadWeek("2026-12-06", weeks)).toBe(false);
    expect(inDeloadWeek("2026-12-07", weeks)).toBe(true);
    expect(inDeloadWeek("2026-12-13", weeks)).toBe(true);
    expect(inDeloadWeek("2026-12-14", weeks)).toBe(false);
    expect(inDeloadWeek("2026-10-08", weeks)).toBe(true);
    expect(inDeloadWeek("2026-12-07", [])).toBe(false);
  });
});

describe("deloadSignal", () => {
  it("stalled: 2 → none, 3 → suggest with names", () => {
    expect(deloadSignal({ ...none, today, stalled: ["A", "B"] })).toEqual({ kind: "none" });
    expect(deloadSignal({ ...none, today, stalled: ["A", "B", "C"] })).toEqual({
      kind: "suggest",
      reasons: ["3 ejercicios estancados: A, B, C"],
      startDate: "2026-12-07",
    });
  });

  const checks = (scores: number[], date = "2026-12-01") => scores.map((score) => ({ date, score }));

  it("readiness: average 2.0 with 3 checks → suggest; 2.1 or 2 checks → none", () => {
    const s = deloadSignal({ ...none, today, checks: checks([2, 2, 2]) });
    expect(s).toEqual({ kind: "suggest", reasons: ["Estado medio 2 en las últimas 2 semanas (3 checks)"], startDate: "2026-12-07" });
    expect(deloadSignal({ ...none, today, checks: checks([2.1, 2.1, 2.1]) }).kind).toBe("none");
    expect(deloadSignal({ ...none, today, checks: checks([1, 1]) }).kind).toBe("none");
  });

  it("ignores checks older than 14 days", () => {
    const old = checks([1, 1], "2026-11-18"); // 14 days ago
    expect(deloadSignal({ ...none, today, checks: [...old, ...checks([1])] }).kind).toBe("none");
    const edge = checks([1, 1], "2026-11-19"); // 13 days ago
    expect(deloadSignal({ ...none, today, checks: [...edge, ...checks([1])] }).kind).toBe("suggest");
  });

  it("both reasons together", () => {
    const s = deloadSignal({ ...none, today, stalled: ["A", "B", "C"], checks: checks([1.5, 1.5, 1.5]) });
    expect(s.kind === "suggest" && s.reasons).toHaveLength(2);
  });

  const session = (date: string, elbowPain: number | null = null) => ({ date, elbowPain });

  it("elbow: above 3/10 in the last 14 days → suggest; 3 or older → none", () => {
    expect(deloadSignal({ ...none, today, sessions: [session("2026-11-30", 4), session("2026-12-01", 2)] })).toEqual({
      kind: "suggest",
      reasons: ["Dolor de codo de 4/10 en las últimas 2 semanas"],
      startDate: "2026-12-07",
    });
    expect(deloadSignal({ ...none, today, sessions: [session("2026-12-01", 3)] }).kind).toBe("none");
    expect(deloadSignal({ ...none, today, sessions: [session("2026-11-18", 8)] }).kind).toBe("none"); // 14 days ago
    expect(deloadSignal({ ...none, today, sessions: [session("2026-12-01", null)] }).kind).toBe("none");
  });

  // Three sessions on Mon, Tue and Wed of the week starting `monday`.
  const week = (monday: string, n = 3) =>
    Array.from({ length: n }, (_, i) => session(addDays(monday, i)));

  it("training weeks: 6 weeks with 3+ sessions → suggest; 5, or weeks with 2, → none", () => {
    const mondays = ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"];
    const six = mondays.flatMap((m) => week(m));
    expect(deloadSignal({ ...none, today, sessions: six })).toEqual({
      kind: "suggest",
      reasons: ["6 semanas de entrenamiento sin descarga"],
      startDate: "2026-12-07",
    });
    expect(deloadSignal({ ...none, today, sessions: six.slice(3) }).kind).toBe("none");
    const short = [...mondays.slice(0, 5).flatMap((m) => week(m)), ...week("2026-11-30", 2)];
    expect(deloadSignal({ ...none, today, sessions: short }).kind).toBe("none");
  });

  it("training weeks count only after the last deload ended", () => {
    const mondays = ["2026-09-07", "2026-09-14", "2026-09-21", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"];
    const sessions = mondays.flatMap((m) => week(m));
    // Deload 2026-10-05..11: only the 4 weeks after it count.
    expect(deloadSignal({ ...none, today, sessions, weeks: [{ startDate: "2026-10-05" }] }).kind).toBe("none");
    expect(deloadSignal({ ...none, today, sessions }).kind).toBe("suggest");
  });

  it("quiet while scheduled or running and for 21 days after the end", () => {
    const signal = { ...none, stalled: ["A", "B", "C"] };
    expect(deloadSignal({ ...signal, today, weeks: [{ startDate: "2026-12-07" }] }).kind).toBe("none"); // scheduled
    expect(deloadSignal({ ...signal, today, weeks: [{ startDate: "2026-11-30" }] }).kind).toBe("none"); // running
    // Week of 2026-11-02 ends 2026-11-08: 20 days later is quiet, 22 is not.
    expect(deloadSignal({ ...signal, today: "2026-11-28", weeks: [{ startDate: "2026-11-02" }] }).kind).toBe("none");
    expect(deloadSignal({ ...signal, today: "2026-11-30", weeks: [{ startDate: "2026-11-02" }] }).kind).toBe("suggest");
  });
});
