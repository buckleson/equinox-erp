// js/sections/proof.js  owner: Dev A
// Ticker: pause button and off-screen pause. The marquee itself is CSS.
import { qs, on } from '../core/dom.js';

export default function init(root) {
  if (!root) return;
  const ticker = qs('.ticker', root);
  const toggle = qs('.ticker__toggle', root);
  if (!ticker) return;

  if (toggle) {
    const label = qs('.visually-hidden', toggle);
    on(toggle, 'click', () => {
      const paused = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', String(paused));
      if (label) label.textContent = paused ? 'Play numbers' : 'Pause numbers';
    });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) delete ticker.dataset.offscreen;
      else ticker.dataset.offscreen = '';
    }).observe(ticker);
  }
}
