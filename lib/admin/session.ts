import { createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export const ADMIN_COOKIE = "cm_admin";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const SCRYPT_KEYLEN = 64;

type Attempt = { count: number; resetAt: number };

const attempts = new Map<string, Attempt>();

export function sessionSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
  if (secret.length < 32) return null;
  return secret;
}

export function isAdminConfigured(): boolean {
  return sessionSecret() !== null && isPasswordHashConfigured();
}

/** `next dev` ouvre l'admin sans mot de passe. Staging et production restent fermés. */
export function isLocalAdminOpen(): boolean {
  return process.env.NODE_ENV === "development";
}

function isPasswordHashConfigured(): boolean {
  const stored = process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
  const [saltHex, hashHex] = stored.split(":");
  return saltHex?.length === 32 && hashHex?.length === SCRYPT_KEYLEN * 2;
}

export function signSession(now = Date.now()): string {
  const secret = sessionSecret();
  if (!secret) {
    throw new Error("Session admin non configurée.");
  }
  const payload = Buffer.from(JSON.stringify({ exp: now + SESSION_TTL_MS }), "utf8").toString(
    "base64url",
  );
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function readSession(token: string | undefined, now = Date.now()): boolean {
  const secret = sessionSecret();
  if (!secret || !token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || token.split(".").length !== 2) return false;

  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    return false;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: unknown;
    };
    return typeof data.exp === "number" && data.exp > now;
  } catch {
    return false;
  }
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  if (password.length === 0 || password.length > 200) return false;
  const stored = process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex || saltHex.length !== 32 || hashHex.length !== SCRYPT_KEYLEN * 2) {
    return false;
  }
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length !== 16 || expected.length !== SCRYPT_KEYLEN) return false;
  const actual = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return timingSafeEqual(actual, expected);
}

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const entry = attempts.get(ip);
  if (!entry) return false;
  if (now >= entry.resetAt) {
    attempts.delete(ip);
    return false;
  }
  return entry.count >= RATE_LIMIT_MAX;
}

export function registerFailure(ip: string, now = Date.now()): void {
  const entry = attempts.get(ip);
  if (!entry || now >= entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

export function clearFailures(ip: string): void {
  attempts.delete(ip);
}

/** Réservé aux tests. */
export function resetRateLimits(): void {
  attempts.clear();
}

export function createPasswordHash(password: string, salt = randomBytes(16)): string {
  const hash = scryptSyncHash(password, salt);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

function scryptSyncHash(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, SCRYPT_KEYLEN);
}
