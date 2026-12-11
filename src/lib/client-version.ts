// Native client version gate (44). The Android app sends
// `X-Client: android/<versionCode>`; below MIN_ANDROID_VERSION_CODE the proxy
// answers 426 so an old build shows a message instead of breaking. Pure: no
// Next or Prisma imports.

export const UPGRADE_REQUIRED_ERROR =
  "Esta versión de Kairos ya no es compatible. Instala la última versión.";

// An integer >= 1, else null (no check). A compatibility switch, not a security
// one: a mistyped value must not lock the app out.
export function parseMinVersion(raw: string | undefined): number | null {
  const value = raw?.trim() ?? "";
  if (!/^\d{1,9}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 ? n : null;
}

// True only for exactly `android/<integer>` below the minimum. No header (web,
// curl, the agent) or any other shape is never outdated.
export function isOutdatedClient(header: string | null, minVersion: number | null): boolean {
  if (minVersion === null || header === null) return false;
  const match = /^android\/(\d{1,9})$/.exec(header);
  return match !== null && Number(match[1]) < minVersion;
}

export function upgradeRequiredBody(minVersion: number) {
  return { error: UPGRADE_REQUIRED_ERROR, code: "UPGRADE_REQUIRED", minVersion } as const;
}
