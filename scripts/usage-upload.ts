// Uploads the PC's ActivityWatch usage to Kairos (46b): today and yesterday
// (America/Guayaquil) and the category rules, each only when it changed since
// its last successful upload. Window titles and site domains are read here to
// classify the time like the web does, and only totals per app and category are
// sent: no title, site or URL leaves the PC.
//
//   npm run usage:upload               upload what changed
//   npm run usage:upload -- --dry-run  print the bodies; call nothing on Kairos
//
// Reads KAIROS_URL and USAGE_PC_TOKEN from the environment or .env.local.
// Exit 0: done, nothing changed, or ActivityWatch is off. Exit 1: missing
// configuration or a failed request to Kairos (retried on the next run).
import "./usage-upload-env";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { connect, queryPeriods, type AwConnection } from "@/lib/activitywatch/client";
import { dayRange } from "@/lib/activitywatch/day";
import { periodSeconds } from "@/lib/activitywatch/period";
import { summarizePeriod } from "@/lib/activitywatch/summary";
import { resolveToday, toDateKey } from "@/lib/date";
import {
  buildDayBody,
  buildRulesBody,
  fingerprint,
  pruneDays,
  readState,
  shouldUpload,
  type PcDayBody,
  type RulesBody,
  type UploadState,
} from "@/lib/usage/pc-upload";

const KAIROS_TIMEOUT_MS = 15_000;
const DAY_MS = 86_400_000;
const AW_OFF = "ActivityWatch no responde; nada que subir";

const STATE_DIR = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, "Kairos")
  : path.join(os.homedir(), ".kairos");
const STATE_FILE = path.join(STATE_DIR, "usage-upload.json");

function loadState(url: string): UploadState {
  try {
    return readState(JSON.parse(fs.readFileSync(STATE_FILE, "utf8")), url);
  } catch {
    return readState(null, url);
  }
}

function saveState(state: UploadState): void {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

type PutResult = { ok: true; stored: boolean | null } | { ok: false; reason: string };

async function put(url: string, token: string, route: string, body: unknown): Promise<PutResult> {
  try {
    const res = await fetch(`${url}${route}`, {
      method: "PUT",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(KAIROS_TIMEOUT_MS),
    });
    if (res.status !== 200) return { ok: false, reason: `error ${res.status}` };
    const json: unknown = await res.json().catch(() => null);
    const stored =
      typeof json === "object" && json !== null && "stored" in json && typeof json.stored === "boolean"
        ? json.stored
        : null;
    return { ok: true, stored };
  } catch {
    return { ok: false, reason: "sin respuesta del servidor" };
  }
}

type Measured = { days: { key: string; body: PcDayBody }[]; rules: RulesBody };

async function measure(connection: AwConnection, now: Date): Promise<Measured> {
  const today = resolveToday(now).date;
  const keys = [toDateKey(today), toDateKey(new Date(today.getTime() - DAY_MS))];
  const periods = keys.map((key) => {
    const range = dayRange(key, now.getTime());
    if (!range) throw new Error(`El día ${key} todavía no empezó`);
    return range.period;
  });
  const results = await queryPeriods(connection, periods);
  return {
    days: keys.map((key, i) => ({
      key,
      body: buildDayBody(summarizePeriod(results[i], periodSeconds(periods[i])), now),
    })),
    rules: buildRulesBody(connection.rules),
  };
}

async function main(): Promise<number> {
  const dryRun = process.argv.includes("--dry-run");
  const url = (process.env.KAIROS_URL ?? "").trim().replace(/\/+$/, "");
  const token = (process.env.USAGE_PC_TOKEN ?? "").trim();
  if (!dryRun) {
    if (!url) {
      console.error("Falta KAIROS_URL (en el entorno o en .env.local)");
      return 1;
    }
    if (!token) {
      console.error("Falta USAGE_PC_TOKEN (en el entorno o en .env.local)");
      return 1;
    }
  }

  let measured: Measured;
  try {
    measured = await measure(await connect(), new Date());
  } catch {
    console.log(AW_OFF);
    return 0;
  }

  if (dryRun) {
    for (const { key, body } of measured.days) {
      console.log(`${key} (no se sube):\n${JSON.stringify(body, null, 2)}`);
    }
    console.log(`reglas (no se suben):\n${JSON.stringify(measured.rules, null, 2)}`);
    return 0;
  }

  const state = loadState(url);
  let changed = false;
  let failed = false;

  for (const { key, body } of measured.days) {
    const hash = fingerprint(body);
    if (!shouldUpload(state.days[key], hash)) {
      console.log(`${key}: sin cambios`);
      continue;
    }
    const result = await put(url, token, `/api/usage/days/${key}/pc`, body);
    if (result.ok) {
      state.days[key] = hash;
      changed = true;
      console.log(`${key}: subido (stored: ${result.stored})`);
    } else {
      failed = true;
      console.log(`${key}: ${result.reason}`);
    }
  }

  const rulesHash = fingerprint(measured.rules);
  if (!shouldUpload(state.rules, rulesHash)) {
    console.log("reglas: sin cambios");
  } else {
    const result = await put(url, token, "/api/usage/rules", measured.rules);
    if (result.ok) {
      state.rules = rulesHash;
      changed = true;
      console.log("reglas: subidas");
    } else {
      failed = true;
      console.log(`reglas: ${result.reason}`);
    }
  }

  if (changed) saveState(pruneDays(state, measured.days.map((d) => d.key)));
  return failed ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`Error inesperado: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
);
