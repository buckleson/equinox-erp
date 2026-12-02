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
  function refresh() {
    if (!ScrollTrigger) return;
    if (held) { pending = true; return; }
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 150);
  }

  const toArray = (targets) => (typeof targets === 'string' ? qsa(targets) : gsap.utils.toArray(targets));
  const inactive = () => !enabled || !ScrollTrigger;

  // P2 rise batch: targets fade and rise once as they enter. Call inside motion.media(). Returns the ScrollTriggers.
  // Phones get 16 px and a tighter stagger. Leaves no inline style behind.
  function rise(targets, { y, stagger, start = 'top 88%', batchMax = 8 } = {}) {
    const els = inactive() ? [] : toArray(targets);
    if (!els.length) return [];
    const phone = env.mob();
    const dist = y ?? (phone ? 16 : 24);
    const gap = stagger ?? (phone ? 0.05 : 0.06);
    gsap.set(els, { autoAlpha: 0, y: dist });
    return ScrollTrigger.batch(els, {
      start,
      once: true,
      batchMax,
      onEnter: (batch) => gsap.to(batch, {
        autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: gap, overwrite: true,
        clearProps: 'opacity,visibility,transform',
      }),
    });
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
    return ScrollTrigger.batch(els, {
      start,
      once: true,
      batchMax: 6,
      onEnter: (batch) => {
        gsap.to(batch, {
          clipPath: (i, el) => clip(el, '0% 0% 0% 0%'), duration: phone ? 0.7 : 0.9, ease: 'expo.out',
          stagger: 0.08, overwrite: true, clearProps: 'clipPath',
        });
        gsap.to(batch.flatMap((el) => media.get(el)), { scale: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08, clearProps: 'transform' });
      },
    });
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

  // P9 line draw: DrawSVGPlugin, once as the first path enters. paths: selector, element or array.
  function draw(paths, { trigger, duration = 1.2, stagger = 0.1, start = 'top 85%', ease = 'power2.inOut' } = {}) {
    const els = inactive() || !DrawSVGPlugin ? [] : toArray(paths);
    if (!els.length) return null;
    return gsap.fromTo(els, { drawSVG: '0% 0%' }, {
      drawSVG: '0% 100%', duration, ease, stagger,
      scrollTrigger: { trigger: trigger || els[0], start, once: true },
      onComplete: () => gsap.set(els, { clearProps: 'strokeDasharray,strokeDashoffset' }),
    });
  }

  Object.assign(api, { enabled, gsap, ScrollTrigger, SplitText, Flip, Observer, DrawSVGPlugin, media, load, hold, release, inView, countUp, refresh, rise, unmask, parallax, draw });

  // Automatic: every [data-reveal="heading"] below the fold rises line by line once, plus the lead that follows it.
  // Headings already on screen at start are left as authored (they may be the LCP text), and SplitText is fetched only
  // when at least one heading is still below the fold, after the page is idle.
  // Each heading is split only when it is within 60 % of a viewport of the fold, so the page pays nothing up front.
  const revealHeadings = () => {
    const below = qsa('[data-reveal="heading"]').filter((h) => h.getBoundingClientRect().top > window.innerHeight * 0.9);
    if (!below.length) return;
    load('SplitText').then((Split) => {
      if (!Split) return;
      below.forEach((heading) => inView(heading, () => media(() => {
        const trigger = { trigger: heading, start: 'top 85%', once: true };
        Split.create(heading, {
          type: 'lines',
          mask: 'lines',
          autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 100, duration: 0.7, ease: 'expo.out', stagger: 0.08, scrollTrigger: trigger }),
        });
        const head = heading.closest('.section-head');
        const lead = (head && head.querySelector('.section-head__lead')) || (heading.nextElementSibling?.matches('.section-head__lead') ? heading.nextElementSibling : null);
        if (lead) gsap.from(lead, { y: 12, autoAlpha: 0, duration: 0.5, delay: 0.15, ease: 'power3.out', scrollTrigger: trigger });
      }), { rootMargin: '0px 0px 60% 0px' }));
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
