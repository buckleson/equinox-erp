// js/sections/capital.js  owner: Dev C
// Ledger bars grow from zero once in view. The end state (--grow: 1) is plain CSS.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const bars = qsa('.ledger__bar', root);
  const mix = qs('.capital__mix', root);
  if (!bars.length) return;

  motion.media(() => {
    const trigger = { trigger: qs('.ledger', root), start: 'top 80%', once: true };
    const tl = motion.gsap.timeline({ scrollTrigger: trigger });
    if (mix) tl.from(mix, { scaleX: 0, duration: 0.9, ease: 'power3.out' }, 0);
    tl.from(bars, { '--grow': 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, 0);
    return () => tl.revert();
  });
}
