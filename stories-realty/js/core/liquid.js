// js/core/liquid.js  owner: Dev D
// Progressive enhancement (ADR-007): real refraction on the contact panel, desktop only, loaded lazily.
// Everything fails silently back to the CSS glass already on the panels. main.js calls the default export after window.load.
const MAX_PANELS = 1; // the hero is a flat navy band now: the contact card is the one panel
const SNAPSHOT_BUDGET = 1500; // ms for one panel's snapshot, then the effect is abandoned
const LAZY_GRACE = 2000; // ms a lazy panel waits for the visitor to come near before it mounts anyway
const GUARD_QUERIES = {
  width: '(min-width: 64rem)',
  pointer: '(hover: hover) and (pointer: fine)',
  motion: '(prefers-reduced-motion: no-preference)',
  transparency: '(prefers-reduced-transparency: reduce)',
};
const root = document.documentElement;
// html[data-liquid-state] is the contract (off, pending, on, failed). The event lets motion code react.
const setState = (state) => {
  root.dataset.liquidState = state;
  document.dispatchEvent(new CustomEvent('stories:liquid-state', { detail: state }));
};
const matches = (query) => window.matchMedia(query).matches;

// A throwaway canvas: tells us whether WebGL works and how large a texture may be (the snapshot is the whole page).
function probeWebGL(forced) {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return null;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
    // A software rasteriser (SwiftShader, llvmpipe) runs the 13 x 13 blur shader at seconds per draw and blocks the
    // main thread while it does; the CSS glass is the right answer there. ?liquid=on still forces it for testing.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || '') : '';
    if (!forced && /swiftshader|llvmpipe|softpipe|software/i.test(renderer)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { max };
  } catch (err) {
    return null;
  }
}

function deviceAllows(params) {
  if (params.get('liquid') === 'on') return true;
  if (!matches(GUARD_QUERIES.width) || !matches(GUARD_QUERIES.pointer) || !matches(GUARD_QUERIES.motion)) return false;
  if (matches(GUARD_QUERIES.transparency)) return false;
  if (navigator.connection?.saveData === true) return false;
  if (navigator.deviceMemory !== undefined && navigator.deviceMemory < 4) return false;
  return true;
}

function loadScript(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(path, import.meta.url).href;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`could not load ${path}`));
    document.head.appendChild(script);
  });
}

const idle = () => new Promise((resolve) => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(resolve, { timeout: 3000 });
  else setTimeout(resolve, 200);
});

// After the hero entrance (event, or 2.5 s) and font loading.
function whenSettled() {
  const hero = new Promise((resolve) => {
    if (root.dataset.hero === 'entered') { resolve(); return; }
    document.addEventListener('stories:hero-entered', resolve, { once: true });
    setTimeout(resolve, 2500);
  });
  const fonts = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  return Promise.all([hero, fonts]).then(idle);
}

// The library snapshots document.body as one texture and the full page is taller than a GPU texture may be.
// Each panel therefore gets its own snapshot of a band of the page around it (html2canvas crops with y/height),
// and the instance's getPosition is pointed at the panel's place inside that band. The panels are not fixed,
// so the background behind them never moves relative to them and one still snapshot stays correct while scrolling.
const BAND = 200;
let crop = null;

// html2canvas clones the whole document before it crops, which is what stalled the main thread for seconds.
// Anything that sits wholly outside the crop band, and the heavy decorative subtrees, never reach the clone.
const ALWAYS_SKIP = 'img[src$=".svg"], .iso-svg, .marquee__copy[aria-hidden], svg.sprite, .case__maquette, #dock, #more-sheet, dialog';
function outsideBand(el, band) {
  if (el.nodeType !== 1 || el === document.body || el === root) return false;
  try {
    if (el.matches(ALWAYS_SKIP)) return true;
    const r = el.getBoundingClientRect();
    // No box: hidden things (the icon sprite, display: none blocks) draw nothing; head and display: contents stay.
    if (!r.width && !r.height) return !el.closest('head') && getComputedStyle(el).display === 'none';
    const top = r.top + (window.pageYOffset || root.scrollTop || 0);
    return top + r.height < band.y || top > band.y + band.height || r.right < band.x || r.left > band.x + band.width;
  } catch (err) {
    return false;
  }
}

function wrapSnapshot() {
  if (window.html2canvas.__banded) return;
  const original = window.html2canvas;
  const banded = (element, options) => {
    if (!crop) return original(element, options);
    const own = options && options.ignoreElements;
    const band = crop;
    const ignoreElements = (el) => (own ? own(el) : false) || outsideBand(el, band);
    return original(element, { ...options, ...band, ignoreElements });
  };
  banded.__banded = true;
  window.html2canvas = banded;
}

// The vendor Container redraws on every scroll event. Coalesce those redraws to one per animation frame and skip
// them while the panel is far off screen. startRenderLoop runs synchronously from setupShader, so it is the one
// place to catch the listener; the vendor files stay untouched.
function gateRenders() {
  const proto = Container.prototype;
  if (proto.startRenderLoop.__gated) return;
  const original = proto.startRenderLoop;
  proto.startRenderLoop = function gated(...args) {
    const add = window.addEventListener;
    const self = this;
    window.addEventListener = function (type, fn, opts) {
      if (type !== 'scroll') return add.call(this, type, fn, opts);
      let queued = false;
      // The panels scroll with the page, so the picture behind them never moves relative to them: the shader input
      // (position plus scroll offset) is constant while scrolling. Redraw only when it really changes (a resize, a layout shift).
      let last = '';
      const signature = () => {
        const p = self.getPosition();
        return `${Math.round(p.x)}|${Math.round(p.y + (window.pageYOffset || root.scrollTop || 0))}|${self.canvas.width}x${self.canvas.height}`;
      };
      const coalesced = () => {
        if (queued || self.__liquidVisible === false) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          const now = signature();
          if (now === last) return;
          last = now;
          fn();
        });
      };
      return add.call(this, type, coalesced, opts);
    };
    try { return original.apply(this, args); } finally { window.addEventListener = add; }
  };
  proto.startRenderLoop.__gated = true;
}

// Far-away WebGL canvases stall the compositor, so layers more than half a viewport away leave the layer tree
// and are redrawn once when they come back.
let observer = null;
let viewObserver = null;
function watchVisibility(mounted) {
  if (!('IntersectionObserver' in window)) return;
  const byPanel = new Map(mounted.map((m) => [m.panel, m]));
  observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const m = byPanel.get(e.target);
      if (!m) return;
      m.layer.style.display = e.isIntersecting ? '' : 'none';
    });
  }, { rootMargin: '50% 0px' });
  viewObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const m = byPanel.get(e.target);
      if (!m) return;
      m.glass.__liquidVisible = e.isIntersecting;
      if (e.isIntersecting) m.glass.render?.();
    });
  });
  mounted.forEach((m) => { observer.observe(m.panel); viewObserver.observe(m.panel); });
}

function mount(panel) {
  const box = panel.getBoundingClientRect();
  const scrollY = () => window.pageYOffset || root.scrollTop || 0;
  const pageTop = box.top + scrollY();
  const pageHeight = Math.max(document.body.scrollHeight, root.scrollHeight);
  const y = Math.max(0, Math.floor(pageTop - BAND));
  const x = Math.max(0, Math.floor(box.left - BAND));
  const pageWidth = Math.max(document.body.scrollWidth, root.clientWidth);
  const width = Math.min(pageWidth, Math.ceil(box.right + BAND)) - x;
  crop = { x, width, y, height: Math.min(pageHeight, Math.ceil(pageTop + box.height + BAND)) - y };

  // Start a fresh capture for this panel (the previous one is already uploaded to its own texture).
  Container.pageSnapshot = null;
  Container.isCapturing = false;
  Container.waitingForSnapshot = [];

  const radius = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 28;
  // Container is a global lexical binding from container.js, not a window property.
  const glass = new Container({ type: 'rounded', borderRadius: radius, tintOpacity: 0.12 });
  glass.canvas.style.boxShadow = 'none'; // the panel already carries --shadow-glass
  const centerInBand = pageTop - y + box.height / 2;
  glass.getPosition = () => {
    const r = glass.canvas.getBoundingClientRect();
    return { x: r.left + r.width / 2 - x, y: centerInBand - scrollY() };
  };
  const layer = document.createElement('div');
  layer.className = 'liquid-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.appendChild(glass.element);
  panel.insertBefore(layer, panel.firstChild);
  return { panel, glass, layer };
}

// Container logs its own failures and never reports back, so poll its flags.
function untilReady(glass, limit = 20000) {
  return new Promise((resolve) => {
    const started = performance.now();
    const poll = () => {
      if (glass.webglInitialized) resolve(true);
      else if (!Container.isCapturing && !Container.pageSnapshot) resolve(false);
      else if (performance.now() - started > limit) resolve(false);
      else setTimeout(poll, 100);
    };
    poll();
  });
}

// Resolves once no scroll event has fired for 150 ms (never snapshot mid-scroll; the main thread is busy enough).
function calm() {
  return new Promise((resolve) => {
    let timer = 0;
    const done = () => { window.removeEventListener('scroll', bump); resolve(); };
    const bump = () => { clearTimeout(timer); timer = setTimeout(done, 150); };
    window.addEventListener('scroll', bump, { passive: true });
    bump();
  });
}

// Resolves when the panel is within one viewport of the screen, or after the grace period.
function nearViewport(panel, grace) {
  return new Promise((resolve) => {
    if (!('IntersectionObserver' in window)) { resolve(); return; }
    let io = null;
    const finish = () => { clearTimeout(timer); io?.disconnect(); resolve(); };
    const timer = setTimeout(finish, grace);
    io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) finish(); }, { rootMargin: '100% 0px' });
    io.observe(panel);
  });
}

export default async function init({ env } = {}) {
  setState('off');
  const params = env?.params || new URLSearchParams(location.search);
  if (params.get('liquid') === 'off') return;

  try {
    const panels = Array.from(document.querySelectorAll('[data-liquid]')).slice(0, MAX_PANELS);
    if (!panels.length || !deviceAllows(params)) return;
    const gl = probeWebGL(params.get('liquid') === 'on');
    if (!gl) return;

    setState('pending');
    await whenSettled();
    // Re-check: the visitor may have resized or changed a preference while we waited.
    if (!deviceAllows(params)) { setState('off'); return; }

    await loadScript('../../assets/vendor/html2canvas.min.js');
    await loadScript('../../assets/vendor/liquid-glass/container.js');
    await loadScript('../../assets/vendor/liquid-glass/button.js'); // only so the Button identifier exists; never instantiated
    if (typeof Container === 'undefined' || typeof html2canvas === 'undefined') { setState('failed'); return; }
    wrapSnapshot();
    gateRenders();
    await idle(); // let the parse of the vendor scripts settle before the first snapshot

    const mounted = [];
    const budget = SNAPSHOT_BUDGET;
    const [first, ...rest] = panels;
    // The first panel is mounted and timed: a snapshot that takes longer than the budget means the page is too
    // heavy for the effect on this device, so the CSS glass stays (state off). It mounts lazily, when the visitor
    // comes within a viewport of it (the contact card is far down the page), or after the grace period.
    await nearViewport(first, LAZY_GRACE);
    if (!deviceAllows(params)) { setState('off'); return; }
    await calm();
    const started = performance.now();
    const entry = mount(first);
    mounted.push(entry);
    const ready = await untilReady(entry.glass, budget);
    if (!ready || performance.now() - started > budget) { teardown(mounted); setState('off'); return; }
    entry.panel.classList.add('is-liquid');
    // The other panels mount lazily: when they come within a viewport of the screen, or after a short grace.
    for (const panel of rest) {
      await nearViewport(panel, LAZY_GRACE);
      if (!deviceAllows(params)) { teardown(mounted); setState('off'); return; }
      await calm();
      const t0 = performance.now();
      const next = mount(panel);
      mounted.push(next);
      if (!(await untilReady(next.glass, budget)) || performance.now() - t0 > budget) { teardown(mounted); setState('off'); return; }
      next.panel.classList.add('is-liquid');
    }
    setState('on');
    watchVisibility(mounted);

    // Teardown on resize below desktop or a changed preference. No re-init in the same page view.
    const stop = () => { if (!deviceAllows(params)) { teardown(mounted); setState('off'); } };
    Object.values(GUARD_QUERIES).forEach((q) => window.matchMedia(q).addEventListener('change', stop));
  } catch (err) {
    setState('failed');
  }
}

function teardown(mounted) {
  observer?.disconnect();
  viewObserver?.disconnect();
  observer = null;
  viewObserver = null;
  mounted.forEach(({ panel, glass, layer }) => {
    try { glass.gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (err) { /* nothing to release */ }
    panel.classList.remove('is-liquid');
    layer.remove();
  });
}
