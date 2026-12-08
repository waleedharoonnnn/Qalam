import { defineConfig } from "vitest/config";
import { sharedAlias } from "./vite.shared.ts";

export default defineConfig({
  resolve: { alias: sharedAlias },
  define: { "import.meta.env.VITE_API_URL": JSON.stringify("https://qalam.test") },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
