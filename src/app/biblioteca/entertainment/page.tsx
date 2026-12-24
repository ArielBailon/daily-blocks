import { EntertainmentList } from "@/components/biblioteca/EntertainmentList";
import { ScreenTransition } from "@/components/layout/ScreenTransition";
import { listEntertainment } from "@/lib/library/entertainment";

export const dynamic = "force-dynamic";

export default async function EntertainmentPage() {
  const items = await listEntertainment();

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <EntertainmentList initialItems={items} />
        </div>
      </main>
    </ScreenTransition>
  );
}
