#!/usr/bin/env node
// Figure build (V2-PLAN 6.1). Generates committed outputs; the site build never runs this.
//   node tools/figures/build.mjs [--only storeys|mandate|maquettes] [--audit] [--check] [--preview]
//     --audit    run kit/audit.mjs over the recorded shapes (prints "audit passed" or fails)
//     --check    write nothing; exit 1 when a committed output differs from what this build produces
//     --preview  also write tools/figures/out/<name>.html (kit page for scripts/lines.mjs and capture.mjs)
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k } from "./lib.mjs";
import { LIGHT, NAVY, standaloneCss } from "./palette.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
const CHECK = flag("--check");
const PREVIEW = flag("--preview");
const AUDIT = flag("--audit");

const outputs = [];                                   // { path, text }
const add = (path, text) => outputs.push({ path, text });
const sizeOf = (t) => `${(Buffer.byteLength(t) / 1024).toFixed(1)} KB`;

// Standalone SVG: styles embedded from palette.mjs, transparent ground, no plate.
function standalone(body, { width, height, label, set = LIGHT }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="iso-svg iso" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><style>${standaloneCss(set)}</style>${body}</svg>\n`;
}
// Preview page: the palette set and the kit rules on a plain ground (for scripts/lines.mjs and capture.mjs).
const previewPage = (title, svg, set = LIGHT, ground = "#f2f0ea", extra = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>*{box-sizing:border-box}body{margin:0;background:${ground};color:#888}.iso-page{width:min(760px,100% - 32px);margin:24px auto}${standaloneCss(set)}${extra}</style></head><body><main class="iso-page"><div class="iso">${svg}</div></main></body></html>`;

export const ctx = { add, standalone, previewPage, AUDIT, PREVIEW, ROOT, HERE, only, k, LIGHT, NAVY, sizeOf };

const wants = (name) => !only || only === name;
for (const name of ["storeys", "mandate", "maquettes"]) {
  if (wants(name) && existsSync(join(HERE, `${name}-out.mjs`))) await (await import(`./${name}-out.mjs`)).run(ctx);
}

let stale = 0;
for (const { path, text } of outputs) {
  const abs = join(ROOT, path);
  if (CHECK) {
    const now = existsSync(abs) ? readFileSync(abs, "utf8") : null;
    if (now !== text) { console.log(`stale: ${path}`); stale += 1; }
    continue;
  }
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  console.log(`wrote ${path} (${sizeOf(text)})`);
}
if (CHECK) {
  console.log(stale ? `figures: ${stale} stale` : "figures: up to date");
  process.exit(stale ? 1 : 0);
}
