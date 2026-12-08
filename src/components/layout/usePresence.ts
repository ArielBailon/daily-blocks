"use client";

import { useEffect, useState } from "react";
import { motionExitMs } from "@/lib/motion";

// Keeps a floating bar on screen for its exit animation (40). While `value` is
// set it is shown as is; when it becomes null the last value stays for the
// exit duration with `leaving` true, then goes away. Under reduced motion the
// duration is 0, so it leaves at once. `value` must keep its identity between
// renders (a state value or a primitive), or every render would replace it.
export function usePresence<T>(value: T | null): { shown: T | null; leaving: boolean } {
  const [kept, setKept] = useState<T | null>(value);
  if (value !== null && value !== kept) setKept(value);
  const leaving = value === null && kept !== null;

  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => setKept(null), motionExitMs());
    return () => clearTimeout(id);
  }, [leaving]);

  return { shown: value ?? kept, leaving };
}
