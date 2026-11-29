// js/sections/faq.js  owner: Dev D
// Native <details> does the work. This only mirrors the state onto data-state for styling hooks and keeps layout fresh.
import { qs, qsa, on } from '../core/dom.js';

export default function init(root, { motion }) {
  if (!root) return;
  qsa('details.faq__item', root).forEach((item) => {
    item.dataset.state = item.open ? 'open' : 'closed';
    on(qs('summary', item), 'click', () => { item.dataset.toggled = ''; });
    on(item, 'toggle', () => {
      item.dataset.state = item.open ? 'open' : 'closed';
      motion.refresh();
    });
  });
}
