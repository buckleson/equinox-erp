// js/sections/cases.js  owner: Dev C
// Filter chips for the case index: aria-pressed toggles, hidden cards, live count, entering animation.
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  const buttons = qsa('.filter[data-filter]', root);
  const cards = qsa('.case', root);
  const grid = qs('.cases__grid', root);
  const count = qs('.cases__count', root);
  const empty = qs('.cases__empty', root);
  if (!buttons.length || !cards.length || !grid) return;

  let play = null; // set while motion is allowed (reduced motion and breakpoint changes revert it)
  motion.media(() => {
    play = (entering) => {
      motion.gsap.from(entering.slice(0, 12), {
        autoAlpha: 0,
        y: 8,
        duration: 0.3,
        ease: 'power3.out',
        stagger: 0.03,
        clearProps: 'opacity,visibility,transform',
        overwrite: 'auto',
      });
    };
    return () => { play = null; };
  });

  function apply(filter, animate) {
    const entering = [];
    let shown = 0;
    for (const card of cards) {
      const match = filter === 'all' || card.dataset.category === filter;
      if (match) shown += 1;
      if (match && card.hidden) entering.push(card);
      card.hidden = !match;
    }
    grid.dataset.filter = filter;
    if (count) count.textContent = `Showing ${shown} ${shown === 1 ? 'project' : 'projects'}`;
    if (empty) empty.hidden = shown !== 0;
    if (animate && play && entering.length) play(entering);
    motion.refresh();
  }

  for (const button of buttons) {
    on(button, 'click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      apply(button.dataset.filter, true);
    });
  }

  // Arrow keys move between chips (focus only; Enter or Space applies).
  const group = qs('.cases__filters', root);
  if (group) {
    on(group, 'keydown', (event) => {
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      let next = -1;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % buttons.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      if (next < 0) return;
      event.preventDefault();
      buttons[next].focus();
    });
  }
}
