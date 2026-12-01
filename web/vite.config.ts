import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Tests point the AI endpoint at a local llama-server through /test-llm.
const testLlm = process.env.MARSHMEMOS_TEST_LLM
  ? {
      "/test-llm": {
        target: process.env.MARSHMEMOS_TEST_LLM,
        rewrite: (path: string) => path.replace(/^\/test-llm/, ""),
      },
    }
  : undefined;

// Marshmemos Web: a static site; nothing runs on a server.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    // The shared theme lives in the desktop app.
    fs: { allow: [".."] },
    proxy: testLlm,
  },
  preview: { port: 5174, proxy: testLlm },
  // The app, and the Android voice keyboard's page (keyboard.html).
  build: { rollupOptions: { input: { main: "index.html", keyboard: "keyboard.html" } } },
  optimizeDeps: { exclude: ["@huggingface/transformers"] },
  worker: { format: "es" },
});
