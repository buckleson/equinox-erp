// js/sections/about.js  owner: WS-B
// #about (V2-PLAN § 7.3): bento cards unmask in, figure hairlines draw, differences rise (4 columns) or stack (phones),
// the grid texture drifts. Counters are automatic (data-count). The authored HTML is the end state.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion, ui }) {
  if (!root) return;
  const { gsap } = motion;
  if (!gsap) return;

  const cards = qsa('.about__card', root);
  const figures = qsa('.about__figure', root);
  const figureList = qs('.about__figures', root);
  const diffList = qs('.about__diff-list', root);
  const items = qsa('.about__diff-item', root);
  const rings = qsa('.about__diff-item .icon-ring', root);

  // Numbers: each vertical hairline draws down (a custom property drives a scaleY, so the pseudo-element can move).
  const hairlines = () => {
    if (!figureList) return;
    gsap.fromTo(figures, { '--hair': 0 }, {
      '--hair': 1, duration: 0.6, ease: 'power3.out', stagger: 0.05,
      scrollTrigger: { trigger: figureList, start: 'top 85%', once: true },
    });
  };

  motion.media('wide', () => {
    motion.unmask(cards, { from: 'bottom' });
    cards.forEach((card) => {
      const parts = qsa('.bezel__inner > *, .about__vision-card > *', card);
      if (!parts.length) return;
      gsap.from(parts, {
        y: 12, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06, delay: 0.1,
        clearProps: 'opacity,visibility,transform',
        scrollTrigger: { trigger: card, start: 'top 88%', once: true },
      });
    });
    hairlines();
    motion.rise(items);
    if (rings.length && diffList) {
      gsap.from(rings, {
        scale: 0.8, duration: 0.4, ease: 'back.out(1.7)', stagger: 0.06, clearProps: 'transform',
        scrollTrigger: { trigger: diffList, start: 'top 85%', once: true },
      });
    }
    const texture = qs('.about__texture', root);
    if (texture) motion.parallax(texture, { amount: 3, trigger: root });
  });

  // Phones: the same cards unmask top-down (the thumb's direction); the differences become a sticky stack (P5).
  motion.media('mob', () => {
    motion.unmask(cards);
    hairlines();
    if (ui && diffList) ui.stack(diffList);
  });
}
