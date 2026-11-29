// GSAP wiring and the two automatic behaviours (heading reveal, counters). See docs/HANDOFF.md § 5.5.
import { qsa } from './dom.js';

const NO_PREF = '(prefers-reduced-motion: no-preference)';
const nf = new Intl.NumberFormat('en-IN');

export function initMotion() {
  const { gsap, ScrollTrigger, SplitText } = window;
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const enabled = Boolean(gsap) && !reduced;
  let mm;
  let refreshTimer = 0;

  if (gsap) gsap.registerPlugin(...[ScrollTrigger, SplitText].filter(Boolean));
  if (enabled) root.classList.add('motion-ok');

  // Runs setup under gsap.matchMedia so reduced motion and breakpoint changes revert it. No-op without GSAP.
  function media(query, setup) {
    if (typeof query === 'function') { setup = query; query = ''; }
    if (!gsap) return;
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

  function refresh() {
    if (!ScrollTrigger) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 100);
  }

  // Automatic: every [data-reveal="heading"] rises line by line once, plus the lead that follows it.
  if (SplitText) {
    media(() => {
      qsa('[data-reveal="heading"]').forEach((heading) => {
        const trigger = { trigger: heading, start: 'top 85%', once: true };
        SplitText.create(heading, {
          type: 'lines',
          mask: 'lines',
          autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 100, duration: 0.6, ease: 'expo.out', stagger: 0.08, scrollTrigger: trigger }),
        });
        const head = heading.closest('.section-head');
        const lead = (head && head.querySelector('.section-head__lead')) || (heading.nextElementSibling?.matches('.section-head__lead') ? heading.nextElementSibling : null);
        if (lead) gsap.from(lead, { y: 12, autoAlpha: 0, duration: 0.5, delay: 0.15, ease: 'power3.out', scrollTrigger: trigger });
      });
    });
  }

  // Automatic: counters start when they enter the viewport.
  if (enabled) {
    qsa('[data-count]:not([data-count-manual])').forEach((el) => inView(el, (node) => countUp(node)));
  }

  if (ScrollTrigger) {
    document.fonts?.ready.then(refresh);
    if (document.readyState === 'complete') refresh();
    else window.addEventListener('load', refresh, { once: true });
  }

  return { enabled, gsap, ScrollTrigger, SplitText, media, inView, countUp, refresh };
}

export default initMotion;
