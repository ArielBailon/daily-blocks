import { SectionTabs } from "@/components/layout/SectionTabs";
import { FITNESS_TABS } from "@/lib/navigation";

function RunningDot() {
  return (
    <span
      role="img"
      aria-label="Sesión en curso"
      className="inline-block h-2 w-2 rounded-full bg-status-green"
    />
  );
}

export function FitnessTabs({ sessionActive }: { sessionActive: boolean }) {
  return (
    <SectionTabs
      label="Fitness"
      tabs={FITNESS_TABS}
      badges={{ "/fitness/workout": sessionActive && <RunningDot /> }}
    />
  );
}
