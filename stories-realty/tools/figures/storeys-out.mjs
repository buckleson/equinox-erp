// Fig 1 outputs: the inline partial (navy set), the hero still (light set), preview pages.
import { Scene, k } from "./lib.mjs";
import { buildStoreys, fitPoints, VIEW, STEPS } from "./storeys.mjs";

export async function run({ add, standalone, previewPage, AUDIT, PREVIEW, LIGHT, NAVY, sizeOf }) {
  const label = "Isometric site model of a seven-storey building rising storey by storey on its plot with a tower crane, a site office, a road and a roof garden. Each storey stands for a stage of the STORIES Model: Position, Launch, Generate, Activate, Convert, Collect and Advocate.";
  const P = k.fitProjection(fitPoints().concat([[-104, 100, 250]]), VIEW.width, VIEW.height, { pad: 14, azimuth: 40, elevation: 30 });
  const S = buildStoreys(P);
  S.settle();
  if (AUDIT) S.audit();
  const body = S.emit({ finalStep: STEPS - 1 });
  const svg = `<svg class="iso-svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="img" aria-label="${label}">${body}</svg>\n`;
  add("src/partials/figures/storeys.html", svg);
  console.log(`storeys: ${S.items.length} parts, ${sizeOf(svg)}`);

  // hero still: final pose, no crane, no scaffold, light set, 640 x 640
  const HP = k.fitProjection(fitPoints().concat([[0, 0, 200]]), 640, 640, { pad: 18, azimuth: 40, elevation: 30 });
  const H = buildStoreys(HP, { hero: true });
  H.settle();
  const hbody = H.emit({ finalStep: STEPS - 1, standalone: true });
  add("assets/figures/storeys-finished.svg", standalone(hbody, { width: 640, height: 640, label: "The STORIES Model as a finished building: seven storeys on an architect's site model, crowned with the STORIES star.", set: LIGHT }));
  console.log(`storeys-finished: ${H.items.length} parts`);

  if (PREVIEW) {
    add("tools/figures/out/storeys.html", previewPage("Fig 1 storeys (navy)", svg, NAVY, "#0e1c2b"));
    add("tools/figures/out/storeys-hero.html", previewPage("Fig 1 hero still (light)", standalone(hbody, { width: 640, height: 640, label: "hero", set: LIGHT }), LIGHT));
  }
}
