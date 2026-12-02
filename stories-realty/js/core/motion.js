// GSAP wiring, the automatic behaviours (heading reveal, counters) and the scroll primitives
// rise, unmask, parallax and draw (V2-PLAN § 4.2). See docs/HANDOFF.md § 5.5 and the v2 delta.
import { qsa } from './dom.js';
import { env } from './env.js';

const NO_PREF = '(prefers-reduced-motion: no-preference)';
const nf = new Intl.NumberFormat('en-IN');
const ONDEMAND = { SplitText: 'assets/vendor/SplitText.min.js' };   // relative to the page, like every other asset

export function initMotion() {
  const { gsap, ScrollTrigger, SplitText, Flip, Observer, DrawSVGPlugin } = window;
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const enabled = Boolean(gsap) && !reduced;
  let mm;
  const api = {};
  let refreshTimer = 0;
  let refreshIdle = 0;

  // ScrollTrigger's no-op rAF loop (_rafBugFix) wakes the main thread every vsync (~100 ms/s at 4x CPU): park it while still (V4-PERF-02/-03).
  if (ScrollTrigger) {
    const raf = requestAnimationFrame; let last = 0; let parked;
    window.requestAnimationFrame = (f) => (f.name === '_rafBugFix' && performance.now() - last > 1500 ? (parked = f, 0) : raf(f));
    ['scroll', 'touchstart', 'wheel'].map((e) => addEventListener(e, () => { last = performance.now(); if (parked) raf(parked); parked = 0; }));
  }
  if (gsap) gsap.registerPlugin(...[ScrollTrigger, SplitText, Flip, Observer, DrawSVGPlugin].filter(Boolean));
  // No re-layout when a phone's address bar moves; no automatic refresh on resize/orientation storms (we refresh once, debounced).
  if (ScrollTrigger) ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: 'visibilitychange,DOMContentLoaded' });
  if (enabled) root.classList.add('motion-ok');

  // Plugins that are not in the page's vendor bundle load on demand (SplitText: 3.7 KB gz, off the critical path).
  // load('SplitText') resolves with the plugin (also stored on this object), or null when it cannot load; never rejects.
  const loading = {};
  function load(name) {
    if (api[name]) return Promise.resolve(api[name]);
    if (!gsap || reduced || !ONDEMAND[name]) return Promise.resolve(null);
    loading[name] ??= new Promise((resolve) => {
      const done = () => {
        const plugin = window[name];
        if (plugin) { gsap.registerPlugin(plugin); api[name] = plugin; }
        resolve(plugin || null);
      };
      if (window[name]) return done();
      const el = document.createElement('script');
      el.src = ONDEMAND[name];
      el.async = true;
      el.onload = done;
      el.onerror = () => resolve(null);
      document.head.appendChild(el);
    });
    return loading[name];
  }

  // Runs setup under gsap.matchMedia so reduced motion and breakpoint changes revert it. No-op without GSAP.
  // query: a media-query string, or a tier name ('desk', 'wide', 'mob') resolved through env.mq.
  function media(query, setup) {
    if (typeof query === 'function') { setup = query; query = ''; }
    if (!gsap) return;
    if (query && env.mq[query]) query = env.mq[query];
    mm = mm || gsap.matchMedia();
    mm.add(query ? `${query} and ${NO_PREF}` : NO_PREF, setup);
  }

  function inView(el, cb, { once = true, rootMargin = '0px 0px -15% 0px' } = {}) {
    if (!('IntersectionObserver' in window)) { cb(el); return () => {}; }
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        cb(entry.target);
        if (once) io.disconnect();
      }
    }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }

  // data-count animates 0 to value; data-prefix and data-suffix wrap it. Final text is written at the end,
  // or at once without motion.
  function countUp(el, { duration } = {}) {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target)) return;
    const final = `${el.dataset.prefix || ''}${nf.format(target)}${el.dataset.suffix || ''}`;
    if (!enabled) { el.textContent = final; return; }
    const width = el.getBoundingClientRect().width; // hold the width so the count causes no layout shift
    el.style.minWidth = `${width}px`;
    const state = { v: 0 };
    gsap.to(state, {
      v: target,
      duration: duration ?? (String(Math.round(target)).length <= 4 ? 1 : 1.2),
      ease: 'power2.out',
      onUpdate() { el.textContent = `${el.dataset.prefix || ''}${nf.format(Math.round(state.v))}${el.dataset.suffix || ''}`; },
      onComplete() { el.textContent = final; el.style.minWidth = ''; },
    });
  }

  // While the page boots (main.js hold()/release()) refresh requests are collected and run once, when the last module is up.
  let held = false;
  let pending = false;
  function hold() { held = true; }
  // The collected refresh runs at once (not debounced), before data-ready is set: a refresh resets the scroll position and would cancel a smooth scroll that starts right after ready.
  function release() { held = false; if (pending && ScrollTrigger) { pending = false; ScrollTrigger.refresh(); } }
  // refresh({ idle: true }) waits for an idle slice (300 ms at the latest) so a tap or a filter change is not charged for it.
  function refresh({ idle = false } = {}) {
    if (!ScrollTrigger) return;
    if (held) { pending = true; return; }
    clearTimeout(refreshTimer);
    if (idle && window.requestIdleCallback) {
      cancelIdleCallback(refreshIdle);
      refreshIdle = requestIdleCallback(() => ScrollTrigger.refresh(), { timeout: 300 });
      return;
    }
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 150);
  }

  const toArray = (targets) => (typeof targets === 'string' ? qsa(targets) : gsap.utils.toArray(targets));
  const inactive = () => !enabled || !ScrollTrigger;

  // One ScrollTrigger per group (not per element): it watches the group's pending elements and, as each reaches the
  // start line (a fraction of the viewport height, 'top 88%' = 0.88; elements already above it count as entered),
  // hands the ones that arrived together to fire(batch). Positions are measured on every refresh; an element with no boxes
  // yet (a section still skipped by content-visibility, a hidden tile) stays pending. Returns [trigger] so callers can kill
  // it. Call inside motion.media().
  const lineOf = (start) => (/(\d+)\s*%/.exec(start)?.[1] ?? (/bottom/.test(start) ? 100 : 88)) / 100;
  function enter(els, fire, { start = 'top 88%', batchMax = 8 } = {}) {
    if (inactive() || !els.length) return [];
    const pending = new Set(els);
    const frac = lineOf(start);
    // Document tops are measured once per refresh, not on every scroll tick (a rect read after GSAP's style writes forces a
    // layout). An element with no boxes (inside a skipped section, or a hidden tile) waits for the next refresh.
    const top = new Map();
    const check = () => {
      const limit = window.scrollY + window.innerHeight * frac;
      const ready = [];
      for (const el of pending) {
        if (!top.has(el)) top.set(el, el.getClientRects().length ? el.getBoundingClientRect().top + window.scrollY : NaN);
        if (top.get(el) <= limit) ready.push(el);
      }
      if (!ready.length) return;
      ready.forEach((el) => pending.delete(el));
      for (let i = 0; i < ready.length; i += batchMax) fire(ready.slice(i, i + batchMax));
      if (!pending.size && st) st.kill();
    };
    const remeasure = () => { top.clear(); check(); };
    let st = null;
    st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: check, onRefresh: remeasure });
    remeasure();
    return [st];
  }

  // P2 rise batch: targets fade and rise once as they enter. Call inside motion.media(). Returns the ScrollTriggers.
  // Phones get 16 px and a tighter stagger. Leaves no inline style behind. also(batch) runs for each batch as it enters.
  function rise(targets, { y, stagger, start = 'top 88%', batchMax = 8, also } = {}) {
    const els = inactive() ? [] : toArray(targets);
    if (!els.length) return [];
    const phone = env.mob();
    const dist = y ?? (phone ? 16 : 24);
    const gap = stagger ?? (phone ? 0.05 : 0.06);
    gsap.set(els, { autoAlpha: 0, y: dist });
    return enter(els, (batch) => {
      gsap.to(batch, {
        autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: gap, overwrite: 'auto',
        clearProps: 'opacity,visibility,transform',
      });
      if (also) also(batch);   // extra work for the same group, on the same trigger
    }, { start, batchMax });
  }

  // P3 mask reveal: clip-path inset opens once as the element enters; [data-unmask-media] inside settles 1.12 to 1.
  // The corner radius is read from --r on the element. from: 'bottom' (default; the mask rises), 'top' (phones: opens
  // top-down), or an inset() argument such as '0 100% 0 0'. Max 6 concurrent per batch.
  function unmask(targets, { from, start = 'top 88%' } = {}) {
    const els = inactive() ? [] : toArray(targets);
    if (!els.length) return [];
    const phone = env.mob();
    const edge = from ?? (phone ? 'top' : 'bottom');
    const inset = edge === 'top' ? '0% 0% 100% 0%' : edge === 'bottom' ? '100% 0% 0% 0%' : edge;
    const radius = new Map(els.map((el) => [el, getComputedStyle(el).getPropertyValue('--r').trim() || '0px']));
    const clip = (el, box) => `inset(${box} round ${radius.get(el)})`;
    const media = new Map(els.map((el) => [el, qsa('[data-unmask-media]', el)]));
    els.forEach((el) => {
      gsap.set(el, { clipPath: clip(el, inset) });
      gsap.set(media.get(el), { scale: 1.12 });
    });
    return enter(els, (batch) => {
      gsap.to(batch, {
        clipPath: (i, el) => clip(el, '0% 0% 0% 0%'), duration: phone ? 0.7 : 0.9, ease: 'expo.out',
        stagger: 0.08, overwrite: 'auto', clearProps: 'clipPath',
      });
      gsap.to(batch.flatMap((el) => media.get(el)), { scale: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08, clearProps: 'transform' });
    }, { start, batchMax: 6 });
  }

  // P4 parallax: pictures and blooms only, never text. yPercent -amount to +amount scrubbed over the element's transit.
  // The element must overflow its frame by amount percent (scale it or oversize it in CSS). Off under saveData.
  function parallax(el, { amount = 6, trigger } = {}) {
    if (inactive() || !el || env.saveData) return null;
    const a = env.mob() ? amount * 0.6 : amount;
    return gsap.fromTo(el, { yPercent: -a }, {
      yPercent: a, ease: 'none',
      scrollTrigger: { trigger: trigger || el.parentElement || el, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  }

  Object.assign(api, { enabled, gsap, ScrollTrigger, SplitText, Flip, Observer, DrawSVGPlugin, media, load, hold, release, inView, countUp, refresh, enter, rise, unmask, parallax });

  // Automatic: every [data-reveal="heading"] below the fold rises line by line once, plus the lead that follows it.
  // Headings already on screen at start are left as authored (they may be the LCP text), and SplitText is fetched only
  // when at least one heading is still below the fold, after the page is idle.
  // Each heading is split only when it is within 60 % of a viewport of the fold, so the page pays nothing up front.
  const leadOf = (heading) => {
    const head = heading.closest('.section-head');
    return (head && head.querySelector('.section-head__lead')) || (heading.nextElementSibling?.matches('.section-head__lead') ? heading.nextElementSibling : null);
  };
  const revealHeadings = () => {
    const below = qsa('[data-reveal="heading"]').filter((h) => h.getBoundingClientRect().top > window.innerHeight * 0.9);
    if (!below.length) return;
    // Phones: no SplitText and no line masks (283 split lines on home). The heading and its lead rise as one batch.
    media('mob', () => {
      const els = below.flatMap((heading) => [heading, leadOf(heading)]).filter(Boolean);
      rise([...new Set(els)], { y: 12, stagger: 0.08, start: 'top 85%' });
    });
    // Tablet and desktop: SplitText line masks, each heading split when it is within 60 % of a viewport of the fold,
    // and ONE trigger plays every heading and lead as it enters.
    media('wide', (ctx) => {
      let alive = true;
      const stops = [];
      load('SplitText').then((Split) => {
        if (!Split || !alive) return;
        const plays = new Map();   // heading -> its line tween, or true once it has entered before it was split
        const leads = new Map();
        ctx.add(() => {
          below.forEach((heading) => {
            const lead = leadOf(heading);
            if (lead) leads.set(heading, gsap.from(lead, { y: 12, autoAlpha: 0, duration: 0.5, delay: 0.15, ease: 'power3.out', paused: true }));
          });
          enter(below, (batch) => batch.forEach((heading) => { const tween = plays.get(heading); if (tween) tween.play(); else plays.set(heading, true); leads.get(heading)?.play(); }), { start: 'top 85%' });
        });
        below.forEach((heading) => stops.push(inView(heading, () => ctx.add(() => {
          if (!alive) return;
          Split.create(heading, {
            type: 'lines',
            mask: 'lines',
            autoSplit: true,
            onSplit: (self) => {
              const tween = gsap.from(self.lines, { yPercent: 100, duration: 0.7, ease: 'expo.out', stagger: 0.08, paused: true });
              if (plays.get(heading) === true) tween.progress(1);
              plays.set(heading, tween);
              return tween;
            },
          });
        }), { rootMargin: '0px 0px 60% 0px' })));
      });
      return () => { alive = false; stops.forEach((stop) => stop()); };
    });
  };
  if (gsap && ScrollTrigger && !reduced) (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(revealHeadings, { timeout: 1500 });

  // Automatic: counters start when they enter the viewport.
  if (enabled) {
    qsa('[data-count]:not([data-count-manual])').forEach((el) => inView(el, (node) => countUp(node)));
  }

  if (ScrollTrigger) {
    document.fonts?.ready.then(refresh);   // the one refresh after boot is released by main.js
  }

  return api;
}

export default initMotion;
