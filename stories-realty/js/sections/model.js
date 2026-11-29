// #model: the STORIES Model as a building (Fig 1, js/core/figure.js does the stepping) and the journey comparison.
// Comparison: with motion on wide screens the typical lane dims and the STORIES checks draw (P9) as the table
// enters; on phones a two-button lane toggle (shared indicator pill, aria-pressed) shows one lane at a time.
import { qs, qsa } from '../core/dom.js';
import { figure } from '../core/figure.js';

export default function init(root, ctx) {
  if (!root) return;
  const { motion, ui } = ctx;
  figure(qs('[data-story]', root), ctx);

  const table = qs('.compare', root);
  if (!table) return;

  // ---- wide screens: typical rows dim, STORIES checks draw once as the table comes into view
  if (motion.gsap && motion.ScrollTrigger) {
    motion.media('wide', () => {
      const { gsap } = motion;
      const typical = qsa('.compare__cell--typical', table);
      const checks = qsa('.compare__cell--stories .icon path', table);
      const tl = gsap.timeline({
        scrollTrigger: { trigger: table, start: 'top 80%', once: true },
        defaults: { ease: 'power2.out' },
      });
      tl.to(typical, { opacity: 0.55, duration: 0.6, stagger: 0.12 }, 0);
      if (motion.DrawSVGPlugin && checks.length) {
        tl.fromTo(checks, { drawSVG: '0% 0%' }, {
          drawSVG: '0% 100%', duration: 1, stagger: 0.12, ease: 'power2.inOut',
          onComplete: () => gsap.set(checks, { clearProps: 'strokeDasharray,strokeDashoffset' }),
        }, 0.1);
      }
      return () => { gsap.set(typical, { clearProps: 'opacity' }); gsap.set(checks, { clearProps: 'strokeDasharray,strokeDashoffset' }); };
    });
  }

  // ---- phones: lane toggle
  const toggle = qs('[data-compare-toggle]', root);
  if (!toggle) return;
  const buttons = qsa('button[data-lane]', toggle);
  if (ui && ui.indicator) ui.indicator(toggle);
  const show = (lane) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lane === lane)));
    table.dataset.lane = lane;
    if (motion.enabled && motion.gsap && ctx.env.mob()) {
      const cells = qsa(lane === 'typical' ? 'td:first-child .compare__cell' : 'td:last-child .compare__cell', table);
      motion.gsap.fromTo(cells, { autoAlpha: 0, x: 12 }, { autoAlpha: 1, x: 0, duration: 0.2, ease: 'power2.out', clearProps: 'opacity,visibility,transform' });
    }
  };
  buttons.forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') show(b.dataset.lane); }));
}
