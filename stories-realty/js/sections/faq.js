// js/sections/faq.js  owner: Dev D
// Accordion height animation (two paths), topic chips that follow the group in view, entrance of the rows.
// Path A: where CSS can animate ::details-content (interpolate-size), the stylesheet does it and native details runs.
// Path B: elsewhere this drives data-state (closed, open, closing) on each item; CSS turns grid-template-rows 0fr to 1fr.
// Without JS: native details. Reduced motion: no interception, instant, opacity only.
import { qs, qsa, on } from '../core/dom.js';

const OPEN_MS = 420;
const CLOSE_MS = 280;

export default function init(root, { motion, ui }) {
  if (!root) return;
  const items = qsa('details.faq__item', root);
  const nativeAnim = typeof CSS !== 'undefined' && CSS.supports
    && CSS.supports('interpolate-size', 'allow-keywords') && CSS.supports('selector(::details-content)');
  const gridPath = !nativeAnim;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new WeakMap();

  items.forEach((item) => { item.dataset.state = item.open ? 'open' : 'closed'; });
  if (gridPath) root.dataset.faq = 'grid';

  const settle = (item, ms, done) => {
    clearTimeout(timers.get(item));
    const answer = qs('.faq__answer', item);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      answer?.removeEventListener('transitionend', onEnd);
      clearTimeout(timers.get(item));
      done();
      motion.refresh();
    };
    const onEnd = (e) => { if (e.target === answer && e.propertyName === 'grid-template-rows') finish(); };
    answer?.addEventListener('transitionend', onEnd);
    timers.set(item, setTimeout(finish, ms + 120));
  };

  function openItem(item) {
    item.dataset.toggled = '';
    if (!item.open) {
      item.open = true;
      item.dataset.state = 'closed'; // render at 0fr first
      void item.offsetHeight;
    }
    item.dataset.state = 'open';
    settle(item, OPEN_MS, () => {});
  }
  function closeItem(item) {
    item.dataset.state = 'closing';
    settle(item, CLOSE_MS, () => {
      if (item.dataset.state !== 'closing') return;
      item.open = false;
      item.dataset.state = 'closed';
    });
  }

  items.forEach((item) => {
    const summary = qs('summary', item);
    on(summary, 'click', (event) => {
      item.dataset.toggled = '';
      if (!gridPath || reduced.matches) return; // native toggle (path A animates in CSS, reduced motion is instant)
      event.preventDefault();
      const isOpen = item.open && item.dataset.state !== 'closing';
      if (isOpen) closeItem(item); else openItem(item);
    });
    on(item, 'toggle', () => {
      // Native toggles (reduced motion, find in page, no interception) keep the state attribute honest.
      if (['opening', 'closing'].includes(item.dataset.state) && gridPath && !reduced.matches) return;
      if (item.open && item.dataset.state === 'open') { motion.refresh(); return; }
      if (item.open && item.dataset.state !== 'open') item.dataset.state = 'open';
      else if (!item.open) item.dataset.state = 'closed';
      setTimeout(() => motion.refresh(), nativeAnim ? OPEN_MS + 60 : 0);
    });
  });

  // ---- Topic chips: the shared pill follows the group in view (scroll spy), clicks pick one at once ----
  const chipBar = qs('[data-faq-chips]', root);
  const chips = chipBar ? qsa('a.chip', chipBar) : [];
  if (chipBar && chips.length) {
    ui.indicator(chipBar, { items: 'a.chip' });
    const byId = new Map(chips.map((chip) => [chip.hash.slice(1), chip]));
    let lock = 0;
    let relock = 0;
    let pick = () => {};
    const setCurrent = (chip) => {
      if (chip.getAttribute('aria-current') === 'true') return;
      chips.forEach((c) => { if (c === chip) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
      // Phones: keep the current chip inside the sideways-scrolling bar (never scrolls the page).
      if (chipBar.scrollWidth > chipBar.clientWidth) {
        const left = chip.offsetLeft - (chipBar.clientWidth - chip.offsetWidth) / 2;
        chipBar.scrollTo({ left, behavior: reduced.matches ? 'auto' : 'smooth' });
      }
    };
    chips.forEach((chip) => on(chip, 'click', () => {
      setCurrent(chip);
      lock = performance.now() + 1100;
      clearTimeout(relock);
      relock = setTimeout(pick, 1120); // the observer never re-reports a state that did not change: re-pick when the lock ends
    }));
    if ('IntersectionObserver' in window) {
      // Groups inside the band are tracked even while the click lock holds, so the lock never loses a state.
      const groups = qsa('.faq__group', root);
      const inBand = new Set();
      pick = () => {
        if (performance.now() < lock) return;
        const hit = groups.filter((g) => inBand.has(g)).pop();
        const chip = hit && byId.get(hit.id);
        if (chip) setCurrent(chip);
      };
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) inBand.add(e.target); else inBand.delete(e.target); });
        pick();
      }, { rootMargin: '-30% 0px -60% 0px' });
      groups.forEach((g) => io.observe(g));
    }
  }

  // ---- Entrance: rows rise in a batch per group (the end state is the authored one) ----
  motion.media(() => {
    motion.rise(items, { y: 16, stagger: 0.04 });
    motion.rise(qsa('.faq__group-title', root), { y: 12 });
  });
}
