// Boots the page: motion first, then every [data-module] through a fixed registry, then liquid glass after load.
import { env } from './core/env.js';
import { qsa } from './core/dom.js';
import { initMotion } from './core/motion.js';

const registry = {
  nav: () => import('./chrome/nav.js'),
  hero: () => import('./sections/hero.js'),
  proof: () => import('./sections/proof.js'),
  services: () => import('./sections/services.js'),
  model: () => import('./sections/model.js'),
  cases: () => import('./sections/cases.js'),
  capital: () => import('./sections/capital.js'),
  nri: () => import('./sections/nri.js'),
  why: () => import('./sections/why.js'),
  faq: () => import('./sections/faq.js'),
  contact: () => import('./sections/contact.js'),
};

const ctx = { env, motion: initMotion() };

async function start(name, root) {
  try {
    if (!registry[name]) throw new Error('no such module');
    const mod = await registry[name]();
    await mod.default(root, ctx);
  } catch (err) {
    console.error(`[stories] ${name} failed`, err);
  }
}

async function boot() {
  await Promise.all(qsa('[data-module]').map((root) => start(root.dataset.module, root)));
  document.documentElement.dataset.ready = '1';
}

async function liquid() {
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
