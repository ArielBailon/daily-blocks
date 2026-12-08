import { Suspense } from "react";
import { FitnessTabs } from "@/components/fitness/FitnessTabs";
import { ScreenTransition } from "@/components/layout/ScreenTransition";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// The running-session dot streams in, so the tabs paint without waiting.
async function TabsWithSession() {
  const active = await prisma.workoutSession.findFirst({
    where: { status: "IN_PROGRESS" },
    select: { id: true },
  });
  return <FitnessTabs sessionActive={active !== null} />;
}

// React runs enter/exit only on a <ViewTransition> above every DOM node of the
// subtree that mounts or unmounts. Entering or leaving Fitness mounts this
// whole layout, so it carries the transition itself (40); the screens inside
// keep theirs for the Fitness tabs and the skeleton swap.
export default function FitnessLayout({ children }: LayoutProps<"/fitness">) {
  return (
    <ScreenTransition>
      <div className="flex flex-1 flex-col">
        <Suspense fallback={<FitnessTabs sessionActive={false} />}>
          <TabsWithSession />
        </Suspense>
        {children}
      </div>
    </ScreenTransition>
  );
}
