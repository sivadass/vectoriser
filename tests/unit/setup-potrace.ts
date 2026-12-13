// esm-potrace-wasm is an Emscripten bundle that probes for Node globals. Provide them so it runs under Vitest (Node).
import { createRequire } from "node:module";
const g = globalThis as Record<string, unknown>;
g.require = createRequire(import.meta.url);
g.__dirname = "";
