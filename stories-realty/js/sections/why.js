// js/sections/why.js  owner: Dev D
// Word-by-word highlight of the statement, scrubbed to scroll (all tiers; without motion the statement stays ink),
// the benefits rise (rail slides in from the right on phones), the icon rings pop, and the phone rail gets its counter.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion, ui }) {
  if (!root) return;
  ui.rail(qs('[data-rail]', root));

  const statement = qs('.why__statement', root);
  const benefits = qsa('.why__benefit', root);
  const cta = qs('.why__cta', root);

  // SplitText is not in the page bundle: it loads on demand (a few KB, off the critical path); without it the statement stays ink.
  if (statement && motion.ScrollTrigger && motion.enabled) {
    motion.load('SplitText').then((SplitText) => {
      if (!SplitText) return;
      motion.inView(statement, () => motion.media(() => {
        const { gsap } = motion;
        const muted = getComputedStyle(document.documentElement).getPropertyValue('--color-muted').trim() || '#5b6672';
        SplitText.create(statement, {
          type: 'words',
          autoSplit: true,
          onSplit(self) {
            return gsap.from(self.words, {
              color: muted,
              ease: 'none',
              stagger: 0.1,
              scrollTrigger: { trigger: statement, start: 'top 80%', end: 'bottom 45%', scrub: true },
            });
          },
        });
      }), { rootMargin: '0px 0px 60% 0px' });
    });
  }

  motion.media('wide', () => {
    motion.rise([...benefits, cta].filter(Boolean), { y: 24, stagger: 0.05 });
    const rings = qsa('.icon-ring', root);
    const pop = motion.gsap.from(rings, {
      scale: 0.86, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.05, clearProps: 'transform',
      scrollTrigger: { trigger: qs('.why__grid', root), start: 'top 80%', once: true },
    });
    return () => pop.revert();
  });

  motion.media('mob', () => {
    const { gsap } = motion;
    const tween = gsap.from(benefits, {
      x: 32, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05, clearProps: 'transform,opacity,visibility',
      scrollTrigger: { trigger: qs('.why__rail', root), start: 'top 88%', once: true },
    });
    const ring = gsap.from(qsa('.icon-ring', root), {
      scale: 0.86, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.05, clearProps: 'transform',
      scrollTrigger: { trigger: qs('.why__rail', root), start: 'top 88%', once: true },
    });
    const cta2 = cta ? motion.rise(cta, { y: 16 }) : [];
    return () => { tween.revert(); ring.revert(); cta2.forEach((t) => t.kill()); };
  });
}
