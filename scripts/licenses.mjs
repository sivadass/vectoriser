// Generates src/generated/licenses.json from the production dependency tree (run before dev/build).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const seen = new Map();

function read(name, from) {
  let dir = from;
  while (true) {
    const p = join(dir, "node_modules", name, "package.json");
    if (existsSync(p)) return { json: JSON.parse(readFileSync(p, "utf8")), dir: join(dir, "node_modules", name) };
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function walk(name, from) {
  const found = read(name, from);
  if (!found || seen.has(`${name}@${found.json.version}`)) return;
  const { json, dir } = found;
  const license = typeof json.license === "string" ? json.license : json.license?.type ?? (json.licenses?.map((l) => l.type).join(" OR ") ?? "UNKNOWN");
  seen.set(`${name}@${json.version}`, { name, version: json.version, license, homepage: json.homepage });
  for (const dep of Object.keys(json.dependencies ?? {})) walk(dep, dir);
}

for (const dep of Object.keys(pkg.dependencies ?? {})) walk(dep, root);
const out = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
mkdirSync(join(root, "src/generated"), { recursive: true });
writeFileSync(join(root, "src/generated/licenses.json"), JSON.stringify(out, null, 1));
process.stdout.write(`licenses: ${out.length} packages\n`);
