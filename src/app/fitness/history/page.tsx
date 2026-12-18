import { HistoryList } from "@/components/fitness/HistoryList";
import { loadChecklistWeek, loadHistory } from "@/lib/fitness/history";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const [{ sessions, nextCursor }, week] = await Promise.all([
    loadHistory({}),
    loadChecklistWeek(),
  ]);

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <ScreenHeader title="Historial" />
          {/* Gym checklist trial (47d): Monday to Sunday. */}
          <p className="text-sm text-muted-foreground">
            {week.total === 0 ? (
              "Sin sesiones terminadas esta semana"
            ) : (
              <>
                <span className="font-semibold tabular-nums text-foreground">
                  {week.done}/{week.total}
                </span>{" "}
                checks esta semana
              </>
            )}
          </p>
          <HistoryList initialSessions={sessions} initialCursor={nextCursor} />
        </div>
      </main>
    </ScreenTransition>
  );
}
