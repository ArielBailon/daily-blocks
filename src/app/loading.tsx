import { ScreenSkeleton } from "@/components/layout/ScreenSkeleton";

// Instant feedback for every screen without its own loading.tsx. It also lets
// Next prefetch these dynamic routes up to this boundary.
export default function Loading() {
  return <ScreenSkeleton />;
}
