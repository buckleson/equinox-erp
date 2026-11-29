// Fig 2 outputs: the inline partial (light set) and its preview page.
import { k } from "./lib.mjs";
import { buildMandate, fitPoints, VIEW, STEPS } from "./mandate.mjs";
import { LIGHT } from "./palette.mjs";

export async function run({ add, previewPage, AUDIT, PREVIEW, sizeOf }) {
  const label = "Isometric model of one office floor, the mandate desk: a floor plate on feet with an owner's round table at the centre and six stations around it, each joined to the table by a conduit. The stations are strategy and pricing, brand and lead generation, the sales gallery, the partner hub, the CRM vault and the MIS board.";
  const P = k.fitProjection(fitPoints(), VIEW.width, VIEW.height, { pad: 16, azimuth: 45, elevation: 34 });
  const S = buildMandate(P);
  S.settle();
  if (AUDIT) S.audit();
  const body = S.emit({ finalStep: STEPS - 1 });
  const svg = `<svg class="iso-svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="img" aria-label="${label}">${body}</svg>\n`;
  add("src/partials/figures/mandate.html", svg);
  console.log(`mandate: ${S.items.length} parts, ${sizeOf(svg)}`);
  if (PREVIEW) add("tools/figures/out/mandate.html", previewPage("Fig 2 mandate (light)", svg, LIGHT, "#eeece5"));
}
