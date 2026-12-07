import { resolve } from "node:path";

/** Pure modules shared with /web: schemas, prompts, normalization, model tasks. */
export const sharedAlias = { "@shared": resolve(import.meta.dirname, "../web/lib") };

const DEFAULT_API_URL = "http://localhost:3000";

/** VITE_API_URL without a trailing slash; defaults to the local Next.js dev server. */
export function apiUrl(env: Record<string, string>): string {
  const url = (env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
  new URL(url); // fail the build early on a malformed URL
  return url;
}
