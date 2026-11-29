// Shared scene builder for the figure geometry modules (storeys, mandate, maquettes).
// Every helper draws a part with the kit AND records its true shape for kit/audit.mjs, so one call
// gives the picture and the proof. Painter's order comes from A.settle (measured depth), never by eye.
import * as k from "./kit/iso-kit.mjs";
import * as G from "./kit/lathe.mjs";
import * as A from "./kit/audit.mjs";
import { tubePieces, tubeSvg } from "./kit/tube.mjs";

export { k, G, A, tubePieces, tubeSvg };

const r1 = (n) => Math.round(n * 10) / 10;
const attrKey = (a) => JSON.stringify([a.step, a.enter, a.m, a.exit, a.litAt, a.flow, a.cls, a.ride]);

export class Scene {
  constructor(P, { hero = false } = {}) {
    this.P = P;
    this.R = A.recorder(P);
    this.V = this.R.V;
    this.hero = hero;           // standalone still: drops crane and exiting parts, keeps final poses
    this.items = [];
    this.count = 0;
  }

  // ---- registration -------------------------------------------------------------------------------------------
  // svg: markup; shapes: audit shapes (recorded); at: world centre for the first-guess key; after: draw right after
  // another item (line-only items); attrs: { step, enter, m: [dx, dy] (screen), exit, litAt, flow, cls, crane }
  add({ svg, shapes = [], at = [0, 0, 0], bias = 0, name, after = null, ...attrs }) {
    const item = this.R.put({
      at, bias, name: name ?? `part.${this.count}`, shapes: shapes.map((s) => this.R.solid(s)), svg, attrs, after,
    });
    this.count += 1;
    this.items.push(item);
    return item;
  }

  // ---- solids -------------------------------------------------------------------------------------------------
  // A prism on the floor (rounded plan). plan { x, y, w, d, r }.
  slab(plan, z, h, o = {}) {
    const { tone = "mid", bevel = 0, crease = "faint", flat = false, inner = "", lines = "", ground = false, name, nameBase } = o;
    const steps = plan.r <= 0 ? 1 : plan.r <= 1.8 ? 1 : o.steps ?? 3;      // small radii read as sharp: fewer facets, smaller file
    const paths = k.slabOf(plan, z, h, this.P, steps, bevel);
    const svg = k.solidSvg(paths, { tone, crease, flat, inner }) + lines;
    const shape = A.slab(plan, z, h, { name: name ?? this.R.nameFor(nameBase ?? "slab"), ground }, steps);
    return this.add({ svg, shapes: [shape], at: [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2], bias: o.bias ?? 0, name: shape.name, ...pick(o) });
  }

  box(x, y, w, d, z, h, o = {}) { return this.slab({ x, y, w, d, r: o.r ?? 0.6 }, z, h, { steps: 2, ...o }); }

  cyl(cx, cy, r, z, h, o = {}) {
    const { tone = "mid", steps = Math.max(14, Math.round(r * 2.4)), bevel = 0, crease = "faint", inner = "", lines = "", ground = false, name, nameBase, owner } = o;
    const paths = k.cylinder(cx, cy, r, z, h, this.P, steps, bevel);
    const svg = k.solidSvg(paths, { tone, crease, inner }) + lines;
    const shape = A.cylinder(cx, cy, r, z, h, { name: name ?? this.R.nameFor(nameBase ?? "cyl"), ground, ...(owner ? { owner } : {}) });
    return this.add({ svg, shapes: [shape], at: [cx, cy, z + h / 2], bias: o.bias ?? 0, name: shape.name, ...pick(o) });
  }

  // Any floor polygon extruded (convex unless convex:false).
  prism(ring, z, h, o = {}) {
    const { tone = "mid", convex = true, bevel = 0, crease = "faint", inner = "", lines = "", ground = false, name, nameBase } = o;
    const paths = k.extrude(ring, z, h, this.P, { convex, bevel });
    const svg = k.solidSvg(paths, { tone, crease, inner }) + lines;
    const shape = A.extruded(ring, z, h, { name: name ?? this.R.nameFor(nameBase ?? "prism"), ground });
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    return this.add({ svg, shapes: [shape], at: [cx, cy, z + h / 2], bias: o.bias ?? 0, name: shape.name, ...pick(o) });
  }

  // A ball (tree crown, globe, knob): shaded sphere with a recorded ball shape.
  ball(c, r, o = {}) {
    const { tone = "mid", name, nameBase, steps = 40, lines = "" } = o;
    const paths = G.sphereOf(c, r, this.P, { steps });
    const svg = k.solidSvg(paths, { tone, crease: "none" }) + lines;
    const shape = A.ball(c, r, { name: name ?? this.R.nameFor(nameBase ?? "ball") });
    return this.add({ svg, shapes: [shape], at: c, bias: o.bias ?? 0, name: shape.name, ...pick(o) });
  }

  // A turned part on any axis: profile [[s, r], ...] along frame F (lathe), recorded as the same solid.
  turned(F, profile, o = {}) {
    const { tone = "mid", name, nameBase, inner = "", lines = "", ground = false, crease = "faint", smooth, steps, owner } = o;
    const paths = G.solidOf(profile, F, this.P, { ...(smooth === undefined ? {} : { smooth }), ...(steps ? { steps } : {}) });
    const svg = k.solidSvg(paths, { tone, crease, inner }) + lines;
    const shape = A.solid(F, profile, { name: name ?? this.R.nameFor(nameBase ?? "turned"), ground, ...(owner ? { owner } : {}) });
    const mid = G.pointOf(F, (profile[0][0] + profile[profile.length - 1][0]) / 2, 0, 0);
    return this.add({ svg, shapes: [shape], at: mid, bias: o.bias ?? 0, name: shape.name, ...pick(o) });
  }

  // A prism along any axis (frame F): polygon in the frame's u,v plane extruded from s0 to s1.
  prismAlong(F, polygon, s0, s1, o = {}) {
    const { tone = "mid", name, nameBase, inner = "", lines = "", ground = false, crease = "faint" } = o;
    const paths = G.prismOf(F, polygon, s0, s1, this.P);
    const svg = k.solidSvg(paths, { tone, crease, inner }) + lines;
    const shape = A.prism(F, polygon, s0, s1, { name: name ?? this.R.nameFor(nameBase ?? "prismA"), ground });
    const mid = G.pointOf(F, (s0 + s1) / 2, 0, 0);
    return this.add({ svg, shapes: [shape], at: mid, bias: o.bias ?? 0, name: shape.name, ...pick(o) });
  }

  // Line or dots art that belongs after a host item (no shape of its own).
  art(svg, host, o = {}) {
    return this.add({ svg, shapes: [], at: host?.at ?? [0, 0, 0], after: host, name: o.name ?? this.R.nameFor("art"), ...pick(o) });
  }

  // A pipe or cable: tubePieces chunks, each its own sorted item (kit/tube.mjs), recorded as a route.
  route(name, points, radius, o = {}) {
    const { gaps = [], maxLength = 14, tone = "mid", rings, caps, breaks = [], limp = true, rims, ends = [true, true], owner, free } = o;
    const recorded = this.R.route(name, points, radius, { gaps, limp, rims, ends, owner: owner ?? name, ...(free ? { free } : {}) });
    const pieces = tubePieces(points, radius, this.P, { maxLength, gaps, breaks, ...(caps === undefined ? {} : { caps }), ...(rings ? { rings } : {}) });
    const items = pieces.map((piece, index) => {
      const item = this.R.put({
        at: piece.mid, name: `${name}.chunk${index}`, route: name, chunk: index,
        shapes: [A.tube(piece.points, piece.radii, { name: `${name}.chunk${index}` })],
        svg: tubeSvg(piece, { tone }), attrs: pick(o), after: null,
      });
      this.items.push(item);
      return item;
    });
    return { pieces, recorded, items };
  }

  // ---- settle, sort, emit -------------------------------------------------------------------------------------
  settle() {
    const solids = this.items.filter((it) => !it.after);
    this.R.items = solids;
    A.settle(this.R, this.P);
    solids.sort((a, b) => a.key - b.key);
    // art follows its host
    const ordered = [];
    const follow = new Map();
    for (const it of this.items) if (it.after) (follow.get(it.after) ?? follow.set(it.after, []).get(it.after)).push(it);
    for (const it of solids) {
      ordered.push(it);
      for (const a of follow.get(it) ?? []) ordered.push(a);
    }
    this.R.items = solids;
    this.ordered = ordered;
    return ordered;
  }

  audit(options = {}) {
    // lines-only art is excused from the stand-in check (it has no shape of its own, by design)
    A.auditOrExit(this.R, this.P, options);
  }

  // Inline figure markup: contiguous parts with equal attributes share one <g class="fig-part">.
  // finalStep: the authored state is the finished figure (exiting parts hidden by CSS, lit part = the last).
  emit({ finalStep, standalone = false } = {}) {
    const keep = (it) => !(standalone && (it.attrs.crane || it.attrs.exit != null));
    const out = [];
    let run = null;
    const flush = () => { if (run) out.push(wrap(run.attrs, run.svg, finalStep, standalone)); run = null; };
    for (const it of this.ordered ?? this.settle()) {
      if (!keep(it)) continue;
      const a = it.attrs;
      const raw = standalone && litSet(a.litAt).has(finalStep) ? it.svg.replace(/<g class="iso-solid/g, '<g data-lit class="iso-solid') : it.svg;
      const svg = compactSvg(raw);
      if (run && attrKey(run.attrs) === attrKey(a) && !a.litAt) run.svg += svg;
      else { flush(); run = { attrs: a, svg }; }
    }
    flush();
    return out.join("");
  }
}

const litSet = (v) => new Set(String(v ?? "").split(/\s+/).filter(Boolean).map(Number));

function pick(o) {
  const { step, enter, m, exit, litAt, flow, cls, crane, ride } = o;
  return { step, enter, m, exit, litAt, flow, cls, crane, ride };
}

function wrap(a, svg, finalStep, standalone) {
  if (standalone) return a.cls ? `<g class="${a.cls}">${svg}</g>` : svg;
  const at = [`class="fig-part${a.cls ? ` ${a.cls}` : ""}"`];
  if (a.step !== undefined) at.push(`data-step="${a.step}"`);
  if (a.enter) at.push(`data-enter="${a.enter}"`);
  if (a.m) at.push(`data-m="${r1(a.m[0])} ${r1(a.m[1])}"`);
  if (a.exit !== undefined) at.push(`data-exit="${a.exit}"`);
  if (a.litAt !== undefined) at.push(`data-lit-at="${a.litAt}"${litSet(a.litAt).has(finalStep) ? " data-lit" : ""}`);
  if (a.flow !== undefined) at.push(`data-flow-at="${a.flow}"`);
  if (a.ride) at.push(`data-ride="${a.ride}"`);
  return `<g ${at.join(" ")}>${svg}</g>`;
}

// Path data from the kit is absolute "M x y L x y ... Z"; this rewrites it as one M and relative l runs
// (tenths of a pixel, cumulative rounding so the shape never drifts), about 40% shorter.
const fmt = (n) => {
  const t = (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "").replace(/^(-?)0\./, "$1.");
  return t === "-0" ? "0" : t;
};
export function compactPath(d) {
  return d.replace(/M[^M]*/g, (sub) => {
    const closed = /Z$/.test(sub);
    const nums = sub.replace(/Z$/, "").match(/-?\d*\.?\d+/g).map(Number);
    const out = `M${fmt(nums[0])} ${fmt(nums[1])}`;
    let cx = Math.round(nums[0] * 10) / 10, cy = Math.round(nums[1] * 10) / 10;
    let run = "", prev = "";
    for (let i = 2; i < nums.length; i += 2) {
      const nx = Math.round(nums[i] * 10) / 10, ny = Math.round(nums[i + 1] * 10) / 10;
      for (const t of [fmt(nx - cx), fmt(ny - cy)]) {
        run += !prev || t.startsWith("-") || (t.startsWith(".") && prev.includes(".")) ? t : ` ${t}`;
        prev = t;
      }
      cx = nx; cy = ny;
    }
    return out + (run ? `l${run}` : "") + (closed ? "z" : "");
  });
}
export const compactSvg = (svg) => svg.replace(/ d="([^"]*)"/g, (_, d) => ` d="${/^[MLZ\d.\s-]*$/.test(d) ? compactPath(d.replace(/L/g, " ").replace(/(\d)\s+(?=[-\d.])/g, "$1 ")) : d}"`);

// Screen offset of a world move (for data-m): the part starts this far from its authored place.
export const screenOf = (P, by) => {
  const [x, y] = k.axisVector(P, by);
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
};

// A planar polygon on any face, as a filled path (windows, glazing, inlays). pts: 3D points.
export const poly = (P, pts, cls = "iso-glass") => `<path class="${cls}" d="${k.pathOf(pts.map((p) => k.iso(p, P)), true)}"/>`;
// Many planar polygons as ONE path (one element for a whole facade of windows).
export const polys = (P, list, cls = "iso-glass") => `<path class="${cls}" d="${list.map((pts) => k.pathOf(pts.map((p) => k.iso(p, P)), true)).join("")}"/>`;
export const outlineOf = (P, pts, tone = "lo") => k.lineSvg(k.pathOf(pts.map((p) => k.iso(p, P)), true), { tone });

// Soft ground shadow without a filter: three growing fills under a plan.
export const haloStack = (P, plan, z, h) => [8, 0].map((g) => `<path class="iso-halo" d="${k.haloOf({ x: plan.x - g, y: plan.y - g, w: plan.w + 2 * g, d: plan.d + 2 * g, r: plan.r + g }, z, h, P)}"/>`).join("");

export const byDepth = (pts, P) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
export const rad = (deg) => (deg * Math.PI) / 180;

// The visible half of a great circle of a sphere (normal n), ending on the sphere's limb: meridians and equators.
export function greatCircle(c, r, n, P, steps = 28) {
  const nn = G.unit3(n);
  const u = G.unit3(G.cross3(nn, Math.abs(nn[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const v = G.cross3(nn, u);
  const V = G.viewOf(P);
  const pts = [];
  for (let i = 0; i <= steps * 2; i++) {
    const t = (i / (steps * 2)) * Math.PI * 2;
    const p = [c[0] + r * (Math.cos(t) * u[0] + Math.sin(t) * v[0]), c[1] + r * (Math.cos(t) * u[1] + Math.sin(t) * v[1]), c[2] + r * (Math.cos(t) * u[2] + Math.sin(t) * v[2])];
    pts.push({ p, vis: G.dot3(G.sub3(p, c), V) >= -1e-6 });
  }
  // longest visible run (circular), screen points
  const flags = pts.slice(0, -1).map((q) => q.vis);
  let best = [], run = [];
  const n2 = flags.length;
  const start = flags.findIndex((f, i) => f && !flags[(i + n2 - 1) % n2]);
  if (start < 0) return flags.every(Boolean) ? k.pathOf(pts.slice(0, -1).map((q) => k.iso(q.p, P)), true) : "";
  for (let j = 0; j < n2; j++) {
    const q = pts[(start + j) % n2];
    if (q.vis) run.push(k.iso(q.p, P));
    else { if (run.length > best.length) best = run; run = []; }
  }
  if (run.length > best.length) best = run;
  return k.pathOf(best);
}

// Matrix that lays a plane's local (x, y) coordinates on screen: x along world +x, y along world +y at height z.
export function planeMatrix(P, at, z) {
  const o = k.iso([at[0], at[1], z], P), a = k.iso([at[0] + 1, at[1], z], P), b = k.iso([at[0], at[1] + 1, z], P);
  const f = (n) => Math.round(n * 1000) / 1000;
  return `matrix(${f(a[0] - o[0])} ${f(a[1] - o[1])} ${f(b[0] - o[0])} ${f(b[1] - o[1])} ${Math.round(o[0] * 100) / 100} ${Math.round(o[1] * 100) / 100})`;
}
