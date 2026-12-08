import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Stateless admin session: the cookie holds "<expiry>.<HMAC(expiry)>" keyed by
// ADMIN_PASSWORD, so changing the password signs everyone out.

export const SESSION_COOKIE = "qalam_admin";
export const SESSION_TTL_S = 12 * 60 * 60;

/** The configured password, or null when /admin is disabled (unset or too short). */
export function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  return p && p.length >= 12 ? p : null;
}

const sign = (password: string, expiry: number) =>
  createHmac("sha256", password).update(`qalam-admin:${expiry}`).digest("base64url");

/** Constant-time comparison of any two strings (hashed first so lengths match). */
function equal(a: string, b: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

export function checkPassword(input: string): boolean {
  const password = adminPassword();
  return password !== null && equal(input, password);
}

export function createSession(now = Date.now()): string {
  const password = adminPassword();
  if (!password) throw new Error("Admin is not configured");
  const expiry = Math.floor(now / 1000) + SESSION_TTL_S;
  return `${expiry}.${sign(password, expiry)}`;
}

export function verifySession(token: string | undefined, now = Date.now()): boolean {
  const password = adminPassword();
  if (!password || !token) return false;
  const match = /^(\d{10})\.([\w-]{43})$/.exec(token);
  if (!match) return false;
  const expiry = Number(match[1]);
  if (expiry <= Math.floor(now / 1000)) return false;
  return equal(match[2]!, sign(password, expiry));
}
