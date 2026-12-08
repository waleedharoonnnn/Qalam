import { resolve } from "node:path";

/** Pure modules shared with /web: schemas, prompts, normalization, model tasks. */
export const sharedAlias = { "@shared": resolve(import.meta.dirname, "../web/lib") };

const DEFAULT_API_URL = "http://localhost:3000";

/**
 * VITE_API_URL without a trailing slash. Development builds default to the local
 * Next.js dev server; production builds (the store package) must set a public https URL.
 */
export function apiUrl(env: Record<string, string>, mode: string): string {
  const raw = env.VITE_API_URL?.trim();
  if (mode === "production") {
    const url = raw ? new URL(raw) : null;
    if (!url || url.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(url.hostname)) {
      throw new Error("Production build: set VITE_API_URL in extension/.env.production to your https deployment URL.");
    }
  }
  const url = (raw || DEFAULT_API_URL).replace(/\/+$/, "");
  new URL(url); // fail the build early on a malformed URL
  return url;
}
