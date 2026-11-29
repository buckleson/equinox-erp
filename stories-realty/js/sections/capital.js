// js/sections/capital.js  owner: WS-C
// Capital (V2-PLAN 7.10): the total counts up (motion.js, automatic), the composition bar's segments grow in turn,
// the ledger card unmasks and its bars grow. Row hover lights the matching segment. End states are plain CSS.
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const rows = qsa('.ledger__row', root);
  const mix = qs('.capital__mix', root);
  const segs = mix ? qsa('span', mix) : [];
  const card = qs('.capital__ledger', root);
  const bars = qsa('.ledger__bar', root);

  // Row to segment link (fine pointers and keyboard focus alike).
  if (segs.length === rows.length) {
    rows.forEach((row, i) => {
      const lit = (state) => {
        segs.forEach((s, j) => s.classList.toggle('is-hl', state && j === i));
        if (state) mix.setAttribute('data-hl', ''); else mix.removeAttribute('data-hl');
      };
      on(row, 'pointerenter', (e) => { if (e.pointerType === 'mouse') lit(true); });
      on(row, 'pointerleave', () => lit(false));
    });
  }

  motion.media(() => {
    const { gsap } = motion;
    const cleanups = [];
    if (segs.length) {
      gsap.set(segs, { scaleX: 0 });
      cleanups.push(motion.inView(mix, () => {
        gsap.to(segs, { scaleX: 1, duration: 0.5, ease: 'power3.out', stagger: 0.08, clearProps: 'transform' });
      }, { rootMargin: '0px 0px -10% 0px' }));
    }
    const triggers = card ? motion.unmask([card]) : [];
    if (bars.length && card) {
      gsap.set(bars, { '--grow': 0 });
      cleanups.push(motion.inView(card, () => {
        gsap.to(bars, { '--grow': 1, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.2, clearProps: '--grow' });
      }, { rootMargin: '0px 0px -12% 0px' }));
    }
    return () => { cleanups.forEach((fn) => fn()); triggers.forEach((st) => st.kill()); };
  });
}
