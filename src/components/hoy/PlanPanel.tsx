"use client";

import { useState, type ComponentProps } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { GenerateDayForm } from "./GenerateDayForm";

const PANEL_ID = "plan-panel";

// Hoy's header with the "Planificar" action (38c). The generation form opens
// on its own when the day has no blocks yet.
export function PlanPanel({
  title,
  status,
  form,
}: {
  title: string;
  status: string;
  form: ComponentProps<typeof GenerateDayForm>;
}) {
  const [open, setOpen] = useState(!form.hasBlocks);

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title={title}
        status={status}
        action={
          <button
            type="button"
            aria-expanded={open}
            aria-controls={PANEL_ID}
            onClick={() => setOpen((v) => !v)}
            className="min-h-11 rounded-md border border-muted px-4 text-[13px] font-semibold transition-colors hover:border-accent"
          >
            Planificar
          </button>
        }
      />
      <div id={PANEL_ID} hidden={!open}>
        <GenerateDayForm {...form} />
      </div>
    </div>
  );
}
