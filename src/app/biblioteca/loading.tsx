import { ScreenSkeleton } from "@/components/layout/ScreenSkeleton";

// Below the Biblioteca tabs, which stay on screen while a list loads.
export default function Loading() {
  return <ScreenSkeleton compact />;
}
