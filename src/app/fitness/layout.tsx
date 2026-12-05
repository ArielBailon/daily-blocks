import { FitnessTabs } from "@/components/fitness/FitnessTabs";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function FitnessLayout({
  children,
}: LayoutProps<"/fitness">) {
  const active = await prisma.workoutSession.findFirst({
    where: { status: "IN_PROGRESS" },
    select: { id: true },
  });

  return (
    <div className="flex flex-1 flex-col">
      <FitnessTabs sessionActive={active !== null} />
      {children}
    </div>
  );
}
