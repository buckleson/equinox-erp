// Fig 2 outputs: the inline partial (light set) and its preview page.
import { k } from "./lib.mjs";
import { buildMandate, fitPoints, VIEW, STEPS } from "./mandate.mjs";
import { LIGHT } from "./palette.mjs";

export async function run({ add, standalone, previewPage, AUDIT, PREVIEW, sizeOf }) {
  const label = "Isometric model of one office floor, the mandate desk: a floor plate on feet with an owner's round table at the centre and six stations around it, each joined to the table by a conduit. The stations are strategy and pricing, brand and lead generation, the sales gallery, the partner hub, the CRM vault and the MIS board.";
  const P = k.fitProjection(fitPoints(), VIEW.width, VIEW.height, { pad: 16, azimuth: 45, elevation: 34 });
  const S = buildMandate(P);
  S.settle();
  if (AUDIT) S.audit();
  const body = S.emit({ finalStep: STEPS - 1 });
  const svg = `<svg class="iso-svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="img" aria-label="${label}">${body}</svg>\n`;
  // The page ships a lazy <img> (PERF, SEO-PLAN 6.2); figure.js swaps in the full inline markup near the viewport.
  // The file is the same finished figure with its own styles (standalone), parts that exit hidden as in figure.css.
  // Valid XML for <img> use: boolean attributes (data-lit) get an empty value.
  const file = standalone(body, { width: VIEW.width, height: VIEW.height, label, set: LIGHT })
    .replace("</style>", ".fig-part[data-exit]{opacity:0;visibility:hidden}.iso-line[data-flow-from]{stroke-dasharray:2 6}</style>")
    .replace(/ (data-lit|data-flow)(?=[\s>\/])/g, ' $1=""');
  add("assets/figures/mandate.svg", file);
  add("src/partials/figures/mandate.html", `<img class="iso-svg" src="assets/figures/mandate.svg" width="${VIEW.width}" height="${VIEW.height}" alt="${label}" loading="lazy" decoding="async" data-lazy-figure>\n`);
  console.log(`mandate: ${S.items.length} parts, ${sizeOf(svg)}`);
  if (PREVIEW) add("tools/figures/out/mandate.html", previewPage("Fig 2 mandate (light)", svg, LIGHT, "#eeece5"));
}
