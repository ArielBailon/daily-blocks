// Sends the gym checklist marks of one session (47c) one after another,
// without React or the DOM: the caller injects the request. Two quick taps on
// the same item must reach the server in the order they were made.

export type ChecklistList = "entrada" | "salida";

export type MarkBody = { list: ChecklistList; itemId: string; checked: boolean };

export type MarkResult = { ok: true } | { ok: false; error: string };

export function createChecklistSaver(
  // Must not reject.
  send: (body: MarkBody) => Promise<MarkResult>
) {
  let last: Promise<unknown> = Promise.resolve();

  return {
    mark(list: ChecklistList, itemId: string, checked: boolean): Promise<MarkResult> {
      const result = last.then(() => send({ list, itemId, checked }));
      last = result;
      return result;
    },
  };
}
