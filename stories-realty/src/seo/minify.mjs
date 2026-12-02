// Safe, dependency-free minifiers for the generated bundles (docs/SEO-PLAN.md § 6.3, 6.4).

// CSS: strips comments, collapses whitespace outside strings and url(), and drops the space around { } ; , and after ':'.
// It never touches the space before ':' or around ( ) > + ~ (those can change what a selector or value means).
export function minifyCss(src) {
  let out = '';
  const n = src.length;
  let i = 0;
  let pendingSpace = false;
  const emit = (s) => { if (pendingSpace) { const prev = out[out.length - 1]; if (prev && !'{};,:('.includes(prev) && !'{};,)'.includes(s[0])) out += ' '; pendingSpace = false; } out += s; };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; pendingSpace = true; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      emit(src.slice(i, j + 1)); i = j + 1; continue;
    }
    if (c === 'u' && src.startsWith('url(', i) && !/[\w-]/.test(src[i - 1] || '')) {
      let j = i + 4;
      while (/\s/.test(src[j])) j++;
      if (src[j] === '"' || src[j] === "'") { emit('url('); i = j; continue; }
      const e = src.indexOf(')', j);
      emit(`url(${src.slice(j, e).trim()})`); i = e + 1; continue;
    }
    if (/\s/.test(c)) { pendingSpace = true; i++; continue; }
    if (c === '!' ) { pendingSpace = false; emit('!'); i++; continue; }
    emit(c); i++;
  }
  return out.replace(/;}/g, '}');
}

// JS: removes whole-line // comments (banners "// ---- file ----" are kept) and whole-line /* ... */ blocks. Trailing
// comments, strings and regex literals are never touched.
export function stripJsComments(src) {
  return src
    .replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*\n?/gm, '')
    .replace(/^[ \t]*\/\/(?! ----).*\n?/gm, '');
}
