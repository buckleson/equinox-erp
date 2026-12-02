#!/usr/bin/env node
// Assembles index.html, cases.html, gallery.html, css/site.css, js/site.js and js/vendor.js from src/, css/ and assets/vendor/.
// No dependencies (Node 18+).
//   node build.mjs            build, then lint (exit 1 on any finding)
//   node build.mjs --check    build in memory, exit 1 if the files on disk are stale
//   node build.mjs --release  build, then exit 1 while any [data-placeholder] element remains (ADR-023)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = dirname(fileURLToPath(import.meta.url));
// Pages (V3-PLAN § 4.2): one shared template (src/page.template.html), one body include per page
// (src/partials/pages/<body>), one shared CSS bundle and one shared JS bundle.
const SITE_URL = 'https://buckleson.github.io/equinox-erp/';
const PAGES = [
  {
    file: 'index.html', page: 'home', body: 'pages/index.html', path: '',
    title: 'STORIES Realty: Transforming projects into legacy',
    description: "STORIES Realty is India's premium real estate professional services firm: sales leadership, lead generation, brand GTMs, channel partners, NRI sales, hospitality brand alliances, funding and CRM for developers.",
    ogDescription: "India's premium real estate professional services firm, built to drive exponential growth and fast revenues for developers.",
  },
  {
    file: 'cases.html', page: 'cases', body: 'pages/cases.html', path: 'cases.html',
    title: 'Case studies and mandates: STORIES Realty',
    description: "Current mandates, signature cases and sales results from STORIES Realty, India's premium real estate professional services firm for developers.",
  },
  {
    file: 'gallery.html', page: 'gallery', body: 'pages/gallery.html', path: 'gallery.html',
    title: 'Project gallery: STORIES Realty',
    description: 'Every STORIES Realty project as a designed tile: villas, plotted developments, senior living, branded residences and hospitality.',
  },
];
// Style bundle order: tokens, base, layout, components, figure, chrome, then one file per section, liquid, utilities.
const SECTION_CSS = ['hero', 'proof', 'about', 'mandate', 'services', 'model', 'cases', 'gallery', 'capital', 'nri',
  'alliances', 'testimonials', 'why', 'team', 'faq', 'contact', 'footer', 'fab'];
const CSS_FILES = ['css/tokens.css', 'css/base.css', 'css/layout.css', 'css/components.css', 'css/figure.css',
  'css/chrome.css', ...SECTION_CSS.map((s) => `css/sections/${s}.css`), 'css/liquid.css', 'css/utilities.css'];
// Vendor bundle: concatenated unmodified, in this order, into js/vendor.js (one deferred request).
const VENDOR_FILES = ['gsap', 'ScrollTrigger', 'SplitText', 'Flip', 'Observer', 'DrawSVGPlugin'].map((n) => `assets/vendor/${n}.min.js`);
const PHOTO_SLOTS = 'src/photo-slots.json';
const MAX_INCLUDE_DEPTH = 4;

const problems = [];
const fail = (where, why) => problems.push(`${where}: ${why}`);
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const stripComments = (s) => s.replace(/<!--[\s\S]*?-->/g, '');

// ---- assemble -------------------------------------------------------------

function include(html, depth = 0) {
  return html.replace(/<!--\s*@include\s+(\S+)\s*-->/g, (_, name) => {
    const path = `src/partials/${name}`;
    if (depth >= MAX_INCLUDE_DEPTH) { fail(path, `includes nest deeper than ${MAX_INCLUDE_DEPTH}`); return ''; }
    if (!existsSync(join(ROOT, path))) { fail(path, 'missing include'); return ''; }
    return include(read(path).trim(), depth + 1);
  });
}

function sprite() {
  const path = 'assets/icons/sprite.svg';
  if (!existsSync(join(ROOT, path))) { fail(path, 'missing sprite'); return ''; }
  return read(path)
    .replace(/<\?xml[\s\S]*?\?>/, '').replace(/<!--[\s\S]*?-->/g, '').trim()
    .replace(/<svg\b[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="display:none">');
}

const escapeAttr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// <!-- @photo <slot> --> becomes an <img> only when the slot's file exists (ADR-020); otherwise nothing is emitted.
// A photo also marks its host: the nearest opening tag before the marker that carries data-slot-host gets
// data-has-photo. Returns the html and the slots that were injected.
function injectPhotos(html) {
  const slots = existsSync(join(ROOT, PHOTO_SLOTS)) ? JSON.parse(read(PHOTO_SLOTS)) : {};
  const injected = [];
  const marker = /<!--\s*@photo\s+(\S+)\s*-->/g;
  let out = '';
  let last = 0;
  for (const m of html.matchAll(marker)) {
    const slot = slots[m[1]];
    out += html.slice(last, m.index);
    last = m.index + m[0].length;
    if (!slot) { fail('src/partials', `<!-- @photo ${m[1]} --> has no entry in ${PHOTO_SLOTS}`); continue; }
    if (!existsSync(join(ROOT, slot.file))) continue;
    const host = [...out.matchAll(/<[a-z][^<>]*\sdata-slot-host\b[^<>]*>/gi)].pop();
    if (host && !/\sdata-has-photo\b/.test(host[0])) {
      out = out.slice(0, host.index) + host[0].replace(/>$/, ' data-has-photo>') + out.slice(host.index + host[0].length);
    } else if (!host) fail('src/partials', `<!-- @photo ${m[1]} --> is not inside an element with data-slot-host`);
    const attrs = [slot.class && `class="${escapeAttr(slot.class)}"`, `src="${escapeAttr(slot.file)}"`, `width="${slot.width}"`,
      `height="${slot.height}"`, `alt="${escapeAttr(slot.alt)}"`, slot.sizes && `sizes="${escapeAttr(slot.sizes)}"`,
      'loading="lazy"', 'decoding="async"', `data-photo="${m[1]}"`].filter(Boolean).join(' ');
    out += `<img ${attrs}>`;
    injected.push(m[1]);
  }
  return { html: out + html.slice(last), injected };
}

// Page values go into the template's {{name}} slots, attribute-escaped.
function fillTemplate(def) {
  const values = { title: def.title, description: def.description, ogDescription: def.ogDescription || def.description,
    url: SITE_URL + def.path, page: def.page };
  return read('src/page.template.html')
    .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in values ? escapeAttr(values[k]) : m))
    .replace('<!-- @main -->', `<!-- @include ${def.body} -->`);
}

// On pages other than home, a #id that is not on the page points at the home page (shared chrome and footer partials
// need no per-page copies); a link to the page itself gets aria-current="page".
function crossLinks(html, def) {
  if (def.page !== 'home') {
    const here = new Set([...stripComments(html).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    html = html.replace(/(<a\b[^>]*?\shref=")#([^"]+)"/g, (m, pre, id) => (here.has(id) ? m : `${pre}index.html#${id}"`));
  }
  return html.replace(/<a\b[^>]*>/g, (tag) => (new RegExp(`\\shref="${def.file.replace('.', '\\.')}"`).test(tag) && !/\saria-current=/.test(tag)
    ? tag.replace(/>$/, ' aria-current="page">') : tag));
}

function buildHtml(def, svg) {
  let html = include(fillTemplate(def));
  const photos = injectPhotos(html);
  html = photos.html;
  html = html.replace('<!-- @sprite -->', () => svg);
  html = crossLinks(html, def);
  html = html.replace(/^<!doctype html>/i, '<!doctype html>\n<!-- GENERATED by build.mjs from src/. Do not edit. -->');
  return { html: html.replace(/\s*$/, '\n'), photos: photos.injected };
}

// The Hallmark stamp (every line starting "/* Hallmark ·" at the top of css/tokens.css) must be the first lines of
// css/site.css, before any file banner (sloplint FAIL 20). The tokens file is then emitted without them.
const STAMP_LINE = /^\/\* Hallmark ·.*\*\/[ \t]*\n/;

function buildCss() {
  let stamp = '';
  const parts = CSS_FILES.map((p) => {
    if (!existsSync(join(ROOT, p))) { fail(p, 'missing stylesheet'); return ''; }
    let src = read(p).trim() + '\n';
    if (p === 'css/tokens.css') {
      let m;
      while ((m = src.match(STAMP_LINE))) { stamp += m[0]; src = src.slice(m[0].length); }
      if (!stamp) fail(p, 'the Hallmark stamp is missing from the top of the file');
      src = src.replace(/^\s+/, '');
    }
    return `/* ---- ${p} ---- */\n${src}`;
  });
  return `${stamp}\n${parts.join('\n')}`;
}

// js/vendor.js: the GSAP core and five plugins, byte for byte, in load order.
function buildVendor() {
  return VENDOR_FILES.map((p) => {
    if (!existsSync(join(ROOT, p))) { fail(p, 'missing vendor file'); return ''; }
    return read(p).replace(/\s*$/, '\n');
  }).join('\n');
}

// Bundles js/main.js and the modules it registers into one script (no import graph to fetch at runtime).
// liquid.js stays a separate lazy file: main.js keeps its dynamic import('./core/liquid.js').
const IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'([^']+)';[ \t]*$/gm;
const CORE_FILES = ['js/core/dom.js', 'js/core/env.js', 'js/core/motion.js', 'js/core/ui.js', 'js/core/figure.js'];
const ALLOWED_IMPORT = /^(?:\.\.?\/)(?:core\/)?(?:dom|env|motion|ui|figure)\.js$/;

function stripImports(path, src) {
  return src.replace(IMPORT, (line, names, from) => {
    if (!ALLOWED_IMPORT.test(from)) fail(path, `import from '${from}' is not bundleable`);
    if (/\bas\b/.test(names)) fail(path, 'import lists may not use "as"');
    return '';
  });
}

// Whole-line // comments only (banners "// ---- file ----" are added after and kept); trailing comments are left alone
// so strings and regex literals are never touched.
function stripLineComments(src) {
  return src.replace(/^[ \t]*\/\/(?! ----).*\n?/gm, '');
}

function buildJs() {
  const parts = [];
  for (const p of CORE_FILES) {
    const src = stripImports(p, read(p))
      .replace(/^export default \w+;[ \t]*\n?/gm, '')
      .replace(/^export (?=const|function|let|class)/gm, '');
    parts.push(`// ---- ${p} ----\n${stripLineComments(src).trim()}\n`);
  }
  const main = read('js/main.js');
  const regRe = /(\w+): \(\) => import\('\.\/((?:chrome|sections)\/\w+\.js)'\)/g;
  const regs = [...main.matchAll(regRe)];
  if (!regs.length) fail('js/main.js', 'no registry entries found');
  for (const [, name, rel] of regs) {
    const p = `js/${rel}`;
    if (!existsSync(join(ROOT, p))) { fail(p, 'registered module is missing'); continue; }
    const src = stripImports(p, read(p));
    const exports = src.match(/^export\b/gm) || [];
    if (exports.length !== 1 || !/^export default function init\b/m.test(src)) {
      fail(p, 'must have exactly one export: "export default function init"');
      continue;
    }
    const body = stripLineComments(src).replace(/^export default function init\b/m, 'function init').trim();
    parts.push(`// ---- ${p} ----\nconst __${name} = (() => {\n${body}\nreturn { default: init };\n})();\n`);
  }
  const entry = stripLineComments(stripImports('js/main.js', main)).replace(regRe, (m, name) => `${name}: () => Promise.resolve(__${name})`);
  parts.push(`// ---- js/main.js ----\n${entry.trim()}\n`);
  const bundle = `// GENERATED by build.mjs from js/main.js and the modules it registers. Do not edit.\n${parts.join('\n')}`;
  try { new Function(bundle); } catch (e) { fail('js/site.js', e.message); }
  return bundle;
}

// ---- lint -----------------------------------------------------------------

function lint(file, html, svg, pageIds) {
  const symbols = new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const live = stripComments(html).replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '');
  const body = live.replace(svg, '');
  if (/<!--\s*@(include|sprite|photo|main)/.test(html)) fail(file, 'unresolved @include, @sprite, @photo or @main marker');
  if (/\{\{/.test(html)) fail(file, 'unresolved {{ }} template slot');

  for (const m of body.matchAll(/<use\b[^>]*\bhref="#([^"]*)"/g)) {
    if (!symbols.has(m[1])) fail(file, `<use href="#${m[1]}"> has no symbol in assets/icons/sprite.svg`);
  }
  const seen = new Set();
  const ids = new Set(symbols);
  for (const m of live.matchAll(/\sid="([^"]+)"/g)) {
    if (seen.has(m[1])) fail(file, `duplicate id "${m[1]}"`);
    seen.add(m[1]); ids.add(m[1]);
  }
  for (const m of body.matchAll(/\shref="#([^"]*)"/g)) {
    if (m[1] === '') fail(file, 'bare href="#"');
    else if (!ids.has(m[1])) fail(file, `href="#${m[1]}" has no element with that id`);
  }
  for (const m of body.matchAll(/\shref="([\w-]+\.html)(?:#([^"]*))?"/g)) {
    const target = pageIds[m[1]];
    if (!target) fail(file, `href="${m[1]}" names no built page`);
    else if (m[2] && !target.has(m[2])) fail(file, `href="${m[1]}#${m[2]}" has no element with that id on ${m[1]}`);
  }
  if (/\b(?:src|href)="\/(?!\/)/.test(body)) fail(file, 'root-relative URL (src="/ or href="/); use relative paths');

  const text = body.replace(/<[^>]*>/g, ' ');
  if (/—/.test(live)) fail(file, 'em dash (U+2014) in visible text');
  if (/–/.test(live)) fail(file, 'en dash (U+2013) in visible text');
  if (/→/.test(live)) fail(file, 'arrow glyph (U+2192) in visible text');
  const ph = text.match(/\[[A-Z][^\]\n]{2,40}\]/);
  if (ph) fail(file, `bracket placeholder ${ph[0]}`);
  const h1 = (body.match(/<h1\b/g) || []).length;
  if (h1 !== 1) fail(file, `expected exactly one <h1>, found ${h1}`);
}

function lintCss(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const fn = bare.match(/(?<![\w-])(oklch|oklab|color-mix|color|lab|lch)\(/);
  if (fn) fail('css/site.css', `${fn[1]}() is not allowed (html2canvas cannot parse it); use hex or rgba()`);
  if (/transition\s*:\s*all\b/.test(bare)) fail('css/site.css', '"transition: all" is not allowed');
  if (/url\(\s*["']?\/(?!\/)/.test(bare)) fail('css/site.css', 'root-relative url(/...); use a relative path');
}

// ---- main -----------------------------------------------------------------

const check = process.argv.includes('--check');
const release = process.argv.includes('--release');
const svg = sprite();
const built = PAGES.map((def) => ({ def, ...buildHtml(def, svg) }));
const out = Object.fromEntries(built.map((b) => [b.def.file, b.html]));
Object.assign(out, { 'css/site.css': buildCss(), 'js/site.js': buildJs(), 'js/vendor.js': buildVendor() });
// Every page's ids, so a link such as index.html#contact can be checked from another page.
const pageIds = Object.fromEntries(built.map((b) => [b.def.file,
  new Set([...stripComments(b.html).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
for (const b of built) lint(b.def.file, b.html, svg, pageIds);
lintCss(out['css/site.css']);

// Placeholder content (ADR-023) and drafts awaiting client approval, counted on the live markup of every page.
const liveAll = built.map((b) => stripComments(b.html)).join('\n');
const placeholders = (liveAll.match(/\sdata-placeholder\b/g) || []).length;
const drafts = (liveAll.match(/\sdata-draft\b/g) || []).length;

if (check) {
  for (const [p, s] of Object.entries(out)) {
    if (!existsSync(join(ROOT, p)) || read(p) !== s) fail(p, 'is stale; run node build.mjs');
  }
} else {
  for (const [p, s] of Object.entries(out)) writeFileSync(join(ROOT, p), s);
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`${check ? 'check' : 'build'} failed: ${problems.length} finding(s)`);
  process.exit(1);
}
const gz = (str) => gzipSync(str).length;
const perPage = built.map((b) => `${b.def.file} ${(b.html.match(/<section\b/g) || []).length} sections (${gz(b.html)} B gzip)`).join(', ');
console.log(`${check ? 'check ok' : 'built'}: ${perPage}, css/site.css ${out['css/site.css'].length} B (${gz(out['css/site.css'])} B gzip), js/site.js ${out['js/site.js'].length} B (${gz(out['js/site.js'])} B gzip), js/vendor.js ${out['js/vendor.js'].length} B (${gz(out['js/vendor.js'])} B gzip), lint ok`);
const photos = [...new Set(built.flatMap((b) => b.photos))];
if (photos.length) console.log(`photos injected: ${photos.join(', ')}`);
if (drafts) console.log(`DRAFT: ${drafts} elements awaiting client approval (data-draft).`);
if (placeholders) console.log(`PLACEHOLDER: ${placeholders} elements (testimonials). Replace before launch.`);
if (release && placeholders) {
  console.error(`release blocked: ${placeholders} [data-placeholder] element(s) remain (ADR-023).`);
  process.exit(1);
}
