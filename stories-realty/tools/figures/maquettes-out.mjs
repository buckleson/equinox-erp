// The seven gallery maquettes plus two navy variants (V2-PLAN 6.6): standalone SVGs, transparent ground.
import { k } from "./lib.mjs";
import { maquettes, TYPES, VIEW } from "./maquettes.mjs";
import { LIGHT, NAVY } from "./palette.mjs";

const LABEL = {
  villa: "Architect's maquette of three two-storey villas with a pool, a pergola, garden walls and trees.",
  plots: "Architect's maquette of a plotted layout with a road loop, an entrance arch, corner pegs and trees.",
  senior: "Architect's maquette of a low-rise courtyard block with a ramp, benches and a garden.",
  branded: "Architect's maquette of a slim tower on a podium with a porte-cochere canopy and a crown of fins.",
  resort: "Architect's maquette of cottages around a pool with a deck and palms.",
  pavilion: "Architect's maquette of an experience-centre pavilion: a glass box under a roof overhang with a model table inside.",
  desk: "An architect's presentation table: a drawing board with a site plan, a scale ruler, rolled drawings and pegs.",
};

export async function run({ add, standalone, previewPage, AUDIT, PREVIEW, sizeOf }) {
  const only = process.argv.includes("--type") ? process.argv[process.argv.indexOf("--type") + 1] : null;
  for (const type of TYPES) {
    if (only && only !== type) continue;
    const def = maquettes[type]();
    const P = k.fitProjection(def.points, VIEW.width, VIEW.height, { pad: 28, azimuth: 45, elevation: 30 });
    const S = def.build(P);
    S.settle();
    if (AUDIT) { console.log(`-- ${type}`); S.audit(); }
    const body = S.emit({ standalone: true });
    const variants = [["", LIGHT]];
    if (type === "branded" || type === "desk") variants.push(["-dark", NAVY]);
    for (const [suffix, set] of variants) {
      const svg = standalone(body, { width: VIEW.width, height: VIEW.height, label: LABEL[type], set });
      add(`assets/figures/type-${type}${suffix}.svg`, svg);
      if (PREVIEW) add(`tools/figures/out/type-${type}${suffix}.html`, previewPage(`${type}${suffix}`, svg, set, suffix ? "#0e1c2b" : "#f2f0ea"));
    }
    console.log(`type-${type}: ${S.items.length} parts, ${sizeOf(standalone(body, { width: 480, height: 360, label: LABEL[type] }))}`);
  }
}
