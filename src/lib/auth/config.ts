import { parsePasswordHash, type PasswordHash } from "./password";

export const MIN_SECRET_LENGTH = 32;

export type AuthConfig = {
  passwordHash: PasswordHash | null;
  sessionSecret: string | null;
  // Optional: bearer access to the read API is off when unset.
  readToken: string | null;
};

export function readAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const secret = env.SESSION_SECRET?.trim() ?? "";
  const token = env.API_READ_TOKEN?.trim() ?? "";
  return {
    passwordHash: parsePasswordHash(env.APP_PASSWORD_HASH),
    sessionSecret: secret.length >= MIN_SECRET_LENGTH ? secret : null,
    readToken: token.length > 0 ? token : null,
  };
}

// Login and sessions need both values; without them the app fails closed.
export function isAuthConfigured(config: AuthConfig): boolean {
  return config.passwordHash !== null && config.sessionSecret !== null;
}
