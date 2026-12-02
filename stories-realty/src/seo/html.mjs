// Small, dependency-free HTML helpers for build.mjs: tokenizer, the data-pages filter, tile parser and the
// HTML-to-Markdown converter behind llms-full.txt. The markup is our own and well formed (the build lints it), so a
// tolerant tokenizer is enough.
export const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

export function parseAttrs(s) {
  const attrs = {};
  for (const m of s.matchAll(/([^\s=\/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return attrs;
}

// Tokens: { type: 'open'|'close'|'comment'|'text', tag, attrs, start, end, raw, selfClosed }.
export function tokenize(html) {
  const out = [];
  let last = 0;
  TAG.lastIndex = 0;
  let m;
  while ((m = TAG.exec(html))) {
    if (m.index > last) out.push({ type: 'text', start: last, end: m.index, raw: html.slice(last, m.index) });
    last = TAG.lastIndex;
    if (m[0].startsWith('<!--')) { out.push({ type: 'comment', start: m.index, end: last, raw: m[0] }); continue; }
    const tag = m[2].toLowerCase();
    const tok = { type: m[1] ? 'close' : 'open', tag, start: m.index, end: last, raw: m[0] };
    if (!m[1]) { tok.attrs = parseAttrs(m[3]); tok.selfClosed = /\/\s*$/.test(m[3]) || VOID.has(tag); }
    out.push(tok);
    if (!m[1] && RAW.has(tag) && !tok.selfClosed) {
      const close = new RegExp(`</${tag}\\s*>`, 'ig');
      close.lastIndex = last;
      const c = close.exec(html);
      const stop = c ? c.index : html.length;
      if (stop > last) out.push({ type: 'text', start: last, end: stop, raw: html.slice(last, stop), rawText: true });
      last = stop;
      TAG.lastIndex = stop;
    }
  }
  if (last < html.length) out.push({ type: 'text', start: last, end: html.length, raw: html.slice(last) });
  return out;
}

// Index of the token that closes the element opened at tokens[i] (or i for void elements).
export function elementEnd(tokens, i) {
  const open = tokens[i];
  if (open.selfClosed) return i;
  let depth = 0;
  for (let j = i; j < tokens.length; j++) {
    const t = tokens[j];
    if (t.tag !== open.tag) continue;
    if (t.type === 'open' && !t.selfClosed) depth++;
    else if (t.type === 'close' && --depth === 0) return j;
  }
  return tokens.length - 1;
}

const hasClass = (attrs, c) => (attrs.class || '').split(/\s+/).includes(c);
export { hasClass };

export const PAGE_KEYS = ['index', 'cases', 'gallery'];

// data-pages="index cases" keeps an element on those pages only: it is dropped everywhere else, and the attribute is
// stripped where it stays. Returns { html, problems }.
export function filterPages(html, pageKey) {
  const problems = [];
  const tokens = tokenize(html);
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'open' && t.attrs['data-pages'] !== undefined) {
      const listed = t.attrs['data-pages'].split(/\s+/).filter(Boolean);
      for (const p of listed) if (!PAGE_KEYS.includes(p)) problems.push(`data-pages="${t.attrs['data-pages']}" names unknown page "${p}"`);
      if (!listed.includes(pageKey)) { i = elementEnd(tokens, i); continue; }
      out += t.raw.replace(/\sdata-pages\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/, '');
      continue;
    }
    out += t.raw;
  }
  return { html: out, problems };
}

export const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
export const textOf = (html) => decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Every <article class="case" id="case-..."> on a page, in order, as plain data.
export function parseTiles(html) {
  const tokens = tokenize(html);
  const tiles = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== 'open' || t.tag !== 'article' || !hasClass(t.attrs, 'case') || !/^case-/.test(t.attrs.id || '')) continue;
    const end = elementEnd(tokens, i);
    const slice = html.slice(t.start, tokens[end].end);
    const pick = (re) => { const m = slice.match(re); return m ? m[1] : null; };
    const outcome = pick(/<p\b[^>]*class="[^"]*\bcase__outcome\b[^"]*"[^>]*>([\s\S]*?)<\/p>/);
    tiles.push({
      id: t.attrs.id,
      slug: t.attrs['data-slug'] || t.attrs.id.replace(/^case-/, ''),
      category: t.attrs['data-category'] || '',
      type: t.attrs['data-type'] || '',
      name: textOf(pick(/<h3\b[^>]*class="[^"]*\bcase__name\b[^"]*"[^>]*>([\s\S]*?)<\/h3>/) || ''),
      time: pick(/<time\b[^>]*datetime="([^"]+)"/),
      year: textOf(pick(/<time\b[^>]*>([\s\S]*?)<\/time>/) || ''),
      status: textOf(pick(/<p\b[^>]*class="[^"]*\bcase__status\b[^"]*"[^>]*>([\s\S]*?)<\/p>/) || ''),
      chip: textOf(pick(/<span\b[^>]*class="[^"]*\bchip\b[^"]*"[^>]*>([\s\S]*?)<\/span>/) || ''),
      outcome: outcome ? textOf(outcome) : '',
      facts: [...slice.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => textOf(m[1])),
      maquette: pick(/<img\b[^>]*class="[^"]*\bcase__maquette\b[^"]*"[^>]*\bsrc="([^"]+)"/) || pick(/<img\b[^>]*\bsrc="(assets\/figures\/[^"]+)"/),
    });
    i = end;
  }
  return tiles;
}

// The six (or n) FAQ question/answer pairs as visible text.
export function parseFaqs(html) {
  return [...html.matchAll(/class="faq__q-text">([\s\S]*?)<\/span>[\s\S]*?class="faq__answer-inner">\s*<p>([\s\S]*?)<\/p>/g)]
    .map((m) => [textOf(m[1]), textOf(m[2])]);
}

// ---- HTML to Markdown (llms-full.txt) ---------------------------------------------------------------------------
const BLOCK = new Set(['address', 'article', 'aside', 'blockquote', 'dd', 'details', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer',
  'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'section', 'summary', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul']);
const SKIP_TAGS = new Set(['svg', 'script', 'style', 'template', 'dialog', 'noscript', 'select', 'textarea', 'input', 'img', 'picture', 'canvas', 'video', 'audio', 'iframe', 'form']);
const SKIP_CLASS = ['marquee__toggle', 'cases__bar', 'cases__empty', 'skip-link', 'visually-hidden-skip'];

const skipElement = (a, tag) => SKIP_TAGS.has(tag) || a['aria-hidden'] === 'true' || a.hidden !== undefined || a['data-placeholder'] !== undefined
  || a['data-md-skip'] !== undefined || SKIP_CLASS.some((c) => hasClass(a, c)) || (tag === 'button' && a['data-testid'] !== 'md-keep');

// html: markup of one page body (main region). Returns Markdown. `shift` lowers heading levels (h1 becomes ##).
export function htmlToMarkdown(html, { shift = 1 } = {}) {
  const tokens = tokenize(html);
  const lines = [];
  let buf = '';
  const stack = []; // open block-level frames: { tag, attrs }
  let table = null;
  let row = null;
  let cell = null;
  const norm = (s) => decode(s).replace(/\s+/g, ' ').trim();
  const flush = () => {
    const text = norm(buf);
    buf = '';
    if (!text) return;
    if (cell) { cell.parts.push(text); return; }
    const top = [...stack].reverse().find((f) => /^(h[1-6]|li|summary|dt|dd)$/.test(f.tag));
    if (top && /^h[1-6]$/.test(top.tag)) lines.push('', `${'#'.repeat(Math.min(6, +top.tag[1] + shift))} ${text}`, '');
    else if (top && top.tag === 'summary') lines.push('', `${'#'.repeat(Math.min(6, 3 + shift))} ${text}`, '');
    else if (top && top.tag === 'li') lines.push(`- ${text}`);
    else lines.push('', text, '');
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'comment') continue;
    if (t.type === 'text') { if (!t.rawText) buf += t.raw.replace(/<[^>]*$/, ''); continue; }
    if (t.type === 'open') {
      const a = t.attrs;
      if (t.tag === 'article' && hasClass(a, 'case') && /^case-/.test(a.id || '')) {
        flush();
        const end = elementEnd(tokens, i);
        const [tile] = parseTiles(html.slice(t.start, tokens[end].end));
        if (tile) {
          const label = { signature: 'signature case', results: 'sales result', current: 'current mandate' }[tile.category] || tile.category;
          const meta = [tile.year || tile.time, label].filter(Boolean).join(', ');
          lines.push('', `${'#'.repeat(Math.min(6, 3 + shift))} ${tile.name}${meta ? ` (${meta})` : ''}`, '');
          if (tile.outcome) lines.push(tile.outcome, '');
          for (const f of tile.facts) lines.push(`- ${f}`);
          if (tile.facts.length) lines.push('');
        }
        i = end;
        continue;
      }
      if (skipElement(a, t.tag)) { flush(); i = elementEnd(tokens, i); continue; }
      if (t.tag === 'br') { buf += ' '; continue; }
      if (t.tag === 'table') { flush(); table = []; continue; }
      if (t.tag === 'tr' && table) { flush(); row = []; continue; }
      if ((t.tag === 'td' || t.tag === 'th') && row) { flush(); cell = { parts: [], th: t.tag === 'th' }; continue; }
      if (BLOCK.has(t.tag)) { flush(); if (!t.selfClosed) stack.push({ tag: t.tag, attrs: a }); }
      else if (t.tag === 'a' || t.tag === 'span' || t.tag === 'em' || t.tag === 'strong' || t.tag === 'time') buf += ' ';
      continue;
    }
    // close
    if ((t.tag === 'td' || t.tag === 'th') && cell) { flush(); const c = cell; cell = null; row.push(c.parts.join(' ').replace(/\|/g, '/')); continue; }
    if (t.tag === 'tr' && row) { flush(); if (row.length) table.push(row); row = null; continue; }
    if (t.tag === 'table' && table) {
      flush();
      if (table.length) {
        const w = Math.max(...table.map((r) => r.length));
        const pad = (r) => `| ${[...r, ...Array(w - r.length).fill('')].join(' | ')} |`;
        lines.push('', pad(table[0]), `| ${Array(w).fill('---').join(' | ')} |`, ...table.slice(1).map(pad), '');
      }
      table = null;
      continue;
    }
    if (BLOCK.has(t.tag)) {
      flush();
      for (let k = stack.length - 1; k >= 0; k--) if (stack[k].tag === t.tag) { stack.length = k; break; }
    } else buf += ' ';
  }
  flush();
  return lines.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
