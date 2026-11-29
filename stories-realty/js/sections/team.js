// js/sections/team.js  owner: Dev D
// Rows rise in a batch with their hairlines drawing in; the years count up automatically (motion.js, [data-count]).
// The authored HTML (final years, full hairlines) is the end state.
import { qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const rows = qsa('.member', root);
  if (!rows.length) return;

  motion.media(() => {
    const { gsap, ScrollTrigger } = motion;
    if (!ScrollTrigger) return;
    motion.rise(rows, { y: 12, stagger: 0.04 });
    // The hairline is the row's ::before, so animate a custom property that the pseudo reads.
    gsap.set(rows, { '--hair': 0 });
    ScrollTrigger.batch(rows, {
      start: 'top 90%',
      once: true,
      batchMax: 8,
      onEnter: (batch) => gsap.to(batch, { '--hair': 1, duration: 0.5, ease: 'power3.out', stagger: 0.04, clearProps: '--hair' }),
    });
  });
}
