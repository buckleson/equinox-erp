// js/sections/why.js  owner: Dev D
// Word-by-word highlight of the statement, scrubbed to scroll (desktop with a fine pointer; elsewhere the statement stays ink),
// the benefits rise (rail slides in from the right on phones), the icon rings pop, and the phone rail gets its counter.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { env, motion, ui }) {
  if (!root) return;
  ui.rail(qs('[data-rail]', root));

  const statement = qs('.why__statement', root);
  const benefits = qsa('.why__benefit', root);
  const cta = qs('.why__cta', root);

  // The statement highlight is a scrub that needs SplitText (not in the page bundle, a few KB loaded on demand): desktop
  // with a fine pointer only (V4 audit F4, F8). Elsewhere the statement stays ink.
  if (statement && motion.ScrollTrigger && motion.enabled && env.desk()) {
    motion.load('SplitText').then((SplitText) => {
      if (!SplitText) return;
      motion.inView(statement, () => motion.media('desk', () => {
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
    const { gsap } = motion;
    motion.rise([...benefits, cta].filter(Boolean), { y: 24, stagger: 0.05 });
    const rings = qsa('.icon-ring', root);
    const pop = gsap.from(rings, { scale: 0.86, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.05, clearProps: 'transform', paused: true });
    const grid = qs('.why__grid', root);
    const st = grid ? motion.enter([grid], () => pop.play(), { start: 'top 80%' }) : [];
    return () => { pop.revert(); st.forEach((t) => t.kill()); };
  });

  motion.media('mob', () => {
    const { gsap } = motion;
    const rail = qs('.why__rail', root);
    const rings = qsa('.icon-ring', root);
    const slide = gsap.from(benefits, { x: 32, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05, clearProps: 'transform,opacity,visibility', paused: true });
    const pop = gsap.from(rings, { scale: 0.86, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.05, clearProps: 'transform', paused: true });
    const st = rail ? motion.enter([rail], () => { slide.play(); pop.play(); }) : [];
    const cta2 = cta ? motion.rise(cta, { y: 16 }) : [];
    return () => { slide.revert(); pop.revert(); st.forEach((t) => t.kill()); cta2.forEach((t) => t.kill()); };
  });
}
