// js/sections/about.js  owner: WS-2
// #about "Who we are" (V3-PLAN § 3.1): the portrait frame unmasks (P3) while the champagne offset frame slides out from
// under it, the star drifts (P4), the copy and the associations rise (P2). The authored HTML is the end state.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const { gsap } = motion;
  if (!gsap) return;

  const frame = qs('.about__frame', root);
  const offset = qs('.about__offset', root);
  const mark = qs('.about__mark', root);
  const copy = qsa('.about__quote, .about__bio, .about__assoc', root);
  const marks = qsa('.about__marks li', root);

  const setup = (slow) => {
    const dist = parseFloat(getComputedStyle(root).getPropertyValue('--off')) || 0;
    if (frame) {
      motion.unmask(frame);
      if (offset && dist) {
        const slide = gsap.from(offset, { x: -dist, y: -dist, duration: slow ? 0.9 : 0.7, ease: 'expo.out', delay: 0.15, clearProps: 'transform', paused: true });
        motion.enter([frame], () => slide.play());
      }
      // The star drift is a scrub: tablet and desktop only (V4 audit F4).
      if (mark && slow) motion.parallax(mark, { amount: 6, trigger: frame });
    }
    motion.rise(copy, { stagger: 0.08 });
    motion.rise(marks, { y: 8, stagger: 0.04 });
  };
  motion.media('wide', () => setup(true));
  motion.media('mob', () => setup(false));
}
