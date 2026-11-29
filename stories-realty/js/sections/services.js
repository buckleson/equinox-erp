// js/sections/services.js  owner: Dev B
// Spotlight: tracks the pointer over each tile as --mx/--my (fine pointers, motion allowed).
import { qsa, on } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const tiles = qsa('.services__tile', root);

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
      return () => {
        offEnter();
        offMove();
        if (frame) cancelAnimationFrame(frame);
        tile.style.removeProperty('--mx');
        tile.style.removeProperty('--my');
      };
    });
    return () => offs.forEach((off) => off());
  });
}
