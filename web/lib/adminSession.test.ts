import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkPassword, createSession, SESSION_TTL_S, verifySession } from "./adminSession";

const PASSWORD = "correct horse battery";
const NOW = new Date("2026-12-08T12:00:00Z").getTime();

beforeEach(() => vi.stubEnv("ADMIN_PASSWORD", PASSWORD));
afterEach(() => vi.unstubAllEnvs());

describe("admin session", () => {
  it("accepts only the configured password", () => {
    expect(checkPassword(PASSWORD)).toBe(true);
    expect(checkPassword("wrong")).toBe(false);
    expect(checkPassword("")).toBe(false);
  });

  it("is disabled when ADMIN_PASSWORD is unset or too short", () => {
    vi.stubEnv("ADMIN_PASSWORD", "short");
    expect(checkPassword("short")).toBe(false);
    expect(() => createSession(NOW)).toThrow();
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(checkPassword("")).toBe(false);
  });

  it("verifies its own token until it expires", () => {
    const token = createSession(NOW);
    expect(verifySession(token, NOW)).toBe(true);
    expect(verifySession(token, NOW + (SESSION_TTL_S - 1) * 1000)).toBe(true);
    expect(verifySession(token, NOW + SESSION_TTL_S * 1000)).toBe(false);
  });

  it("rejects tampered, malformed and missing tokens", () => {
    const token = createSession(NOW);
    const [expiry, sig] = token.split(".");
    expect(verifySession(`${Number(expiry) + 3600}.${sig}`, NOW)).toBe(false);
    expect(verifySession(`${expiry}.${"A".repeat(43)}`, NOW)).toBe(false);
    expect(verifySession("garbage", NOW)).toBe(false);
    expect(verifySession(undefined, NOW)).toBe(false);
  });

  it("signs everyone out when the password changes", () => {
    const token = createSession(NOW);
    vi.stubEnv("ADMIN_PASSWORD", "a different long password");
    expect(verifySession(token, NOW)).toBe(false);
  });
});
