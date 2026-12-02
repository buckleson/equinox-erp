// js/sections/testimonials.js  owner: Dev D
// Two marquee rows (ui.marquee does the loop, the clones, hover, focus, touch, off-screen and the shared toggle).
// This adds the section entrance and, when nothing is moving (reduced motion), scroll buttons for the static rails.
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { motion, ui }) {
  if (!root) return;
  const rows = qsa('[data-marquee]', root);
  rows.forEach((row) => ui.marquee(row));

  motion.media(() => {
    const { gsap } = motion;
    // Row 1 arrives from the right, row 2 from the left (x 60 to 0, fade).
    const tweens = new Map(rows.map((row, i) => [row, gsap.from(row, {
      x: i % 2 === 0 ? 60 : -60, autoAlpha: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform,opacity,visibility', paused: true,
    })]));
    const st = motion.enter(rows, (batch) => batch.forEach((row) => tweens.get(row).play()), { start: 'top 90%' });
    return () => { tweens.forEach((t) => t.revert()); st.forEach((t) => t.kill()); };
  });

  // Static rails: keyboard scroll and buttons. Nothing runs, so each row is a region that can be scrolled by key.
  if (!motion.enabled) {
    const nav = qs('[data-quotes-nav]', root);
    const scrollers = qsa('.marquee__row', root);
    scrollers.forEach((row, i) => {
      row.tabIndex = 0;
      row.setAttribute('role', 'region');
      row.setAttribute('aria-label', `Sample quotes, row ${i + 1}`);
    });
    if (nav) {
      nav.hidden = false;
      const step = (dir) => scrollers.forEach((row) => row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: 'auto' }));
      on(qs('[data-quotes-prev]', nav), 'click', () => step(-1));
      on(qs('[data-quotes-next]', nav), 'click', () => step(1));
    }
  }
}
