// The seven gallery maquettes (V2-PLAN 6.6): architect's models on a small plinth, camera azimuth 45, elevation 30,
// fitted with pad 28 in 480 x 360, drawn with the same kit and shading as the two figures. No words, no ground fill.
// Each builder returns { points, build(P) }: points fit the camera, build(P) returns a Scene.
import { Scene, k, G, A, poly, polys, haloStack, byDepth, rad } from "./lib.mjs";

export const VIEW = { width: 480, height: 360 };
export const TYPES = ["villa", "plots", "senior", "branded", "resort", "pavilion", "desk"];

const corners = (p, z0, z1) => k.boxCorners(p, z0, z1);
const plinthOf = (S, plan, name = "stand.plinth") => {
  const item = S.slab(plan, -6, 6, { tone: "mid", steps: 3, bevel: 1, ground: true, name, nameBase: name,
    lines: k.lineSvg(k.planOutline(k.insetPlan(plan, 3), 0, S.P, 6), { tone: "faint" }) });
  S.art(haloStack(S.P, plan, -6, 4), item, { name: "halo" });
  return item;
};
const tree = (S, x, y, h = 14, r = 8, n = "tree") => {
  S.cyl(x, y, 1.3, 0, h, { tone: "mid", steps: 10, nameBase: `${n}.post` });
  S.ball([x, y, h + r - 1], r, { tone: "mid", steps: 22, nameBase: `${n}.crown` });
};
// a row of window panes on a +x face (y runs along it) or a +y face (x runs along it), one path
const facade = (P, face, at, from, to, z0, z1, count, gap = 2.6) => {
  const w = (to - from) / count, list = [];
  for (let i = 0; i < count; i++) {
    const a = from + i * w + gap, b = from + (i + 1) * w - gap;
    list.push(face === "x" ? [[at, a, z0], [at, b, z0], [at, b, z1], [at, a, z1]] : [[a, at, z0], [b, at, z0], [b, at, z1], [a, at, z1]]);
  }
  return polys(P, list);
};

export const maquettes = {
  // three two-storey villas: stepped boxes, flat roofs, pergola slats, a pool inlay, garden walls, three trees
  villa() {
    const PL = { x: -110, y: -84, w: 220, d: 168, r: 6 };
    return { points: [...corners(PL, -6, 52)], build(P) {
      const S = new Scene(P, { hero: true });
      plinthOf(S, PL);
      S.slab({ x: -102, y: -76, w: 204, d: 152, r: 3 }, 0, 1.4, { tone: "lo", steps: 3, ground: true, name: "stand.lawn" });
      [[-72, -34], [-4, -48], [-58, 18]].forEach(([x, y], i) => {
        const g = S.slab({ x, y, w: 50, d: 38, r: 0.6 }, 1.4, 18, { tone: "hi", name: `v${i}.ground`, steps: 1,
          lines: facade(P, "x", x + 50, y, y + 38, 6, 15, 3) + facade(P, "y", y + 38, x, x + 50, 6, 15, 3) });
        S.slab({ x: x + 6, y: y + 4, w: 32, d: 28, r: 0.6 }, 19.4, 16, { tone: "hi", name: `v${i}.upper`, steps: 1,
          lines: facade(P, "x", x + 38, y + 4, y + 32, 24, 32, 2) + facade(P, "y", y + 32, x + 6, x + 38, 24, 32, 2) });
        S.slab({ x: x + 3, y: y + 1, w: 38, d: 34, r: 0.6 }, 35.4, 2.4, { tone: "mid", name: `v${i}.roof`, steps: 1, bevel: 0.5 });
        S.slab({ x: x + 50, y: y + 6, w: 2, d: 26, r: 0 }, 1.4, 6, { tone: "lo", name: `v${i}.wall`, steps: 1 });
      });
      // pool inlay and a pergola with slats
      S.slab({ x: 30, y: 12, w: 52, d: 30, r: 5 }, 1.4, 0.8, { tone: "mid", name: "pool", steps: 4, crease: "none", lines: k.lineSvg(k.planOutline({ x: 33, y: 15, w: 46, d: 24, r: 3 }, 2.2, P, 4), { tone: "faint" }) });
      for (const [x, y] of [[56, -66], [86, -66], [56, -44], [86, -44]]) S.box(x, y, 2, 2, 1.4, 16, { tone: "mid", r: 0, name: "perg.post" });
      for (let i = 0; i < 5; i++) S.box(55 + i * 8, -67, 2, 25, 17.4, 1.6, { tone: "lo", r: 0, name: "perg.slat" });
      [[-80, 54], [70, 54], [-94, -60]].forEach(([x, y], i) => tree(S, x, y, 12, 8, `tree${i}`));
      return S;
    } };
  },

  // plotted layout: plot grid inlays, a road loop, an entrance arch, corner pegs, trees
  plots() {
    const PL = { x: -120, y: -90, w: 240, d: 180, r: 6 };
    return { points: [...corners(PL, -6, 34)], build(P) {
      const S = new Scene(P, { hero: true });
      plinthOf(S, PL);
      S.slab({ x: -112, y: -82, w: 224, d: 164, r: 3 }, 0, 1.4, { tone: "lo", steps: 3, ground: true, name: "stand.site" });
      // road loop: four flat strips with a dashed centre line each
      const road = (x, y, w, d, n) => S.slab({ x, y, w, d, r: 0 }, 1.4, 0.6, { tone: "mid", crease: "none", steps: 1, name: `road${n}` });
      road(-96, -66, 192, 10, 0); road(-96, 56, 192, 10, 1); road(-96, -66, 10, 132, 2); road(86, -66, 10, 132, 3);
      // 2 x 4 plots inside the loop, one built-on plot with a small house
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        const x = -76 + c * 38, y = -46 + r * 48;
        const pl = { x, y, w: 34, d: 40, r: 0.6 };
        S.slab(pl, 1.4, 0.8, { tone: "lo", crease: "none", steps: 1, name: `plot${r}${c}`, lines: k.lineSvg(k.planOutline(k.insetPlan(pl, 3), 2.2, P, 1), { tone: "faint" }) });
      }
      S.slab({ x: 38, y: -38, w: 18, d: 18, r: 0.4 }, 2.2, 14, { tone: "hi", steps: 1, name: "house", lines: facade(P, "x", 56, -38, -20, 5, 12, 2) + facade(P, "y", -20, 38, 56, 5, 12, 2) });
      S.slab({ x: 36, y: -40, w: 22, d: 22, r: 0.4 }, 16.2, 2, { tone: "mid", steps: 1, name: "house.roof" });
      // entrance arch on the road loop's front corner
      S.box(-14, 58, 4, 4, 2, 26, { tone: "mid", r: 0, name: "arch.postL" });
      S.box(22, 58, 4, 4, 2, 26, { tone: "mid", r: 0, name: "arch.postR" });
      S.slab({ x: -16, y: 57, w: 44, d: 6, r: 0.6 }, 28, 4, { tone: "hi", steps: 1, name: "arch.beam", bevel: 0.5 });
      // corner pegs and trees
      for (const [x, y] of byDepth(k.corners({ x: -108, y: -78, w: 216, d: 156 }, 0), P)) S.cyl(x, y, 1.8, 1.4, 6, { tone: "mid", steps: 10, nameBase: "peg" });
      [[-104, 30], [104, -50], [-30, -76], [96, 70]].forEach(([x, y], i) => tree(S, x, y, 10, 7, `tree${i}`));
      return S;
    } };
  },

  // low-rise courtyard block (L), a ramp with handrails, benches, a garden
  senior() {
    const PL = { x: -112, y: -88, w: 224, d: 176, r: 6 };
    return { points: [...corners(PL, -6, 44)], build(P) {
      const S = new Scene(P, { hero: true });
      plinthOf(S, PL);
      S.slab({ x: -104, y: -80, w: 208, d: 160, r: 3 }, 0, 1.4, { tone: "lo", steps: 3, ground: true, name: "stand.lawn" });
      // L-shaped block: a long wing and a short wing, flat roofs, windows
      const wing = (x, y, w, d, n) => {
        S.slab({ x, y, w, d, r: 0.6 }, 1.4, 22, { tone: "hi", steps: 1, name: `wing${n}`, lines: facade(P, "x", x + w, y, y + d, 8, 18, Math.round(d / 18)) + facade(P, "y", y + d, x, x + w, 8, 18, Math.round(w / 18)) });
        S.slab({ x: x - 2, y: y - 2, w: w + 4, d: d + 4, r: 0.6 }, 23.4, 2.4, { tone: "mid", steps: 1, name: `wing${n}.roof`, bevel: 0.5 });
      };
      wing(-90, -64, 36, 120, 0); wing(-54, 20, 100, 36, 1);
      // paved courtyard with a pond ring, benches, shrubs
      S.slab({ x: -50, y: -56, w: 90, d: 70, r: 3 }, 1.4, 0.8, { tone: "mid", crease: "none", steps: 3, name: "court", lines: k.lineSvg(k.planOutline({ x: -44, y: -50, w: 78, d: 58, r: 2 }, 2.2, P, 3), { tone: "faint" }) });
      S.cyl(-5, -22, 14, 2.2, 1.6, { tone: "lo", steps: 28, nameBase: "pond" });
      [[-40, -48, 14, 4], [14, -48, 14, 4], [14, 2, 14, 4]].forEach(([x, y, w, d], i) => {
        S.box(x, y, w, d, 2.2, 2.4, { tone: "hi", r: 0.3, name: `bench${i}.seat` });
        S.box(x + 1, y + 0.4, 2, d - 0.8, 2.2, 5, { tone: "mid", r: 0, name: `bench${i}.leg`, });
      });
      // ramp: three stepped treads with handrails
      [0, 1, 2].forEach((i) => S.slab({ x: 52 + i * 12, y: 28, w: 12, d: 18, r: 0.2 }, 1.4, 2 + i * 2, { tone: "mid", steps: 1, name: `ramp${i}` }));
      for (const y of [28, 44.6]) { S.box(52, y, 36, 1.4, 6.4, 1.2, { tone: "lo", r: 0, name: "rail" }); S.box(52, y, 1.4, 1.4, 3.4, 4, { tone: "lo", r: 0, name: "rail.postA" }); S.box(86.6, y, 1.4, 1.4, 7.4, 4, { tone: "lo", r: 0, name: "rail.postB" }); }
      [[-98, 64], [80, -56], [60, 70], [-96, -76]].forEach(([x, y], i) => tree(S, x, y, 9, 8, `tree${i}`));
      return S;
    } };
  },

  // slim tower on a podium, a porte-cochere canopy, crown fins
  branded() {
    const PL = { x: -96, y: -80, w: 192, d: 160, r: 6 };
    return { points: [...corners(PL, -6, 176)], build(P) {
      const S = new Scene(P, { hero: true });
      plinthOf(S, PL);
      S.slab({ x: -88, y: -72, w: 176, d: 144, r: 3 }, 0, 1.4, { tone: "lo", steps: 3, ground: true, name: "stand.site" });
      const pod = { x: -74, y: -56, w: 130, d: 108, r: 1 };
      S.slab(pod, 1.4, 14, { tone: "hi", steps: 1, name: "podium", lines: facade(P, "x", pod.x + pod.w, pod.y, pod.y + pod.d, 5, 12, 5) + facade(P, "y", pod.y + pod.d, pod.x, pod.x + pod.w, 5, 12, 6) });
      S.slab({ x: pod.x - 2, y: pod.y - 2, w: pod.w + 4, d: pod.d + 4, r: 1 }, 15.4, 2.4, { tone: "mid", steps: 1, bevel: 0.6, name: "podium.roof" });
      // the tower: four stacked shafts that narrow, with window rows
      const T = [[-24, -26, 48, 44, 1], [-22, -24, 44, 40, 2], [-20, -22, 40, 36, 3]];
      let z = 17.8;
      T.forEach(([x, y, w, d], i) => {
        const h = i === 0 ? 62 : 46;
        S.slab({ x, y, w, d, r: 0.6 }, z, h, { tone: "hi", steps: 1, name: `tower${i}`, litAt: undefined,
          lines: facade(P, "x", x + w, y, y + d, z + 4, z + h - 4, 4, 2) + facade(P, "y", y + d, x, x + w, z + 4, z + h - 4, 4, 2) + k.lineSvg(k.sideSeam({ x, y, w, d, r: 0.6 }, z + h / 2, P, 1), { tone: "faint" }) });
        z += h;
        S.slab({ x: x - 1.5, y: y - 1.5, w: w + 3, d: d + 3, r: 0.6 }, z, 2.2, { tone: "mid", steps: 1, name: `tower${i}.band` });
        z += 2.2;
      });
      // crown fins
      for (let i = 0; i < 4; i++) S.box(-14 + i * 9, -16, 2, 24, z, 22 - (i % 2) * 8, { tone: "mid", r: 0, name: "crown.fin" });
      // porte-cochere: a canopy on four posts at the podium front
      for (const [x, y] of [[58, -24], [58, 18], [84, -24], [84, 18]]) S.box(x, y, 3, 3, 1.4, 22, { tone: "lo", r: 0, name: "canopy.post" });
      S.slab({ x: 54, y: -28, w: 36, d: 50, r: 1 }, 23.4, 2.4, { tone: "mid", steps: 1, bevel: 0.6, name: "canopy" });
      // podium roof: four planters, a glazed lobby bay at the base, steps to the entrance, two lamp posts
      [[-62, -44], [-62, 6], [-8, 30], [34, -44]].forEach(([x, y], i) => S.slab({ x, y, w: 14, d: 22, r: 1 }, 17.8, 4, { tone: "mid", steps: 2, bevel: 0.4, name: `planter${i}`, lines: k.lineSvg(k.planOutline({ x: x + 2, y: y + 2, w: 10, d: 18, r: 0.6 }, 21.8, P, 1), { tone: "faint" }) }));
      [0, 1, 2].forEach((i) => S.slab({ x: 56 + i * 5, y: -10, w: 5, d: 18, r: 0.2 }, 1.4, 1.2 + i * 1.2, { tone: "lo", steps: 1, name: `step${i}` }));
      for (const [x, y] of [[-80, 50], [78, -60]]) { S.cyl(x, y, 1.2, 1.4, 20, { tone: "mid", steps: 10, nameBase: "lamp.post" }); S.cyl(x, y, 3, 21.4, 2.4, { tone: "hi", steps: 12, nameBase: "lamp.head" }); }
      [[-84, 62], [70, 60]].forEach(([x, y], i) => tree(S, x, y, 9, 7, `tree${i}`));
      return S;
    } };
  },

  // cottages around a pool, a deck, palms
  resort() {
    const PL = { x: -116, y: -90, w: 232, d: 180, r: 6 };
    return { points: [...corners(PL, -6, 62)], build(P) {
      const S = new Scene(P, { hero: true });
      plinthOf(S, PL);
      S.slab({ x: -108, y: -82, w: 216, d: 164, r: 3 }, 0, 1.4, { tone: "lo", steps: 3, ground: true, name: "stand.lawn" });
      // pool: a kidney-ish rounded inlay with a rim and a deck round it
      S.slab({ x: -42, y: -16, w: 100, d: 62, r: 4 }, 1.4, 1.4, { tone: "mid", steps: 3, name: "deck", lines: [0, 1, 2, 3, 4, 5].map((i) => k.lineSvg(k.lineOnTop([-42 + 5 + i * 15, -16], [-42 + 5 + i * 15, 46], 2.8, P), { tone: "faint" })).join("") });
      S.slab({ x: -30, y: -6, w: 76, d: 42, r: 10 }, 2.8, 0.8, { tone: "lo", steps: 6, crease: "none", name: "pool", lines: k.lineSvg(k.planOutline({ x: -27, y: -3, w: 70, d: 36, r: 8 }, 3.6, P, 6), { tone: "faint" }) });
      // four cottages: boxes with pitched-look roof slabs and a porch
      [[-96, -64], [-30, -72], [40, -62], [-86, 38]].forEach(([x, y], i) => {
        S.slab({ x, y, w: 34, d: 26, r: 0.6 }, 1.4, 16, { tone: "hi", steps: 1, name: `cot${i}`, lines: facade(P, "x", x + 34, y, y + 26, 5, 13, 2) + facade(P, "y", y + 26, x, x + 34, 5, 13, 2) });
        S.slab({ x: x - 3, y: y - 3, w: 40, d: 32, r: 0.6 }, 17.4, 3, { tone: "mid", steps: 1, bevel: 0.5, name: `cot${i}.roof` });
        S.slab({ x: x + 34, y: y + 8, w: 8, d: 10, r: 0.3 }, 1.4, 2, { tone: "lo", steps: 1, name: `cot${i}.porch` });
      });
      // palms: a post and three crowns in a cluster
      [[74, 20], [78, 44], [-100, -6], [100, -26]].forEach(([x, y], i) => {
        S.cyl(x, y, 1.4, 1.4, 30, { tone: "mid", steps: 10, nameBase: `palm${i}.trunk` });
        [[0, 0, 36], [-5, 3, 33], [5, -3, 33]].forEach(([dx, dy, h], j) => S.ball([x + dx, y + dy, h + 4], 6, { tone: "mid", steps: 18, nameBase: `palm${i}.frond` }));
      });
      return S;
    } };
  },

  // experience-centre pavilion: glass box under a roof overhang, a model table inside, an entrance canopy
  pavilion() {
    const PL = { x: -108, y: -84, w: 216, d: 168, r: 6 };
    return { points: [...corners(PL, -6, 64)], build(P) {
      const S = new Scene(P, { hero: true });
      plinthOf(S, PL);
      S.slab({ x: -100, y: -76, w: 200, d: 152, r: 3 }, 0, 1.4, { tone: "lo", steps: 3, ground: true, name: "stand.plaza" });
      const B = { x: -62, y: -46, w: 118, d: 86 };
      S.slab({ x: B.x, y: B.y, w: B.w, d: B.d, r: 0 }, 1.4, 4, { tone: "mid", steps: 1, bevel: 0.6, name: "plinth.floor" });
      // interior: a model table with a miniature masterplan, four seats
      S.slab({ x: -22, y: -16, w: 46, d: 30, r: 1 }, 5.4, 9, { tone: "hi", steps: 1, bevel: 0.5, name: "model.table" });
      [[-14, -10, 6, 6, 8], [-2, -8, 8, 10, 14], [12, -10, 6, 8, 10], [-12, 2, 10, 6, 6]].forEach(([x, y, w, d, h], i) => S.box(x, y, w, d, 14.4, h, { tone: "hi", r: 0, name: `model.b${i}` }));
      [[-50, -34], [-50, 24], [38, -34], [38, 24]].forEach(([x, y], i) => S.cyl(x, y, 4, 5.4, 7, { tone: "lo", steps: 12, nameBase: `seat${i}` }));
      // columns, roof with a generous overhang, glass overlay on the two visible faces
      for (const [x, y] of [[B.x, B.y], [B.x + B.w - 3, B.y], [B.x, B.y + B.d - 3], [B.x + B.w - 3, B.y + B.d - 3], [B.x + B.w - 3, B.y + 40], [B.x + 40, B.y + B.d - 3]]) S.box(x, y, 3, 3, 5.4, 34, { tone: "mid", r: 0, name: "col" });
      // roof: a frame with slats (a brise-soleil), so the interior stays readable from above
      const RX = B.x - 14, RY = B.y - 14, RW = B.w + 28, RD = B.d + 28;
      S.slab({ x: RX, y: RY, w: RW, d: 7, r: 0.6 }, 39.4, 4, { tone: "hi", steps: 1, bevel: 0.5, name: "roof.beamA" });
      S.slab({ x: RX, y: RY + RD - 7, w: RW, d: 7, r: 0.6 }, 39.4, 4, { tone: "hi", steps: 1, bevel: 0.5, name: "roof.beamB" });
      S.slab({ x: RX, y: RY + 7, w: 7, d: RD - 14, r: 0.6 }, 39.4, 4, { tone: "hi", steps: 1, bevel: 0.5, name: "roof.beamC" });
      S.slab({ x: RX + RW - 7, y: RY + 7, w: 7, d: RD - 14, r: 0.6 }, 39.4, 4, { tone: "hi", steps: 1, bevel: 0.5, name: "roof.beamD" });
      const roof = S.slab({ x: RX + 7, y: RY + 7, w: RW - 14, d: 2, r: 0 }, 40.4, 1.2, { tone: "lo", steps: 1, name: "roof.slat0" });
      for (let i = 1; i < 6; i++) S.slab({ x: RX + 7, y: RY + 7 + i * ((RD - 16) / 5), w: RW - 14, d: 2, r: 0 }, 40.4, 1.2, { tone: "lo", steps: 1, name: `roof.slat${i}` });
      // headers under the roof on the two visible faces, glass panes below them, mullions edge to edge
      S.box(B.x + B.w - 2.4, B.y, 2.4, B.d, 37, 2.4, { tone: "mid", r: 0, name: "header.x" });
      S.box(B.x, B.y + B.d - 2.4, B.w, 2.4, 37, 2.4, { tone: "mid", r: 0, name: "header.y" });
      const glass = [[[B.x + B.w, B.y, 5.4], [B.x + B.w, B.y + B.d, 5.4], [B.x + B.w, B.y + B.d, 37], [B.x + B.w, B.y, 37]], [[B.x, B.y + B.d, 5.4], [B.x + B.w, B.y + B.d, 5.4], [B.x + B.w, B.y + B.d, 37], [B.x, B.y + B.d, 37]]];
      const mull = [28, 56].map((y) => k.segment([B.x + B.w, B.y + y, 5.4], [B.x + B.w, B.y + y, 37], P)).join("") + [40, 80].map((x) => k.segment([B.x + x, B.y + B.d, 5.4], [B.x + x, B.y + B.d, 37], P)).join("");
      S.art(polys(P, glass, "iso-pane") + k.lineSvg(mull, { tone: "lo" }), S.items.find((it) => it.name === "header.y"), { name: "glass" });
      // entrance canopy
      for (const y of [-14, 12]) S.box(B.x + B.w + 18, y, 2.4, 2.4, 1.4, 20, { tone: "lo", r: 0, name: "canopy.post" });
      S.slab({ x: B.x + B.w + 4, y: -20, w: 22, d: 38, r: 1 }, 21.4, 2.2, { tone: "mid", steps: 1, bevel: 0.5, name: "canopy" });
      [[-90, 56], [84, 60], [-92, -60]].forEach(([x, y], i) => tree(S, x, y, 9, 7, `tree${i}`));
      return S;
    } };
  },

  // architect's presentation table: a drawing board with a site-plan inlay, a scale ruler, rolled drawings, pegs
  desk() {
    const PL = { x: -120, y: -84, w: 240, d: 168, r: 6 };
    return { points: [...corners(PL, -24, 12)], build(P) {
      const S = new Scene(P, { hero: true });
      // legs, apron and the board itself
      for (const [x, y] of byDepth(k.corners({ x: -112, y: -76, w: 224, d: 152 }, 10), P)) S.box(x - 4, y - 4, 8, 8, -24, 24, { tone: "mid", r: 0.6, ground: true, name: "stand.leg" });
      const board = S.slab(PL, 0, 6, { tone: "mid", steps: 3, bevel: 1.2, ground: true, name: "stand.board",
        lines: k.lineSvg(k.planOutline(k.insetPlan(PL, 4), 6, P, 6), { tone: "faint" }) });
      S.art(haloStack(P, PL, -24, 4), board, { name: "halo" });
      // the sheet: a paper inlay with a site plan (plots, roads) drawn on it
      const SH = { x: -100, y: -62, w: 160, d: 118, r: 2 };
      S.slab(SH, 6, 0.8, { tone: "hi", steps: 2, name: "sheet", lines: k.lineSvg(k.planOutline(k.insetPlan(SH, 4), 6.8, P, 2), { tone: "faint" })
        + k.lineSvg(k.planOutline({ x: -84, y: -44, w: 52, d: 30, r: 0 }, 6.8, P, 1), { tone: "lo" })
        + k.lineSvg(k.planOutline({ x: -22, y: -44, w: 44, d: 30, r: 0 }, 6.8, P, 1), { tone: "lo" })
        + k.lineSvg(k.planOutline({ x: -84, y: 4, w: 38, d: 36, r: 0 }, 6.8, P, 1), { tone: "lo" })
        + k.lineSvg(k.planOutline({ x: -36, y: 4, w: 58, d: 36, r: 0 }, 6.8, P, 1), { tone: "lo" })
        + k.lineSvg(k.onTop([[-96, -8], [56, -8]], 6.8, P), { tone: "mid", dashed: true }) });
      // a small massing model standing on the plan
      S.box(-70, -38, 20, 18, 6.8, 12, { tone: "hi", r: 0, name: "mass0" });
      S.box(-14, -36, 14, 16, 6.8, 20, { tone: "hi", r: 0, name: "mass1" });
      S.box(-6, 10, 26, 18, 6.8, 8, { tone: "hi", r: 0, name: "mass2" });
      // scale ruler along the board's front edge with ticks, and a set square
      const RU = { x: 70, y: -60, w: 14, d: 118, r: 1 };
      const t = k.topTicks(-56, 52, 4, 5, RU.x, 6.8, [2, 4.4], P, "y");
      S.slab(RU, 6, 0.8, { tone: "lo", crease: "none", steps: 1, name: "ruler", lines: k.lineSvg(t.minor, { tone: "lo" }) + k.lineSvg(t.major, { tone: "mid" }) });
      S.slab({ x: 88, y: -34, w: 22, d: 22, r: 0.6 }, 6, 0.8, { tone: "mid", steps: 1, crease: "none", name: "square", lines: k.lineSvg(k.planOutline({ x: 92, y: -30, w: 8, d: 8, r: 0 }, 6.8, P, 1), { tone: "faint" }) });
      // three rolled drawings (turned cylinders lying along y), and four pegs holding the sheet
      [[91.8, 10.2], [100.2, 10.2], [96, 17.5]].forEach(([x, z], i) => {
        const F = G.frameOf([x, 20, z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
        S.turned(F, [[-22, 0], [-22, 4.2], [22, 4.2], [22, 0]], { tone: "hi", nameBase: `roll${i}`, steps: 18, owner: "rolls" });
      });
      for (const [x, y] of [[-96, -58], [56, -58], [-96, 52], [56, 52]]) S.cyl(x, y, 2, 6.8, 5, { tone: "mid", steps: 10, nameBase: "peg" });
      // an ink pot, three pencils lying on a tray, and a drafting lamp on a post at the far corner
      S.slab({ x: 66, y: 66, w: 40, d: 10, r: 1 }, 6, 2, { tone: "lo", steps: 2, name: "tray" });
      S.cyl(-92, 66, 4, 6, 7, { tone: "mid", steps: 14, nameBase: "ink", lines: k.lineSvg(k.sideArc(-92, 66, 4, 11, P, 10), { tone: "faint" }) });
      [0, 1, 2].forEach((i) => S.turned(G.frameOf([86 + i * 0, 69.4 + i * 3.2, 9.4], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [[-16, 0], [-16, 1.4], [16, 1.4], [16, 0]], { tone: i === 1 ? "hi" : "mid", nameBase: `pencil${i}`, steps: 10, owner: "pencils" }));
      S.cyl(100, -70, 3.6, 6, 3, { tone: "lo", steps: 14, nameBase: "lamp.base" });
      S.cyl(100, -70, 1, 9, 30, { tone: "mid", steps: 10, nameBase: "lamp.post" });
      S.slab({ x: 94, y: -76, w: 12, d: 12, r: 2 }, 39, 4, { tone: "hi", steps: 3, bevel: 0.5, name: "lamp.shade" });
      return S;
    } };
  },
};
