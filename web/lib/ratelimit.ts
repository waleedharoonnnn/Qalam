import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "./redis";

export const INSTALL_DAILY_LIMIT = 30;
export const IP_DAILY_LIMIT = 60;

export type LimitResult = { success: true } | { success: false; resetAt: number };

let limiters: { install: Ratelimit; ip: Ratelimit } | undefined;

function getLimiters() {
  if (!limiters) {
    const redis = getRedis();
    limiters = {
      install: new Ratelimit({
        redis,
        prefix: "rl:install",
        limiter: Ratelimit.slidingWindow(INSTALL_DAILY_LIMIT, "1 d"),
      }),
      ip: new Ratelimit({
        redis,
        prefix: "rl:ip",
        limiter: Ratelimit.slidingWindow(IP_DAILY_LIMIT, "1 d"),
      }),
    };
  }
  return limiters;
}

/**
 * Counts one lookup against the install ID, then the IP backstop.
 * The IP is only charged when the install ID still has room.
 * resetAt is a Unix timestamp in milliseconds.
 */
export async function checkLimits(installId: string, ip: string): Promise<LimitResult> {
  const { install, ip: ipLimiter } = getLimiters();
  const byInstall = await install.limit(installId);
  if (!byInstall.success) return { success: false, resetAt: byInstall.reset };
  const byIp = await ipLimiter.limit(ip);
  if (!byIp.success) return { success: false, resetAt: byIp.reset };
  return { success: true };
}
