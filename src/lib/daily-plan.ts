import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { buildBlockTimes } from "@/lib/blocks";
import { planDefaultContent, type Routine } from "@/lib/default-blocks";
import { toDayDto, type DayDto } from "@/lib/day-view";

// The database is remote, so the default 5 s interactive transaction limit is tight.
const TX_OPTIONS = { timeout: 15_000 };

const blocksInOrder = { blocks: { orderBy: { startTime: "asc" as const } } };

function getDayPlan(date: Date) {
  return prisma.dailyPlan.findUnique({ where: { date }, include: blocksInOrder });
}

// Plans with a date in [from, to], oldest first. Days without a plan are absent.
export function getDayPlansInRange(from: Date, to: Date) {
  return prisma.dailyPlan.findMany({
    where: { date: { gte: from, lte: to } },
    orderBy: { date: "asc" },
    include: blocksInOrder,
  });
}

export type GenerateDayResult =
  | { kind: "ok"; plan: NonNullable<Awaited<ReturnType<typeof getDayPlan>>> }
  | { kind: "needs-confirmation"; count: number }
  | { kind: "closed" };

// Creates the day's blocks for [startTime, endTime], preloading `routine`. Blocks already inside the range are kept as they are (empty
// ones get the routine); blocks outside it are deleted, but blocks with content
// (activity, check, or tag) are only deleted when confirmRemoval is true.
export async function generateDay(input: {
  date: Date;
  startTime: string;
  endTime: string;
  confirmRemoval: boolean;
  routine: Routine;
}): Promise<GenerateDayResult> {
  const run = () =>
    prisma.$transaction(async (tx): Promise<GenerateDayResult> => {
      const { date, startTime, endTime } = input;
      const plan = await tx.dailyPlan.upsert({
        where: { date },
        create: { date, startTime, endTime },
        update: {},
        include: { blocks: true },
      });
      if (plan.closed) {
        return { kind: "closed" };
      }

      const wanted = buildBlockTimes(startTime, endTime);
      const outside = plan.blocks.filter((b) => !wanted.includes(b.startTime));
      const withContent = outside.filter(
        (b) => b.activity !== "" || b.completed || b.tag !== null
      );
      if (withContent.length > 0 && !input.confirmRemoval) {
        return { kind: "needs-confirmation", count: withContent.length };
      }

      if (outside.length > 0) {
        await tx.block.deleteMany({
          where: { id: { in: outside.map((b) => b.id) } },
        });
      }
      const { create, fill } = planDefaultContent(
        wanted,
        plan.blocks,
        input.routine
      );
      await tx.block.createMany({
        data: create.map((b) => ({ ...b, dailyPlanId: plan.id })),
        skipDuplicates: true,
      });
      // Only if still empty: it may have been edited since the plan was read.
      for (const { id, activity, tag } of fill) {
        await tx.block.updateMany({
          where: { id, activity: "", tag: null, completed: false },
          data: { activity, tag },
        });
      }
      const updated = await tx.dailyPlan.update({
        where: { id: plan.id },
        data: { startTime, endTime },
        include: blocksInOrder,
      });
      return { kind: "ok", plan: updated };
    }, TX_OPTIONS);

  try {
    return await run();
  } catch (error) {
    // A concurrent first generate for the same date can race on the unique date.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return run();
    }
    throw error;
  }
}

// Last day this server instance closed past plans for. The update only changes
// something once a day, so later requests that day skip the query. Recorded
// only after a successful update, so a failure is retried on the next request.
let closedFor: number | null = null;

export async function closePastPlans(today: Date) {
  if (closedFor === today.getTime()) return;
  await prisma.dailyPlan.updateMany({
    where: { date: { lt: today }, closed: false },
    data: { closed: true },
  });
  closedFor = today.getTime();
}

// The Hoy day (42) for the page and GET /api/days/[date]. One round trip:
// closing past days never touches today or a future day.
export async function loadDay(date: Date, today: Date): Promise<DayDto> {
  const [, plan] = await Promise.all([closePastPlans(today), getDayPlan(date)]);
  return toDayDto(date, today, plan);
}
