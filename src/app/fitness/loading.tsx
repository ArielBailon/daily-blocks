import { ScreenSkeleton } from "@/components/layout/ScreenSkeleton";

// Below the Fitness tabs, which stay on screen while a Fitness view loads.
export default function Loading() {
  return <ScreenSkeleton compact />;
}
