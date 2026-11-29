// Fig 2 "Anatomy of a mandate": a model of one office floor, the mandate desk. A floor plate on feet carries six
// stations around the owner's round table, each joined to it by a conduit with real ports at both ends.
// Truth table (V2-PLAN 6.4, 8.2): step 0 agreement (table + dial, needle at 0), 1 position, 2 launch, 3 salesforce,
// 4 partners, 5 collect, 6 report (all conduits flow, the dial needle reaches its last tick). Camera az 45, el 34.
import { Scene, k, G, A, screenOf, poly, polys, haloStack, byDepth, rad, greatCircle, planeMatrix } from "./lib.mjs";

export const STEPS = 7;
export const VIEW = { width: 640, height: 560 };
export const LABELS = ["Agreement", "Position", "Launch", "Salesforce", "Partners", "Collect", "Report"];

const PLATE = { x: -170, y: -122, w: 340, d: 244, r: 10 };
const DAIS = 6;                                            // station and table plinth height (z 0..6)
const TAB = { x: -44, y: -44, w: 88, d: 88, r: 4 };        // owner's table plinth
const PIPE = 1.8, PZ = 3;                                  // conduit radius and axis height (a straight run on the dais level)

// Stations: centre, size of the dais, and the conduit route from the station port to the table port.
// Ports are short discs on a dais face (axis along the conduit's end legs).
const ST = [
  { n: 1, c: [-118, -74], w: 68, d: 52, port: [-84, -74, "+x"], via: [[-20, -74]], end: [-20, -47, "-y"], tab: [-20, -44, "-y"] },
  { n: 2, c: [84, -80], w: 68, d: 52, port: [50, -80, "-x"], via: [[20, -80]], end: [20, -47, "-y"], tab: [20, -44, "-y"] },
  { n: 3, c: [118, 0], w: 64, d: 60, port: [86, 0, "-x"], via: [], end: [47, 0, "+x"], tab: [44, 0, "+x"] },
  { n: 4, c: [84, 80], w: 68, d: 52, port: [50, 80, "-x"], via: [[20, 80]], end: [20, 47, "+y"], tab: [20, 44, "+y"] },
  { n: 5, c: [-118, 80], w: 68, d: 52, port: [-84, 80, "+x"], via: [[-20, 80]], end: [-20, 47, "+y"], tab: [-20, 44, "+y"] },
  { n: 6, c: [-126, 0], w: 60, d: 60, port: [-96, 0, "+x"], via: [], end: [-47, 0, "-x"], tab: [-44, 0, "-x"] },
];
const AX = { "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0], "-y": [0, -1, 0] };

export function fitPoints() {
  const pts = [];
  for (const x of [PLATE.x, PLATE.x + PLATE.w]) for (const y of [PLATE.y, PLATE.y + PLATE.d]) pts.push([x, y, -22], [x, y, 0]);
  pts.push([0, 0, 62], [-118, -74, 70], [-118, 80, 44]);
  return pts;
}

export function buildMandate(P) {
  const S = new Scene(P);
  const D = (dz = 44) => screenOf(P, [0, 0, dz]);

  // ===================================================================================================== step 0: floor
  for (const [x, y] of byDepth(k.corners(PLATE, 22), P)) S.cyl(x, y, 7.2, -22, 8, { tone: "mid", steps: 16, ground: true, nameBase: "stand.foot", step: 0 });
  // floor channels for the six conduits (closed slots) and the six station seats (faint outlines)
  const slots = [], seats = [];
  for (const s of ST) {
    const pts = [[s.port[0], s.port[1]], ...s.via, [s.end[0], s.end[1]]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const x0 = Math.min(a[0], b[0]) - 4.2, x1 = Math.max(a[0], b[0]) + 4.2, y0 = Math.min(a[1], b[1]) - 4.2, y1 = Math.max(a[1], b[1]) + 4.2;
      slots.push(k.planOutline({ x: x0, y: y0, w: x1 - x0, d: y1 - y0, r: 1 }, 0, P, 2));
    }
    seats.push(k.planOutline({ x: s.c[0] - s.w / 2 - 3, y: s.c[1] - s.d / 2 - 3, w: s.w + 6, d: s.d + 6, r: 3 }, 0, P, 3));
  }
  const screws = k.corners(PLATE, 10);
  const plateLines = k.lineSvg(k.planOutline(k.insetPlan(PLATE, 4.4), 0, P, 8), { tone: "faint" })
    + slots.map((d) => k.lineSvg(d, { tone: "faint" })).join("") + seats.map((d) => k.lineSvg(d, { tone: "faint", dashed: true })).join("")
    + screws.map(([x, y]) => k.lineSvg(k.ring(x, y, 2.3, 0, P, 16), { tone: "lo" })).join("")
    + k.dotsSvg(k.pointsAt(screws.map(([x, y]) => [x, y, 0]), P), { size: 0.55, tone: "mid" });
  const plate = S.slab(PLATE, -14, 14, { tone: "mid", steps: 8, bevel: 1.6, ground: true, name: "stand.plate", lines: plateLines, step: 0 });
  S.art(haloStack(P, PLATE, -22, 8), plate, { step: 0, name: "halo" });
  // ruler strip along the +x edge (ticks hang from its inner edge) and a label plate on the +y edge
  const STRIP = { x: 156, y: -92, w: 8, d: 184, r: 1 };
  const t = k.topTicks(-88, 88, 5, 5, STRIP.x, 0.7, [2, 3.8], P, "y");
  S.slab(STRIP, 0, 0.7, { tone: "lo", crease: "none", ground: true, name: "stand.ruler", step: 0, lines: k.lineSvg(t.minor, { tone: "lo" }) + k.lineSvg(t.major, { tone: "mid" }) });
  const LAB = { x: -64, y: 110.5, w: 96, d: 10, r: 1.2 };
  S.slab(LAB, 0, 0.9, { tone: "lo", ground: true, name: "stand.label", step: 0,
    lines: k.lineSvg(k.planOutline(k.insetPlan(LAB, 1.4), 0.9, P, 3), { tone: "faint" })
      + [[-54, 16, 113.7], [-54, 44, 115.9], [-54, 28, 118.1]].map(([x, l, y]) => k.lineSvg(k.lineOnTop([x, y], [x + l, y], 0.9, P), { tone: "lo", free: true })).join("")
      + k.dotsSvg(k.pointsAt([[-61.4, 115.5, 0.9], [29.4, 115.5, 0.9]], P), { size: 0.5, tone: "mid" }) });

  // ===================================================================================================== owner's table
  S.slab(TAB, 0, DAIS, { tone: "lo", steps: 3, bevel: 0.6, ground: true, name: "stand.dais0", step: 0 });
  S.cyl(0, 0, 24, DAIS, 2, { tone: "mid", steps: 28, bevel: 0.4, ground: true, name: "table.foot", step: 0 });
  S.cyl(0, 0, 7, DAIS + 2, 16, { tone: "mid", steps: 16, ground: true, name: "table.post", step: 0 });
  const TZ = DAIS + 18;
  const ticks = k.radialTicks(0, 0, 31.4, 48, 4, TZ + 3, [1.6, 3.4], P);
  const dial = k.lineSvg(k.ring(0, 0, 34.4, TZ + 3, P, 48), { tone: "lo" }) + k.lineSvg(k.ring(0, 0, 31.8, TZ + 3, P, 48), { tone: "faint" })
    + k.lineSvg(ticks.minor, { tone: "lo" }) + k.lineSvg(ticks.major, { tone: "mid" }) + k.lineSvg(k.ring(0, 0, 3, TZ + 3, P, 14), { tone: "mid" });
  const top = S.cyl(0, 0, 38, TZ, 3, { tone: "hi", steps: 48, bevel: 0.8, ground: true, name: "table.top", litAt: "0 6", lines: dial, step: 0 });
  const needleAngles = [0, 55, 110, 165, 220, 275, 330];       // one dial tick per month of the monthly target
  S.add({ svg: `<g transform="${planeMatrix(P, [0, 0], TZ + 3.3)}"><g data-needle="" data-angles="${needleAngles.join(" ")}" transform="rotate(${needleAngles[6]})"><circle class="iso-pivot" r="29"/><path class="iso-line iso-needle" data-tone="lit" data-free="" d="M0 4L0 -29"/></g></g>${k.dotsSvg([k.iso([0, 0, TZ + 3.3], P)], { size: 1.3, tone: "hi" })}`,
    shapes: [A.ball([0, 0, TZ + 3.6], 0.6, { name: "table.hub" })], at: [0, 0, TZ + 3.5], after: top, name: "table.needle", step: 0 });
  // six ports on the table plinth (the other end of every conduit)
  for (const s of ST) port(S, P, s.tab, "tab" + s.n, { step: 0, owner: `conduit${s.n}` });

  // ===================================================================================================== stations
  S1(S, P, ST[0]);
  S2(S, P, ST[1]);
  S3(S, P, ST[2]);
  S4(S, P, ST[3]);
  S5(S, P, ST[4]);
  S6(S, P, ST[5]);
  for (const s of ST) conduit(S, P, s);
  return S;
}

// ---- ports and conduits ------------------------------------------------------------------------------------------
// A port is a short disc on a dais face whose end face the conduit meets flush. at = [x, y, dir] with the disc's back on the dais face.
function port(S, P, at, name, o) {
  const dir = AX[at[2]];
  const F = G.frameOf([at[0], at[1], PZ], dir, [0, 0, 1], G.cross3(dir, [0, 0, 1]));
  S.turned(F, [[0, 0], [0, 3], [3, 3], [3, 0]], { tone: "lo", nameBase: name, steps: 20, ...o });
}

function conduit(S, P, s) {
  // the route runs from dais face to dais face; each end flange (the port disc) stands on its dais face, so the
  // pipe is gapped under it and the route ends exactly on the mount surface
  const p0 = [s.port[0], s.port[1], PZ];
  const p1 = [s.tab[0], s.tab[1], PZ];
  const name = `conduit${s.n}`;
  port(S, P, s.port, `port${s.n}`, { step: s.n, enter: "drop", m: screenOf(P, [0, 0, 40]), owner: name });
  const pts = [p0, ...s.via.map(([x, y]) => [x, y, PZ]), p1];
  const route = G.fillet(pts, 7, 6, { P, tube: PIPE });
  const L = G.pathLength(route);
  const { items } = S.route(name, route, PIPE, { maxLength: 70, tone: "mid", gaps: [[0, 3], [L - 3, L]], rims: [3, 3], step: s.n, enter: "fade", owner: name });
  // the signal line along the axis (draws on) and the dash flow (marches only while lit)
  const centre = k.pathOf(route.map((p) => k.iso([p[0], p[1], p[2] + PIPE + 0.1], P)));
  const host = items[items.length - 1];
  S.art(k.lineSvg(centre, { tone: "faint" }), host, { step: s.n, enter: "draw", name: `${name}.signal` });
  S.art(`<path class="iso-line" data-tone="lit" data-flow-from="${s.n}" d="${centre}"/>`, host, { step: s.n, enter: "fade", name: `${name}.flow` });
}

// ---- station helpers --------------------------------------------------------------------------------------------
const base = (S, c, w, d, n, extra = {}) => S.slab({ x: c[0] - w / 2, y: c[1] - d / 2, w, d, r: 1 }, 0, DAIS, { tone: "lo", steps: 2, bevel: 0.5, name: `s${n}.dais`, step: n, enter: "drop", m: screenOf(S.P, [0, 0, 44]), ...extra });
const A_ = (S, n, extra = {}) => ({ step: n, enter: "drop", m: screenOf(S.P, [0, 0, 44]), ...extra });

// 1. Strategy desk: a desk on legs, a pricing board with stepped bars (phased appreciation), a benchmark scale
function S1(S, P, s) {
  const [cx, cy] = s.c, a = A_(S, 1);
  base(S, s.c, s.w, s.d, 1);
  const z0 = DAIS;
  [[-12, -9], [-12, 9], [14, -9], [14, 9]].forEach(([dx, dy], i) => S.box(cx + dx - 1.5, cy + dy - 1.5, 3, 3, z0, 15, { tone: "mid", r: 0, name: `s1.leg${i}`, ...a }));
  const desk = S.slab({ x: cx - 18, y: cy - 14, w: 38, d: 28, r: 1 }, z0 + 15, 3, { tone: "hi", steps: 2, bevel: 0.7, name: "s1.desk", litAt: 1, ...a });
  // pricing board on the desk's far edge with four stepped bars on its face
  S.slab({ x: cx - 16, y: cy - 12, w: 2.4, d: 24, r: 0.4 }, z0 + 18, 17, { tone: "mid", steps: 1, bevel: 0.4, name: "s1.board", ...a });
  for (let i = 0; i < 4; i++) S.slab({ x: cx - 13.6, y: cy - 9.5 + i * 5.2, w: 1.6, d: 3.6, r: 0 }, z0 + 21, 3 + i * 2.8, { tone: "hi", name: `s1.bar${i}`, ...a });
  // benchmark scale: a ruler with ticks along the desk's front edge and a sliding marker
  const ruler = { x: cx - 4, y: cy - 10, w: 4.4, d: 22, r: 0.4 };
  const tt = k.topTicks(cy - 9, cy + 11, 2, 5, ruler.x, z0 + 18.6, [1.2, 2.4], P, "y");
  S.slab(ruler, z0 + 18, 0.6, { tone: "lo", crease: "none", name: "s1.scale", ...a, lines: k.lineSvg(tt.minor, { tone: "lo" }) + k.lineSvg(tt.major, { tone: "mid" }) });
  S.slab({ x: cx - 5.2, y: cy + 1, w: 6.8, d: 1.6, r: 0 }, z0 + 18.6, 2.2, { tone: "hi", name: "s1.marker", ...a });
}

// 2. Brand and lead studio: a screen on a stand, an antenna mast with a dish, a speaker cabinet
function S2(S, P, s) {
  const [cx, cy] = s.c, a = A_(S, 2), z0 = DAIS;
  base(S, s.c, s.w, s.d, 2);
  S.cyl(cx - 12, cy - 4, 7, z0, 1.6, { tone: "lo", steps: 16, name: "s2.footplate", ...a });
  S.cyl(cx - 12, cy - 4, 2, z0 + 1.6, 12, { tone: "mid", steps: 10, name: "s2.stand", ...a });
  const sx = cx - 14.2, sy = cy - 22, sz = z0 + 13.6;
  const bars = [4, 9, 6, 12, 8, 14].map((h, i) => [[sx + 3, sy + 4 + i * 5.2, sz + 3], [sx + 3, sy + 7.6 + i * 5.2, sz + 3], [sx + 3, sy + 7.6 + i * 5.2, sz + 3 + h], [sx + 3, sy + 4 + i * 5.2, sz + 3 + h]]);
  S.slab({ x: sx, y: sy, w: 3, d: 36, r: 0.4 }, sz, 22, { tone: "hi", steps: 1, bevel: 0.4, name: "s2.screen", litAt: 2, ...a,
    lines: polys(P, [[[sx + 3, sy + 2, sz + 2], [sx + 3, sy + 34, sz + 2], [sx + 3, sy + 34, sz + 20], [sx + 3, sy + 2, sz + 20]]], "iso-glass") + polys(P, bars, "iso-lamp") });
  // antenna mast with a dish (a shallow turned bowl), a speaker cabinet with a driver ring
  S.cyl(cx + 18, cy - 14, 1.4, z0, 36, { tone: "mid", steps: 10, name: "s2.mast", owner: "antenna", ...a });
  S.cyl(cx + 18, cy - 14, 2.2, z0 + 36, 1.4, { tone: "lo", steps: 12, name: "s2.mount", owner: "antenna", ...a });
  const DF = G.frameAlong([cx + 18, cy - 14, z0 + 37.5], [0.5, 0.5, 0.7]);
  S.turned(DF, [[0, 0.4], [0.9, 4.8], [2.6, 8], [4.6, 9.4]], { tone: "hi", nameBase: "s2.dish", owner: "antenna", ...a });
  S.box(cx + 8, cy + 6, 14, 12, z0, 20, { tone: "mid", r: 0.4, name: "s2.speaker", ...a,
    lines: k.lineSvg(k.sideRing([cx + 22, cy + 12, z0 + 8], 4.6, "x", P, 20), { tone: "lo" }) + k.lineSvg(k.sideRing([cx + 22, cy + 12, z0 + 8], 1.6, "x", P, 12), { tone: "lo" }) + k.lineSvg(k.sideRing([cx + 22, cy + 12, z0 + 16], 1.4, "x", P, 12), { tone: "lo" }) });
}

// 3. Sales gallery: a model table with a miniature tower, four chairs, a lectern
function S3(S, P, s) {
  const [cx, cy] = s.c, a = A_(S, 3), z0 = DAIS;
  base(S, s.c, s.w, s.d, 3);
  const tab = S.slab({ x: cx - 16, y: cy - 16, w: 32, d: 32, r: 1.5 }, z0, 8, { tone: "hi", steps: 2, bevel: 0.6, name: "s3.table", litAt: 3, ...a });
  [[11, 12, 8], [8, 10, 20], [5, 8, 30]].forEach(([w, h, z], i) => S.box(cx - w / 2, cy - w / 2, w, w, z0 + z, h, { tone: "hi", r: 0, name: `s3.tower${i}`, ...a }));
  for (const [dx, dy] of [[-24, -22], [-24, 22], [22, -22], [24, 22]]) S.cyl(cx + dx * 0.9, cy + dy * 0.85, 3.2, z0, 5, { tone: "lo", steps: 12, name: "s3.chair", ...a });
  S.box(cx + 18, cy - 4, 9, 8, z0, 15, { tone: "mid", r: 0.4, name: "s3.lectern", ...a });
  S.slab({ x: cx + 16.5, y: cy - 5.5, w: 12, d: 11, r: 0.4 }, z0 + 15, 2, { tone: "hi", steps: 1, name: "s3.lectern.top", ...a });
}

// 4. Partner hub: a junction cabinet with cable ports (cables run to plate-edge connectors), a small globe on a stand
function S4(S, P, s) {
  const [cx, cy] = s.c, a = A_(S, 4), z0 = DAIS;
  base(S, s.c, s.w, s.d, 4);
  const cab = S.slab({ x: cx - 13, y: cy - 10, w: 26, d: 20, r: 0.8 }, z0, 28, { tone: "hi", steps: 1, bevel: 0.6, name: "s4.cabinet", litAt: 4, ...a,
    lines: k.lineSvg(k.planOutline({ x: cx - 11, y: cy - 8, w: 22, d: 16, r: 0 }, z0 + 28, P, 1), { tone: "faint" }) + k.lineSvg(k.segment([cx + 13, cy, z0], [cx + 13, cy, z0 + 28], P), { tone: "faint" }) });
  const pz = [z0 + 22, z0 + 12];
  [[cy - 5, 0], [cy + 5, 0]].forEach(([y], i) => pz.forEach((z, j) => {
    const F = G.frameOf([cx + 13, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    S.turned(F, [[0, 0], [0, 2], [2.4, 2], [2.4, 0]], { tone: "lo", nameBase: "s4.port", ...a });
  }));
  // two cables from ports to connectors on the plate's +x edge (tube.mjs)
  const CX = 142;
  [[cy - 5, pz[0]], [cy + 5, pz[1]]].forEach(([y, z], i) => {
    S.slab({ x: CX, y: y - 3, w: 6, d: 6, r: 0.4 }, 0, z + 3, { tone: "mid", steps: 1, ground: true, name: `s4.conn${i}`, ...A_(S, 4) });
    S.route(`s4.cable${i}`, [[cx + 15.4, y, z], [CX, y, z]], 0.7, { maxLength: 40, tone: "mid", step: 4, enter: "fade", limp: true, owner: `s4.cable${i}` });
  });
  // globe on a stand: base, post, ball with meridian and equator ribs
  const gx = cx - 22, gy = cy + 17, gz = z0 + 10 + 7.8;
  S.cyl(gx, gy, 5, z0, 2, { tone: "lo", steps: 14, name: "s4.globe.base", ...a });
  S.cyl(gx, gy, 1.2, z0 + 2, 8, { tone: "mid", steps: 10, name: "s4.globe.post", ...a });
  const ribs = [[0, 0, 1], [1, 0, 0], [0.7, 0.7, 0]].map((n) => k.lineSvg(greatCircle([gx, gy, gz], 8.2, n, P), { tone: "lo" })).join("");
  S.ball([gx, gy, gz], 8, { tone: "hi", steps: 28, name: "s4.globe", lines: ribs, ...a });
}

// 5. CRM vault: a safe with a dial knob, handle and hinge pins; a document tray rack with drawers
function S5(S, P, s) {
  const [cx, cy] = s.c, a = A_(S, 5), z0 = DAIS;
  base(S, s.c, s.w, s.d, 5);
  const X = cx + 16;                                                   // safe's +x face
  S.slab({ x: cx - 16, y: cy - 24, w: 32, d: 24, r: 0.8 }, z0, 34, { tone: "hi", steps: 1, bevel: 0.6, name: "s5.safe", litAt: 5, ...a,
    lines: poly(P, [[X, cy - 21, z0 + 4], [X, cy - 3, z0 + 4], [X, cy - 3, z0 + 30], [X, cy - 21, z0 + 30]], "iso-glass") });
  const F = G.frameOf([X, cy - 12, z0 + 17], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const sp = G.spokesOf(F, 2.4, 3.6, 4.8, 12, P, {});
  S.turned(F, [[0, 0], [0, 5], [2.4, 5], [2.4, 0]], { tone: "mid", nameBase: "s5.dial", steps: 28, ...a, lines: k.lineSvg(Array.isArray(sp) ? sp.join("") : String(sp), { tone: "lo" }) });
  S.slab({ x: X, y: cy - 11, w: 3, d: 7, r: 0.4 }, z0 + 8, 1.6, { tone: "mid", steps: 1, name: "s5.handle", ...a });
  [z0 + 8, z0 + 26].forEach((z, i) => S.cyl(X + 1.05, cy - 22.6, 1, z, 5, { tone: "lo", steps: 8, name: "s5.hinge", ...a }));
  // document tray rack: a case with three drawers, each with a pull and a card holder
  const RX = cx - 12, RY = cy + 4;
  S.slab({ x: RX, y: RY, w: 20, d: 22, r: 0.8 }, z0, 24, { tone: "mid", steps: 1, bevel: 0.5, name: "s5.rack", ...a });
  [0, 1, 2].forEach((i) => {
    const dz = z0 + 2 + i * 7.4;
    S.slab({ x: RX + 20, y: RY + 1.5, w: 2.4, d: 19, r: 0.3 }, dz, 6, { tone: "hi", steps: 1, name: `s5.drawer${i}`, ...a,
      lines: k.lineSvg(k.segment([RX + 22.4, RY + 7.5, dz + 3], [RX + 22.4, RY + 13.5, dz + 3], P), { tone: "lo", free: true }) });
  });
}

// 6. MIS board: a wall panel with a ruler strip, bar ticks hanging from it, a report tray
function S6(S, P, s) {
  const [cx, cy] = s.c, a = A_(S, 6), z0 = DAIS;
  base(S, s.c, s.w, s.d, 6);
  [-20, 20].forEach((dy, i) => S.box(cx - 6, cy + dy - 1.5, 3, 3, z0, 8, { tone: "mid", r: 0, name: `s6.post${i}`, ...a }));
  const px = cx - 6, py = cy - 23;
  S.slab({ x: px - 0.5, y: py, w: 4, d: 46, r: 0.4 }, z0 + 8, 32, { tone: "hi", steps: 1, bevel: 0.6, name: "s6.panel", litAt: 6, ...a,
    lines: (() => {
      const X = px + 3.5, top = z0 + 40;
      const tk = k.sideTicks(py + 3, py + 43, 4, 5, X, top - 4, [2, 4], P, "y");
      return k.lineSvg(tk.minor, { tone: "lo" }) + k.lineSvg(tk.major, { tone: "mid" });
    })() });
  // ruler strip along the panel top, bars rising from the panel's baseline
  S.slab({ x: px + 3.5, y: py + 1, w: 1.6, d: 44, r: 0.2 }, z0 + 36, 3, { tone: "lo", steps: 1, name: "s6.ruler", ...a });
  [5, 9, 7, 13, 11, 16, 14, 19].forEach((h, i) => S.slab({ x: px + 3.5, y: py + 3.4 + i * 5.2, w: 1.6, d: 3.4, r: 0 }, z0 + 10, h, { tone: "mid", steps: 1, name: `s6.bar${i}`, ...a }));
  // report tray with three sheets
  S.slab({ x: cx + 8, y: cy - 12, w: 16, d: 24, r: 1 }, z0, 4, { tone: "mid", steps: 1, bevel: 0.4, name: "s6.tray", ...a });
  [0, 1, 2].forEach((i) => S.slab({ x: cx + 9.5 + i * 1.2, y: cy - 9 + i * 1.5, w: 12, d: 18, r: 0.3 }, z0 + 4 + i * 1.1, 1, { tone: "hi", steps: 1, name: `s6.sheet${i}`, ...a,
    lines: i === 2 ? [0.3, 0.6, 0.45].map((f, j) => k.lineSvg(k.lineOnTop([cx + 12.5, cy - 6.5 + j * 4], [cx + 12.5 + 8 * f, cy - 6.5 + j * 4], z0 + 4 + i * 1.1 + 1, P), { tone: "lo", free: true })).join("") : "" }));
}
