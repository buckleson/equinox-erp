// js/sections/why.js  owner: Dev D
// Word-by-word highlight of the statement, scrubbed to scroll. Without motion the statement stays ink.
import { qs } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const statement = qs('.why__statement', root);
  if (!statement || !motion.SplitText || !motion.ScrollTrigger) return;

  motion.media(() => {
    const { gsap, SplitText } = motion;
    const muted = getComputedStyle(document.documentElement).getPropertyValue('--color-muted').trim() || '#566871';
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
  });
}
