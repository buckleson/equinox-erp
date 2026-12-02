// Boots the page: motion first, then every [data-module] through a fixed registry, then liquid glass after load.
import { env } from './core/env.js';
import { qsa } from './core/dom.js';
import { initMotion } from './core/motion.js';
import { initUi } from './core/ui.js';

const registry = {
  nav: () => import('./chrome/nav.js'),
  hero: () => import('./sections/hero.js'),
  proof: () => import('./sections/proof.js'),
  about: () => import('./sections/about.js'),
  mandate: () => import('./sections/mandate.js'),
  services: () => import('./sections/services.js'),
  model: () => import('./sections/model.js'),
  cases: () => import('./sections/cases.js'),
  capital: () => import('./sections/capital.js'),
  nri: () => import('./sections/nri.js'),
  alliances: () => import('./sections/alliances.js'),
  testimonials: () => import('./sections/testimonials.js'),
  why: () => import('./sections/why.js'),
  team: () => import('./sections/team.js'),
  faq: () => import('./sections/faq.js'),
  contact: () => import('./sections/contact.js'),
  fab: () => import('./sections/fab.js'),
};

const motion = initMotion();
const ctx = { env, motion, ui: initUi(motion) };

// #team, #faq, #contact and the footer are content-visibility:auto (layout.css, ADR-011 amendment): the first time one of
// them renders it takes its real height, so the page length changes once. One idle ScrollTrigger refresh follows (the
// page-long progress scrub ends at the real maximum). `auto` remembers the size afterwards, so this fires once each.
for (const el of qsa('#team, #faq, #contact, .site-footer')) {
  el.addEventListener('contentvisibilityautostatechange', (e) => {
    if (e.skipped || el.dataset.cvSized) return;
    el.dataset.cvSized = '';
    motion.refresh({ idle: true });
  });
}

async function start(name, root) {
  try {
    if (!registry[name]) throw new Error('no such module');
    const mod = await registry[name]();
    // one gsap.context per module: its tweens and ScrollTriggers are tracked together (no scope, so selectors stay global)
    const gsap = motion.gsap;
    if (gsap && gsap.context) {
      let out;
      gsap.context(() => { out = mod.default(root, ctx); });
      await out;
    } else await mod.default(root, ctx);
  } catch (err) {
    console.error(`[stories] ${name} failed`, err);
  }
}

// Idle-until-urgent boot (SEO-PLAN 6.2). nav, hero and fab start at once. Every other module starts when its root is
// within one viewport, or when the browser is idle (2 s at the latest, then one module per idle slice), whichever is
// first, one at a time with a yield between modules so no single task holds the main thread. html[data-ready] is set
// when every module on the page has started, and the first batch refreshes ScrollTrigger once.
const EAGER = new Set(['nav', 'hero', 'fab']);
const yieldToMain = () => (window.scheduler && scheduler.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
const idle = (fn, timeout) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 50));

function boot() {
  motion.hold();
  const items = qsa('[data-module]').map((root) => ({ name: root.dataset.module, root, state: 0 }));   // 0 waiting, 1 queued, 2 done
  const eager = items.filter((it) => EAGER.has(it.name));
  const rest = items.filter((it) => !EAGER.has(it.name));
  let chain = Promise.resolve();
  let left = items.length;

  const run = async (it) => {
    const t0 = performance.now();
    await start(it.name, it.root);
    try { performance.measure(`stories:${it.name}`, { start: t0, end: performance.now() }); } catch { /* old browsers */ }
    it.state = 2;
    if (--left === 0) {
      motion.release();
      document.documentElement.dataset.ready = '1';
    }
  };
  const enqueue = (it) => {
    if (it.state) return;
    it.state = 1;
    chain = chain.then(async () => { await yieldToMain(); await run(it); });
  };

  eager.forEach((it) => { it.state = 1; chain = chain.then(() => run(it)); });
  if (!rest.length) return;

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const it = rest.find((r) => r.root === e.target);
        if (it) enqueue(it);
      });
    }, { rootMargin: '100% 0px' });
    rest.forEach((it) => io.observe(it.root));
  }
  // Idle: the first slice after load (2 s at the latest), then the remaining modules one per idle slice (0.5 s at the latest).
  const drain = () => {
    const next = rest.find((it) => !it.state);
    if (!next) { if (io) io.disconnect(); return; }
    enqueue(next);
    idle(drain, 500);
  };
  const first = () => idle(drain, 2000);
  if (document.readyState === 'complete') first();
  else window.addEventListener('load', first, { once: true });
}

async function liquid() {
  // Phones and touch screens never run the liquid-glass path (liquid.js would only bail out): no request, state "off"
  // (V4 audit F8). ?liquid=on still forces it for testing.
  if (!env.desk() && env.params.get('liquid') !== 'on') {
    document.documentElement.dataset.liquidState = 'off';
    document.dispatchEvent(new CustomEvent('stories:liquid-state', { detail: 'off' }));
    return;
  }
  try {
    const mod = await import('./core/liquid.js');
    await mod.default(ctx);
  } catch (err) {
    console.error('[stories] liquid failed', err);
  }
}

boot();
if (document.readyState === 'complete') liquid();
else window.addEventListener('load', liquid, { once: true });
