import { Suspense } from "react";
import { FitnessTabs } from "@/components/fitness/FitnessTabs";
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

export default function FitnessLayout({ children }: LayoutProps<"/fitness">) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<FitnessTabs sessionActive={false} />}>
        <TabsWithSession />
      </Suspense>
      {children}
    </div>
  );
}
