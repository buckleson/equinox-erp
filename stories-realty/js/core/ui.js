// Shared UI primitives (V2-PLAN § 4.2): marquee (P7), indicator (P11), rail, stack (P5).
// Import what you need: import { marquee, indicator, rail, stack } from '../core/ui.js';
// main.js calls initUi(motion) once; before that (or without GSAP) every primitive leaves the static,
// complete markup alone. Each returns a destroy function (or an object with one).
import { qs, qsa, on } from './dom.js';
import { env } from './env.js';

let _motion = null;

export function initUi(motion) {
  _motion = motion;
  return { marquee, indicator, rail, stack };
}

const noop = () => {};

// ---- P7 marquee -------------------------------------------------------------------------------------------------
// Markup: .marquee[data-marquee] > .marquee__row[style="--marquee-dur: 70s"][data-dir="reverse"]? > .marquee__copy > items.
// Group: wrap rows (or several .marquee) in [data-marquee-group]; a touch pauses the whole group (default: the root).
// Toggle: [data-marquee-toggle] buttons inside the same [data-marquee-scope] (default: the root); aria-pressed="true"
// means paused; the label comes from data-label-pause and data-label-play.
// Pauses (data-paused on the root lists the reasons): hover, focus, touch (resumes 2.5 s after release), user, offscreen.
// Reduced motion or no GSAP: nothing is set up, the row stays a static wrapping list.
const reasons = new WeakMap();

function setReason(root, reason, active) {
  const set = reasons.get(root) || new Set();
  reasons.set(root, set);
  if (active) set.add(reason); else set.delete(reason);
  if (set.size) root.setAttribute('data-paused', [...set].join(' ')); else root.removeAttribute('data-paused');
}

export function marquee(root) {
  if (!root) return noop;
  const scope = root.closest('[data-marquee-scope]') || root;
  const group = root.closest('[data-marquee-group]') || root;
  const peers = () => (group === root ? [root] : qsa('[data-marquee]', group));
  const owner = (scope === root ? root : qsa('[data-marquee]', scope)[0]) === root; // the first root in a scope binds the toggles

  const setup = () => {
    const cleanups = [];
    const clones = [];
    // Fill: k copies must cover the viewport, then the same k again so translating by -50% loops seamlessly.
    for (const row of qsa('.marquee__row', root)) {
      const copy = qs('.marquee__copy', row);
      if (!copy) continue;
      const width = copy.getBoundingClientRect().width || 1;
      const k = Math.max(1, Math.ceil(Math.max(root.clientWidth, window.innerWidth) / width));
      for (let i = 0; i < 2 * k - 1; i += 1) {
        const clone = copy.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.inert = true;
        row.append(clone);
        clones.push(clone);
      }
    }
    root.setAttribute('data-running', '');

    const finePointer = (e) => e.pointerType === 'mouse';
    cleanups.push(
      on(root, 'pointerenter', (e) => finePointer(e) && setReason(root, 'hover', true)),
      on(root, 'pointerleave', (e) => finePointer(e) && setReason(root, 'hover', false)),
    );
    // Focus anywhere in the scope (the marquee and its toggle) pauses every marquee of that scope.
    if (owner) {
      const roots = () => (scope === root ? [root] : qsa('[data-marquee]', scope));
      cleanups.push(
        on(scope, 'focusin', () => roots().forEach((el) => setReason(el, 'focus', true))),
        on(scope, 'focusout', (e) => { if (!scope.contains(e.relatedTarget)) roots().forEach((el) => setReason(el, 'focus', false)); }),
      );
    }

    let resume = 0;
    const touchHold = (hold) => {
      clearTimeout(resume);
      if (hold) peers().forEach((el) => setReason(el, 'touch', true));
      else resume = setTimeout(() => peers().forEach((el) => setReason(el, 'touch', false)), 2500);
    };
    cleanups.push(
      on(root, 'pointerdown', (e) => { if (!finePointer(e)) touchHold(true); }, { passive: true }),
      on(root, 'pointerup', (e) => { if (!finePointer(e)) touchHold(false); }, { passive: true }),
      on(root, 'pointercancel', (e) => { if (!finePointer(e)) touchHold(false); }, { passive: true }),
      () => clearTimeout(resume),
    );

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([entry]) => setReason(root, 'offscreen', !entry.isIntersecting));
      io.observe(root);
      cleanups.push(() => io.disconnect());
    }

    if (owner) qsa('[data-marquee-toggle]', scope).forEach((btn) => {
      const label = (paused) => btn.setAttribute('aria-label', (paused ? btn.dataset.labelPlay : btn.dataset.labelPause) || btn.getAttribute('aria-label') || '');
      btn.setAttribute('aria-pressed', 'false');
      label(false);
      cleanups.push(on(btn, 'click', () => {
        const paused = btn.getAttribute('aria-pressed') !== 'true';
        qsa('[data-marquee-toggle]', scope).forEach((b) => { b.setAttribute('aria-pressed', String(paused)); });
        label(paused);
        (scope === root ? [root] : qsa('[data-marquee]', scope)).forEach((el) => {
          setReason(el, 'user', paused);
          // An explicit Play overrides the passive focus/hover pauses until focus leaves and returns.
          if (!paused) { setReason(el, 'focus', false); setReason(el, 'hover', false); }
        });
      }));
    });

    return () => {
      cleanups.forEach((fn) => fn());
      clones.forEach((c) => c.remove());
      root.removeAttribute('data-running');
      root.removeAttribute('data-paused');
      reasons.delete(root);
    };
  };
  // Pure CSS keyframes drive the loop, so nothing here needs GSAP: run under no-preference, undo under reduce.
  const mq = window.matchMedia('(prefers-reduced-motion: no-preference)');
  let teardown = null;
  const sync = () => {
    if (mq.matches && !teardown) teardown = setup();
    else if (!mq.matches && teardown) { teardown(); teardown = null; }
  };
  sync();
  mq.addEventListener?.('change', sync);
  return () => { mq.removeEventListener?.('change', sync); if (teardown) { teardown(); teardown = null; } };
}

// ---- P11 indicator ----------------------------------------------------------------------------------------------
// One .indicator span moves under the active item: translateX + scaleX of a base-width pill, never width.
// The group is any element whose items are buttons, tabs or links; the active item is the one with aria-selected,
// aria-pressed, aria-current="true" or data-state="active". The pill follows attribute changes by itself (a
// MutationObserver), so callers only set ARIA. Motion is a CSS transition on --ind-x/--ind-s (--dur-indicator,
// --ease-spring-soft = back.out(1.2) .32 s); the newly active item pops scale .96, then 1.04, then 1 (GSAP, if present).
// Style the pill with --indicator-bg and --indicator-radius. Without JS there is no indicator, so nothing is hidden.
const ACTIVE = '[aria-selected="true"], [aria-pressed="true"], [aria-current="true"], [aria-current="page"], [data-state="active"]';

export function indicator(group, { items = '[role="tab"], button, a', pop = true } = {}) {
  if (!group) return { update: noop, destroy: noop };
  group.setAttribute('data-indicator', '');
  let pill = qs(':scope > .indicator', group);
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'indicator';
    pill.setAttribute('aria-hidden', 'true');
    group.prepend(pill);
  }
  let current = null;

  function measure(animate = true) {
    const active = qs(ACTIVE, group);
    const first = qs(items, group);
    if (!active || !first) { pill.removeAttribute('data-ready'); current = null; return; }
    const firstRun = !pill.hasAttribute('data-ready');
    if (firstRun || !animate) pill.style.transition = 'none';
    const base = first.offsetWidth || active.offsetWidth || 1;
    pill.style.setProperty('--ind-base', `${base}px`);
    pill.style.setProperty('--ind-x', `${active.offsetLeft}px`);
    pill.style.setProperty('--ind-s', String(active.offsetWidth / base));
    pill.style.setProperty('--ind-t', `${active.offsetTop}px`);
    pill.style.setProperty('--ind-h', `${active.offsetHeight}px`);
    pill.setAttribute('data-ready', '');
    if (firstRun || !animate) { void pill.offsetWidth; pill.style.transition = ''; }
    if (active !== current) {
      if (current && pop && _motion?.enabled) {
        const { gsap } = _motion;
        gsap.timeline({ onComplete: () => gsap.set(active, { clearProps: 'transform' }) })
          .fromTo(active, { scale: 0.96 }, { scale: 1.04, duration: 0.2, ease: 'back.out(1.7)' })
          .to(active, { scale: 1, duration: 0.1, ease: 'power2.out' });
      }
      current = active;
    }
  }

  measure();
  const mo = new MutationObserver(() => measure());
  mo.observe(group, { attributes: true, subtree: true, attributeFilter: ['aria-selected', 'aria-pressed', 'aria-current', 'data-state'] });
  let ro;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => measure(false));
    ro.observe(group);
  }
  document.fonts?.ready.then(() => measure(false));
  return { update: () => measure(), destroy() { mo.disconnect(); ro?.disconnect(); pill.remove(); group.removeAttribute('data-indicator'); } };
}

// ---- rail -------------------------------------------------------------------------------------------------------
// Markup: .rail[data-rail] > .rail__track > .rail__item*, plus optionally .rail__bar holding
// [data-rail-prev], [data-rail-next] buttons and a [data-rail-count] element ("3 / 10").
// The snap list is CSS (under 48rem; from 48rem the track is the section's grid and the bar is hidden).
// This adds the buttons, the counter and data-active on the item nearest the start edge. IntersectionObserver
// only, no scroll listeners.
export function rail(root) {
  if (!root) return noop;
  const track = qs('.rail__track', root);
  if (!track) return noop;
  const items = qsa('.rail__item', track);
  if (!items.length) return noop;
  const prev = qs('[data-rail-prev]', root);
  const next = qs('[data-rail-next]', root);
  const count = qs('[data-rail-count]', root);
  const visible = new Set();
  let index = 0;

  const render = () => {
    items.forEach((el, i) => { if (i === index) el.setAttribute('data-active', ''); else el.removeAttribute('data-active'); });
    if (count) count.textContent = `${index + 1} / ${items.length}`;
    prev?.setAttribute('aria-disabled', String(index === 0));
    next?.setAttribute('aria-disabled', String(index === items.length - 1));
  };
  const go = (i) => {
    const target = items[Math.max(0, Math.min(items.length - 1, i))];
    const pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
    track.scrollTo({ left: target.offsetLeft - pad, behavior: env.reducedMotion ? 'auto' : 'smooth' });
  };
  const cleanups = [];
  if (prev) cleanups.push(on(prev, 'click', () => go(index - 1)));
  if (next) cleanups.push(on(next, 'click', () => go(index + 1)));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target); else visible.delete(entry.target);
      }
      const first = items.findIndex((el) => visible.has(el));
      if (first !== -1 && first !== index) { index = first; render(); }
    }, { root: track, threshold: 0.6 });
    items.forEach((el) => io.observe(el));
    cleanups.push(() => io.disconnect());
  }
  render();
  return () => cleanups.forEach((fn) => fn());
}

// ---- P5 sticky stack --------------------------------------------------------------------------------------------
// ui.stack(listEl): under 48rem (CSS in components.css makes the cards sticky) each card scrubs back as the next one
// arrives: scale 1 to 1 - (n - i) * .04 (i counted from 1) and a dim 0 to .25 on its ::after, origin top centre.
// On desktop the same list is the section's own grid and nothing runs. Reduced motion: nothing (no sticky either).
export function stack(list) {
  if (!list || !_motion) return noop;
  _motion.media('mob', () => {
    const { gsap } = _motion;
    const cards = Array.from(list.children);
    const n = cards.length;
    cards.forEach((card, i) => card.style.setProperty('--i', String(i)));
    cards.slice(0, -1).forEach((card, i) => {
      const nextCard = cards[i + 1];
      gsap.to(card, {
        scale: 1 - (n - 1 - i) * 0.04,
        '--stack-dim': 0.25,
        ease: 'none',
        scrollTrigger: {
          trigger: nextCard,
          start: 'top 85%',
          end: () => `top ${parseFloat(getComputedStyle(nextCard).top) || 0}px`,
          scrub: true,
        },
      });
    });
    return () => cards.forEach((card) => { card.style.removeProperty('--i'); card.style.removeProperty('--stack-dim'); });
  });
  return noop;
}
