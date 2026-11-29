// js/sections/services.js  owner: WS-C
// Services (V2-PLAN 7.7): phone snap rail (ui.rail: counter, buttons, data-active), glow-border tiles that
// follow the pointer (W10), tile reveals, and the lead tile's step line drawn as its card enters.
import { qs, qsa, on } from '../core/dom.js';
import { rail } from '../core/ui.js';

export default function init(root, { motion }) {
  if (!root) return;
  const railRoot = qs('[data-rail]', root);
  const track = qs('.rail__track', root);
  const tiles = qsa('.services__tile', root);
  if (!tiles.length) return;

  // Behaviour that works without motion: counter, buttons and the active card.
  if (railRoot) rail(railRoot);

  // ---- Lead strip: the line draws (P9) and the four nodes pop once the lead card is in view (and active on phones) ----
  const lead = qs('.services__tile--lead', root);
  const nodes = lead ? qsa('.services__node', lead) : [];
  function prepareStrip(pathSel) {
    const { gsap, DrawSVGPlugin } = motion;
    const path = lead && qs(pathSel, lead);
    if (!path) return null;
    gsap.set(nodes, { scale: 0, transformOrigin: '50% 50%' });
    if (DrawSVGPlugin) gsap.set(path, { drawSVG: '0% 0%' });
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const tl = gsap.timeline();
      if (DrawSVGPlugin) tl.to(path, { drawSVG: '0% 100%', duration: 1.2, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, 0);
      tl.to(nodes, { scale: 1, duration: 0.4, ease: 'back.out(1.7)', stagger: 0.15, clearProps: 'transform' }, 0.1);
    };
  }

  // ---- Tablet and desktop: mask reveal per tile (P3), the ring settles, the strip draws, the glow follows ----
  motion.media('wide', () => {
    const { gsap } = motion;
    const rings = qsa('.services__ring', root);
    gsap.set(rings, { scale: 0.8 });
    const stops = tiles.map((tile) => motion.inView(tile, () => {
      const ring = qs('.services__ring', tile);
      gsap.to(ring, { scale: 1, duration: 0.9, ease: 'expo.out', delay: 0.18, clearProps: 'transform' });
    }, { rootMargin: '0px 0px -10% 0px' }));
    const triggers = motion.unmask(tiles);

    const play = prepareStrip('.services__line-h');
    if (play && lead) stops.push(motion.inView(lead, play, { rootMargin: '0px 0px -15% 0px' }));
    motion.refresh();
    return () => { stops.forEach((stop) => stop()); triggers.forEach((st) => st.kill()); };
  });

  // ---- Phone: the rail slides in once; the strip draws when the lead card is the active one ----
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
    const play = prepareStrip('.services__line-v');
    if (play && lead) {
      let seen = false;
      const check = () => { if (seen && lead.hasAttribute('data-active')) { mo.disconnect(); play(); } };
      const mo = new MutationObserver(check);
      mo.observe(lead, { attributes: true, attributeFilter: ['data-active'] });
      stops.push(motion.inView(lead, () => { seen = true; check(); }, { rootMargin: '0px 0px -10% 0px' }), () => mo.disconnect());
    }
    return () => stops.forEach((stop) => stop());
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
