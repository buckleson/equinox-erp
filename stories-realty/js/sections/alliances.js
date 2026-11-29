// js/sections/alliances.js  owner: Dev D
// Wall cells rise in grid order, the promise wipes in with the scroll, HomeBee unmasks and its counts run (automatic).
// The end state is the authored HTML and CSS, so no JS or reduced motion shows everything.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const line = qs('.alliances__line', root);

  motion.media(() => {
    const { gsap } = motion;
    motion.rise(qsa('.brand', root), { y: 16, stagger: 0.04 });
    motion.rise(qs('.alliances__offers-shell', root), { y: 16 });
    motion.unmask(qsa('.alliances__homebee', root));

    if (line && motion.ScrollTrigger) {
      // Pattern 2 clip wipe, scrubbed. Ends at the authored state (nothing clipped, nothing shifted).
      gsap.fromTo(
        line,
        { clipPath: 'inset(0% 100% 0% 0%)', xPercent: -2 },
        {
          clipPath: 'inset(0% 0% 0% 0%)', xPercent: 0, ease: 'none',
          scrollTrigger: { trigger: line, start: 'top 85%', end: 'top 45%', scrub: true },
        },
      );
    }
  });
}
