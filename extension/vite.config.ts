import { defineConfig, loadEnv, type Plugin } from "vite";
import { resolve } from "node:path";
import { buildManifest } from "./src/manifest.ts";
import pkg from "./package.json" with { type: "json" };
import { apiUrl, sharedAlias } from "./vite.shared.ts";

const root = resolve(import.meta.dirname, "src");

function manifest(url: string): Plugin {
  return {
    name: "qalam-manifest",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "manifest.json",
        source: JSON.stringify(buildManifest(url, pkg.version), null, 2),
      });
    },
  };
}

// Pages and the service worker (ES module). The content script is built separately
// by vite.content.config.ts because content scripts cannot use ES imports.
export default defineConfig(({ mode }) => {
  const url = apiUrl(loadEnv(mode, import.meta.dirname, "VITE_"), mode);
  return {
    root,
    envDir: import.meta.dirname,
    publicDir: resolve(import.meta.dirname, "public"),
    resolve: { alias: sharedAlias },
    define: { "import.meta.env.VITE_API_URL": JSON.stringify(url) },
    plugins: [manifest(url)],
    build: {
      outDir: resolve(import.meta.dirname, "dist"),
      emptyOutDir: true,
      target: "es2022",
      rollupOptions: {
        input: {
          background: resolve(root, "background/index.ts"),
          sidepanel: resolve(root, "sidepanel/index.html"),
          popup: resolve(root, "popup/index.html"),
          welcome: resolve(root, "welcome/index.html"),
          options: resolve(root, "options/index.html"),
        },
        output: {
          entryFileNames: (chunk) =>
            chunk.name === "background" ? "background.js" : "assets/[name]-[hash].js",
          chunkFileNames: "assets/[name]-[hash].js",
          assetFileNames: "assets/[name]-[hash][extname]",
        },
      },
    },
  };
});
