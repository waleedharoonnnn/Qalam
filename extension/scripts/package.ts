/**
 * Zips dist/ as qalam-v{version}.zip for the Chrome Web Store.
 * Run via `npm run package`, which first makes the production build.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { zipSync, type Zippable } from "fflate";

const root = join(import.meta.dirname, "..");
const dist = join(root, "dist");
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

// Refuse to package a development build.
const manifest = JSON.parse(readFileSync(join(dist, "manifest.json"), "utf8")) as { host_permissions: string[] };
if (manifest.host_permissions.some((p) => !p.startsWith("https://") || p.includes("localhost"))) {
  throw new Error("dist/ is not a production build. Run `npm run package`, not this script directly.");
}

const entries: Zippable = {};
for (const path of files(dist)) {
  if (path.endsWith(".map")) continue;
  entries[relative(dist, path).replaceAll("\\", "/")] = readFileSync(path);
}

const out = join(root, `qalam-v${version}.zip`);
writeFileSync(out, zipSync(entries, { level: 9 }));
console.log(`${relative(root, out)}: ${Object.keys(entries).length} files, ${(statSync(out).size / 1024).toFixed(0)} KB`);
