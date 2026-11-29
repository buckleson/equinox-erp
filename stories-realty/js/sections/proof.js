// js/sections/proof.js  owner: WS-B
// The wordmark marquee (V2-PLAN § 7.2): ui.marquee clones the list, runs the CSS loop and owns every pause
// (hover, focus, touch hold, the toggle, off-screen). Without JS, GSAP or with reduced motion the list stays a
// static wrapping grid with all 22 names.
import { qs } from '../core/dom.js';

export default function init(root, { ui }) {
  if (!root || !ui) return;
  ui.marquee(qs('[data-marquee]', root));
}
