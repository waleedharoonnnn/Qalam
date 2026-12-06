import { defineConfig } from "vite";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "src");

// Pages and the service worker (ES module). The content script is built separately
// by vite.content.config.ts because content scripts cannot use ES imports.
export default defineConfig({
  root,
  publicDir: resolve(import.meta.dirname, "public"),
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
});
