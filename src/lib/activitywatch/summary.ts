import { DISTRACTION_ALERT_MINUTES, DISTRACTION_CATEGORIES } from "./config";
import { classifyWindow, pageTitle, withoutCounter } from "./kairos-rules";
import { groupTitles, type DetailTime } from "./titles";

export type CategoryTime = { path: string[]; seconds: number; percent: number };
export type AppTime = { app: string; seconds: number };

export type PeriodSummary = {
  periodSeconds: number;
  activeSeconds: number;
  idleSeconds: number;
  categories: CategoryTime[];
  apps: AppTime[];
  // What was open in each app (site, project…), longest first.
  appDetails: Map<string, DetailTime[]>;
  // The top-level category ("Work", "Media"…) each app spent most time in.
  appCategory: Map<string, string>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Durations per key from one merged event list; malformed events are skipped
// because the response comes from outside the app.
function readDurations<K>(
  events: unknown,
  readKey: (data: Record<string, unknown>) => K | null
): { key: K; seconds: number }[] {
  if (!Array.isArray(events)) return [];
  const out: { key: K; seconds: number }[] = [];
  for (const event of events) {
    if (!isRecord(event) || !isRecord(event.data)) continue;
    const seconds = event.duration;
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
      continue;
    }
    const key = readKey(event.data);
    if (key !== null) out.push({ key, seconds });
  }
  return out;
}

const readWindow = (data: Record<string, unknown>) => {
  const path = data.$category;
  return typeof data.app === "string" &&
    Array.isArray(path) &&
    path.every((p) => typeof p === "string")
    ? {
        app: data.app,
        title: typeof data.title === "string" ? data.title : "",
        path: path as string[],
      }
    : null;
};

const readSite = (data: Record<string, unknown>) =>
  typeof data.title === "string" && typeof data.$domain === "string" && data.$domain !== ""
    ? { title: pageTitle(data.title), domain: data.$domain }
    : null;

// The domain of each page title; a title seen on several takes the longest. A
// page the watcher saw for an instant (0 s) still tells its domain.
function domainsByTitle(sites: unknown): Map<string, string> {
  const longest = new Map<string, { domain: string; seconds: number }>();
  for (const { key, seconds } of readDurations(sites, readSite)) {
    if (key.title === "") continue;
    const known = longest.get(key.title);
    if (!known || seconds > known.seconds) {
      longest.set(key.title, { domain: key.domain, seconds });
    }
  }
  return new Map([...longest].map(([title, { domain }]) => [title, domain]));
}

const topOf = (path: string[]) => path[0] ?? "Uncategorized";

const bySeconds = (a: { seconds: number }, b: { seconds: number }) => b.seconds - a.seconds;

// One query result (`{ titles, sites }`) for a period of `periodSeconds`. Each
// window takes Kairos' category, or ActivityWatch's when Kairos has no rule.
// ActivityWatch does not clip events to the period, so an active total longer
// than the period is scaled down. Idle is whatever the period has left (AFK,
// PC off or ActivityWatch not running); percentages are of the period.
export function summarizePeriod(result: unknown, periodSeconds: number): PeriodSummary {
  const data = isRecord(result) ? result : {};
  const raw = readDurations(data.titles, readWindow).filter((w) => w.seconds > 0);
  const rawActive = raw.reduce((sum, w) => sum + w.seconds, 0);
  const scale = rawActive > periodSeconds ? periodSeconds / rawActive : 1;
  const activeSeconds = rawActive * scale;

  const domains = domainsByTitle(data.sites);
  const windows = raw.map(({ key: { app, title, path }, seconds }) => {
    const own = classifyWindow({ app, title, domain: domains.get(pageTitle(title)) ?? null });
    return {
      app,
      title: withoutCounter(title),
      path: own?.path ?? path,
      site: own?.site ?? null,
      seconds: seconds * scale,
    };
  });

  const categories = new Map<string, { path: string[]; seconds: number }>();
  const apps = new Map<string, { seconds: number; tops: Map<string, number> }>();
  for (const { app, path, seconds } of windows) {
    const key = JSON.stringify(path);
    const category = categories.get(key) ?? { path, seconds: 0 };
    category.seconds += seconds;
    categories.set(key, category);

    const time = apps.get(app) ?? { seconds: 0, tops: new Map<string, number>() };
    time.seconds += seconds;
    time.tops.set(topOf(path), (time.tops.get(topOf(path)) ?? 0) + seconds);
    apps.set(app, time);
  }

  return {
    periodSeconds,
    activeSeconds,
    idleSeconds: Math.max(0, periodSeconds - activeSeconds),
    categories: [...categories.values()]
      .map(({ path, seconds }) => ({
        path,
        seconds,
        percent: periodSeconds > 0 ? (seconds / periodSeconds) * 100 : 0,
      }))
      .sort(bySeconds),
    apps: [...apps].map(([app, { seconds }]) => ({ app, seconds })).sort(bySeconds),
    appDetails: groupTitles(windows.map((w) => ({ ...w, category: topOf(w.path) }))),
    // An app can span categories (a browser on YouTube and GitHub): it takes
    // the top-level one with the most time.
    appCategory: new Map(
      [...apps].map(([app, { tops }]) => [app, [...tops].sort((a, b) => b[1] - a[1])[0][0]])
    ),
  };
}

function isUnder(path: string[], parent: readonly string[]): boolean {
  return path.length >= parent.length && parent.every((p, i) => path[i] === p);
}

export function distractionSeconds(categories: CategoryTime[]): number {
  return categories
    .filter((c) => DISTRACTION_CATEGORIES.some((d) => isUnder(c.path, d)))
    .reduce((sum, c) => sum + c.seconds, 0);
}

export function distractionMinutes(categories: CategoryTime[]): number {
  return Math.floor(distractionSeconds(categories) / 60);
}

// `key` names what is being watched (a focus session or a DEEP block).
// Distraction only grows within one key, so after a dismissal the banner
// returns only for a new key that crosses the threshold.
export function shouldShowAlert({
  minutes,
  key,
  dismissedKey,
}: {
  minutes: number;
  key: string;
  dismissedKey: string | null;
}): boolean {
  return minutes > DISTRACTION_ALERT_MINUTES && dismissedKey !== key;
}
