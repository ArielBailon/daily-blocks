"use client";

import { useEffect } from "react";
import { keepScreenOn, type WakeLockNavigator } from "@/lib/fitness/wake-lock";

// Keeps the screen on while the calling component is mounted (31d).
export function useWakeLock() {
  useEffect(() => keepScreenOn(navigator as WakeLockNavigator, document), []);
}
