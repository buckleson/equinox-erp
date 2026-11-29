// js/sections/catalysts.js  owner: WS-B
// #catalysts (V2-PLAN § 7.6): from 48rem the cards unmask and their numerals rise into place; on phones the three
// cards are a sticky stacked deck (ui.stack). The authored HTML is the end state.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion, ui }) {
  if (!root) return;
  const list = qs('.catalysts__list', root);
  const cards = qsa('.catalysts__item', root);
  if (!list || !motion.gsap) return;

  motion.media('wide', () => {
    const { gsap } = motion;
    motion.unmask(cards, { from: 'bottom' });
    cards.forEach((card, i) => {
      const num = qs('.catalysts__num', card);
      if (!num) return;
      gsap.from(num, {
        yPercent: 30, autoAlpha: 0, duration: 0.9, ease: 'expo.out', delay: 0.08 + i * 0.02,
        clearProps: 'opacity,visibility,transform',
        scrollTrigger: { trigger: card, start: 'top 88%', once: true },
      });
    });
  });

  motion.media('mob', () => {
    if (ui) ui.stack(list);
  });
}
