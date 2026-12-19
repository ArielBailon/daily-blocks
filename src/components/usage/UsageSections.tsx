import { byTopCategory, formatDuration, topWithRest } from "@/lib/activitywatch/day";
import type { DetailTime } from "@/lib/activitywatch/titles";

// What the PC and the phone tabs have in common: the time per category and the
// top apps.

const TOP_APPS = 5;

const CATEGORY_BG: Record<string, string> = {
  Work: "bg-status-green",
  Media: "bg-status-red",
  Comms: "bg-status-yellow",
};
const OTHER_BG = "bg-foreground/30";
const categoryBg = (name: string) => CATEGORY_BG[name] ?? OTHER_BG;

// Only the visible names: the stored paths keep ActivityWatch's.
const CATEGORY_LABEL: Record<string, string> = {
  Media: "Games / Distract",
  Uncategorized: "Sin categoría",
};
const categoryLabel = (name: string) => CATEGORY_LABEL[name] ?? name;

const percentOf = (seconds: number, total: number) =>
  total > 0 ? (seconds / total) * 100 : 0;

const TOP_DETAILS = 5;

function CategoryDot({ category }: { category: string }) {
  return (
    <>
      <span
        aria-hidden
        title={categoryLabel(category)}
        className={`h-2 w-2 shrink-0 rounded-full ${categoryBg(category)}`}
      />
      <span className="sr-only">({categoryLabel(category)})</span>
    </>
  );
}

function DetailRow({ label, category, seconds }: DetailTime) {
  return (
    <li className="flex justify-between gap-3">
      <span className="flex min-w-0 items-center gap-1.5">
        <CategoryDot category={category} />
        <span className="truncate" title={label}>
          {label}
        </span>
      </span>
      <span className="shrink-0 tabular-nums text-muted-foreground">
        {formatDuration(seconds)}
      </span>
    </li>
  );
}

// One app with its category's color and its bar; opens to what was open in it
// (sites in a browser, projects in an editor, …).
function AppRow({
  app,
  seconds,
  maxSeconds,
  category,
  details,
}: {
  app: string;
  seconds: number;
  maxSeconds: number;
  category: string | null;
  details: DetailTime[];
}) {
  const head = (
    <>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-1.5">
          {details.length > 0 && (
            <span
              aria-hidden
              className="text-xs text-muted-foreground transition-transform group-open:rotate-90"
            >
              ▸
            </span>
          )}
          {category && <CategoryDot category={category} />}
          <span className="truncate">{app}</span>
        </span>
        <span className="shrink-0 tabular-nums text-muted-foreground">
          {formatDuration(seconds)}
        </span>
      </div>
      <div aria-hidden className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${percentOf(seconds, maxSeconds)}%` }}
        />
      </div>
    </>
  );

  if (details.length === 0) return <li>{head}</li>;

  const { top, rest } = topWithRest(details, TOP_DETAILS);
  // YouTube can be there twice: as learning and as distraction.
  const detailRow = (d: DetailTime) => <DetailRow key={`${d.category}:${d.label}`} {...d} />;
  return (
    <li>
      <details className="group">
        <summary className="cursor-pointer list-none rounded-sm [&::-webkit-details-marker]:hidden">
          {head}
        </summary>
        <ul className="mt-2 flex flex-col gap-1 border-l border-muted pl-3 text-xs">
          {top.map(detailRow)}
          {rest && (
            <li>
              <details className="group/more">
                <summary className="flex cursor-pointer list-none justify-between gap-3 rounded-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="transition-transform group-open/more:rotate-90"
                    >
                      ▸
                    </span>
                    Otros ({rest.count})
                  </span>
                  <span className="tabular-nums">{formatDuration(rest.seconds)}</span>
                </summary>
                <ul className="mt-1 flex flex-col gap-1">{rest.items.map(detailRow)}</ul>
              </details>
            </li>
          )}
        </ul>
      </details>
    </li>
  );
}

export function CategorySection({
  categories,
  total,
}: {
  categories: { path: string[]; seconds: number }[];
  total: number;
}) {
  const tops = byTopCategory(categories);
  return (
    <div className="flex flex-col gap-2">
      <div
        aria-hidden
        className="flex h-2 w-full gap-px overflow-hidden rounded-full bg-muted"
      >
        {tops.map((c) => (
          <span
            key={c.name}
            className={categoryBg(c.name)}
            style={{ width: `${percentOf(c.seconds, total)}%` }}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {tops.map((c) => (
          <li key={c.name} className="flex items-center gap-2">
            <span
              aria-hidden
              className={`h-2 w-2 shrink-0 rounded-full ${categoryBg(c.name)}`}
            />
            <span className="min-w-0 flex-1 truncate">{categoryLabel(c.name)}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {formatDuration(c.seconds)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// `category` is null when it is not known: the app then shows without a color.
export type UsageAppRow = {
  app: string;
  seconds: number;
  category: string | null;
  details: DetailTime[];
};

export function AppsSection({ apps }: { apps: UsageAppRow[] }) {
  const { top, rest } = topWithRest(apps, TOP_APPS);
  const maxSeconds = top[0]?.seconds ?? 0;
  // Two phone apps can share a name, so the position is part of the key.
  const row = (app: UsageAppRow, i: number) => (
    <AppRow key={`${app.app}:${i}`} {...app} maxSeconds={maxSeconds} />
  );
  return (
    <div className="flex flex-col gap-2 border-t border-muted pt-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Top apps
      </h3>
      <ul className="flex flex-col gap-2.5">{top.map(row)}</ul>
      {rest && (
        <details className="group/rest">
          <summary className="flex cursor-pointer list-none justify-between gap-3 rounded-sm text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="text-xs transition-transform group-open/rest:rotate-90"
              >
                ▸
              </span>
              Otras ({rest.count})
            </span>
            <span className="tabular-nums">{formatDuration(rest.seconds)}</span>
          </summary>
          <ul className="mt-2.5 flex flex-col gap-2.5">{rest.items.map(row)}</ul>
        </details>
      )}
    </div>
  );
}
