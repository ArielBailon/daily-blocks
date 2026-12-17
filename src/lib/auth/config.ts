import { parsePasswordHash, type PasswordHash } from "./password";

export const MIN_SECRET_LENGTH = 32;

export type AuthConfig = {
  passwordHash: PasswordHash | null;
  sessionSecret: string | null;
  // SESSION_VERSION: raising it revokes every session (cookies and native
  // tokens). Unset means 1; an invalid value is null and fails closed.
  sessionVersion: number | null;
  // Optional: bearer access to the read API is off when unset.
  readToken: string | null;
  // USAGE_PC_TOKEN (46a): opens only the PC usage uploads. Off when unset or
  // shorter than MIN_SECRET_LENGTH.
  usageToken: string | null;
};

export function parseSessionVersion(raw: string | undefined): number | null {
  const value = raw?.trim() ?? "";
  if (value === "") return 1;
  if (!/^\d{1,9}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 ? n : null;
}

export function readAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const secret = env.SESSION_SECRET?.trim() ?? "";
  const token = env.API_READ_TOKEN?.trim() ?? "";
  const usageToken = env.USAGE_PC_TOKEN?.trim() ?? "";
  return {
    passwordHash: parsePasswordHash(env.APP_PASSWORD_HASH),
    sessionSecret: secret.length >= MIN_SECRET_LENGTH ? secret : null,
    sessionVersion: parseSessionVersion(env.SESSION_VERSION),
    readToken: token.length > 0 ? token : null,
    usageToken: usageToken.length >= MIN_SECRET_LENGTH ? usageToken : null,
  };
}

// Login and sessions need all three values; without them the app fails closed.
export function isAuthConfigured(config: AuthConfig): boolean {
  return (
    config.passwordHash !== null &&
    config.sessionSecret !== null &&
    config.sessionVersion !== null
  );
}
