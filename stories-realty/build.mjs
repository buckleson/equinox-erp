#!/usr/bin/env node
// Assembles index.html, cases.html, gallery.html, the per-page bundles (css/core.css + css/<page>.css, js/vendor-<kind>.js +
// js/<page>.js) and the machine-readable files (sitemap.xml, llms.txt, llms-full.txt) from src/, css/, js/ and assets/vendor/.
// No dependencies (Node 18+).
//   node build.mjs            build, then lint (exit 1 on any finding)
//   node build.mjs --check    build in memory, exit 1 if the files on disk are stale
//   node build.mjs --release  build, then exit 1 while any [data-placeholder] element remains (ADR-023)
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { filterPages, parseTiles, parseFaqs, tokenize, htmlToMarkdown, textOf, PAGE_KEYS } from './src/seo/html.mjs';
import { buildJsonLd, serializeJsonLd } from './src/seo/jsonld.mjs';
import { minifyCss, stripJsComments } from './src/seo/minify.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
// Pages (V3-PLAN § 4.2, SEO-PLAN § 4 and § 6): one shared template (src/page.template.html), one body include per page
// (src/partials/pages/<body>), a shared CSS core plus one page stylesheet, and a per-page vendor and app script.
const SITE_URL = 'https://buckleson.github.io/equinox-erp/';
// Last content change (YYYY-MM-DD). Feeds JSON-LD dateModified, the sitemap lastmod, llms-full.txt and the footer <time>.
// A constant, not the clock, so `--check` stays deterministic. Bump it with any content change.
const UPDATED = '2026-12-02';
const EXPECTED_FAQS = 6;
const PAGES = [
  {
    file: 'index.html', page: 'home', key: 'index', body: 'pages/index.html', path: '',
    title: 'STORIES Realty | Real Estate Sales & Marketing for Developers',
    description: 'STORIES Realty is a Bengaluru real estate professional services firm that runs sales and marketing mandates for developers, from pricing to collections.',
    ogDescription: "India's premium real estate professional services firm, built to drive exponential growth and fast revenues for developers.",
    css: 'css/home.css', vendor: 'js/vendor-home.js', app: 'js/home.js', preloadFonts: ['playfair-display-latin-500-normal', 'roboto-latin-400-normal'],
  },
  {
    file: 'cases.html', page: 'cases', key: 'cases', body: 'pages/cases.html', path: 'cases.html',
    title: 'Real Estate Sales Case Studies & Results | STORIES Realty',
    description: 'Sales results by STORIES Realty: ₹360 Cr sold in 5 months at Amberstone, 221 villas at Natura Atavi, 20% sold at launch at Makuta, plus 7 live mandates.',
    css: 'css/cases.css', vendor: 'js/vendor-cases.js', app: 'js/cases.js', preloadFonts: ['playfair-display-latin-500-normal'],
  },
  {
    file: 'gallery.html', page: 'gallery', key: 'gallery', body: 'pages/gallery.html', path: 'gallery.html',
    title: 'Project Gallery: 19 Projects as Maquettes | STORIES Realty',
    description: 'A visual portfolio of 19 STORIES Realty projects drawn as architect’s maquettes: villas, plots, senior living, branded residences and hospitality.',
    css: 'css/cases.css', vendor: 'js/vendor-cases.js', app: 'js/gallery.js', preloadFonts: ['playfair-display-latin-500-normal'],
  },
];
// Style bundles. core.css is shared by every page (it opens with the Hallmark stamp); home.css and cases.css hold the rest.
// The layer order is declared in tokens.css, so splitting files across sheets does not change the cascade.
const HOME_SECTIONS = ['hero', 'proof', 'about', 'mandate', 'services', 'model', 'cases', 'capital', 'nri', 'alliances', 'testimonials', 'why', 'team', 'faq', 'contact'];
const CSS_BUNDLES = {
  'css/core.css': ['css/tokens.css', 'css/base.css', 'css/layout.css', 'css/components.css', 'css/chrome.css', 'css/sections/footer.css', 'css/sections/fab.css', 'css/liquid.css', 'css/utilities.css'],
  'css/home.css': ['css/figure.css', ...HOME_SECTIONS.map((s) => `css/sections/${s}.css`)],
  'css/cases.css': ['css/sections/cases.css', 'css/sections/gallery.css'],
};
// Vendor bundles: concatenated unmodified, in the order of VENDOR_ORDER. Home needs no Flip (it has no filters); the case
// pages need no DrawSVG. Observer drives the viewer swipe on all three. SplitText joins a bundle only while a module on the
// page still reads it synchronously (a module that loads it on demand with motion.load('SplitText') does not count).
const VENDOR_ORDER = ['gsap', 'ScrollTrigger', 'SplitText', 'Flip', 'Observer', 'DrawSVGPlugin'];
const VENDOR_BASE = { 'js/vendor-home.js': ['gsap', 'ScrollTrigger', 'Observer', 'DrawSVGPlugin'], 'js/vendor-cases.js': ['gsap', 'ScrollTrigger', 'Flip', 'Observer'] };
const PHOTO_SLOTS = 'src/photo-slots.json';
const MAX_INCLUDE_DEPTH = 4;
// Outputs of earlier builds. They are removed (build) or reported stale (--check).
const OBSOLETE = ['css/site.css', 'js/site.js', 'js/vendor.js'];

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

const SITE = JSON.parse(readFileSync(join(ROOT, 'src/seo/site.json'), 'utf8'));
const FONT_DIR = 'assets/fonts';

// Page values go into the template's {{name}} slots. Plain values are attribute-escaped; the slots in RAW (markup built
// here) are emitted as they are. {{jsonld}} is filled after the page body is known (the JSON-LD reads the built markup).
function fillTemplate(def) {
  const values = { title: def.title, description: def.description, ogDescription: def.ogDescription || def.description,
    url: SITE_URL + def.path, canonical: SITE_URL + def.path, page: def.page, ogImageAlt: SITE.share.alt };
  const raw = {
    preloads: def.preloadFonts.map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${FONT_DIR}/${f}.woff2">`).join('\n'),
    css: ['css/core.css', def.css].map((h) => `<link rel="stylesheet" href="${h}">`).join('\n'),
    vendor: `<script defer src="${def.vendor}"></script>`,
    app: `<script type="module" src="${def.app}"></script>`,
    jsonld: '@@JSONLD@@',
  };
  return read('src/page.template.html')
    .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in raw ? raw[k] : k in values ? escapeAttr(values[k]) : m))
    .replace('<!-- @main -->', `<!-- @include ${def.body} -->`);
}

// Placeholder copy is never offered as a snippet: any element with data-placeholder also gets data-nosnippet (search and
// AI answer features then skip it). The testimonials section is the one case today.
function markNoSnippet(html) {
  let out = '';
  for (const t of tokenize(html)) {
    out += t.type === 'open' && t.attrs['data-placeholder'] !== undefined && t.attrs['data-nosnippet'] === undefined
      ? t.raw.replace(/\s*\/?>$/, (end) => ` data-nosnippet${end}`) : t.raw;
  }
  return out;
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
  const filtered = filterPages(html, def.key);
  filtered.problems.forEach((p) => fail(def.file, p));
  html = markNoSnippet(filtered.html);
  const photos = injectPhotos(html);
  html = photos.html;
  html = html.replace('<!-- @sprite -->', () => svg);
  html = crossLinks(html, def);
  const jsonld = buildJsonLd({ def, html, site: SITE, base: SITE_URL, updated: UPDATED, root: ROOT, pages: PAGES });
  html = html.replace('@@JSONLD@@', () => serializeJsonLd(jsonld));
  html = html.replace(/^<!doctype html>/i, '<!doctype html>\n<!-- GENERATED by build.mjs from src/. Do not edit. -->');
  return { html: html.replace(/\s*$/, '\n'), photos: photos.injected, jsonld };
}

// The Hallmark stamp (every line starting "/* Hallmark ·" at the top of css/tokens.css) must be the first lines of
// css/site.css, before any file banner (sloplint FAIL 20). The tokens file is then emitted without them.
const STAMP_LINE = /^\/\* Hallmark ·.*\*\/[ \t]*\n/;

// One stylesheet bundle: the files in order, stamp first, then comments and whitespace minified away (minifyCss is safe by
// construction: it never touches the space before ":" or around brackets and combinators).
function buildCss(name) {
  let stamp = '';
  const parts = CSS_BUNDLES[name].map((p) => {
    if (!existsSync(join(ROOT, p))) { fail(p, 'missing stylesheet'); return ''; }
    let src = read(p).trim() + '\n';
    if (p === 'css/tokens.css') {
      let m;
      while ((m = src.match(STAMP_LINE))) { stamp += m[0]; src = src.slice(m[0].length); }
      if (!stamp) fail(p, 'the Hallmark stamp is missing from the top of the file');
      src = src.replace(/^\s+/, '');
    }
    return src;
  });
  return `${stamp}${minifyCss(parts.join('\n'))}\n`;
}

// ---- JS ----

// Bundles js/main.js and the modules a page uses into one script (no import graph to fetch at runtime). A module is
// bundled only when its [data-module] is on the page (the build knows from the built HTML); the registry in main.js lists
// all modules, and the entries of absent ones are dropped. liquid.js stays a separate lazy file: main.js keeps its dynamic
// import('./core/liquid.js'), which resolves next to the bundle in js/.
const IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'([^']+)';[ \t]*$/gm;
const CORE_ALWAYS = ['dom', 'env', 'motion', 'ui'];
const CORE_OPTIONAL = ['figure']; // bundled only when a module on the page imports it
const ALLOWED_IMPORT = /^(?:\.\.?\/)(?:core\/)?(?:dom|env|motion|ui|figure)\.js$/;

function stripImports(path, src) {
  return src.replace(IMPORT, (line, names, from) => {
    if (!ALLOWED_IMPORT.test(from)) fail(path, `import from '${from}' is not bundleable`);
    if (/\bas\b/.test(names)) fail(path, 'import lists may not use "as"');
    return '';
  });
}

const moduleNames = (html) => new Set([...stripComments(html).matchAll(/\sdata-module="([\w-]+)"/g)].map((m) => m[1]));
const registryRe = /(\w+): \(\) => import\('\.\/((?:chrome|sections)\/\w+\.js)'\)/g;

// Modules for a page: registry entries whose name is on the page, in registry order.
function pageModules(html) {
  const on = moduleNames(html);
  const regs = [...read('js/main.js').matchAll(registryRe)].map(([, name, rel]) => ({ name, path: `js/${rel}` }));
  return { regs, used: regs.filter((r) => on.has(r.name)) };
}

function buildJs(html, app) {
  const { regs, used } = pageModules(html);
  if (!regs.length) fail('js/main.js', 'no registry entries found');
  const parts = [];
  const sources = new Map();
  for (const r of used) {
    if (!existsSync(join(ROOT, r.path))) { fail(r.path, 'registered module is missing'); continue; }
    sources.set(r.path, read(r.path));
  }
  const imported = (name) => [...sources.values()].some((src) => new RegExp(`from '\\.\\.?/(?:core/)?${name}\\.js'`).test(src));
  const core = [...CORE_ALWAYS, ...CORE_OPTIONAL.filter(imported)].map((n) => `js/core/${n}.js`);
  for (const p of core) {
    const src = stripImports(p, read(p))
      .replace(/^export default \w+;[ \t]*\n?/gm, '')
      .replace(/^export (?=const|function|let|class)/gm, '');
    parts.push(`// ---- ${p} ----\n${stripJsComments(src).trim()}\n`);
  }
  for (const [p, raw] of sources) {
    const name = used.find((r) => r.path === p).name;
    const src = stripImports(p, raw);
    const exports = src.match(/^export\b/gm) || [];
    if (exports.length !== 1 || !/^export default function init\b/m.test(src)) {
      fail(p, 'must have exactly one export: "export default function init"');
      continue;
    }
    const body = stripJsComments(src).replace(/^export default function init\b/m, 'function init').trim();
    parts.push(`// ---- ${p} ----\nconst __${name} = (() => {\n${body}\nreturn { default: init };\n})();\n`);
  }
  let entry = stripJsComments(stripImports('js/main.js', read('js/main.js')));
  for (const r of regs) {
    const entryRe = new RegExp(`${r.name}: \\(\\) => import\\('\\./${r.path.slice(3).replace('.', '\\.')}'\\)`);
    if (used.includes(r)) entry = entry.replace(entryRe, `${r.name}: () => Promise.resolve(__${r.name})`);
    else entry = entry.replace(new RegExp(`^[ \\t]*${entryRe.source},?[ \\t]*\\n`, 'm'), '').replace(entryRe, `${r.name}: () => Promise.reject(new Error('not bundled on this page'))`);
  }
  parts.push(`// ---- js/main.js ----\n${entry.trim()}\n`);
  const bundle = `// GENERATED by build.mjs (${app}) from js/main.js and the modules on that page. Do not edit.\n${parts.join('\n')}`;
  try { new Function(bundle); } catch (e) { fail(app, e.message); }
  return { code: bundle, modules: used.map((r) => r.name), sources };
}

// js/vendor-<kind>.js: GSAP core and the plugins the page needs, byte for byte, in load order.
function buildVendor(name, sources) {
  const want = new Set(VENDOR_BASE[name]);
  const splitSync = [...sources.values()].some((src) => !/load\(\s*['"]SplitText['"]/.test(src) && /\bSplitText\b/.test(src.replace(/^\s*\/\/.*$/gm, '')));
  if (splitSync) want.add('SplitText');
  return VENDOR_ORDER.filter((n) => want.has(n)).map((n) => {
    const p = `assets/vendor/${n}.min.js`;
    if (!existsSync(join(ROOT, p))) { fail(p, 'missing vendor file'); return ''; }
    return read(p).replace(/\s*$/, '\n');
  }).join('\n');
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

function lintCss(path, css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const fn = bare.match(/(?<![\w-])(oklch|oklab|color-mix|color|lab|lch)\(/);
  if (fn) fail(path, `${fn[1]}() is not allowed (html2canvas cannot parse it); use hex or rgba()`);
  if (/transition\s*:\s*all\b/.test(bare)) fail(path, '"transition: all" is not allowed');
  if (/url\(\s*["']?\/(?!\/)/.test(bare)) fail(path, 'root-relative url(/...); use a relative path');
}

// JPEG dimensions from the first SOFn marker.
function jpegSize(path) {
  const b = readFileSync(join(ROOT, path));
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

// SEO lints (SEO-PLAN § 10: title and description lengths, one canonical, JSON-LD parses, FAQ count).
function lintSeo(b, out) {
  const { def, html } = b;
  const file = def.file;
  const head = html.slice(0, html.indexOf('</head>'));
  const url = SITE_URL + def.path;
  const metaOf = (re) => [...head.matchAll(re)].map((m) => m[1]);
  if (def.title.length < 30 || def.title.length > 65) fail(file, `title is ${def.title.length} chars; keep it 30 to 65`);
  if (def.description.length < 120 || def.description.length > 160) fail(file, `meta description is ${def.description.length} chars; keep it 120 to 160`);
  if ((head.match(/<title>/g) || []).length !== 1) fail(file, 'expected exactly one <title>');
  if (/\sdata-draft\b/.test(head)) fail(file, 'data-draft in the head');
  const canon = metaOf(/<link rel="canonical" href="([^"]*)"/g);
  if (canon.length !== 1) fail(file, `expected exactly one canonical link, found ${canon.length}`);
  else if (canon[0] !== url) fail(file, `canonical is ${canon[0]}, expected ${url}`);
  if (!metaOf(/<meta property="og:url" content="([^"]*)"/g).includes(url)) fail(file, 'og:url must equal the canonical');
  for (const lang of ['en-IN', 'x-default']) {
    if (!metaOf(new RegExp(`<link rel="alternate" hreflang="${lang}" href="([^"]*)"`, 'g')).includes(url)) fail(file, `hreflang ${lang} link to the canonical is missing`);
  }
  const robots = metaOf(/<meta name="robots" content="([^"]*)"/g);
  if (robots.length !== 1 || !/\bindex\b/.test(robots[0]) || /noindex/.test(robots[0]) || !/max-image-preview:large/.test(robots[0])) fail(file, 'robots meta must be one tag with index, follow and max-image-preview:large, and never noindex');
  for (const k of ['og:site_name', 'og:locale', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt']) {
    if (!new RegExp(`<meta (?:property|name)="${k}" content="[^"]+"`).test(head)) fail(file, `<meta ${k}> is missing`);
  }
  // Bundles the page names must be built.
  for (const f of ['css/core.css', def.css, def.vendor, def.app]) if (!(f in out)) fail(file, `references ${f}, which the build does not produce`);

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (blocks.length !== 1) { fail(file, `expected exactly one JSON-LD script, found ${blocks.length}`); return; }
  let ld;
  try { ld = JSON.parse(blocks[0][1]); } catch (e) { fail(file, `JSON-LD does not parse: ${e.message}`); return; }
  const nodes = ld['@graph'] || [];
  const types = nodes.map((n) => n['@type']);
  const want = { home: ['ProfessionalService', 'Person', 'WebSite', 'WebPage', 'FAQPage'], cases: ['CollectionPage', 'BreadcrumbList', 'ItemList'], gallery: ['ImageGallery', 'BreadcrumbList'] }[def.page];
  for (const t of want) if (!types.includes(t)) fail(file, `JSON-LD @graph has no ${t}`);
  for (const bad of ['Review', 'AggregateRating', 'SearchAction', 'Testimonial']) if (blocks[0][1].includes(`"${bad}"`)) fail(file, `JSON-LD must not contain ${bad}`);
  for (const m of blocks[0][1].matchAll(/"@id":"([^"]+)"/g)) if (!m[1].startsWith(SITE_URL)) fail(file, `JSON-LD @id ${m[1]} is not under ${SITE_URL}`);
  const live = stripComments(html);
  const visibleFaqs = parseFaqs(live);
  if (def.page === 'home') {
    const faq = nodes.find((n) => n['@type'] === 'FAQPage');
    const names = (faq ? faq.mainEntity : []).map((q) => q.name);
    if (visibleFaqs.length !== EXPECTED_FAQS) fail(file, `${visibleFaqs.length} visible FAQs, expected ${EXPECTED_FAQS} (update EXPECTED_FAQS in build.mjs when a FAQ is added or removed)`);
    if (names.length !== visibleFaqs.length || names.some((n, i) => n !== visibleFaqs[i][0])) fail(file, 'FAQPage questions do not match the visible FAQs');
    const details = (live.match(/<details\b[^>]*class="[^"]*\bfaq__item\b/g) || []).length;
    if (details !== visibleFaqs.length) fail(file, `${details} .faq__item elements but ${visibleFaqs.length} readable FAQs`);
  } else if (def.page === 'cases') {
    const list = nodes.find((n) => n['@type'] === 'ItemList');
    const tiles = parseTiles(live);
    if (list && list.itemListElement.length !== tiles.length) fail(file, 'ItemList length differs from the case tiles on the page');
  }
  // Freshness: the footer <time> must equal UPDATED (SEO-18).
  const footer = (live.match(/<footer class="site-footer"[\s\S]*?<\/footer>/) || [''])[0];
  for (const m of footer.matchAll(/<time\b[^>]*datetime="([^"]+)"/g)) if (m[1] !== UPDATED) fail(file, `footer <time datetime="${m[1]}"> differs from UPDATED (${UPDATED})`);
}

// ---- sitemap, llms.txt, llms-full.txt --------------------------------------------------------------------------------

const xmlEscape = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function buildSitemap(built) {
  const img = (f) => `    <image:image><image:loc>${xmlEscape(SITE_URL + f)}</image:loc></image:image>\n`;
  const urls = built.map((b) => {
    let images = [];
    if (b.def.page === 'home') images = [SITE.share.file];
    if (b.def.page === 'gallery') images = [...new Set(parseTiles(stripComments(b.html)).map((t) => t.maquette).filter(Boolean).map((f) => f.replace('-dark', '')))];
    return `  <url>\n    <loc>${xmlEscape(SITE_URL + b.def.path)}</loc>\n    <lastmod>${UPDATED}</lastmod>\n${images.map(img).join('')}  </url>\n`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('')}</urlset>\n`;
}

function buildLlms() {
  const L = SITE.llms;
  const page = (key) => PAGES.find((p) => p.key === key);
  const url = (path) => SITE_URL + path;
  const lines = [
    `# ${SITE.name}`, '',
    `> ${L.summary}`, '',
    L.entity, '',
    'Key facts (all stated on the site):',
    ...L.facts.map((f) => `- ${f}`), '',
    'Contact:',
    `- Phone and WhatsApp: ${SITE.telephone} (tel:${SITE.telephoneUri}, ${SITE.whatsapp})`,
    `- Email: ${SITE.email}`,
    `- Head office: ${SITE.address.streetAddress}, ${SITE.address.addressLocality}, ${SITE.address.addressRegion} ${SITE.address.postalCode}, India`,
    `- ${L.response}`, '',
    '## Pages', '',
    ...['index', 'cases', 'gallery'].map((k) => `- [${L.pageNames[k]}](${url(page(k).path)}): ${L.pages[k]}`), '',
    '## Services', '',
    ...SITE.services.map((s) => `- [${s.llmsName || s.name}](${url('')}#${s.anchor}): ${s.llms}`), '',
    '## FAQ', '',
    `- [Questions developers ask](${url('')}#faq): ${L.faqLine}`, '',
    '## Optional', '',
    `- [Full site content as Markdown](${url('llms-full.txt')})`,
    `- [Sitemap](${url('sitemap.xml')})`,
  ];
  return `${lines.join('\n')}\n`;
}

// Visible text of every page's <main>, as Markdown, in page order. Left out: the sprite, aria-hidden decoration (marquee
// clones), the case viewer, [data-placeholder] copy (testimonials) and anything marked data-md-skip. Drafts are included.
function buildLlmsFull(built) {
  const out = [`# ${SITE.name}: full site content (updated ${UPDATED})`, '',
    `${SITE.llms.summary}`, ''];
  for (const b of built) {
    const live = stripComments(b.html);
    const main = (live.match(/<main\b[^>]*>([\s\S]*?)<\/main>/) || [])[1] || '';
    out.push('---', '', `## Page: ${SITE.llms.pageNames[b.def.key]}`, '', `Source: ${SITE_URL + b.def.path}`, '', htmlToMarkdown(main, { shift: 1 }), '');
  }
  const a = SITE.address;
  out.push('---', '', '## Contact', '',
    `- Phone and WhatsApp: ${SITE.telephone} (tel:${SITE.telephoneUri}, ${SITE.whatsapp})`,
    `- Email: ${SITE.email}`,
    `- Head office: ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, India`,
    ...SITE.offices.map((o) => `- ${o.name}: ${o.address.streetAddress}, ${o.address.addressLocality}`),
    `- Legal entity: ${SITE.legalName}`, '');
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

// ---- main -----------------------------------------------------------------

const check = process.argv.includes('--check');
const release = process.argv.includes('--release');
const svg = sprite();
const built = PAGES.map((def) => ({ def, ...buildHtml(def, svg) }));
const out = Object.fromEntries(built.map((b) => [b.def.file, b.html]));
for (const name of Object.keys(CSS_BUNDLES)) out[name] = buildCss(name);
const bundles = [];
for (const b of built) {
  const js = buildJs(b.html, b.def.app);
  out[b.def.app] = js.code;
  out[b.def.vendor] ??= buildVendor(b.def.vendor, js.sources);
  bundles.push({ page: b.def.file, modules: js.modules });
}
Object.assign(out, { 'sitemap.xml': buildSitemap(built), 'llms.txt': buildLlms(), 'llms-full.txt': buildLlmsFull(built) });
// Every page's ids, so a link such as index.html#contact can be checked from another page.
const pageIds = Object.fromEntries(built.map((b) => [b.def.file,
  new Set([...stripComments(b.html).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
for (const b of built) { lint(b.def.file, b.html, svg, pageIds); lintSeo(b, out); }
for (const name of Object.keys(CSS_BUNDLES)) lintCss(name, out[name]);
{
  const share = SITE.share.file;
  const size = existsSync(join(ROOT, share)) ? jpegSize(share) : null;
  if (!size || size.w !== SITE.share.width || size.h !== SITE.share.height) fail(share, `must be a ${SITE.share.width}x${SITE.share.height} JPEG`);
  const full = out['llms-full.txt'];
  if (/\[data-placeholder\]/.test(full) || /written for layout review/i.test(full)) fail('llms-full.txt', 'contains placeholder (testimonial) copy');
  for (const b of built) for (const [q] of parseFaqs(stripComments(b.html))) if (!full.includes(q)) fail('llms-full.txt', `is missing the FAQ "${q}"`);
  for (const k of ['sitemap.xml', 'llms.txt', 'llms-full.txt']) if (/\u2014|\u2013|\u2192/.test(out[k])) fail(k, 'contains an em dash, en dash or arrow');
}

// Placeholder content (ADR-023) and drafts awaiting client approval, counted on the live markup of every page.
const liveAll = built.map((b) => stripComments(b.html)).join('\n');
const placeholders = (liveAll.match(/\sdata-placeholder\b/g) || []).length;
const drafts = (liveAll.match(/\sdata-draft\b/g) || []).length;

if (check) {
  for (const [p, s] of Object.entries(out)) {
    if (!existsSync(join(ROOT, p)) || read(p) !== s) fail(p, 'is stale; run node build.mjs');
  }
  for (const p of OBSOLETE) if (existsSync(join(ROOT, p))) fail(p, 'is obsolete (replaced by the per-page bundles); run node build.mjs');
} else {
  for (const [p, s] of Object.entries(out)) writeFileSync(join(ROOT, p), s);
  for (const p of OBSOLETE) if (existsSync(join(ROOT, p))) unlinkSync(join(ROOT, p));
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`${check ? 'check' : 'build'} failed: ${problems.length} finding(s)`);
  process.exit(1);
}
const gz = (str) => gzipSync(str).length;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const row = (p) => `${p} ${out[p].length} B (${gz(out[p])} B gzip)`;
console.log(`${check ? 'check ok' : 'built'}: ${built.map((b) => `${b.def.file} ${(b.html.match(/<section\b/g) || []).length} sections (${gz(b.html)} B gzip)`).join(', ')}, lint ok`);
for (const b of built) {
  const files = ['css/core.css', b.def.css, b.def.vendor, b.def.app];
  console.log(`  ${b.def.file}: ${files.map((f) => `${f} ${kb(gz(out[f]))} gz`).join(', ')}; CSS ${kb(gz(out['css/core.css']) + gz(out[b.def.css]))}, JS ${kb(gz(out[b.def.vendor]) + gz(out[b.def.app]))} gzip`);
}
console.log(`  ${['sitemap.xml', 'llms.txt', 'llms-full.txt'].map(row).join(', ')}`);
const photos = [...new Set(built.flatMap((b) => b.photos))];
if (photos.length) console.log(`photos injected: ${photos.join(', ')}`);
if (drafts) console.log(`DRAFT: ${drafts} elements awaiting client approval (data-draft).`);
if (placeholders) console.log(`PLACEHOLDER: ${placeholders} elements (testimonials). Replace before launch.`);
if (release && placeholders) {
  console.error(`release blocked: ${placeholders} [data-placeholder] element(s) remain (ADR-023).`);
  process.exit(1);
}
