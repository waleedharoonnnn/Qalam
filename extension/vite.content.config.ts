import { defineConfig } from "vite";
import { resolve } from "node:path";
import { sharedAlias } from "./vite.shared.ts";

// Content script as one self-contained IIFE file (no imports allowed in content scripts).
export default defineConfig({
  publicDir: false,
  resolve: { alias: sharedAlias },
  build: {
    outDir: resolve(import.meta.dirname, "dist"),
    emptyOutDir: false,
    target: "es2022",
    lib: {
      entry: resolve(import.meta.dirname, "src/content/index.ts"),
      formats: ["iife"],
      name: "QalamContent",
      fileName: () => "content.js",
    },
  },
});
