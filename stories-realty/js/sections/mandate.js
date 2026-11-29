// #mandate: Anatomy of a mandate. The shared sticky-figure runtime does all the work (js/core/figure.js).
import { qs } from '../core/dom.js';
import { figure } from '../core/figure.js';

export default function init(root, ctx) {
  if (!root) return;
  figure(qs('[data-story]', root), ctx);
}
