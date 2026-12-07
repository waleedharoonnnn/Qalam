import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "./redis";

export const INSTALL_DAILY_LIMIT = 30;
export const IP_DAILY_LIMIT = 60;
export const REPORT_DAILY_LIMIT = 20;

export type LimitResult = { success: true } | { success: false; resetAt: number };

let limiters: { install: Ratelimit; ip: Ratelimit; report: Ratelimit } | undefined;

function getLimiters() {
  if (!limiters) {
    const redis = getRedis();
    const daily = (prefix: string, n: number) =>
      new Ratelimit({ redis, prefix, limiter: Ratelimit.slidingWindow(n, "1 d") });
    limiters = {
      install: daily("rl:install", INSTALL_DAILY_LIMIT),
      ip: daily("rl:ip", IP_DAILY_LIMIT),
      report: daily("rl:report", REPORT_DAILY_LIMIT),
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

/** Keeps the wrong-answer report store from being flooded. */
export async function checkReportLimit(installId: string): Promise<LimitResult> {
  const res = await getLimiters().report.limit(installId);
  return res.success ? { success: true } : { success: false, resetAt: res.reset };
}
