// js/sections/team.js  owner: WS-4 (V3-PLAN 3.7)
// Cards rise in a batch; each ring's arc draws in (P9) while the years count up (motion.js, [data-count]); the tier
// rules scale in. The authored HTML (final years, full arcs, full rules) is the end state.
import { qsa } from '../core/dom.js';
import { env } from '../core/env.js';

export default function init(root, { motion }) {
  if (!root) return;
  const cards = qsa('.member', root);
  if (!cards.length) return;
  const rules = qsa('.team__tier-title', root);

  motion.media(() => {
    const { gsap, ScrollTrigger, DrawSVGPlugin } = motion;
    if (!ScrollTrigger) return;
    const y = env.mob() ? 12 : 16;
    motion.rise(cards, { y, stagger: 0.05 });

    gsap.set(rules, { '--rule': 0 });
    ScrollTrigger.batch(rules, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { '--rule': 1, duration: 0.8, ease: 'power3.out', clearProps: '--rule' }),
    });

    if (DrawSVGPlugin) {
      const arcs = new Map(cards.map((c) => [c, c.querySelector('.member__arc circle')]));
      gsap.set([...arcs.values()], { drawSVG: '0% 0%' });
      ScrollTrigger.batch(cards, {
        start: 'top 90%',
        once: true,
        batchMax: 8,
        onEnter: (batch) => {
          const targets = batch.map((c) => arcs.get(c));
          gsap.to(targets, {
            drawSVG: '0% 100%', duration: 1.0, ease: 'power2.inOut', stagger: 0.05,
            onComplete() { gsap.set(targets, { clearProps: 'strokeDasharray,strokeDashoffset' }); },
          });
        },
      });
    }
  });
}
