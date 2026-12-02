// js/sections/alliances.js  owner: Dev D
// Wall cells rise in grid order, the promise wipes in with the scroll (tablet and desktop), HomeBee unmasks and its counts run (automatic).
// The end state is the authored HTML and CSS, so no JS or reduced motion shows everything.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const line = qs('.alliances__line', root);

  motion.media(() => {
    motion.rise([...qsa('.brand', root), qs('.alliances__offers-shell', root)].filter(Boolean), { y: 16, stagger: 0.04 });
    motion.unmask(qsa('.alliances__homebee', root));
  });

  // The promise wipe is a scrub: tablet and desktop only (V4 audit F4); on phones the line stays as authored.
  motion.media('wide', () => {
    const { gsap } = motion;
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
