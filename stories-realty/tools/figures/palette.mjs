// Anatomy palette for the standalone SVGs (hero still, maquettes). One source of truth for figure builds:
// these values MUST match css/tokens.css (--anatomy-* light set, --anatomy-navy-* navy set). The inline
// figures never use this file: they read the same values from the tokens at run time.
import { ISO_CSS } from "./kit/iso-kit.mjs";

export const LIGHT = {
  paper: "#fcfbf8", face: "#fefdfb", top: "#ffffff",
  "shade-0": "#d9d4c8", "shade-1": "#e3dfd5", "shade-2": "#ebe8e0", "shade-3": "#f3f1ec",
  "lit-top": "#ffffff", "lit-shade": "#eef1f4",
  hi: "#1d2a36", mid: "#8b8f93", lo: "#b6b5ae", faint: "#d7d3c9", lit: "#2b5677", seal: "#c8a464",
  halo: "#8a8576", "halo-opacity": "0.28", dot: "#3a3f45",
};
export const NAVY = {
  paper: "#132c42", face: "#1b3650", top: "#1e3a55",
  "shade-0": "#10263a", "shade-1": "#13293e", "shade-2": "#162d43", "shade-3": "#193148",
  "lit-top": "#24435f", "lit-shade": "#1d3a55",
  hi: "#e9e6dd", mid: "#7f8e9c", lo: "#4a5d70", faint: "#2c4459", lit: "#e2c48a", seal: "#c8a464",
  halo: "#050d16", "halo-opacity": "0.8", dot: "#e9e6dd",
};

const vars = (set) => Object.entries(set).map(([k, v]) => `--anatomy-${k}:${v}`).join(";");

// The kit's structural rules (everything except the theme blocks, the plate card and the legend), plus our
// extras (lamp, glass, seal, inlay), with the palette set as custom properties on the root svg.
export function standaloneCss(set = LIGHT) {
  const rules = ISO_CSS
    .replace(/\.iso\{[^}]*\}/, "")
    .replace(/\.iso\[data-theme="light"\]\{[^}]*\}/, "")
    .split("\n")
    .filter((line) => line && !/^\.iso-(figure|plate|legend|keys?|swatch)|^@media \(max-width:560px\)|iso-face-text|iso-dots circle\[data-pulse\]|^@keyframes iso-pulse/.test(line))
    .join("");
  return `.iso{${vars(set)};--anatomy-weight:.6px}${rules}${EXTRA_CSS}`;
}

// Shared by css/figure.css (as tokens) and the standalone files (as the palette above).
export const EXTRA_CSS = [
  ".iso-halo{filter:none;transform:none;opacity:calc(var(--anatomy-halo-opacity)*.5)}",
  ".iso-glass{fill:var(--anatomy-shade-1);stroke:none}",
  ".iso-lamp{fill:var(--anatomy-lit);stroke:none;opacity:.5}",
  ".iso-seal{fill:var(--anatomy-seal);stroke:none}",
  ".iso-ink{fill:var(--anatomy-faint);stroke:none}",
  ".iso-pane{fill:var(--anatomy-top);stroke:none;opacity:.22}",
  ".iso-seal>.iso-fill{fill:var(--anatomy-paper)}",
  ".iso-seal>.iso-top,.iso-seal>.iso-shade{fill:var(--anatomy-seal)}",
  ".iso-seal>.iso-shade[data-shade=\"0\"]{fill-opacity:.5}.iso-seal>.iso-shade[data-shade=\"1\"]{fill-opacity:.62}.iso-seal>.iso-shade[data-shade=\"2\"]{fill-opacity:.76}.iso-seal>.iso-shade[data-shade=\"3\"]{fill-opacity:.88}",
  ".iso-seal>.iso-edge{stroke:var(--anatomy-seal)}",
  ".fig-part[data-lit] .iso-fill{fill:var(--anatomy-face)}.fig-part[data-lit] .iso-top{fill:var(--anatomy-lit-top)}.fig-part[data-lit] .iso-shade{fill:var(--anatomy-lit-shade)}.fig-part[data-lit] .iso-edge{stroke:var(--anatomy-lit)}",
  ".fig-part[data-lit] .iso-seal>.iso-top,.fig-part[data-lit] .iso-seal>.iso-shade{fill:var(--anatomy-seal)}",
  ".iso-needle{stroke-width:1.1}",
  ".iso-pivot{fill:none;stroke:none}",
  ".iso-star{fill:var(--anatomy-seal);stroke:var(--anatomy-seal);stroke-width:.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}",
  ".iso-star-in{fill:var(--anatomy-paper);stroke:var(--anatomy-hi);stroke-width:.5;stroke-linejoin:round;vector-effect:non-scaling-stroke}",
  ".fig-part[data-lit] .iso-star{stroke:var(--anatomy-lit);stroke-width:1.1}",
].join("");
