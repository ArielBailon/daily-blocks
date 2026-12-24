import { ResourceList } from "@/components/biblioteca/ResourceList";
import { ScreenTransition } from "@/components/layout/ScreenTransition";
import { listResources } from "@/lib/library/resources";

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const resources = await listResources();

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <ResourceList initialResources={resources} />
        </div>
      </main>
    </ScreenTransition>
  );
}
