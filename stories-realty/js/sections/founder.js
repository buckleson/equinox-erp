// js/sections/founder.js  owner: WS-B
// #founder (V2-PLAN § 7.5): the quote rises line by line, its mark settles, the associations rise (rail on phones).
// The photo, when the build injected one, unmasks. The authored HTML is the end state.
import { qs, qsa } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root || !motion.gsap) return;
  const quote = qs('.founder__blockquote p', root);
  const mark = qs('.founder__mark', root);
  const photo = qs('.founder__photo', root);

  const common = () => {
    const { gsap, SplitText } = motion;
    if (quote && SplitText) {
      SplitText.create(quote, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 100, duration: 0.8, ease: 'expo.out', stagger: 0.07,
          scrollTrigger: { trigger: quote, start: 'top 85%', once: true },
        }),
      });
    }
    if (mark) {
      gsap.from(mark, {
        scale: 0.85, autoAlpha: 0, duration: 0.5, ease: 'back.out(1.7)', clearProps: 'opacity,visibility,transform',
        scrollTrigger: { trigger: mark, start: 'top 88%', once: true },
      });
    }
    if (photo) motion.unmask(photo);
  };

  motion.media('wide', () => {
    common();
    motion.rise(qsa('.founder__assoc .rail__item', root), { stagger: 0.05 });
  });

  motion.media('mob', () => {
    const { gsap } = motion;
    common();
    const items = qsa('.founder__assoc .rail__item', root);
    if (items.length) {
      gsap.from(items, {
        x: 32, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05, clearProps: 'opacity,visibility,transform',
        scrollTrigger: { trigger: items[0], start: 'top 90%', once: true },
      });
    }
  });
}
