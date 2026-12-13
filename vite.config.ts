import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

/**
 * esm-potrace-wasm is an Emscripten bundle with Node-only branches (`require("node:fs")`, `module.exports`).
 * Those branches never run in a browser/worker; neutralising them keeps the production build warning-free.
 */
function potraceBrowserShim(): Plugin {
  return {
    name: "potrace-browser-shim",
    apply: "build",
    transform(code, id) {
      if (!id.includes("esm-potrace-wasm")) return null;
      return code
        .replace('require("node:fs")', "null")
        .replaceAll('"undefined"!=typeof module', "false")
        .replaceAll("module.exports", "({}).exports");
    },
  };
}

export default defineConfig({
  base: "/",
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), potraceBrowserShim()],
  worker: { format: "es", plugins: () => [potraceBrowserShim()] },
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 800 },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
  },
});
