import { defineConfig } from "vite";
import web from "./vite.config";

// The Chrome and Edge extension: the app page and the dictation recorder,
// built into dist-extension/; scripts/build-extension.mjs adds the manifest,
// service worker, toolbar popup and page script from extension/.
export default defineConfig({
  ...web,
  publicDir: false,
  build: {
    outDir: "dist-extension",
    emptyOutDir: true,
    rollupOptions: { input: { main: "index.html", offscreen: "offscreen.html" } },
  },
});
