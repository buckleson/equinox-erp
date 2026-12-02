// js/sections/services.js  owner: WS-2
// #services (V3-PLAN § 3.2): phone snap rail (ui.rail: counter, buttons, data-active), glow-border wells that follow the
// pointer (W10), tile reveals (P3) with the icon ring settling, the practice chips rising, the band figure counting
// (automatic, data-count). The authored HTML is the end state; tile clicks are handled by contact.js (data-interest).
import { qs, qsa, on } from '../core/dom.js';
import { rail } from '../core/ui.js';

export default function init(root, { motion }) {
  if (!root) return;
  const railRoot = qs('[data-rail]', root);
  const track = qs('.rail__track', root);
  const tiles = qsa('.pillar', root);
  if (!tiles.length) return;

  // Behaviour that works without motion: counter, buttons and the active card.
  if (railRoot) rail(railRoot);

  const chips = qsa('.pillar__chips .chip', root);
  const chipsRise = () => {
    const holder = qs('.pillar--practices', root);
    if (chips.length && holder) motion.rise(chips, { y: 8, stagger: 0.04 });
  };

  // ---- Tablet and desktop: mask reveal per tile (P3), the ring settles, chips rise ----
  motion.media('wide', () => {
    const { gsap } = motion;
    const rings = qsa('.pillar__ring', root);
    gsap.set(rings, { scale: 0.8 });
    const stops = tiles.map((tile) => motion.inView(tile, () => {
      const ring = qs('.pillar__ring', tile);
      gsap.to(ring, { scale: 1, duration: 0.9, ease: 'expo.out', delay: 0.18, clearProps: 'transform' });
    }, { rootMargin: '0px 0px -10% 0px' }));
    const triggers = motion.unmask(tiles);
    chipsRise();
    motion.refresh();
    return () => { stops.forEach((stop) => stop()); triggers.forEach((st) => st.kill()); gsap.set(rings, { clearProps: 'transform' }); };
  });

  // ---- Phone: the rail slides in once; the band and practices tiles open top-down (P3) ----
  motion.media('mob', () => {
    const { gsap } = motion;
    const stops = [];
    const cards = track ? qsa('.rail__item', track) : [];
    if (cards.length) {
      gsap.set(cards, { x: 40, autoAlpha: 0 });
      stops.push(motion.inView(railRoot || track, () => {
        gsap.to(cards, { x: 0, autoAlpha: 1, duration: 0.7, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
      }, { rootMargin: '0px 0px -8% 0px' }));
      stops.push(() => gsap.set(cards, { clearProps: 'transform,opacity,visibility' }));
    }
    const extra = motion.unmask(qsa('.pillar--band, .pillar--practices', root));
    chipsRise();
    return () => { stops.forEach((stop) => stop()); extra.forEach((st) => st.kill()); };
  });

  // ---- Fine pointer: --mx/--my follow the pointer (rAF-throttled), the CSS fades the glow in ----
  motion.media('(hover: hover) and (pointer: fine)', () => {
    const offs = tiles.map((tile) => {
      let rect = null;
      let frame = 0;
      let x = 0;
      let y = 0;
      const paint = () => {
        frame = 0;
        tile.style.setProperty('--mx', `${x}px`);
        tile.style.setProperty('--my', `${y}px`);
      };
      const offEnter = on(tile, 'pointerenter', () => { rect = tile.getBoundingClientRect(); }, { passive: true });
      const offMove = on(tile, 'pointermove', (event) => {
        if (!rect) rect = tile.getBoundingClientRect();
        x = event.clientX - rect.left;
        y = event.clientY - rect.top;
        if (!frame) frame = requestAnimationFrame(paint);
      }, { passive: true });
      const offLeave = on(tile, 'pointerleave', () => { rect = null; }, { passive: true });
      return () => {
        offEnter(); offMove(); offLeave();
        if (frame) cancelAnimationFrame(frame);
        tile.style.removeProperty('--mx');
        tile.style.removeProperty('--my');
      };
    });
    return () => offs.forEach((off) => off());
  });
}
