import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REQUIRED = [
  "KEY_POOL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "ADMIN_PASSWORD",
  "ALLOWED_EXTENSION_ORIGIN",
  "DAILY_GLOBAL_TOKEN_BUDGET",
];

describe(".env.example", () => {
  it("lists every env var from CLAUDE.md", () => {
    const text = readFileSync(fileURLToPath(new URL("../.env.example", import.meta.url)), "utf8");
    for (const name of REQUIRED) expect(text).toMatch(new RegExp(`^${name}=`, "m"));
  });
});
