import type { CategorizeRule } from "./categories";

// Kairos' own categories, decided before ActivityWatch's. Edit the lists here.
// The first part of a path is the panel's category: Work, Media or Comms.

const CODE = ["Work", "Programming"];
const LEARNING = ["Work", "Learning"];
const JOBS = ["Work", "Jobs"];
const GAMES = ["Media", "Games"];
const VIDEO = ["Media", "Video"];
const SOCIAL = ["Media", "Social Media"];
const COMICS = ["Media", "Comics"];

type Site = {
  name: string;
  path: string[];
  // Each also covers its subdomains.
  domains: string[];
  // For pages the web watcher did not see. Tested without " - Google Chrome".
  title?: RegExp;
};

const YOUTUBE = "YouTube";

// The first match wins, so the broad TFT title goes last.
const SITES: Site[] = [
  { name: YOUTUBE, path: VIDEO, domains: ["youtube.com"], title: /(^| - )YouTube$/ },
  {
    name: "X",
    path: SOCIAL,
    domains: ["x.com"],
    title: /(^| )\/ X$|^[^"]+ (en|on) X: "|^x\.com\b/,
  },
  { name: "Twitch", path: VIDEO, domains: ["twitch.tv"], title: /(^| - )Twitch$|en Twitch!$/ },
  { name: "KICK", path: VIDEO, domains: ["kick.com"], title: / on KICK$/ },
  { name: "AnimeFLV", path: VIDEO, domains: [], title: /AnimeFLV/ },
  { name: "Pelota Libre", path: VIDEO, domains: [], title: /Pelota Libre/ },
  { name: "ManhwaWeb", path: COMICS, domains: [], title: /ManhwaWeb/ },

  { name: "GitHub", path: CODE, domains: ["github.com"] },
  { name: "Stack Overflow", path: CODE, domains: ["stackoverflow.com"] },
  { name: "Vercel", path: CODE, domains: ["vercel.com", "vercel.app"] },
  { name: "AWS", path: CODE, domains: ["console.aws.amazon.com", "signin.aws.amazon.com"] },
  { name: "Warp", path: CODE, domains: ["warp.dev"] },
  { name: "Claude", path: CODE, domains: ["claude.ai", "claude.com", "claude.dev"] },
  { name: "ChatGPT", path: CODE, domains: ["chatgpt.com"], title: /^ChatGPT\b/ },
  {
    name: "Kairos",
    path: CODE,
    domains: ["arielbailon.dev"],
    title: /(^|· )(Kairos|Depth30)$/,
  },
  { name: "TaskDesk", path: CODE, domains: ["taskdesk.dev"] },
  { name: "localhost", path: CODE, domains: ["localhost", "127.0.0.1"] },

  { name: "W3Schools", path: LEARNING, domains: ["w3schools.com"], title: /W3Schools/ },
  { name: "freeCodeCamp", path: LEARNING, domains: ["freecodecamp.org"], title: /freeCodeCamp/ },
  { name: "NeetCode", path: LEARNING, domains: ["neetcode.io"], title: /NeetCode/ },
  { name: "roadmap.sh", path: LEARNING, domains: ["roadmap.sh"], title: /roadmap\.sh/ },
  { name: "Tutorialspoint", path: LEARNING, domains: ["tutorialspoint.com"] },
  { name: "FastAPI", path: LEARNING, domains: ["fastapi.tiangolo.com"] },
  { name: "Astral", path: LEARNING, domains: ["docs.astral.sh"] },
  { name: "Read the Docs", path: LEARNING, domains: ["readthedocs.io"] },
  { name: "Python", path: LEARNING, domains: ["python.org"] },
  { name: "DataTalks.Club", path: LEARNING, domains: ["datatalks.club"] },
  { name: "DataCamp", path: LEARNING, domains: ["datacamp.com"] },

  { name: "LinkedIn", path: JOBS, domains: ["linkedin.com"], title: /(^|\| )LinkedIn$/ },
  { name: "Get on Board", path: JOBS, domains: ["getonbrd.com"], title: /\| Get on Board$/ },

  { name: "TFT", path: GAMES, domains: [], title: /\bTFT\b/ },
];

// A YouTube video counts as Work when its title looks like learning.
const LEARNING_VIDEO = new RegExp(
  "\\b(" +
    [
      // Courses and formats
      "tutorials?|courses?|curso|lecture|bootcamp|zoomcamp|leetcode|neetcode",
      // Software
      "programming|programaci[oó]n|coding|software|engineer(?:s|ing)?|developers?",
      "backend|frontend|full[- ]?stack|devops|ci/cd|docker|kubernetes|aws|api",
      "system design|data structures?|algorithms?|data pipelines?|databases?|sql|postgres",
      "python|fastapi|django|javascript|typescript|react|next\\.?js|node\\.?js",
      // AI
      "machine learning|llms?|rag|ai agents?|claude|openai|anthropic|gpt|karpathy",
      // Channels
      "3blue1brown|bytebytego|fireship|datatalks",
    ].join("|") +
    ")\\b",
  "i"
);
const NOT_LEARNING_VIDEO =
  /\b(piano|synthesia|gameplay|reacciona|reacts|music|lyrics|letra|playlist|tft)\b/i;

// By app name, also uploaded for the phone: keep the syntax plain, because
// Android compiles it too. Code and Claude match ActivityWatch's own rules.
export const APP_RULES: CategorizeRule[] = [
  [
    GAMES,
    {
      type: "regex",
      regex:
        "^(TFT|Teamfight Tactics|League of Legends|LeagueClient|Riot Client|SlayTheSpire|Slay the Spire|Hollow Knight|steam)",
      ignore_case: true,
    },
  ],
  [CODE, { type: "regex", regex: "^(warp|WindowsTerminal|mintty|qemu-system|Docker Desktop|PonyMux)", ignore_case: true }],
  [SOCIAL, { type: "regex", regex: "^X$" }],
  [VIDEO, { type: "regex", regex: "^(Twitch|Kick)$", ignore_case: true }],
  [JOBS, { type: "regex", regex: "^LinkedIn$", ignore_case: true }],
];

const APP_MATCHERS = APP_RULES.map(([path, rule]) => ({
  path,
  regex: new RegExp(rule.regex, rule.ignore_case ? "i" : ""),
}));

const BROWSER = "chrome.exe";

// Sites add an unread counter ("(3) YouTube") that comes and goes.
export const withoutCounter = (title: string) => title.replace(/^\(\d+\+?\) /, "");

// A page's title as the web watcher reports it: the window adds the browser's
// name.
export function pageTitle(title: string): string {
  return withoutCounter(title.replace(/ - Google Chrome$/, "")).trim();
}

function findSite(title: string, domain: string | null): Site | undefined {
  const host = domain?.replace(/:\d+$/, "");
  const byDomain =
    host &&
    SITES.find((s) => s.domains.some((d) => host === d || host.endsWith(`.${d}`)));
  return byDomain || SITES.find((s) => s.title?.test(title));
}

export type Classified = { path: string[]; site: string | null };

// Null when Kairos has no rule: ActivityWatch's category stays.
export function classifyWindow({
  app,
  title,
  domain,
}: {
  app: string;
  title: string;
  domain: string | null;
}): Classified | null {
  if (app === BROWSER) {
    const page = pageTitle(title);
    const site = findSite(page, domain);
    if (site) {
      const learning =
        site.name === YOUTUBE && LEARNING_VIDEO.test(page) && !NOT_LEARNING_VIDEO.test(page);
      return { path: learning ? LEARNING : site.path, site: site.name };
    }
  }
  const rule = APP_MATCHERS.find(({ regex }) => regex.test(app));
  return rule ? { path: rule.path, site: null } : null;
}
