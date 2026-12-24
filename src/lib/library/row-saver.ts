// Saves the edits of one list row, without React or the DOM: the caller injects
// the request, so this runs in tests.

const SAVE_DELAY_MS = 600;

export type SaveError = { message: string; canRetry: boolean };

// Saves run one at a time, so a slow answer never lands on top of a newer value.
// A field leaves `unsaved` only when the server confirmed that same value: a
// failed save loses nothing and the next one carries it again.
export function createRowSaver<T extends object>(
  // Resolves to the error, or null when it was saved; must not reject.
  send: (fields: Partial<T>) => Promise<SaveError | null>,
  onResult: (error: SaveError | null) => void
) {
  let unsaved: Partial<T> = {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;

  const isClean = () => Object.keys(unsaved).length === 0;

  function cancelTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  async function flush() {
    cancelTimer();
    if (running) return; // The running loop picks up what is left.
    if (isClean()) return onResult(null);
    running = true;
    while (!isClean()) {
      const sent = { ...unsaved };
      const error = await send(sent);
      onResult(error);
      if (error) break;
      for (const key of Object.keys(sent) as (keyof T)[]) {
        if (unsaved[key] === sent[key]) delete unsaved[key];
      }
    }
    running = false;
  }

  return {
    // Text: waits for a pause in typing.
    queue(fields: Partial<T>) {
      unsaved = { ...unsaved, ...fields };
      cancelTimer();
      timer = setTimeout(flush, SAVE_DELAY_MS);
    },

    save(fields: Partial<T>) {
      unsaved = { ...unsaved, ...fields };
      return flush();
    },

    // Leaving a field, retrying, or the row going away: send what is left now.
    flush,

    // The field holds something that cannot be saved: the server keeps its value.
    drop(key: keyof T) {
      delete unsaved[key];
    },

    // The row was deleted: nothing else is sent.
    discard() {
      cancelTimer();
      unsaved = {};
    },
  };
}
