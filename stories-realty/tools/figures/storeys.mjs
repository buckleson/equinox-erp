// Fig 1 "The STORIES Model, built": a seven-storey building on an architect's site model.
// Truth table (V2-PLAN 6.3, 8.3): step 0 empty site; step n adds storey n (the stage it stands for) plus the
// site details that stage brings. Camera azimuth 40, elevation 30. Everything is authored at its FINAL pose;
// the runtime starts parts at data-m offsets (screen px) and brings them home.
import { Scene, k, G, A, screenOf, poly, polys, outlineOf, haloStack, byDepth, rad } from "./lib.mjs";

export const STEPS = 8;
export const VIEW = { width: 640, height: 720 };

// the stage names and the readout form: "Storey 4 of 7, Activate" (also written by figure.js from data-label)
export const STAGES = ["Position", "Launch", "Generate", "Activate", "Convert", "Collect", "Advocate"];

// ---- world ---------------------------------------------------------------------------------------------------------
const PLINTH = { x: -140, y: -150, w: 280, d: 300, r: 9 };          // top at z 0
const SITE = { x: -126, y: -136, w: 252, d: 272, r: 5 };            // ground slab z 0..2
const GZ = 2;                                                       // ground level
const BLD = { x: -52, y: -66, w: 92, d: 132, r: 1.2 };              // building footprint
const BX1 = BLD.x + BLD.w, BY1 = BLD.y + BLD.d;                     // 40, 66
const H = 26;                                                       // storey height
const Z1 = 10;                                                      // first floor level
const zOf = (i) => Z1 + (i - 1) * H;                                // floor level of storey i
const ROOF = zOf(8);                                                // 178
const BAYS = 6, BAY = BLD.d / BAYS;                                 // 22 per bay on the long (+x) face
const BAYS_Y = 4, BAY_Y = BLD.w / BAYS_Y;                           // 23 per bay on the +y face

const drop = (P, dz = 56) => screenOf(P, [0, 0, dz]);

export function fitPoints() {
  const pts = [];
  for (const x of [PLINTH.x, PLINTH.x + PLINTH.w]) for (const y of [PLINTH.y, PLINTH.y + PLINTH.d]) pts.push([x, y, -22], [x, y, 0]);
  return pts;
}

export function buildStoreys(P, { hero = false } = {}) {
  const S = new Scene(P, { hero });
  const D = drop(P);
  const finalStep = STEPS - 1;

  // ======================================================================================================= step 0
  // Plinth: four feet (flange + foot), slab with bevel, groove, corner screws, label plate, ruler strip.
  const feet = byDepth(k.corners(PLINTH, 22), P);
  for (const [x, y] of feet) S.cyl(x, y, 7, -22, 8, { tone: "mid", steps: 16, ground: true, nameBase: "stand.foot", step: 0 });
  const grooveLines = k.lineSvg(k.planOutline(k.insetPlan(PLINTH, 3.6), 0, P, 8), { tone: "faint" });
  const screws = k.corners(PLINTH, 9).map(([x, y]) => k.lineSvg(k.ring(x, y, 2.3, 0, P, 16), { tone: "lo" })).join("")
    + k.dotsSvg(k.pointsAt(k.corners(PLINTH, 9).map(([x, y]) => [x, y, 0]), P), { size: 0.55, tone: "mid" });
  const plinth = S.slab(PLINTH, -14, 14, { tone: "mid", steps: 8, bevel: 1.6, ground: true, name: "stand.plinth", lines: grooveLines + screws, step: 0 });
  S.art(haloStack(P, PLINTH, -22, 8), plinth, { step: 0, name: "halo" });

  // ruler strip along the +x front border, ticks hanging from its inner edge
  const STRIP = { x: 127.5, y: -122, w: 7.5, d: 244, r: 1 };
  const ticks = k.topTicks(-115, 115, 5, 5, STRIP.x, 0.7, [2, 3.8], P, "y");
  S.slab(STRIP, 0, 0.7, { tone: "lo", crease: "none", steps: 2, ground: true, name: "stand.ruler", step: 0,
    lines: k.lineSvg(ticks.minor, { tone: "lo" }) + k.lineSvg(ticks.major, { tone: "mid" }) });
  // label plate on the +y front border: three rule lines (printed text) and two screws
  const LABEL = { x: -64, y: 137.5, w: 84, d: 10, r: 1.2 };
  S.slab(LABEL, 0, 0.9, { tone: "lo", steps: 3, ground: true, name: "stand.label", step: 0,
    lines: k.lineSvg(k.planOutline(k.insetPlan(LABEL, 1.4), 0.9, P, 3), { tone: "faint" })
      + [[-54, 14, 140.7], [-54, 38, 142.9], [-54, 24, 145.1]].map(([x, l, y]) => k.lineSvg(k.lineOnTop([x, y], [x + l, y], 0.9, P), { tone: "lo", free: true })).join("")
      + k.dotsSvg(k.pointsAt([[-61.4, 142.5, 0.9], [17.4, 142.5, 0.9]], P), { size: 0.5, tone: "mid" }) });

  // site: ground slab, road with lane marks, two kerbs
  S.slab(SITE, 0, GZ, { tone: "lo", steps: 4, ground: true, name: "stand.site", step: 0, crease: "faint" });
  const ROAD = { x: 86, y: -136, w: 28, d: 272, r: 0 };
  const lanes = [];
  for (let y = -120; y <= 100; y += 36) lanes.push(k.planOutline({ x: 99.2, y, w: 1.6, d: 16, r: 0.4 }, GZ + 0.5, P, 2));
  S.slab(ROAD, GZ, 0.5, { tone: "lo", steps: 2, name: "stand.road", step: 0, flat: false, crease: "none", lines: lanes.map((d) => k.lineSvg(d, { tone: "faint" })).join("") });
  S.slab({ x: 82, y: -136, w: 4, d: 272, r: 0.6 }, GZ, 2, { tone: "lo", steps: 2, name: "stand.kerbA", step: 0, bevel: 0.4 });
  S.slab({ x: 114, y: -136, w: 4, d: 272, r: 0.6 }, GZ, 2, { tone: "lo", steps: 2, name: "stand.kerbB", step: 0, bevel: 0.4 });

  // two trees (post + dome) on the verge beyond the road
  for (const [x, y] of byDepth([[-110, -112], [58, -112]], P)) {
    S.cyl(x, y, 1.5, GZ, 11, { tone: "mid", steps: 14, nameBase: "tree.post", step: 0 });
    S.ball([x, y, GZ + 11 + 8.8], 9, { tone: "mid", nameBase: "tree.crown", step: 0, steps: 22 });
  }

  // ---- site office cabin (pricing board, gauge and door belong to later steps) -------------------------------------
  const CAB = { x: 48, y: 96, w: 30, d: 30, r: 0.8 };
  const cab = S.slab(CAB, GZ, 22, { tone: "mid", steps: 2, bevel: 0.6, name: "cabin.body", step: 0,
    lines: [
      // door seam (closed outline) on the +y face, window (closed) on the +x face, trim line round the walls
      outlineOf(P, [[CAB.x + 6, CAB.y + CAB.d, GZ], [CAB.x + 6, CAB.y + CAB.d, GZ + 14], [CAB.x + 16, CAB.y + CAB.d, GZ + 14], [CAB.x + 16, CAB.y + CAB.d, GZ]], "lo"),
      poly(P, [[CAB.x + 20, CAB.y + CAB.d, GZ + 8], [CAB.x + 30, CAB.y + CAB.d, GZ + 8], [CAB.x + 30, CAB.y + CAB.d, GZ + 16], [CAB.x + 20, CAB.y + CAB.d, GZ + 16]]),
      poly(P, [[CAB.x + CAB.w, CAB.y + 3, GZ + 8], [CAB.x + CAB.w, CAB.y + 11, GZ + 8], [CAB.x + CAB.w, CAB.y + 11, GZ + 16], [CAB.x + CAB.w, CAB.y + 3, GZ + 16]]),
      k.lineSvg(k.sideSeam(CAB, GZ + 4, P, 2), { tone: "faint" }),
    ].join("") });
  S.slab({ x: CAB.x - 2.5, y: CAB.y - 2.5, w: CAB.w + 5, d: CAB.d + 5, r: 1 }, GZ + 22, 2.6, { tone: "lo", steps: 2, bevel: 0.5, name: "cabin.roof", step: 0 });
  S.slab({ x: CAB.x + 6, y: CAB.y + CAB.d, w: 10, d: 5, r: 0.5 }, GZ, 1.4, { tone: "lo", steps: 2, name: "cabin.step", step: 0 });   // door step

  // wall gauge on the +x wall of the cabin: dial disc facing +x, ticks, hub; the needle is a rotating plane group
  const GA = G.frameOf([CAB.x + CAB.w + 0, CAB.y + 20.5, GZ + 11.5], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const gauge = S.turned(G.frameOf(GA.o, [1, 0, 0], [0, 1, 0], [0, 0, 1]), [[0, 0], [0, 8.4], [3.2, 8.4], [3.2, 0]], { tone: "hi", nameBase: "gauge.puck", step: 0, steps: 28 });
  const gp = (s, r, ang) => G.pointOf(GA, s, r, ang);
  const sp = G.spokesOf(GA, 3.2, 5.6, 7.4, 25, P, { from: rad(-130), to: rad(130) });
  S.art(k.lineSvg(G.circleOf(GA, 3.2, 7.8, P, 40), { tone: "lo" }) + k.lineSvg(G.circleOf(GA, 3.2, 4.6, P, 40), { tone: "faint" })
    + k.lineSvg(Array.isArray(sp) ? sp.join("") : sp, { tone: "lo" }), gauge, { step: 0, name: "gauge.ticks" });
  // needle: drawn in the dial plane, mapped by a matrix, rotated by the runtime between data-angles (degrees)
  const o3 = GA.o, ex = G.pointOf(GA, 3.2, 1, 0), ey = G.pointOf(GA, 3.2, 1, Math.PI / 2);
  const so = k.iso([o3[0] + 3.2, o3[1], o3[2]], P), sx = k.iso([o3[0] + 3.2, o3[1] + 1, o3[2]], P), sy = k.iso([o3[0] + 3.2, o3[1], o3[2] + 1], P);
  const mat = `matrix(${(sx[0] - so[0]).toFixed(3)} ${(sx[1] - so[1]).toFixed(3)} ${(sy[0] - so[0]).toFixed(3)} ${(sy[1] - so[1]).toFixed(3)} ${so[0].toFixed(2)} ${so[1].toFixed(2)})`;
  const needleAngles = [-125, -125, -125, -125, -125, -125, -20, -20];   // swings at step 6, to the end stop
  const needle = `<g transform="${mat}"><g data-needle="" data-angles="${needleAngles.join(" ")}" transform="rotate(${needleAngles[7]})"><circle class="iso-pivot" r="7.6"/><path class="iso-line iso-needle" data-tone="lit" data-free="" d="M-1.6 0H7.6"/></g></g>`
    + k.dotsSvg([so], { size: 1.1, tone: "hi" });
  S.add({ svg: needle, shapes: [A.ball([o3[0] + 3.4, o3[1], o3[2]], 0.6, { name: "gauge.hub" })], at: [o3[0] + 3.4, o3[1], o3[2]], after: gauge, name: "gauge.needle", step: 0 });

  // ---- storey gauge: a post with a ruler face and 7 major ticks, rider moves to the current storey (data-rider) ----
  const gx0 = 120, gy0 = -124;
  const POST = { x: gx0, y: gy0, w: 5, d: 5, r: 0 };
  const postTop = zOf(8) + 6;
  const gTicks = [];
  for (let i = 1; i <= 8; i++) {
    const z = zOf(i);
    gTicks.push(k.segment([POST.x + POST.w, POST.y, z], [POST.x + POST.w, POST.y + (i === 1 || i === 8 ? 4.4 : 3.4), z], P));
  }
  S.slab(POST, GZ, postTop - GZ, { tone: "lo", steps: 2, bevel: 0.4, name: "gauge.post", step: 0, lines: k.lineSvg(gTicks.join(""), { tone: "mid" }) });
  // the rider: a pointer plate fixed to the post's front face; the runtime slides it to the current storey tick
  const RID = { x: POST.x + POST.w, y: POST.y - 1.6, w: 4.2, d: POST.d + 3.2, r: 0.4 };
  S.slab(RID, zOf(7) - 1.8, 3.6, { tone: "hi", steps: 2, bevel: 0.3, name: "gauge.rider", step: 0, cls: "fig-rider",
    ride: Array.from({ length: STEPS }, (_, n) => screenOf(P, [0, 0, -(zOf(7) - zOf(Math.max(1, n)))])[1]).join(" ") });

  // ---- tower crane (hidden in the hero still) -----------------------------------------------------------------------
  buildCrane(S, P);

  // ======================================================================================================= storeys
  for (let i = 1; i <= 7; i++) buildStorey(S, P, i, D);

  // ======================================================================================================= step 1
  // raft foundation + beam ring under storey 1, survey pegs with a string line, pricing board on the cabin roof
  const RAFT = { x: BLD.x - 7, y: BLD.y - 7, w: BLD.w + 14, d: BLD.d + 14, r: 2 };
  S.slab(RAFT, GZ, 4, { tone: "lo", steps: 3, bevel: 0.6, name: "raft", step: 1, enter: "drop", m: screenOf(P, [0, 0, 30]) });
  const ring = [
    { x: BLD.x - 4, y: BLD.y - 4, w: BLD.w + 8, d: 4 }, { x: BLD.x - 4, y: BY1, w: BLD.w + 8, d: 4 },
    { x: BLD.x - 4, y: BLD.y, w: 4, d: BLD.d }, { x: BX1, y: BLD.y, w: 4, d: BLD.d },
  ];
  ring.forEach((p, n) => S.slab({ ...p, r: 0.5 }, GZ + 4, 4, { tone: "mid", steps: 2, bevel: 0.3, name: `beam.${n}`, step: 1, enter: "drop", m: screenOf(P, [0, 0, 30]) }));
  const PEG = [[BLD.x - 16, BLD.y - 16], [BX1 + 16, BLD.y - 16], [BX1 + 16, BY1 + 8], [BLD.x - 16, BY1 + 8]];
  const pegs = PEG.map(([x, y], n) => S.cyl(x, y, 1.6, GZ, 7, { tone: "mid", steps: 12, name: `peg.${n}`, step: 1, enter: "drop", m: screenOf(P, [0, 0, 24]) }));
  const pegTop = PEG.map(([x, y]) => k.iso([x, y, GZ + 7.2], P));
  S.add({ svg: k.lineSvg(k.pathOf(pegTop, true), { tone: "hi" }) + k.dotsSvg(pegTop, { size: 1.1, tone: "hi" }), shapes: [], at: [BLD.x, BLD.y, GZ + 7], after: pegs[3], name: "peg.string", step: 1, enter: "draw" });
  // pricing board on the cabin roof: a board with stepped bars (phased price appreciation)
  const BR = { x: CAB.x + 8, y: CAB.y + 4, w: 2.4, d: 26, r: 0.5 };
  const bz = GZ + 24.6;
  S.slab(BR, bz, 15, { tone: "mid", steps: 2, bevel: 0.4, name: "board", step: 1, enter: "drop", m: screenOf(P, [0, 0, 26]) });
  for (let n = 0; n < 4; n++) S.slab({ x: BR.x + BR.w, y: BR.y + 3 + n * 5.6, w: 1.6, d: 4, r: 0.3 }, bz + 3, 3 + n * 2.6, { tone: "hi", steps: 2, name: `board.bar${n}`, step: 1, enter: "drop", m: screenOf(P, [0, 0, 20]) });

  // ======================================================================================================= step 2
  // hoarding along the plaza: posts, panels, a top rail, three printed rule lines
  const HX = 72;
  const hoardY = [-62, -34, -6, 22, 50, 78];
  hoardY.forEach((y, n) => S.box(HX, y, 2.4, 2.4, GZ, 20, { tone: "mid", r: 0, name: `hoard.post${n}`, step: 2, enter: "drop", m: D }));
  for (let n = 0; n < hoardY.length - 1; n++) {
    const y0 = hoardY[n] + 2.4, y1 = hoardY[n + 1];
    const printed = n === 1 || n === 2 || n === 3
      ? [[GZ + 14, 0.8], [GZ + 11, 0.62], [GZ + 8, 0.45]].map(([z, f]) => k.lineSvg(k.segment([HX + 2, y0 + 3, z], [HX + 2, y0 + 3 + (y1 - y0 - 6) * f, z], P), { tone: "lo", free: true })).join("")
      : "";
    S.slab({ x: HX + 0.4, y: y0, w: 1.6, d: y1 - y0, r: 0.2 }, GZ + 1.4, 17, { tone: "lo", steps: 2, name: `hoard.panel${n}`, step: 2, enter: "drop", m: D, litAt: n === 2 ? 2 : undefined, lines: printed });
  }
  S.slab({ x: HX - 0.2, y: hoardY[0], w: 3, d: hoardY[5] - hoardY[0] + 2.4, r: 0.4 }, GZ + 20, 1.8, { tone: "mid", steps: 2, name: "hoard.rail", step: 2, enter: "drop", m: D });

  // ======================================================================================================= step 3
  // scaffold on the +x face (poles, ledgers, boards), exits at step 7
  buildScaffold(S, P);

  // ======================================================================================================= step 4
  // drop-off canopy at the entrance, two cars arrive along the road
  const CAN = { x: BX1 + 2, y: 8, w: 22, d: 30, r: 1 };
  S.slab(CAN, GZ + 17, 2, { tone: "mid", steps: 2, bevel: 0.5, name: "canopy", step: 4, enter: "drop", m: screenOf(P, [0, 0, 36]) });
  for (const [x, y] of [[CAN.x + CAN.w - 3.4, CAN.y + 2], [CAN.x + CAN.w - 3.4, CAN.y + CAN.d - 4.4]])
    S.box(x, y, 2.4, 2.4, GZ, 17, { tone: "lo", name: `canopy.post.${y}`, step: 4, enter: "drop", m: screenOf(P, [0, 0, 36]) });
  const carM = screenOf(P, [0, -150, 0]);
  [[93, -56, 0], [93, 18, 1]].forEach(([cx, cy, n]) => buildCar(S, P, cx, cy, n, carM));

  // ======================================================================================================= step 5
  buildLounge(S, P);

  // ======================================================================================================= step 7
  buildRoof(S, P);
  // dotted walkway in the plaza, ends on the kerb and on the raft
  S.add({ svg: k.lineSvg(k.lineOnTop([BX1 + 7, 3], [88, 3], GZ + 0.5, P), { tone: "mid", dotted: true }), shapes: [], at: [60, 3, GZ], after: S.items.find((it) => it.name === "stand.kerbA"), name: "walkway", step: 7, enter: "draw" });
  return S;
}

// ---- storey ------------------------------------------------------------------------------------------------------
function buildStorey(S, P, i, D) {
  const z0 = zOf(i), ztop = z0 + H;
  const attr = { step: i, enter: "drop", m: D };
  // floor slab (slight overhang), core, three corner posts
  S.slab({ x: BLD.x - 2, y: BLD.y - 2, w: BLD.w + 4, d: BLD.d + 4, r: 1.6 }, z0, 3, { tone: "mid", steps: 3, bevel: 0.8, name: `s${i}.slab`, ...attr });
  const core = S.slab(BLD, z0 + 3, H - 3, { tone: "hi", steps: 2, name: `s${i}.core`, litAt: i === 1 ? 1 : undefined, ...attr });
  // corner column: an L wrapped round the near corner (tangent to both faces)
  S.prism([[BX1, BY1 - 4.4], [BX1 + 2.2, BY1 - 4.4], [BX1 + 2.2, BY1 + 2.2], [BX1 - 4.4, BY1 + 2.2], [BX1 - 4.4, BY1], [BX1, BY1]], z0 + 3, H - 3, { tone: "mid", convex: false, name: `s${i}.post`, ...attr });
  // glazing: window panes on both visible faces, mullion lines edge to edge; fades in after the structure
  const wz0 = z0 + 8, wz1 = z0 + 20;
  const glass = [], mull = [], lamp = [];
  for (let b = 0; b < BAYS; b++) {
    const ya = BLD.y + b * BAY + 3.4, yb = BLD.y + (b + 1) * BAY - 3.4;
    const low = i === 1 && b === 4 ? z0 + 3.4 : wz0;                       // entrance: a taller glazed bay
    glass.push([[BX1, ya, low], [BX1, yb, low], [BX1, yb, wz1], [BX1, ya, wz1]]);
    lamp.push([[BX1, ya + 0.9, low + 0.9], [BX1, yb - 0.9, low + 0.9], [BX1, yb - 0.9, wz1 - 0.9], [BX1, ya + 0.9, wz1 - 0.9]]);
    if (b > 0) mull.push(k.segment([BX1, BLD.y + b * BAY, z0 + 3], [BX1, BLD.y + b * BAY, ztop], P));
  }
  for (let b = 0; b < BAYS_Y; b++) {
    const xa = BLD.x + b * BAY_Y + 3.4, xb = BLD.x + (b + 1) * BAY_Y - 3.4;
    glass.push([[xa, BY1, wz0], [xb, BY1, wz0], [xb, BY1, wz1], [xa, BY1, wz1]]);
    lamp.push([[xa + 0.9, BY1, wz0 + 0.9], [xb - 0.9, BY1, wz0 + 0.9], [xb - 0.9, BY1, wz1 - 0.9], [xa + 0.9, BY1, wz1 - 0.9]]);
    if (b > 0) mull.push(k.segment([BLD.x + b * BAY_Y, BY1, z0 + 3], [BLD.x + b * BAY_Y, BY1, ztop], P));
  }
  const glazing = S.art(polys(P, glass) + k.lineSvg(mull.join(""), { tone: "lo" }), core, { step: i, enter: "fade", name: `s${i}.glazing` });
  const lampSvg = polys(P, lamp, "iso-lamp");
  if (i <= 2) S.art(lampSvg, glazing, { step: 3, enter: "light", name: `s${i}.lamps` });
  if (i === 7) S.art(lampSvg, glazing, { step: 7, enter: "light", name: "s7.lamps" });

  if (i === 4) {                                       // balconies with a glass balustrade on the long face
    [[0, -40], [1, 6]].forEach(([n, y]) => {
      S.slab({ x: BX1 + 2, y, w: 11, d: 26, r: 0.6 }, z0, 3, { tone: "mid", steps: 2, bevel: 0.6, name: `balc.${n}`, ...attr });
      S.slab({ x: BX1 + 11.6, y: y + 0.4, w: 1.2, d: 25.2, r: 0 }, z0 + 3, 9, { tone: "lo", steps: 1, name: `balc.${n}.rail`, ...attr });
    });
  }
  if (i === 6) {                                       // vertical fins on the long face
    for (let b = 1; b < BAYS; b++) S.box(BX1, BLD.y + b * BAY - 0.7, 5, 1.4, z0 + 3, H - 3, { tone: "lo", r: 0, name: `fin.${b}`, ...attr });
  }
}

  // ---- tower crane -------------------------------------------------------------------------------------------------
// Mast of stacked lattice prisms, slewing ring, cab, apex with pendant wires, jib and counter-jib with counterweights,
// a trolley that rides out, a rope that draws down and a hook with its load. At step 7 the jib slews away: variant A
// (over the site) exits, variant B (parallel to the road) fades in. All of it is "crane" (absent from the hero still).
const MX = -108, MY = 92, MS = 10;
function buildCrane(S, P) {
  const c = { crane: true };
  S.slab({ x: MX - 9, y: MY - 9, w: 18, d: 18, r: 1 }, GZ, 5, { tone: "lo", steps: 2, bevel: 0.6, name: "crane.base", step: 0, ...c });
  const SEC = 19.5, N = 10;
  for (let n = 0; n < N; n++) {
    const z = GZ + 5 + n * SEC;
    const braces = [
      k.segment([MX + MS / 2, MY - MS / 2, z], [MX + MS / 2, MY + MS / 2, z + SEC], P), k.segment([MX + MS / 2, MY + MS / 2, z], [MX + MS / 2, MY - MS / 2, z + SEC], P),
      k.segment([MX - MS / 2, MY + MS / 2, z], [MX + MS / 2, MY + MS / 2, z + SEC], P), k.segment([MX + MS / 2, MY + MS / 2, z], [MX - MS / 2, MY + MS / 2, z + SEC], P),
    ].join("");
    S.slab({ x: MX - MS / 2, y: MY - MS / 2, w: MS, d: MS, r: 0.4 }, z, SEC, { tone: "mid", steps: 2, name: `crane.mast${n}`, step: 0, lines: k.lineSvg(braces, { tone: "lo" }), ...c });
  }
  const zt = GZ + 5 + N * SEC;
  S.cyl(MX, MY, 7.2, zt, 4, { tone: "lo", steps: 24, bevel: 0.4, name: "crane.slew", step: 0, ...c });
  S.slab({ x: MX - 5, y: MY + 4, w: 10, d: 9, r: 1 }, zt + 4, 11, { tone: "hi", steps: 3, bevel: 0.5, name: "crane.cab", step: 0, ...c,
    lines: poly(P, [[MX + 5, MY + 6, zt + 11], [MX + 5, MY + 11, zt + 11], [MX + 5, MY + 11, zt + 14], [MX + 5, MY + 6, zt + 14]]) });
  const JZ = zt + 4, JH = 6;
  S.box(MX - 2, MY - 2, 4, 4, zt + 4, JZ + JH + 26 - (zt + 4), { tone: "mid", name: "crane.apex", step: 0, r: 0, ...c });
  const apex = [MX, MY, JZ + JH + 26];
  const apexItem = S.items.find((it) => it.name === "crane.apex");

  // one jib state. dir: "A" along x over the site (long face +y), "B" along -y beside the road (long face +x).
  const state = (dir) => {
    const at = dir === "A" ? { step: 0, exit: 7 } : { step: 7, enter: "fade" };
    const prism = (u0, u1, name) => {
      // u: distance along the boom from the mast axis. A: x = MX + u. B: y = MY - u (toward -y).
      const lines = [];
      for (let u = u0, n = 0; u + 6 <= u1; u += 6, n++) {
        const lo = n % 2 ? JH : 0, hi = n % 2 ? 0 : JH;
        lines.push(dir === "A" ? k.segment([MX + u, MY + 3, JZ + lo], [MX + u + 6, MY + 3, JZ + hi], P) : k.segment([MX + 3, MY - u, JZ + lo], [MX + 3, MY - u - 6, JZ + hi], P));
      }
      const plan = dir === "A" ? { x: MX + u0, y: MY - 3, w: u1 - u0, d: 6, r: 0.4 } : { x: MX - 3, y: MY - u1, w: 6, d: u1 - u0, r: 0.4 };
      return S.slab(plan, JZ, JH, { tone: "mid", steps: 2, bevel: 0.3, name, lines: k.lineSvg(lines.join(""), { tone: "lo" }), ...at, ...c });
    };
    const jibEnd = dir === "A" ? 44 - MX : 138;                       // reach in world units from the mast axis
    prism(7, jibEnd, `crane.jib.${dir}`);
    // counter-jib toward the opposite side, with three counterweights hanging below
    if (dir === "A") {
      const lines = [];
      for (let u = MX - 40, n = 0; u + 6 <= MX - 7; u += 6, n++) lines.push(k.segment([u, MY + 3, JZ + (n % 2 ? JH : 0)], [u + 6, MY + 3, JZ + (n % 2 ? 0 : JH)], P));
      S.slab({ x: MX - 40, y: MY - 3, w: 33, d: 6, r: 0.4 }, JZ, JH, { tone: "mid", steps: 2, bevel: 0.3, name: "crane.counter.A", lines: k.lineSvg(lines.join(""), { tone: "lo" }), ...at, ...c });
      [0, 1, 2].forEach((n) => S.slab({ x: MX - 38 + n * 10, y: MY - 3.5, w: 8, d: 7, r: 0.4 }, JZ - 7, 7, { tone: "lo", steps: 2, name: `crane.cw.A${n}`, ...at, ...c }));
    } else {
      const lines = [];
      for (let u = 13, n = 0; u + 6 <= 43; u += 6, n++) lines.push(k.segment([MX + 3, MY + u, JZ + (n % 2 ? JH : 0)], [MX + 3, MY + u + 6, JZ + (n % 2 ? 0 : JH)], P));
      S.slab({ x: MX - 3, y: MY + 13, w: 6, d: 30, r: 0.4 }, JZ, JH, { tone: "mid", steps: 2, bevel: 0.3, name: "crane.counter.B", lines: k.lineSvg(lines.join(""), { tone: "lo" }), ...at, ...c });
      [0, 1, 2].forEach((n) => S.slab({ x: MX - 3.5, y: MY + 15 + n * 10, w: 7, d: 8, r: 0.4 }, JZ - 7, 7, { tone: "lo", steps: 2, name: `crane.cw.B${n}`, ...at, ...c }));
    }
    const pts = dir === "A"
      ? [[MX + 30, MY, JZ + JH], [44 - 4, MY, JZ + JH], [MX - 18, MY, JZ + JH], [MX - 36, MY, JZ + JH]]
      : [[MX, MY - 36, JZ + JH], [MX, MY - 126, JZ + JH], [MX, MY + 24, JZ + JH], [MX, MY + 40, JZ + JH]];
    const wsvg = pts.map((w) => k.lineSvg(k.segment(apex, w, P), { tone: "mid" })).join("") + k.dotsSvg([k.iso(apex, P), ...pts.map((w) => k.iso(w, P))], { size: 0.8, tone: "hi" });
    S.add({ svg: wsvg, shapes: [], at: apex, after: apexItem, name: `crane.pendants.${dir}`, ...at, ...c });
  };
  state("A");
  state("B");

  // trolley and hook (variant A only): the trolley rides out at step 3, the rope draws down, the hook drops with its load
  const TX = 12, ex = { exit: 7 };
  const trolley = S.slab({ x: TX - 3, y: MY - 2.4, w: 6, d: 4.8, r: 0.6 }, JZ - 3, 3, { tone: "hi", steps: 2, name: "crane.trolley", step: 3, enter: "move", m: screenOf(P, [-70, 0, 0]), ...ex, ...c });
  const ropeBot = [TX, MY, GZ + 84];
  S.add({ svg: k.lineSvg(k.segment([TX, MY, JZ - 3], ropeBot, P), { tone: "hi" }), shapes: [], at: ropeBot, after: trolley, name: "crane.rope", step: 3, enter: "draw", ...ex, ...c });
  S.slab({ x: TX - 2.4, y: MY - 2.4, w: 4.8, d: 4.8, r: 0.8 }, GZ + 79, 5, { tone: "hi", steps: 3, name: "crane.hook", ground: true, step: 3, enter: "drop", m: screenOf(P, [0, 0, 60]), ...ex, ...c });
  S.slab({ x: TX - 7, y: MY - 0.8, w: 14, d: 1.6, r: 0.3 }, GZ + 62, 17, { tone: "lo", steps: 2, bevel: 0.3, name: "crane.load", ground: true, step: 3, enter: "drop", m: screenOf(P, [0, 0, 60]), ...ex, ...c });
}

// ---- scaffold ----------------------------------------------------------------------------------------------------
function buildScaffold(S, P) {
  const a = { step: 3, enter: "drop", m: screenOf(P, [0, 0, 40]), exit: 7 };
  const SX = BX1 + 8, ys = [-58, -42, -26, -10, 6];
  ys.forEach((y, n) => S.cyl(SX, y, 0.9, GZ, 83, { tone: "lo", steps: 10, name: `scaf.pole${n}`, ...a }));
  for (const lv of [1, 2, 3]) {
    const z = GZ + lv * H - 1.4;
    S.slab({ x: BX1 + 1, y: ys[0] - 1.2, w: SX - 0.9 - (BX1 + 1), d: ys[4] - ys[0] + 2.4, r: 0.3 }, z, 1.2, { tone: "mid", steps: 2, name: `scaf.board${lv}`, ...a });
    S.slab({ x: SX + 0.9, y: ys[0] - 1.2, w: 1.1, d: ys[4] - ys[0] + 2.4, r: 0.3 }, z + 5, 0.9, { tone: "lo", steps: 2, name: `scaf.rail${lv}`, ...a });
  }
}

// ---- cars --------------------------------------------------------------------------------------------------------
function buildCar(S, P, cx, cy, n, m) {
  const a = { step: 4, enter: "drop", m, litAt: n === 0 ? 4 : undefined };   // arrives along the road, fading in
  const w = 15, d = 34;
  const wheels = [cy + 7, cy + d - 7].map((wy) => k.lineSvg(k.sideRing([cx + w, wy, GZ + 3.2], 2.7, "x", P, 14), { tone: "hi" })).join("");
  const body = S.slab({ x: cx, y: cy, w, d, r: 3 }, GZ + 0.6, 6.8, { tone: n ? "mid" : "hi", steps: 3, bevel: 0.6, name: `car${n}.body`, lines: wheels, ...a });
  S.slab({ x: cx + 1.2, y: cy + 8, w: w - 2.4, d: 17, r: 2.5 }, GZ + 7.4, 4.6, { tone: n ? "mid" : "hi", steps: 2, name: `car${n}.cabin`, ...a,
    lines: poly(P, [[cx + w - 1.2, cy + 10, GZ + 8.4], [cx + w - 1.2, cy + 23, GZ + 8.4], [cx + w - 1.2, cy + 23, GZ + 11.2], [cx + w - 1.2, cy + 10, GZ + 11.2]]) });
  S.art(k.dotsSvg([k.iso([cx + w, cy + d - 1.4, GZ + 5.2], P), k.iso([cx + w, cy + 1.4, GZ + 5.2], P)], { size: 0.8, tone: "hi" }), body, { name: `car${n}.lamps`, ...a });
}

// ---- sales lounge: floor, posts, roof, glass overlay, model table, seats -------------------------------------------
function buildLounge(S, P) {
  const L = { x: -36, y: 80, w: 60, d: 30, r: 1 };
  const a = { step: 5, enter: "drop", m: screenOf(P, [0, 0, 40]) };
  const fl = S.slab(L, GZ, 2, { tone: "lo", steps: 2, name: "lounge.floor", ...a });
  // interior: a model table with a tiny tower, four seats
  const tb = S.slab({ x: -14, y: 89, w: 22, d: 12, r: 1.2 }, GZ + 2, 6, { tone: "mid", steps: 3, bevel: 0.5, name: "lounge.table", ...a });
  S.slab({ x: -8, y: 92, w: 4, d: 4, r: 0.3 }, GZ + 8, 9, { tone: "hi", steps: 2, name: "lounge.model", ...a });
  [[-26, 87], [-26, 103], [16, 87], [16, 103]].forEach(([x, y], n) => {
    S.cyl(x, y, 3.2, GZ + 2, 4.6, { tone: "lo", steps: 14, name: `lounge.seat${n}`, ...a });
  });
  // posts and roof (glass is drawn over the interior, translucent)
  [[L.x, L.y], [L.x + L.w - 2.4, L.y], [L.x, L.y + L.d - 2.4], [L.x + L.w - 2.4, L.y + L.d - 2.4]].forEach(([x, y], n) => S.box(x, y, 2.4, 2.4, GZ + 2, 24, { tone: "mid", name: `lounge.post${n}`, ...a }));
  const roof = S.slab({ x: L.x - 2, y: L.y - 2, w: L.w + 4, d: L.d + 4, r: 1.4 }, GZ + 26, 2.6, { tone: "mid", steps: 3, bevel: 0.6, name: "lounge.roof", litAt: 5, ...a });
  const z0 = GZ + 2, z1 = GZ + 26;
  const gl = (pts) => `<path class="iso-pane" d="${k.pathOf(pts.map((p) => k.iso(p, P)), true)}"/>`;
  const mullions = [];
  for (let b = 1; b < 3; b++) mullions.push(k.segment([L.x + b * 20, L.y + L.d, z0], [L.x + b * 20, L.y + L.d, z1], P));
  mullions.push(k.segment([L.x + L.w, L.y + 16, z0], [L.x + L.w, L.y + 16, z1], P));
  S.add({ svg: gl([[L.x, L.y + L.d, z0], [L.x + L.w, L.y + L.d, z0], [L.x + L.w, L.y + L.d, z1], [L.x, L.y + L.d, z1]])
      + gl([[L.x + L.w, L.y, z0], [L.x + L.w, L.y + L.d, z0], [L.x + L.w, L.y + L.d, z1], [L.x + L.w, L.y, z1]]) + k.lineSvg(mullions.join(""), { tone: "lo" }),
    shapes: [], at: [L.x + L.w, L.y + L.d, z0], after: roof, name: "lounge.glass", ...a });
}

// ---- roof: parapet, garden, crown star ---------------------------------------------------------------------------
function buildRoof(S, P) {
  const a = { step: 7, enter: "drop", m: screenOf(P, [0, 0, 50]) };
  const rz = ROOF;
  S.slab({ x: BLD.x - 2, y: BLD.y - 2, w: BLD.w + 4, d: BLD.d + 4, r: 1.6 }, rz, 3, { tone: "mid", steps: 3, bevel: 0.8, name: "roof.slab", ...a });
  const pz = rz + 3, T = 2;
  for (const [n, p] of [
    [0, { x: BLD.x - 2, y: BLD.y - 2, w: BLD.w + 4, d: T }], [1, { x: BLD.x - 2, y: BY1 + 2 - T, w: BLD.w + 4, d: T }],
    [2, { x: BLD.x - 2, y: BLD.y - 2 + T, w: T, d: BLD.d + 4 - 2 * T }], [3, { x: BX1 + 2 - T, y: BLD.y - 2 + T, w: T, d: BLD.d + 4 - 2 * T }],
  ]) S.slab({ ...p, r: 0.3 }, pz, 3.4, { tone: "lo", steps: 2, name: `roof.parapet${n}`, ...a });
  // roof garden: two planters with soil inlays and clipped shrubs
  [[-44, -54], [22, 30]].forEach(([x, y], n) => {
    const pl = { x, y, w: 14, d: 24, r: 1.2 };
    S.slab(pl, pz, 4, { tone: "mid", steps: 3, bevel: 0.4, name: `planter.${n}`, lines: k.lineSvg(k.planOutline(k.insetPlan(pl, 1.8), pz + 4, P, 3), { tone: "faint" }), ...a });
    [[x + 7, y + 12]].forEach(([tx, ty], m) => S.ball([tx, ty, pz + 4 + 5.6], 5.8, { tone: "mid", steps: 20, name: `planter.${n}.shrub${m}`, ...a }));
  });
  // crown: plinth, the logo's eight-point star as a seal-toned solid, a steel inner star inlay
  const cx = -2, cy = -6, base = pz;
  S.cyl(cx, cy, 24, base, 3, { tone: "mid", steps: 28, name: "crown.base", ...a });
  const star = (rl, rs, ri) => {
    const pts = [];
    for (let n = 0; n < 16; n++) {
      const ang = (n / 16) * Math.PI * 2 - Math.PI / 2;
      const r = n % 2 ? ri : n % 4 === 0 ? rl : rs;
      pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
    }
    return pts;
  };
  // the logo's star as a flat solid inlay on the pedestal (a thin recorded slab), with a smaller inlay on top
  const flat = (ring, z, cls) => `<path class="${cls}" d="${k.onTop(ring, z, P, true)}"/>`;
  const big = star(22, 14.5, 6.4), small = star(10.5, 6.8, 3);
  S.add({ svg: flat(big, base + 3.4, "iso-star") + flat(small, base + 3.4, "iso-star-in"), shapes: [A.extruded(big, base + 3, 0.4, { name: "crown.star" })],
    at: [cx, cy, base + 3.2], name: "crown.star", litAt: 7, ...a });
}
