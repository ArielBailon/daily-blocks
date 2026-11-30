import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// APP_PASSWORD_HASH format: scrypt:<N>:<r>:<p>:<salt b64url>:<hash b64url>.
// Colons, not "$": Next expands $VAR inside .env values.
const N = 16384;
const R = 8;
const P = 1;
const SALT_BYTES = 16;
const KEY_BYTES = 64;

export type PasswordHash = {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
};

function derive(password: string, salt: Buffer, keylen: number, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keylen, { ...options, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key)
    );
  });
}

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

export function parsePasswordHash(raw: string | undefined): PasswordHash | null {
  if (!raw) return null;
  const parts = raw.trim().split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [n, r, p] = parts.slice(1, 4).map(Number);
  const salt = Buffer.from(parts[4], "base64url");
  const hash = Buffer.from(parts[5], "base64url");
  // N must be a power of two greater than 1 for scrypt.
  if (![n, r, p].every(isPositiveInt) || n < 2 || (n & (n - 1)) !== 0) return null;
  if (salt.length < 8 || hash.length < 16) return null;
  return { N: n, r, p, salt, hash };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await derive(password, salt, KEY_BYTES, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

export async function verifyPassword(password: string, stored: PasswordHash): Promise<boolean> {
  const candidate = await derive(password, stored.salt, stored.hash.length, {
    N: stored.N,
    r: stored.r,
    p: stored.p,
  });
  return timingSafeEqual(candidate, stored.hash);
}
