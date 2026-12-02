#!/usr/bin/env node
// STORIES Realty: Lighthouse runner (docs/SEO-PLAN.md § 9.2, cases LH-01 to LH-06).
//
//   node tests/lighthouse.mjs                         # build, serve (Pages-like), run 3 pages x {mobile, desktop}, best of 2
//   node tests/lighthouse.mjs --no-build              # serve what is on disk
//   node tests/lighthouse.mjs --page=index            # comma list of index, cases, gallery
//   node tests/lighthouse.mjs --form=mobile           # mobile | desktop (comma list)
//   node tests/lighthouse.mjs --runs=3                # runs per page and form factor (the best performance score is kept)
//   node tests/lighthouse.mjs --only=LH-01,LH-05      # only these cases decide the exit code
//   node tests/lighthouse.mjs --out=/some/dir         # reports (JSON + HTML); default tests/out/lh
//   node tests/lighthouse.mjs --prefix=base           # report file prefix (default "run"); keeps before/after reports apart
//
// The server is Pages-like: gzip for text types and `Cache-Control: max-age=600`, which is what GitHub Pages sends.
// Lighthouse is found, in order, at $LIGHTHOUSE_BIN, node_modules/.bin/lighthouse above this file, $LIGHTHOUSE_DIR,
// the planner scratch install, the global npm root, then `npx lighthouse`. Chrome: $CHROME_PATH, else /opt/pw-browsers/chromium.
// FAIL below the floor (90 for the four categories), WARN below the target (95). Exit 1 on any FAIL.

import { spawn, spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARGS = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const list = (v, all) => (typeof v === 'string' ? v.split(',').map((s) => s.trim().replace(/\.html$/, '')).filter(Boolean) : all);
const PAGES = list(ARGS.page, ['index', 'cases', 'gallery']);
const FORMS = list(ARGS.form, ['mobile', 'desktop']);
const RUNS = Math.max(1, Number(ARGS.runs) || 2);
const ONLY = typeof ARGS.only === 'string' ? ARGS.only.split(',').map((s) => s.trim().toUpperCase()) : null;
const OUT = path.resolve(typeof ARGS.out === 'string' ? ARGS.out : path.join(ROOT, 'tests/out/lh'));
const PREFIX = typeof ARGS.prefix === 'string' ? ARGS.prefix : 'run';
const FLOOR = 90;
const TARGET = 95;

// ───────────────────────────── Pages-like static server ─────────────────────────────

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const COMPRESSIBLE = /^(text\/|application\/(json|xml|javascript)|image\/svg)/;
const gzCache = new Map();

function startServer() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    let file = path.normalize(path.join(ROOT, url));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = { 'content-type': type, 'cache-control': 'max-age=600', vary: 'Accept-Encoding' };
    let body = fs.readFileSync(file);
    if (COMPRESSIBLE.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      const key = `${file}:${body.length}:${fs.statSync(file).mtimeMs}`;
      if (!gzCache.has(key)) gzCache.set(key, zlib.gzipSync(body, { level: 9 }));
      body = gzCache.get(key);
      headers['content-encoding'] = 'gzip';
    }
    headers['content-length'] = body.length;
    res.writeHead(200, headers);
    res.end(body);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

// ───────────────────────────── Lighthouse lookup and run ─────────────────────────────

function findLighthouse() {
  const SCRATCH = '/tmp/claude-0/-home-user-equinox-erp/73f70644-23b2-562b-acce-3bf68999749f/scratchpad/lh';
  const cands = [];
  if (process.env.LIGHTHOUSE_BIN) cands.push(process.env.LIGHTHOUSE_BIN);
  for (let d = ROOT; ; d = path.dirname(d)) { cands.push(path.join(d, 'node_modules/.bin/lighthouse')); if (path.dirname(d) === d) break; }
  if (process.env.LIGHTHOUSE_DIR) cands.push(path.join(process.env.LIGHTHOUSE_DIR, 'node_modules/.bin/lighthouse'));
  cands.push(path.join(SCRATCH, 'node_modules/.bin/lighthouse'));
  try { cands.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), '.bin/lighthouse')); } catch { /* no npm */ }
  const hit = cands.find((c) => fs.existsSync(c));
  return hit ? [hit] : ['npx', '--yes', 'lighthouse'];
}

// Async on purpose: the static server runs in this process, so a blocking spawn would starve it.
function runLighthouse(bin, url, form, base) {
  const args = [...bin.slice(1), url, '--output=json', '--output=html', `--output-path=${base}`, '--quiet',
    '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox'];
  if (form === 'desktop') args.push('--preset=desktop');
  return new Promise((resolve, reject) => {
    const child = spawn(bin[0], args, { cwd: ROOT, env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || '/opt/pw-browsers/chromium' } });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 240_000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const jsonFile = `${base}.report.json`;
      if (!fs.existsSync(jsonFile)) return reject(new Error(`lighthouse produced no report for ${url} (${form}): exit ${code} ${err.slice(-400)}`));
      resolve(JSON.parse(fs.readFileSync(jsonFile, 'utf8')));
    });
  });
}

const pct = (r, cat) => Math.round((r.categories[cat]?.score ?? 0) * 100);
const val = (r, id) => r.audits[id]?.numericValue ?? NaN;

function lcpSelector(r) {
  const items = r.audits['lcp-breakdown-insight']?.details?.items || [];
  const node = items.find((i) => i && i.type === 'node');
  if (node) return node.selector || '';
  const el = r.audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node;
  return el ? el.selector || '' : '';
}

// ───────────────────────────── cases ─────────────────────────────

const CATS = [['LH-01', 'performance', 'Performance'], ['LH-02', 'accessibility', 'Accessibility'], ['LH-03', 'best-practices', 'Best Practices'], ['LH-04', 'seo', 'SEO']];
const NAMED = ['color-contrast', 'aria-prohibited-attr', 'label-content-name-mismatch', 'lcp-discovery-insight', 'font-display-insight'];

function evaluate(page, form, r) {
  const out = [];   // { id, level: 'PASS'|'WARN'|'FAIL', msg }
  const add = (id, level, msg) => out.push({ id, level, msg: `${page} ${form}: ${msg}` });
  for (const [id, cat, label] of CATS) {
    const s = pct(r, cat);
    add(id, s < FLOOR ? 'FAIL' : s < TARGET ? 'WARN' : 'PASS', `${label} ${s} (floor ${FLOOR}, target ${TARGET})`);
  }
  // LH-05 budgets
  const lcp = val(r, 'largest-contentful-paint') / 1000; const tbt = val(r, 'total-blocking-time');
  const cls = val(r, 'cumulative-layout-shift'); const fcp = val(r, 'first-contentful-paint') / 1000;
  const B = form === 'mobile' ? { lcp: 2.5, tbt: 200, cls: 0.05, fcp: 1.8 } : { lcp: 1.2, tbt: 100, cls: 0.05, fcp: null };
  const over = [];
  if (!(lcp <= B.lcp)) over.push(`LCP ${lcp.toFixed(2)} s > ${B.lcp} s`);
  if (!(tbt <= B.tbt)) over.push(`TBT ${Math.round(tbt)} ms > ${B.tbt} ms`);
  if (!(cls <= B.cls)) over.push(`CLS ${cls.toFixed(3)} > ${B.cls}`);
  if (B.fcp && !(fcp <= B.fcp)) over.push(`FCP ${fcp.toFixed(2)} s > ${B.fcp} s`);
  add('LH-05', over.length ? 'WARN' : 'PASS', over.length ? `budget exceeded: ${over.join('; ')}` : `LCP ${lcp.toFixed(2)} s, TBT ${Math.round(tbt)} ms, CLS ${cls.toFixed(3)}, FCP ${fcp.toFixed(2)} s within budget`);
  // LH-06 named audits (null = not applicable = pass) and the LCP element
  const bad = NAMED.filter((id) => { const a = r.audits[id]; return a && a.score !== null && a.score !== undefined && a.score < 1; });
  add('LH-06', bad.length ? 'FAIL' : 'PASS', bad.length ? `audits failing: ${bad.join(', ')}` : 'named audits pass');
  const sel = lcpSelector(r);
  if (page === 'index') {
    const ok = /\.hero__copy/.test(sel) && !/star|hero__bg/.test(sel);
    add('LH-06', ok ? 'PASS' : 'FAIL', `LCP element is in .hero__copy and never the star (${sel || 'none found'})`);
  } else {
    const ok = /#case-amberstone|article\.case:first|\.case(:nth-child\(1\)|:first-child)?\b.*maquette|case__maquette/.test(sel) || /amberstone/i.test(sel);
    add('LH-06', ok ? 'PASS' : 'WARN', `LCP element is the first tile's maquette (${sel || 'none found'})`);
  }
  return out;
}

// ───────────────────────────── main ─────────────────────────────

async function main() {
  if (!ARGS['no-build']) {
    const b = spawnSync(process.execPath, ['build.mjs'], { cwd: ROOT, encoding: 'utf8' });
    if (b.status !== 0) { console.error(b.stdout + b.stderr); console.error('build failed'); process.exit(1); }
  }
  fs.mkdirSync(OUT, { recursive: true });
  try { fs.writeFileSync(path.join(OUT, '.gitignore'), '*\n'); } catch { /* read-only is fine */ }
  const bin = findLighthouse();
  const { server, port } = await startServer();
  const results = [];
  try {
    for (const page of PAGES) {
      for (const form of FORMS) {
        const url = `http://127.0.0.1:${port}/${page === 'index' ? '' : `${page}.html`}`;
        let best = null;
        for (let n = 1; n <= RUNS; n++) {
          const r = await runLighthouse(bin, url, form, path.join(OUT, `${PREFIX}-${page}-${form}-r${n}`));
          const key = pct(r, 'performance') * 1e6 - val(r, 'largest-contentful-paint');
          if (!best || key > best.key) best = { key, r, n };
          process.stdout.write(`  ${page} ${form} run ${n}: perf ${pct(r, 'performance')}, LCP ${(val(r, 'largest-contentful-paint') / 1000).toFixed(2)} s, TBT ${Math.round(val(r, 'total-blocking-time'))} ms\n`);
        }
        fs.copyFileSync(path.join(OUT, `${PREFIX}-${page}-${form}-r${best.n}.report.json`), path.join(OUT, `${PREFIX}-${page}-${form}.report.json`));
        fs.copyFileSync(path.join(OUT, `${PREFIX}-${page}-${form}-r${best.n}.report.html`), path.join(OUT, `${PREFIX}-${page}-${form}.report.html`));
        results.push({ page, form, r: best.r });
      }
    }
  } finally { server.close(); }

  console.log('\npage     form     perf a11y bp   seo   LCP     TBT     CLS    FCP     SI');
  for (const { page, form, r } of results) {
    console.log(`${page.padEnd(8)} ${form.padEnd(8)} ${String(pct(r, 'performance')).padEnd(4)} ${String(pct(r, 'accessibility')).padEnd(4)} ${String(pct(r, 'best-practices')).padEnd(4)} ${String(pct(r, 'seo')).padEnd(5)} ${(val(r, 'largest-contentful-paint') / 1000).toFixed(2).padEnd(7)} ${String(Math.round(val(r, 'total-blocking-time'))).padEnd(7)} ${val(r, 'cumulative-layout-shift').toFixed(3).padEnd(6)} ${(val(r, 'first-contentful-paint') / 1000).toFixed(2).padEnd(7)} ${(val(r, 'speed-index') / 1000).toFixed(2)}`);
  }
  console.log('');
  let fails = 0; let warns = 0;
  for (const { page, form, r } of results) {
    for (const o of evaluate(page, form, r)) {
      if (ONLY && !ONLY.includes(o.id)) continue;
      if (o.level === 'FAIL') fails++;
      if (o.level === 'WARN') warns++;
      console.log(`${o.level.padEnd(4)} ${o.id}  ${o.msg}`);
    }
  }
  console.log(`\n${fails} FAIL, ${warns} WARN. Reports in ${path.relative(ROOT, OUT) || OUT}`);
  process.exit(fails ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
