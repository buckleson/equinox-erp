// js/sections/model.js  owner: WS-2
// #model (V3-PLAN § 3.3): the champagne line draws and the seven rings pop in (desktop and tablet); on phones the vertical
// line is scrubbed to the list's transit and each ring lights as it crosses 70 % of the viewport (data-lit). The comparison
// cards rise, then the STORIES checks draw (P9) and the typical rows dim. Reduced motion and no JS: everything authored lit.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const { gsap, ScrollTrigger, DrawSVGPlugin } = motion;
  if (!gsap || !ScrollTrigger) return;

  const stagesEl = qs('.model__stages', root);
  const line = qs('.model__line', root);
  const rings = qsa('.stage__ring', root);
  const texts = qsa('.stage__name, .stage__desc', root);
  const cards = qsa('.compare__card', root);
  const typical = qsa('.compare__card[data-lane="typical"] li', root);
  const checks = qsa('.compare__card--win li .icon path', root);
  const compare = qs('.compare', root);

  // Comparison: cards rise, then checks draw and the typical rows settle to .55 (a motion-only dim).
  const comparison = () => {
    motion.rise(cards, { stagger: 0.12 });
    if (!compare) return;
    const tl = gsap.timeline({ scrollTrigger: { trigger: compare, start: 'top 80%', once: true }, defaults: { ease: 'power2.out' } });
    tl.to(typical, { opacity: 0.55, duration: 0.6, stagger: 0.12 }, 0.2);
    if (DrawSVGPlugin && checks.length) {
      tl.fromTo(checks, { drawSVG: '0% 0%' }, {
        drawSVG: '0% 100%', duration: 1, stagger: 0.12, ease: 'power2.inOut',
        onComplete: () => gsap.set(checks, { clearProps: 'strokeDasharray,strokeDashoffset' }),
      }, 0.3);
    }
    return () => { gsap.set(typical, { clearProps: 'opacity' }); gsap.set(checks, { clearProps: 'strokeDasharray,strokeDashoffset' }); };
  };

  // ---- Tablet and desktop ----
  motion.media('wide', () => {
    if (stagesEl) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: stagesEl, start: 'top 80%', once: true } });
      if (line) tl.from(line, { scaleX: 0, duration: 1.2, ease: 'power2.inOut', clearProps: 'transform' }, 0);
      tl.from(rings, { scale: 0.6, autoAlpha: 0, duration: 0.5, ease: 'back.out(1.7)', stagger: 0.1, clearProps: 'transform,opacity,visibility' }, 0.1);
    }
    motion.rise(texts, { stagger: 0.06 });
    const undo = comparison();
    return () => { gsap.set(rings, { clearProps: 'transform,opacity,visibility' }); if (undo) undo(); };
  });

  // ---- Phones: the timeline lights as you scroll ----
  motion.media('mob', () => {
    const lit = (ring, on) => ring.toggleAttribute('data-lit', on);
    if (stagesEl && line) {
      gsap.fromTo(line, { scaleY: 0 }, {
        scaleY: 1, ease: 'none',
        scrollTrigger: { trigger: stagesEl, start: 'top 70%', end: 'bottom 70%', scrub: true },
      });
    }
    rings.forEach((ring) => {
      lit(ring, false);
      ScrollTrigger.create({ trigger: ring, start: 'top 70%', onEnter: () => lit(ring, true), onLeaveBack: () => lit(ring, false) });
    });
    motion.rise(texts, { y: 12, stagger: 0.06 });
    const undo = comparison();
    return () => { rings.forEach((ring) => lit(ring, true)); gsap.set(line, { clearProps: 'transform' }); if (undo) undo(); };
  });
}
