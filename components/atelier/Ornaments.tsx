"use client";
// Adapted from Kedhareswer’s 21st.dev atelier template (supplied in references/).
import * as React from "react";
import { CandleImage } from "../ProductPhoto";
/** Small seeded generator so every ornament repeats exactly between renders. */
function rng(seed: number) {
  let t = seed >>> 0 || 1;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
// #endregion

// #region ornament
const fx = (n: number) => +n.toFixed(2);
export function polar(r: number, a: number) {
  return [fx(r * Math.cos(a)), fx(r * Math.sin(a))];
}
/** A lens-shaped petal from radius r0 to r1 at angle a, `spread` radians wide. */
function petalPath(r0: number, r1: number, a: number, spread: number) {
  const mid = (r0 + r1) / 2;
  const [x0, y0] = polar(r0, a);
  const [x1, y1] = polar(r1, a);
  const [cx1, cy1] = polar(mid, a + spread);
  const [cx2, cy2] = polar(mid, a - spread);
  return (
    "M" +
    x0 +
    "," +
    y0 +
    "Q" +
    cx1 +
    "," +
    cy1 +
    " " +
    x1 +
    "," +
    y1 +
    "Q" +
    cx2 +
    "," +
    cy2 +
    " " +
    x0 +
    "," +
    y0 +
    "Z"
  );
}
/** n arcs around a circle of radius r, bulging outward: a lace edge. */
export function scallopPath(r: number, n: number, phase: number) {
  let d = "";
  const step = (Math.PI * 2) / n;
  const chord = 2 * r * Math.sin(step / 2);
  const ar = fx(chord * 0.56);
  for (let i = 0; i < n; i++) {
    const [x0, y0] = polar(r, phase + i * step);
    const [x1, y1] = polar(r, phase + (i + 1) * step);
    d += (i ? "" : "M" + x0 + "," + y0) + "A" + ar + "," + ar + " 0 0 1 " + x1 + "," + y1;
  }
  return d + "Z";
}
type Ring = {
  kind: "petal" | "spike" | "dots" | "circle" | "scallop" | "ticks";
  r: number;
  r2: number;
  n: number;
  phase: number;
  spread: number;
};
/**
 * Lay out a mandala as rings from the centre to radius R. Each ring is one
 * kind of mark; kinds never repeat back to back so the eye keeps moving.
 */
function mandalaRings(seed: number, R: number) {
  const r = rng(seed);
  const kinds = ["petal", "dots", "scallop", "spike", "circle", "ticks"] as Ring["kind"][];
  const rings: Ring[] = [];
  let radius = R * 0.07;
  let last = "";
  rings.push({ kind: "circle", r: radius, r2: radius, n: 1, phase: 0, spread: 0 });
  while (radius < R * 0.96) {
    let kind = kinds[Math.floor(r() * kinds.length)];
    while (kind === last) kind = kinds[Math.floor(r() * kinds.length)];
    last = kind;
    const band =
      R *
      (kind === "petal" || kind === "spike"
        ? 0.09 + r() * 0.09
        : kind === "dots"
          ? 0.035
          : kind === "ticks"
            ? 0.04
            : 0.03);
    const n = kind === "circle" ? 1 : 8 * (1 + Math.floor(r() * 4));
    const next = radius + band;
    rings.push({
      kind,
      r: fx(radius + band * 0.08),
      r2: fx(next),
      n,
      phase: r() < 0.5 ? 0 : Math.PI / n,
      spread: fx(0.35 + r() * 0.3),
    });
    radius = next + R * 0.012;
  }
  return rings;
}
/** The SVG paths and dots for one ring. */
function ringMarks(ring: Ring) {
  const paths: string[] = [];
  const dots: number[][] = [];
  const step = (Math.PI * 2) / ring.n;
  if (ring.kind === "circle") {
    paths.push(
      "M" +
        fx(ring.r) +
        ",0A" +
        fx(ring.r) +
        "," +
        fx(ring.r) +
        " 0 1 1 " +
        fx(-ring.r) +
        ",0A" +
        fx(ring.r) +
        "," +
        fx(ring.r) +
        " 0 1 1 " +
        fx(ring.r) +
        ",0Z",
    );
  } else if (ring.kind === "scallop") {
    paths.push(scallopPath(ring.r, ring.n, ring.phase));
  } else if (ring.kind === "petal" || ring.kind === "spike") {
    const spread = ring.kind === "spike" ? step * 0.42 : step * ring.spread;
    for (let i = 0; i < ring.n; i++) paths.push(petalPath(ring.r, ring.r2, ring.phase + i * step, spread));
    if (ring.kind === "petal") {
      const inner = ring.r + (ring.r2 - ring.r) * 0.22;
      const innerTop = ring.r + (ring.r2 - ring.r) * 0.78;
      for (let i = 0; i < ring.n; i++)
        paths.push(petalPath(inner, innerTop, ring.phase + i * step, spread * 0.42));
    }
  } else if (ring.kind === "dots") {
    const rad = Math.max(0.6, (ring.r2 - ring.r) * 0.32);
    for (let i = 0; i < ring.n; i++) {
      const [x, y] = polar((ring.r + ring.r2) / 2, ring.phase + i * step);
      dots.push([x, y, fx(rad)]);
    }
  } else {
    for (let i = 0; i < ring.n; i++) {
      const [x0, y0] = polar(ring.r, ring.phase + i * step);
      const [x1, y1] = polar(ring.r2, ring.phase + i * step);
      paths.push("M" + x0 + "," + y0 + "L" + x1 + "," + y1);
    }
  }
  return { paths, dots };
}
// #endregion

// #region curve
type Pt = [number, number];
/** A point on a cubic bezier given as [x0,y0,x1,y1,x2,y2,x3,y3]. */
function bez(s: number[], t: number): Pt {
  const u = 1 - t;
  return [
    u * u * u * s[0] + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t * t * t * s[6],
    u * u * u * s[1] + 3 * u * u * t * s[3] + 3 * u * t * t * s[5] + t * t * t * s[7],
  ];
}
function sampleCubics(segs: number[][], per: number) {
  const out: Pt[] = [];
  for (const s of segs) for (let i = 0; i < per; i++) out.push(bez(s, i / per));
  return out;
}
/** Walk a polyline and drop a point every `step` units of arc length. */
function resample(pts: Pt[], step: number, closed: boolean) {
  const P = closed ? pts.concat([pts[0]]) : pts;
  const out: Pt[] = [[P[0][0], P[0][1]]];
  let need = step;
  for (let i = 1; i < P.length; i++) {
    let ax = P[i - 1][0];
    let ay = P[i - 1][1];
    const bx = P[i][0];
    const by = P[i][1];
    let seg = Math.hypot(bx - ax, by - ay);
    while (seg >= need && seg > 0) {
      const k = need / seg;
      ax += (bx - ax) * k;
      ay += (by - ay) * k;
      out.push([ax, ay]);
      seg -= need;
      need = step;
    }
    need -= seg;
  }
  if (closed && out.length > 2) {
    const l = out[out.length - 1];
    if (Math.hypot(l[0] - P[0][0], l[1] - P[0][1]) < step * 0.5) out.pop();
  }
  return out;
}
/** Signed area; positive is clockwise on screen (y down). */
function area(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}
function centroid(pts: Pt[]): Pt {
  let cx = 0;
  let cy = 0;
  let A = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const c = a[0] * b[1] - b[0] * a[1];
    A += c;
    cx += (a[0] + b[0]) * c;
    cy += (a[1] + b[1]) * c;
  }
  return [cx / (3 * A), cy / (3 * A)];
}
/** Unit normals pointing out of a closed loop. */
function normals(pts: Pt[]) {
  const s = area(pts) > 0 ? 1 : -1;
  const n = pts.length;
  return pts.map((_, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [(s * dy) / l, (-s * dx) / l] as Pt;
  });
}
/** Catmull-Rom through the points, written as cubic beziers. */
function smoothPath(pts: Pt[], closed: boolean) {
  const n = pts.length;
  if (n < 2) return "";
  const get = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = "M" + fx(pts[0][0]) + "," + fx(pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    d +=
      "C" +
      fx(p1[0] + (p2[0] - p0[0]) / 6) +
      "," +
      fx(p1[1] + (p2[1] - p0[1]) / 6) +
      " " +
      fx(p2[0] - (p3[0] - p1[0]) / 6) +
      "," +
      fx(p2[1] - (p3[1] - p1[1]) / 6) +
      " " +
      fx(p2[0]) +
      "," +
      fx(p2[1]);
  }
  return d + (closed ? "Z" : "");
}
/** A leaf from a to b, w wide either side of its midrib. */
function leafPath(a: Pt, b: Pt, w: number) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const px = (-dy / l) * w;
  const py = (dx / l) * w;
  return (
    "M" +
    fx(a[0]) +
    "," +
    fx(a[1]) +
    "Q" +
    fx(mx + px) +
    "," +
    fx(my + py) +
    " " +
    fx(b[0]) +
    "," +
    fx(b[1]) +
    "Q" +
    fx(mx - px) +
    "," +
    fx(my - py) +
    " " +
    fx(a[0]) +
    "," +
    fx(a[1]) +
    "Z"
  );
}
function dotPath(c: Pt, r: number) {
  return (
    "M" +
    fx(c[0] - r) +
    "," +
    fx(c[1]) +
    "a" +
    fx(r) +
    "," +
    fx(r) +
    " 0 1 0 " +
    fx(2 * r) +
    ",0a" +
    fx(r) +
    "," +
    fx(r) +
    " 0 1 0 " +
    fx(-2 * r) +
    ",0"
  );
}
/** A spiral that leaves `start` heading along `heading` and curls `turns` times, tightening. */
function spiral(start: Pt, heading: number, r0: number, turns: number, dir: number, steps: number) {
  const cx = start[0] + Math.cos(heading + (dir * Math.PI) / 2) * r0;
  const cy = start[1] + Math.sin(heading + (dir * Math.PI) / 2) * r0;
  const a0 = Math.atan2(start[1] - cy, start[0] - cx);
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = r0 * (1 - 0.82 * t);
    const a = a0 + dir * t * turns * Math.PI * 2;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}
// #endregion

// #region arch
/**
 * A cusped Mughal arch filling the box (x, y, w, h): a pointed two-centred
 * crown cut into `lobes` scallops a side, on straight jambs. `k` morphs it:
 * 1 is the full arch, 0 is the plain rectangle it opens into. The command
 * count never changes with k, so it can be regenerated every frame.
 */
export function archPath(x: number, y: number, w: number, h: number, k: number, lobes: number) {
  w = Math.max(w, 0.001);
  h = Math.max(h, 0);
  k = Math.min(1, Math.max(0, k));
  const want = Math.min(w * 0.62, h * 0.72);
  const riseU = Math.max(want, w / 2 + 1e-6);
  const squash = (want / riseU) * k;
  const d = (riseU * riseU - (w * w) / 4) / w;
  const R = w / 2 + d;
  const sy = y + want * k;
  const th1 = Math.atan2(riseU, -d);
  const left: Pt[] = [];
  for (let i = 0; i <= lobes; i++) {
    const th = Math.PI + ((th1 - Math.PI) * i) / lobes;
    left.push([x + R + R * Math.cos(th), sy - R * Math.sin(th) * squash]);
  }
  const right = left
    .slice(0, -1)
    .reverse()
    .map((p) => [2 * x + w - p[0], p[1]] as Pt);
  const crown = left.concat(right);
  let p = "M" + fx(x) + "," + fx(y + h) + "L" + fx(x) + "," + fx(sy);
  for (let i = 1; i < crown.length; i++) {
    const a = crown[i - 1];
    const b = crown[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const bulge = 0.34 * k;
    p +=
      "Q" +
      fx((a[0] + b[0]) / 2 + dy * bulge) +
      "," +
      fx((a[1] + b[1]) / 2 - dx * bulge) +
      " " +
      fx(b[0]) +
      "," +
      fx(b[1]);
  }
  return p + "L" + fx(x + w) + "," + fx(y + h) + "Z";
}
// #endregion

// #region paisley
/** The boteh's outline: a round bulb that tapers into a hooked tip. */
const BOTEH = [
  [-34, -124, -6, -136, 34, -120, 52, -86],
  [52, -86, 70, -52, 78, -12, 70, 24],
  [70, 24, 60, 70, 24, 98, -14, 98],
  [-14, 98, -54, 98, -82, 68, -80, 28],
  [-80, 28, -78, -6, -58, -34, -38, -56],
  [-38, -56, -22, -72, -14, -92, -28, -104],
  [-28, -104, -40, -112, -48, -122, -34, -124],
];
/**
 * Dress the boteh: a scalloped lace edge with a
 * bead in every scallop, a band of feathers inside the outline, two echo
 * lines with a bead row between, a rosette in the bulb and a vine up into
 * the hook.
 */
function paisleyOrnament(seed: number) {
  const r = rng(seed);
  const raw = sampleCubics(BOTEH, 24);
  const outline = resample(raw, 3, true);
  const c0 = centroid(outline);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of outline) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const c: Pt = [c0[0], c0[1] + (maxY - minY) * 0.1];
  let rin = Infinity;
  for (const p of outline) rin = Math.min(rin, Math.hypot(p[0] - c[0], p[1] - c[1]));
  const scale = (pts: Pt[], k: number) =>
    pts.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k] as Pt);

  // lace edge
  const ring = resample(raw, 12, true);
  const rn = normals(ring);
  const off = ring.map((p, i) => [p[0] + rn[i][0] * 6, p[1] + rn[i][1] * 6] as Pt);
  const on = normals(off);
  let scallops = "M" + fx(off[0][0]) + "," + fx(off[0][1]);
  const beads: string[] = [];
  for (let i = 0; i < off.length; i++) {
    const a = off[i];
    const b = off[(i + 1) % off.length];
    const n0 = on[i];
    const n1 = on[(i + 1) % off.length];
    const nx = (n0[0] + n1[0]) / 2;
    const ny = (n0[1] + n1[1]) / 2;
    const ch = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mx = (a[0] + b[0]) / 2 + nx * ch * 0.62;
    const my = (a[1] + b[1]) / 2 + ny * ch * 0.62;
    scallops += "Q" + fx(mx) + "," + fx(my) + " " + fx(b[0]) + "," + fx(b[1]);
    beads.push(dotPath([(a[0] + b[0]) / 2 + nx * (ch * 0.62 + 5), (a[1] + b[1]) / 2 + ny * (ch * 0.62 + 5)], 1.5));
  }

  // feathers lie along the inside of the outline, tips pointing in
  const fpts = resample(raw, 10, true);
  const fn = normals(fpts);
  const feathers = fpts.map((p, i) =>
    leafPath([p[0] - fn[i][0] * 2.5, p[1] - fn[i][1] * 2.5], [p[0] - fn[i][0] * 13, p[1] - fn[i][1] * 13], 2.6),
  );

  const echo1 = scale(outline, 0.78);
  const echo2 = scale(outline, 0.62);
  const beadRow = resample(scale(outline, 0.7), 8, true).map((p) => dotPath(p, 1.25));

  // the rosette in the bulb
  const R = rin * 0.4;
  const petals = Array.from({ length: 10 }, (_, i) => petalPath(R * 0.22, R, (i * Math.PI) / 5, 0.32));
  const inner = Array.from({ length: 10 }, (_, i) =>
    petalPath(R * 0.3, R * 0.72, (i * Math.PI) / 5 + Math.PI / 10, 0.22),
  );
  const ringDots = Array.from({ length: 20 }, (_, i) => dotPath(polar(R * 1.16, (i * Math.PI) / 10) as Pt, 1.1));

  // a vine from the rosette up into the hook, leaves alternating
  let top = outline[0];
  for (const p of outline) if (p[1] < top[1]) top = p;
  const tipIn: Pt = [c[0] + (top[0] - c[0]) * 0.66, c[1] + (top[1] - c[1]) * 0.66];
  const len = Math.hypot(tipIn[0] - c[0], tipIn[1] - c[1]) || 1;
  const start: Pt = [c[0] + ((tipIn[0] - c[0]) * R * 1.35) / len, c[1] + ((tipIn[1] - c[1]) * R * 1.35) / len];
  const bendX = (r() - 0.5) * 18;
  const vinePts: Pt[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    vinePts.push([
      start[0] + (tipIn[0] - start[0]) * t + Math.sin(t * Math.PI) * (14 + bendX),
      start[1] + (tipIn[1] - start[1]) * t,
    ]);
  }
  const vineEnd = vinePts[vinePts.length - 1];
  const prev = vinePts[vinePts.length - 2];
  const curl = spiral(vineEnd, Math.atan2(vineEnd[1] - prev[1], vineEnd[0] - prev[0]), 6, 1.1, 1, 18);
  const vine = smoothPath(vinePts.concat(curl.slice(1)), false);
  const leaves: string[] = [];
  for (let i = 2; i < 16; i += 2) {
    const p = vinePts[i];
    const q = vinePts[i + 1];
    const hd = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const side = (i / 2) % 2 ? 1 : -1;
    const a = hd + side * 0.95;
    const L = 13 - i * 0.35;
    leaves.push(leafPath(p, [p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L], L * 0.3));
  }

  return {
    outline: smoothPath(resample(raw, 6, true), true),
    scallops: scallops + "Z",
    beads: beads.join(""),
    feathers: feathers.join(""),
    echo1: smoothPath(resample(echo1, 6, true), true),
    echo2: smoothPath(resample(echo2, 6, true), true),
    beadRow: beadRow.join(""),
    core: {
      cx: fx(c[0]),
      cy: fx(c[1]),
      petals: petals.join(""),
      inner: inner.join(""),
      ringDots: ringDots.join(""),
      r: fx(R),
    },
    vine,
    leaves: leaves.join(""),
  };
}
// #endregion

// #region filigree
/**
 * One arm of a filigree: a wave that dies away along x, a tendril curling off
 * every crest, leaves in the troughs and a curl at the end.
 */
function filigreeArm(len: number, amp: number, waves: number, seed: number) {
  const r = rng(seed);
  const N = 64;
  const vine: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    vine.push([t * len, amp * Math.sin(t * waves * Math.PI) * (1 - 0.45 * t)]);
  }
  const end = vine[N];
  const pre = vine[N - 1];
  const endSide = Math.sin(waves * Math.PI - 0.01) >= 0 ? 1 : -1;
  const curl = spiral(end, Math.atan2(end[1] - pre[1], end[0] - pre[0]), amp * 0.5, 1.15, endSide, 26);
  const tendrils: string[] = [];
  const leaves: string[] = [];
  const dots: string[] = [];
  for (let k = 0; k < waves; k++) {
    const i = Math.round(((k + 0.5) / waves) * N);
    const p = vine[i];
    const q = vine[Math.min(N, i + 1)];
    const h = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const side = p[1] >= 0 ? 1 : -1;
    const out = h + side * (0.75 + r() * 0.25);
    const sp = spiral(p, out, amp * (0.42 + r() * 0.16) * (1 - 0.35 * (k / waves)), 1.05 + r() * 0.25, -side, 24);
    tendrils.push(smoothPath(sp, false));
    dots.push(dotPath(sp[sp.length - 1], 1.3));
    // a pair of leaves on the inside of the wave
    const j = Math.round((k / waves) * N + N / waves / 5);
    const lp = vine[Math.min(N - 1, j)];
    const lq = vine[Math.min(N, j + 1)];
    const lh = Math.atan2(lq[1] - lp[1], lq[0] - lp[0]);
    const ls = lp[1] >= 0 ? -1 : 1;
    const L = amp * (0.62 + r() * 0.2);
    leaves.push(
      leafPath(lp, [lp[0] + Math.cos(lh + ls * 0.7) * L, lp[1] + Math.sin(lh + ls * 0.7) * L], L * 0.26),
    );
    leaves.push(
      leafPath(
        lp,
        [lp[0] + Math.cos(lh + ls * 1.5) * L * 0.7, lp[1] + Math.sin(lh + ls * 1.5) * L * 0.7],
        L * 0.2,
      ),
    );
  }
  dots.push(dotPath(curl[curl.length - 1], 1.6));
  return {
    vine: smoothPath(vine.concat(curl.slice(1)), false),
    tendrils,
    leaves: leaves.join(""),
    dots: dots.join(""),
  };
}
// #endregion
const useUid = (prefix: string) => prefix + React.useId().replace(/[^a-zA-Z0-9]/g, "");
export function Mandala({
  seed,
  className = "",
  style,
  fill = true,
  strokeWidth = 0.55,
}: {
  seed: number;
  className?: string;
  style?: React.CSSProperties;
  fill?: boolean;
  strokeWidth?: number;
}) {
  const rings = React.useMemo(() => mandalaRings(seed, 98).map((ring) => ({ ring, ...ringMarks(ring) })), [seed]);
  return (
    <svg className={"mat-mandala " + className} viewBox="-100 -100 200 200" aria-hidden="true" style={style}>
      {rings.map(({ ring, paths, dots }, i) => (
        <g key={i} className="mat-ring">
          {paths.map((d, j) => (
            <path
              key={j}
              d={d}
              pathLength={1}
              fill={fill && ring.kind === "petal" ? "currentColor" : "none"}
              fillOpacity={fill ? 0.16 : 0}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
          ))}
          {dots.map(([x, y, r], j) => (
            <circle key={"d" + j} cx={x} cy={y} r={r} fill="currentColor" />
          ))}
        </g>
      ))}
      <circle r="2.2" fill="currentColor" />
    </svg>
  );
}

export function Rosette({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      className={"mat-rosette " + className}
      viewBox="-20 -20 40 40"
      width={size}
      height={size}
      aria-hidden="true"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          d={petalPath(4, 18, (i * Math.PI) / 4, 0.42)}
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="0.9"
        />
      ))}
      <circle r="3.2" fill="currentColor" />
      {Array.from({ length: 8 }, (_, i) => {
        const [x, y] = polar(11, (i * Math.PI) / 4 + Math.PI / 8);
        return <circle key={"d" + i} cx={x} cy={y} r="1" fill="currentColor" />;
      })}
    </svg>
  );
}

/** A round seal: double ring, scalloped edge, rosette inside. */
export function Emblem({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      className={"mat-emblem " + className}
      viewBox="-50 -50 100 100"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <path
        d={scallopPath(44, 24, 0)}
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <circle r="37" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle r="33" fill="none" stroke="currentColor" strokeWidth="0.6" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d={petalPath(6, 28, (i * Math.PI) / 6, 0.3)}
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
      <circle r="6" fill="currentColor" />
    </svg>
  );
}

/** A repeating gold band: rule, diamond, ring, beads. */
export function Brocade({ className = "", vertical = false }: { className?: string; vertical?: boolean }) {
  const id = useUid("mbr");
  return (
    <svg
      className={"mat-brocade" + (vertical ? " is-v" : "") + (className ? " " + className : "")}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={id}
          width="28"
          height="16"
          patternUnits="userSpaceOnUse"
          patternTransform={vertical ? "rotate(90)" : undefined}
        >
          <path d="M0,0.7H28M0,15.3H28" stroke="currentColor" strokeWidth="0.9" />
          <path d="M14,3.4L18.4,8L14,12.6L9.6,8Z" fill="currentColor" />
          <circle cx="0" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="28" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="0" cy="8" r="1.1" fill="currentColor" />
          <circle cx="28" cy="8" r="1.1" fill="currentColor" />
          {[
            [6, 4.2],
            [6, 11.8],
            [22, 4.2],
            [22, 11.8],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="0.85" fill="currentColor" />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={"url(#" + id + ")"} />
    </svg>
  );
}

/** The damask ground: an ogee lattice with a rosette in every cell. */
export function Damask({ className = "" }: { className?: string }) {
  const id = useUid("mdm");
  return (
    <svg className={"mat-damask" + (className ? " " + className : "")} aria-hidden="true">
      <defs>
        <pattern id={id} width="96" height="124" patternUnits="userSpaceOnUse">
          <path
            d="M48,2Q66,40 94,62Q66,84 48,122Q30,84 2,62Q30,40 48,2Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
          />
          <g transform="translate(48,62)">
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d={petalPath(3, 15, (i * Math.PI) / 4, 0.4)} fill="currentColor" fillOpacity="0.5" />
            ))}
            <circle r="2.4" fill="currentColor" />
            <path d={leafPath([0, -18], [0, -34], 4)} fill="currentColor" fillOpacity="0.6" />
            <path d={leafPath([0, 18], [0, 34], 4)} fill="currentColor" fillOpacity="0.6" />
          </g>
          {[
            [0, 0],
            [96, 0],
            [0, 124],
            [96, 124],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="currentColor" />
          ))}
          {[
            [48, 2],
            [94, 62],
            [48, 122],
            [2, 62],
          ].map(([x, y], i) => (
            <circle key={"n" + i} cx={x} cy={y} r="1.6" fill="currentColor" />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={"url(#" + id + ")"} />
    </svg>
  );
}

/** A filigree corner: two arms along the edges and a fan of petals in the angle. */
export function Filigree({
  corner = "tl",
  seed = 1,
  className = "",
}: {
  corner?: "tl" | "tr" | "bl" | "br";
  seed?: number;
  className?: string;
}) {
  const g = React.useMemo(
    () => ({
      a: filigreeArm(178, 20, 3, seed),
      b: filigreeArm(178, 20, 3, seed + 1),
      c: filigreeArm(104, 11, 2, seed + 2),
      d: filigreeArm(104, 11, 2, seed + 3),
    }),
    [seed],
  );
  const flip =
    corner === "tr"
      ? "translate(200,0) scale(-1,1)"
      : corner === "bl"
        ? "translate(0,200) scale(1,-1)"
        : corner === "br"
          ? "translate(200,200) scale(-1,-1)"
          : undefined;
  const arm = (a: ReturnType<typeof filigreeArm>, t: string, w: number) => (
    <g transform={t}>
      <path
        className="mat-dr"
        d={a.vine}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={2 * w}
        strokeLinecap="round"
      />
      {a.tendrils.map((d, i) => (
        <path
          key={i}
          className="mat-dr"
          d={d}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4 * w}
          strokeLinecap="round"
        />
      ))}
      <path
        className="mat-fl"
        d={a.leaves}
        fill="currentColor"
        fillOpacity="0.7"
        stroke="currentColor"
        strokeWidth="0.7"
      />
      <path className="mat-fl" d={a.dots} fill="currentColor" />
    </g>
  );
  return (
    <svg
      className={"mat-filigree is-" + corner + (className ? " " + className : "")}
      viewBox="0 0 200 200"
      aria-hidden="true"
    >
      <g transform={flip}>
        {arm(g.a, "translate(12,12)", 1)}
        {arm(g.b, "translate(12,12) rotate(90) scale(1,-1)", 1)}
        {arm(g.c, "translate(46,42)", 0.7)}
        {arm(g.d, "translate(42,46) rotate(90) scale(1,-1)", 0.7)}
        <g transform="translate(12,12)">
          {[0.12, 0.36, 0.6, 0.785, 0.97, 1.21, 1.45].map((a, i) => (
            <path
              key={i}
              className="mat-fl"
              d={petalPath(6, i === 3 ? 56 : i % 2 ? 30 : 44, a, i === 3 ? 0.16 : 0.2)}
              fill="currentColor"
              fillOpacity="0.32"
              stroke="currentColor"
              strokeWidth="1"
            />
          ))}
          <circle className="mat-fl" r="9" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <circle className="mat-fl" r="5" fill="currentColor" />
          {Array.from({ length: 5 }, (_, i) => {
            const [x, y] = polar(64, 0.785 + (i - 2) * 0.16);
            return <circle key={i} className="mat-fl" cx={x} cy={y} r={i === 2 ? 2.6 : 1.6} fill="currentColor" />;
          })}
        </g>
      </g>
    </svg>
  );
}

/** A horizontal flourish: a lotus in the middle and a scrolling arm either side. */
export function Flourish({ className = "", seed = 4 }: { className?: string; seed?: number }) {
  const a = React.useMemo(() => filigreeArm(150, 8, 2, seed), [seed]);
  const side = (t: string) => (
    <g transform={t}>
      <path
        className="mat-dr"
        d={a.vine}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {a.tendrils.map((d, i) => (
        <path
          key={i}
          className="mat-dr"
          d={d}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
        />
      ))}
      <path className="mat-fl" d={a.leaves} fill="currentColor" fillOpacity="0.6" />
      <path className="mat-fl" d={a.dots} fill="currentColor" />
    </g>
  );
  return (
    <svg
      className={"mat-flourish" + (className ? " " + className : "")}
      viewBox="-200 -26 400 52"
      aria-hidden="true"
    >
      {side("translate(22,0)")}
      {side("translate(-22,0) scale(-1,1)")}
      <g className="mat-fl">
        {[-1.5708, -0.95, -2.19, 1.5708].map((ang, i) => (
          <path
            key={i}
            d={petalPath(3, i === 3 ? 12 : i === 0 ? 20 : 15, ang, 0.36)}
            fill="currentColor"
            fillOpacity="0.35"
            stroke="currentColor"
            strokeWidth="0.9"
          />
        ))}
        <circle r="3.6" fill="currentColor" />
      </g>
    </svg>
  );
}

/** A dressed paisley. */
export function Paisley({
  seed = 3,
  className = "",
  flip = false,
}: {
  seed?: number;
  className?: string;
  flip?: boolean;
}) {
  const p = React.useMemo(() => paisleyOrnament(seed), [seed]);
  return (
    <svg
      className={"mat-paisley" + (className ? " " + className : "")}
      viewBox="-100 -142 200 252"
      aria-hidden="true"
    >
      <g transform={flip ? "scale(-1,1)" : undefined} strokeLinecap="round" strokeLinejoin="round">
        <g className="mat-fills">
          <path d={p.outline} fill="currentColor" fillOpacity="0.16" />
          <path d={p.echo1} fill="currentColor" fillOpacity="0.08" />
          <path d={p.echo2} fill="currentColor" fillOpacity="0.14" />
          <path d={p.feathers} fill="currentColor" fillOpacity="0.75" />
          <path d={p.beads} fill="currentColor" />
          <path d={p.beadRow} fill="currentColor" />
          <g transform={"translate(" + p.core.cx + "," + p.core.cy + ")"}>
            <path d={p.core.petals} fill="currentColor" fillOpacity="0.28" />
            <path d={p.core.inner} fill="currentColor" fillOpacity="0.5" />
            <path d={p.core.ringDots} fill="currentColor" />
            <circle r={p.core.r * 0.18} fill="currentColor" />
          </g>
          <path d={p.leaves} fill="currentColor" fillOpacity="0.6" />
        </g>
        <g fill="none" stroke="currentColor">
          <path className="mat-dr" d={p.scallops} pathLength={1} strokeWidth="1.1" />
          <path className="mat-dr" d={p.outline} pathLength={1} strokeWidth="2.4" />
          <path className="mat-dr" d={p.echo1} pathLength={1} strokeWidth="1.3" />
          <path className="mat-dr" d={p.echo2} pathLength={1} strokeWidth="1" />
          <path className="mat-dr" d={p.vine} pathLength={1} strokeWidth="1.2" />
          <g transform={"translate(" + p.core.cx + "," + p.core.cy + ")"}>
            <path className="mat-dr" d={p.core.petals} pathLength={1} strokeWidth="0.9" />
            <circle className="mat-dr" r={p.core.r * 1.32} pathLength={1} strokeWidth="0.9" />
          </g>
        </g>
      </g>
    </svg>
  );
}

/** A photo in a cusped arch with a double gold frame. */
export function ArchPhoto({ src, alt }: { src: string; alt: string }) {
  const id = useUid("mar");
  const W = 300;
  const H = 390;
  return (
    <div className="mat-arch">
      <svg viewBox="-14 -18 328 420" aria-hidden="true">
        <defs>
          <clipPath id={id} clipPathUnits="objectBoundingBox">
            <path d={archPath(0, 0, W, H, 1, 4)} transform={"scale(" + 1 / W + " " + 1 / H + ")"} />
          </clipPath>
        </defs>
      </svg>
      <div className="mat-arch-window" style={{ clipPath: "url(#" + id + ")" }}>
        <CandleImage src={src} alt={alt} className="mat-arch-img" sizes="(max-width: 900px) 46vw, 23vw" />
        <span className="mat-arch-tint" />
      </div>
      <svg viewBox="-14 -18 328 420" className="mat-arch-rules" aria-hidden="true">
        <path
          className="mat-dr mat-arch-line"
          d={archPath(-10, -14, W + 20, H + 24, 1, 4)}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          className="mat-dr mat-arch-line"
          d={archPath(7, 9, W - 14, H - 16, 1, 4)}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
        />
      </svg>
    </div>
  );
}
/** Text running round a circle; the ring of text turns. */
export function Seal({ text, className = "" }: { text: string; className?: string }) {
  const id = useUid("msl");
  return (
    <svg className={"mat-seal " + className} viewBox="-60 -60 120 120" aria-hidden="true">
      <defs>
        <path id={id} d="M0,-46A46,46 0 1 1 0,46A46,46 0 1 1 0,-46" />
      </defs>
      <circle r="58" fill="var(--mat-maroon)" />
      <circle r="55" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <circle r="36" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <g className="mat-seal-turn">
        <text fontSize="9.4" letterSpacing="2.4" fill="currentColor" style={{ fontFamily: "var(--caps)" }}>
          <textPath href={"#" + id} textLength="286" lengthAdjust="spacing">
            {text}
          </textPath>
        </text>
      </g>
      <g transform="scale(0.62)">
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d={petalPath(6, 44, (i * Math.PI) / 4, 0.34)}
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        ))}
        <circle r="7" fill="currentColor" />
      </g>
    </svg>
  );
}
/** A centred section heading: kicker, title, flourish. */
export function SectionHead({ kicker, title, blurb }: { kicker?: string; title: string; blurb?: string }) {
  return (
    <div className="mat-head">
      {kicker && (
        <p className="mat-kicker mat-rise">
          <Rosette size={12} /> {kicker} <Rosette size={12} />
        </p>
      )}
      <h2 className="mat-h2 mat-rise">{title}</h2>
      <Flourish className="mat-head-flourish" />
      {blurb && <p className="mat-lede mat-rise">{blurb}</p>}
    </div>
  );
}
