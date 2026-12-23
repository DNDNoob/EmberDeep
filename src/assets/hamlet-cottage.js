// Half-timbered storybook cottages (and the smithy). See hamlet.js for the public signature.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {clamp, lerp, TAU} from '../lib/math.js';
import {Bag, Panes, villageMaterial, rgb, V3, opts} from './hamlet-kit.js';

const TIMBER = [0x4e3222, 0x5a3c28, 0x40291d];
const PLASTER = [0xe8d9b4, 0xdcc295, 0xe2cdb8, 0xc9d0c2, 0xe5c9a0, 0xd8b7a0];
const PAINT = [0x3f6b6a, 0x7a3b34, 0x5d6d3a, 0x3f5578, 0x8a6a2c, 0x6a3f5c];
const THATCH = [0xd6b065, 0xc49a52, 0xcdb46e, 0xb4935a];
const SLATE = [0x5a6675, 0x8a4a36, 0x4e5f5a, 0x74503c];
const STONE = [0x8d857a, 0x9a8f7c, 0x7d7a74, 0x8a7a68];
const pick = (rnd, list) => list[rnd() * list.length | 0];

// a wall face: P(u,y,off) is u meters along it, y up, off meters out from the plaster
function face(cx, cz, nx, nz, half) {
  const ux = nz, uz = -nx;
  return {half, n: [nx, 0, nz], u: [ux, 0, uz], P: (u, y, off = 0) => V3(cx + ux * u + nx * off, y, cz + uz * u + nz * off)};
}
const facesOf = (hx, z0, z1) => ({
  front: face(0, z1, 0, 1, hx), back: face(0, z0, 0, -1, hx),
  right: face(hx, (z0 + z1) / 2, 1, 0, (z1 - z0) / 2), left: face(-hx, (z0 + z1) / 2, -1, 0, (z1 - z0) / 2),
});

export function timber(bag, rnd, f, u0, y0, u1, y1, w = 0.13, o = {}) {
  const j = () => (rnd() - 0.5) * 0.03, off = o.off ?? 0.025;
  const bow = o.bow ? [f.u[0] * o.bow * (u1 > u0 ? 1 : -1), -Math.abs(o.bow) * 0.4, f.u[2] * o.bow * (u1 > u0 ? 1 : -1)] : null;
  bag.beam(f.P(u0 + j(), y0 + j(), off), f.P(u1 + j(), y1 + j(), off), w * (0.9 + rnd() * 0.22), o.t ?? 0.1, rgb(o.color ?? TIMBER[0], 0.82 + rnd() * 0.36), 2, {up: f.n, bow, ch: 0.022});
}

/** irregular footing / garden stones along a wall face */
function footing(bag, rnd, f, h, color, skip, rich) {
  for (let course = 0; course < (rich ? 2 : 1); course++) {
    let u = -f.half - 0.04 + course * 0.13;
    while (u < f.half + 0.02) {
      const len = Math.min((rich ? 0.36 : 0.55) + rnd() * 0.4, f.half + 0.08 - u);
      if (len < 0.12) break;
      const mid = u + len / 2, hh = (rich ? h / 2 : h) * (0.85 + rnd() * 0.3);
      if (!(skip && Math.abs(mid - skip[0]) < skip[1] + len * 0.3)) {
        const p = f.P(mid, course * h / 2 + hh / 2, course ? 0.01 : 0.035);
        bag.box(p, f.n[0] ? [0.2, hh + 0.02, len] : [len, hh + 0.02, 0.2], rgb(color, 0.75 + rnd() * 0.45), 4, {ch: rich && course ? 0.05 : 0, jit: 0.028, rnd, rx: (rnd() - 0.5) * 0.08});
      }
      u += len + 0.012;
    }
  }
}

/** a framed window standing proud of the wall; returns its shutter hinges */
function windowAt(bag, panes, rnd, f, u, y, w, h, paint, style) {
  const fr = rgb(TIMBER[1], 0.9 + rnd() * 0.25), up = f.n;
  const beam = (a, b, wd, t, off, c = fr) => bag.beam(f.P(a[0], a[1], off), f.P(b[0], b[1], off), wd, t, c, 2, {up, ch: 0.014});
  const x0 = u - w / 2, x1 = u + w / 2, y0 = y, y1 = y + h;
  beam([x0 - 0.02, y0 - 0.02], [x0 - 0.02, y1 + 0.02], 0.085, 0.13, 0.05);
  beam([x1 + 0.02, y0 - 0.02], [x1 + 0.02, y1 + 0.02], 0.085, 0.13, 0.05);
  beam([x0 - 0.12, y1 + 0.06], [x1 + 0.12, y1 + 0.06], 0.11, 0.17, 0.06);
  beam([x0 - 0.1, y0 - 0.05], [x1 + 0.1, y0 - 0.05], 0.08, 0.26, 0.09, rgb(STONE[1], 1.1));
  // glazing bars: a cross with a low transom, or a diamond lattice
  if (style) {
    for (const s of [-1, 1]) for (const k of [-0.5, 0, 0.5]) {
      const a = clamp(k * w - s * h / 2, -w / 2, w / 2), b = clamp(k * w + s * h / 2, -w / 2, w / 2);
      const ya = y0 + h / 2 + (a - k * w) * s, yb = y0 + h / 2 + (b - k * w) * s;
      bag.beam(f.P(u + a, ya, 0.028), f.P(u + b, yb, 0.028), 0.018, 0.016, rgb(0x2a2622), 0, {up, ch: 0, caps: false});
    }
  } else {
    beam([u, y0], [u, y1], 0.04, 0.035, 0.035);
    beam([x0, y0 + h * 0.62], [x1, y0 + h * 0.62], 0.035, 0.03, 0.033);
  }
  // the glass: a lamp-lit room with drawn-back curtains
  const q = (a, b, c, d, dark, lit, off) => panes.add([f.P(a[0], a[1], off), f.P(b[0], b[1], off), f.P(c[0], c[1], off), f.P(d[0], d[1], off)], dark, lit);
  q([x0, y0], [x1, y0], [x1, y1], [x0, y1], [0x1b2533, 0x1b2533, 0x5a7390, 0x34465e], [[0xffd27a, 1.35], [0xffb95a, 1.2], [0xc8671f, 1], [0xe08a32, 1.05]], 0.012);
  for (const s of [-1, 1]) {
    const e = u + s * w / 2, i = u + s * w * 0.14;
    panes.add(s < 0 ? [f.P(e, y0 + h * 0.3, 0.016), f.P(i, y1, 0.016), f.P(e, y1, 0.016)] : [f.P(e, y0 + h * 0.3, 0.016), f.P(e, y1, 0.016), f.P(i, y1, 0.016)], 0x2c2430, 0x9a3f22);
  }
  return [{f, u: x0 - 0.06, y: y0 + h / 2, side: 1, w: w / 2 + 0.05, h: h + 0.04}, {f, u: x1 + 0.06, y: y0 + h / 2, side: -1, w: w / 2 + 0.05, h: h + 0.04}];
}

function flowerBox(bag, rnd, f, u, y, w) {
  bag.box(f.P(u, y - 0.2, 0.17), f.n[0] ? [0.19, 0.16, w + 0.12] : [w + 0.12, 0.16, 0.19], rgb(TIMBER[1], 1.1), 2, {ch: 0, axis: f.u.map(Math.abs)});
  const bloom = pick(rnd, [0xd8323c, 0xe86aa0, 0xf2c23c, 0x8a6ae0, 0xf0ece0]);
  for (let i = 0; i < 8; i++) {
    const a = u - w / 2 + w * (i + rnd() * 0.6) / 8, p = f.P(a, y - 0.1 + rnd() * 0.05, 0.19 + (rnd() - 0.5) * 0.08);
    for (let j = 0; j < 2; j++) { const d = (rnd() - 0.5) * 0.16; bag.leaf(f.P(a - 0.07, y - 0.14, 0.2), f.P(a + 0.07, y - 0.14, 0.24), f.P(a + d, y - 0.01 + rnd() * 0.05, 0.19 + rnd() * 0.08), rgb(pick(rnd, [0x3f6b2a, 0x557f31, 0x2f5524]))); }
    if (rnd() < 0.85) bag.gem(p.clone().add(V3(f.n[0] * 0.04, 0.06 + rnd() * 0.05, f.n[2] * 0.04)), 0.042, rgb(bloom, 0.9 + rnd() * 0.3));
  }
  // trailing stems
  for (let i = 0; i < 4; i++) { const a = u + (rnd() - 0.5) * w, len = 0.1 + rnd() * 0.22; bag.leaf(f.P(a - 0.03, y - 0.16, 0.27), f.P(a + 0.03, y - 0.16, 0.27), f.P(a + (rnd() - 0.5) * 0.08, y - 0.16 - len, 0.28), 0x466e2c); }
}

/** the plank door on a hinge: geometry local to the hinge (x 0..w, y 0..h) */
function doorLeaf(rnd, w, h, color) {
  const b = new Bag();
  const n = 5, pw = w / n;
  for (let i = 0; i < n; i++) {
    const edge = Math.abs(i - 2) / 2, hh = h - 0.16 * edge * edge;
    b.box([pw * (i + 0.5), hh / 2, 0], [pw - 0.012, hh, 0.07], rgb(color, 0.78 + rnd() * 0.4), 2, {ch: 0.012});
  }
  for (const y of [h * 0.2, h * 0.7]) {
    b.box([w * 0.45, y, 0.045], [w * 0.86, 0.075, 0.025], rgb(0x23211f), 0, {ch: 0.008});
    for (let i = 0; i < 4; i++) b.blob([w * (0.1 + i * 0.22), y, 0.062], [0.022, 0.022, 0.014], rgb(0x4a4540));
  }
  const ring = [];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU; ring.push([w * 0.8 + Math.sin(a) * 0.065, h * 0.48 - 0.02 + Math.cos(a) * 0.065, 0.065]); }
  b.tube(ring, 0.012, rgb(0x2c2925), 0, {sides: 4});
  b.blob([w * 0.8, h * 0.52, 0.055], [0.035, 0.035, 0.028], rgb(0x35302b));
  return b;
}

export function barrel(bag, rnd, x, z, r = 0.3, h = 0.72) {
  const wood = rgb(0x7a5434, 0.85 + rnd() * 0.3);
  bag.lathe([x, 0, z], [[r * 0.84, 0.02], [r * 0.96, h * 0.22], [r, h * 0.5], [r * 0.96, h * 0.78], [r * 0.84, h]], wood, 2, {sides: 10, flat: true});
  bag.lathe([x, 0, z], [[r * 0.84, h], [r * 0.76, h + 0.012], [0.001, h - 0.01]], rgb(0x9a744c), 2, {sides: 10, flat: true});
  for (const [y, k] of [[h * 0.14, 0.925], [h * 0.34, 0.99], [h * 0.68, 0.99], [h * 0.88, 0.925]]) bag.lathe([x, 0, z], [[r * k, y - 0.025], [r * k + 0.02, y], [r * k, y + 0.025]], rgb(0x35302c), 0, {sides: 10, flat: true});
}

function woodpile(bag, rnd, f, u) {
  const rows = [[-0.48, -0.24, 0, 0.24, 0.48], [-0.36, -0.12, 0.12, 0.36], [-0.22, 0.04, 0.27], [-0.08, 0.17]];
  rows.forEach((row, r) => row.forEach(x => {
    const y = 0.12 + r * 0.19, rad = 0.19 + rnd() * 0.04, a = f.P(u + x + (rnd() - 0.5) * 0.03, y, 0.09), b = f.P(u + x, y, 0.55 + rnd() * 0.12);
    bag.beam(a, b, rad, rad, rgb(0x6a4a30, 0.7 + rnd() * 0.5), 2, {ch: rad * 0.29, caps: false});
    const dir = b.clone().sub(a).normalize(), side = V3(f.u[0], 0, f.u[2]), ring = [];
    for (let i = 0; i < 7; i++) { const t = -i / 7 * TAU; ring.push(b.clone().addScaledVector(side, Math.cos(t) * rad * 0.5).add(V3(0, Math.sin(t) * rad * 0.5, 0))); }
    const inside = b.clone().addScaledVector(dir, -0.1);
    bag.face(ring, inside, rgb(0xc4a06c, 0.85 + rnd() * 0.3), 2);
  }));
}

function ivy(bag, rnd, f, u, top, n = 70) {
  let x = u, y = 0.2;
  const stem = [];
  for (let i = 0; i <= 8; i++) { stem.push(f.P(x, y, 0.1)); y += top / 8; x += (rnd() - 0.5) * 0.3 - (u > 0 ? 0.06 : -0.06); }
  bag.tube(stem, stem.map((_, i) => 0.028 - i * 0.0025), rgb(0x3b2a1c), 2, {sides: 3});
  for (let i = 0; i < n; i++) {
    const t = Math.pow(rnd(), 0.8), k = Math.min(7, t * 8 | 0), s = stem[k].clone().lerp(stem[k + 1], t * 8 - k);
    const spread = 0.34 * (1 - t * 0.6), du = (rnd() - 0.5) * 2 * spread, dy = (rnd() - 0.5) * 0.28;
    const p = s.add(V3(f.u[0] * du + f.n[0] * (0.01 + rnd() * 0.05), dy, f.u[2] * du + f.n[2] * (0.01 + rnd() * 0.05)));
    const r = 0.07 + rnd() * 0.055, a = rnd() * TAU, c = rgb(pick(rnd, [0x35611f, 0x4b7a28, 0x2b4d1b, 0x66842a, 0x7a3a20]), 0.85 + rnd() * 0.3);
    const at = (ang, rr, out) => p.clone().add(V3(f.u[0] * Math.cos(ang) * rr + f.n[0] * out, Math.sin(ang) * rr, f.u[2] * Math.cos(ang) * rr + f.n[2] * out));
    const tip = at(a, r, 0.04), stalk = at(a + Math.PI, r * 0.8, 0.005);
    bag.leaf(tip, at(a + 1.7, r * 0.62, 0.015), stalk, c); bag.leaf(tip, stalk, at(a - 1.7, r * 0.62, 0.015), rgb(c, 0.8));
  }
}

/* ---------- roofs ---------- */
/**
 * A steep sagging roof with its ridge along x. halfX/halfZ are the wall half sizes it sits on, wallY the wall top.
 * Courses of thatch or slate lap each other; returns {ridgeY, heightAt(u,z)}.
 */
export function roof(bag, rnd, {halfX, halfZ, wallY, type, color, over = 0.45, endOver = 0.36, pitch, sag = 0.17, ridge = true}) {
  const thatch = type === 'thatch';
  const P = pitch ?? (thatch ? 1.2 : 1.08);
  const L = halfX + endOver, S = halfZ + over, ridgeY = wallY + halfZ * P, lowY = wallY - over * P;
  const phase = rnd() * 9;
  const base = (u, v, s, lift) => {
    const tu = (u + L) / (2 * L);
    let y = lerp(ridgeY, lowY, v) - sag * Math.sin(Math.PI * tu) * (1 - v * 0.55) + (thatch ? 0.16 : 0.09) * v * v * v;
    y += (thatch ? 0.035 : 0.014) * Math.sin(u * 3.1 + phase + v * 4 * s) + 0.02 * Math.sin(u * 7.3 - v * 9 + s);
    return V3(u, y + lift, s * v * S);
  };
  const courses = thatch ? 4 : 7, cols = thatch ? 12 : 11, thick = thatch ? 0.24 : 0.055;
  const us = Array.from({length: cols + 1}, (_, i) => -L + 2 * L * i / cols);
  for (const s of [1, -1]) {
    for (let k = 0; k < courses; k++) {
      const v0 = k / courses, v1 = (k + 1) / courses, last = k === courses - 1;
      const tone = 0.86 + rnd() * 0.26;
      const edge = us.map(() => v1 + (rnd() - 0.3) * (thatch ? (last ? 0.08 : 0.032) : 0.018));
      const lift = us.map(() => thick * (0.82 + rnd() * 0.45) * (last && thatch ? 1.25 : 1));
      const shade = us.map(() => 0.9 + rnd() * 0.2);
      for (let i = 0; i < cols; i++) {
        const a = base(us[i], v0, s, 0.05), b = base(us[i + 1], v0, s, 0.05);
        const c = base(us[i + 1], edge[i + 1], s, lift[i + 1]), d = base(us[i], edge[i], s, lift[i]);
        const c2 = base(us[i + 1], edge[i + 1] - 0.012, s, -0.01), d2 = base(us[i], edge[i] - 0.012, s, -0.01);
        const col = rgb(color, tone * shade[i]), col1 = rgb(color, tone * shade[i + 1]), dk = rgb(color, tone * (thatch ? 0.5 : 0.45));
        const top = [rgb(color, tone * 0.8), rgb(color, tone * 0.8), rgb(color, tone * 1.08 * shade[i + 1]), rgb(color, tone * 1.08 * shade[i])];
        if (s > 0) { bag.quad(a, d, c, b, [top[0], top[3], top[2], top[1]], thatch ? 3 : 5); bag.quad(d, d2, c2, c, [col, dk, dk, col1], thatch ? 3 : 5); }
        else { bag.quad(a, b, c, d, top, thatch ? 3 : 5); bag.quad(d, c, c2, d2, [col, col1, dk, dk], thatch ? 3 : 5); }
        if (last && thatch) for (let t = 0; t < 1; t++) { // loose straw hanging from the eave
          const w0 = rnd() * 0.6, w1 = w0 + 0.25 + rnd() * 0.3;
          const p0 = d2.clone().lerp(c2, w0), p1 = d2.clone().lerp(c2, w1), tip = p0.clone().lerp(p1, rnd()).add(V3((rnd() - 0.5) * 0.08, -0.07 - rnd() * 0.13, s * 0.02));
          bag.leaf(p0.add(V3(0, 0.02, 0)), p1.add(V3(0, 0.02, 0)), tip, rgb(color, 0.6 + rnd() * 0.4), 3);
        }
      }
      // the verge: close the thickness at both ends
      for (const [i, e] of [[0, -1], [cols, 1]]) {
        const a = base(us[i], v0, s, 0.05), d = base(us[i], edge[i], s, lift[i]), d2 = base(us[i], edge[i] - 0.012, s, -0.06), a2 = base(us[i], v0, s, -0.08);
        const c = rgb(color, 0.62);
        if (e * s > 0) bag.quad(a, d, d2, a2, c, thatch ? 3 : 5); else bag.quad(a, a2, d2, d, c, thatch ? 3 : 5);
      }
    }
    // underside and bargeboards
    for (let i = 0; i < 6; i++) {
      const u0 = lerp(-L, L, i / 6), u1 = lerp(-L, L, (i + 1) / 6);
      for (const [v0, v1] of [[0, 0.5], [0.5, 0.99]]) {
        const a = base(u0, v0, s, -0.06), b = base(u1, v0, s, -0.06), c = base(u1, v1, s, -0.06), d = base(u0, v1, s, -0.06);
        if (s > 0) bag.quad(a, b, c, d, rgb(0x4a3624), 2, V3(0, 0, 1)); else bag.quad(a, d, c, b, rgb(0x4a3624), 2, V3(0, 0, 1));
      }
    }
    for (const e of [-1, 1]) {
      const pts = [0, 0.34, 0.67, 1.03].map(v => base(e * (L - 0.03), v, s, -0.07));
      for (let i = 0; i < 3; i++) bag.beam(pts[i], pts[i + 1], 0.15, 0.09, rgb(TIMBER[2], 1.1), 2, {up: [e, 0, 0], ch: 0.02});
    }
  }
  if (ridge && thatch) { // the rolled ridge with its scalloped, pegged skirt
    const n = 18, cap = rgb(color, 0.82), rows = [];
    for (let i = 0; i <= n; i++) {
      const u = lerp(-L - 0.04, L + 0.04, i / n), drop = i % 2 ? 0.17 : 0.27, top = base(clamp(u, -L, L), 0, 1, 0.36); top.x = u;
      const row = [];
      for (const s of [-1, 1]) { const e = base(clamp(u, -L, L), drop, s, 0.235); e.x = u; const m = base(clamp(u, -L, L), 0.09, s, 0.34); m.x = u; row.push(e, m); }
      rows.push([row[0], row[1], top, row[3], row[2]]);
    }
    for (let i = 0; i < n; i++) {
      const A = rows[i], B = rows[i + 1], c = rgb(cap, 0.9 + rnd() * 0.22);
      for (let j = 0; j < 4; j++) bag.quad(A[j], A[j + 1], B[j + 1], B[j], c, 3);
      for (const [j, o] of [[0, 1], [4, -1]]) { // the skirt's little vertical edge
        const a = A[j], b = B[j], a2 = a.clone().add(V3(0, -0.07, -o * 0.02)), b2 = b.clone().add(V3(0, -0.07, -o * 0.02));
        if (o > 0) bag.quad(a2, a, b, b2, rgb(color, 0.5), 3); else bag.quad(a, a2, b2, b, rgb(color, 0.5), 3);
      }
      if (i % 2 === 0) for (const s of [-1, 1]) for (const d of [-1, 1]) {
        const a = base(clamp(rows[i][2].x, -L, L), 0.075, s, 0.375), b = base(clamp(rows[i][2].x + d * 0.3, -L, L), 0.155, s, 0.31);
        bag.beam(a, b, 0.024, 0.02, rgb(0x5a4128), 2, {ch: 0, caps: false, up: [0, 1, 0]});
      }
    }
    for (const [row, e] of [[rows[0], -1], [rows[n], 1]]) bag.face(row, row[2].clone().add(V3(-e * 0.3, -0.2, 0)), rgb(color, 0.55), 3);
  } else if (ridge) {
    const n = Math.round(2 * L / 0.34);
    for (let i = 0; i < n; i++) {
      const u = lerp(-L, L, (i + 0.5) / n), p = base(u, 0, 1, 0.1), q = base(u + 0.1, 0, 1, 0.1);
      bag.beam(V3(u - L / n, p.y, 0), V3(u + L / n + 0.03, q.y + 0.03, 0), 0.2, 0.17, rgb(color, 0.62 + rnd() * 0.25), 5, {ch: 0.065, up: [0, 1, 0]});
    }
    for (const e of [-1, 1]) { const p = base(e * L, 0, 1, 0.18); bag.beam(p, p.clone().add(V3(e * 0.08, 0.34, 0)), 0.09, 0.09, rgb(TIMBER[2]), 2, {taper: 0.15, ch: 0.02}); }
  }
  return {ridgeY, lowY, heightAt: (u, z) => base(clamp(u, -L, L), clamp(Math.abs(z) / S, 0, 1), z < 0 ? -1 : 1, 0).y};
}

export function chimneyStack(bag, rnd, x, z, y0, y1, color, lean = 0.04) {
  const rows = Math.max(4, Math.round((y1 - y0) / 0.21)), h = (y1 - y0) / rows;
  const dx = (rnd() - 0.5) * lean * 4, dz = (rnd() - 0.5) * lean * 2;
  for (let i = 0; i < rows; i++) {
    const t = i / rows, w = 0.56 - 0.1 * t, cx = x + dx * t, cz = z + dz * t, y = y0 + h * (i + 0.5);
    bag.box([cx, y, cz], [w * (0.94 + rnd() * 0.12), h * 1.02, w * 0.86 * (0.94 + rnd() * 0.12)], rgb(color, 0.72 + rnd() * 0.45), 4, {ch: 0.04, jit: 0.02, rnd, ry: (rnd() - 0.5) * 0.12});
  }
  const tx = x + dx, tz = z + dz;
  bag.box([tx, y1 + 0.05, tz], [0.62, 0.11, 0.54], rgb(color, 0.65), 4, {ch: 0.035, jit: 0.015, rnd});
  bag.lathe([tx, y1 + 0.1, tz], [[0.13, 0], [0.11, 0.2], [0.13, 0.27], [0.12, 0.31]], rgb(0xa4553a), 0, {sides: 8});
  bag.lathe([tx, y1 + 0.1, tz], [[0.12, 0.31], [0.085, 0.3], [0.001, 0.24]], rgb(0x14100e), 0, {sides: 8});
  return [tx, y1 + 0.44, tz];
}

/* ---------- the house ---------- */
export function cottageModel({seed = 1, w = 5, d = 4.4, storeys = 1, roof: roofType = 'thatch', wall, smithy = false} = {}) {
  const rnd = mulberry32((seed * 2654435761 ^ 0x51f0) >>> 0);
  const root = new THREE.Group(), bag = new Bag(), panes = new Panes(), shutters = [];
  if (smithy) storeys = 1;
  const plaster = wall ?? pick(rnd, PLASTER), paint = pick(rnd, PAINT), stoneCol = pick(rnd, STONE);
  const roofCol = pick(rnd, roofType === 'thatch' ? THATCH : SLATE);
  const hx = w / 2 - 0.14, z0 = -d / 2 + 0.14, z1 = smithy ? d / 2 - 1.75 : d / 2 - 0.14;
  const g1 = 2.55, two = storeys >= 2, wallTop = two ? 4.55 : (smithy ? 2.75 : 2.6);

  /* ground floor */
  const G = facesOf(hx, z0, z1);
  // plaster faces are gridded so the crooked warp bends them with their timbers
  const core = (h, za, zb, y0, y1, color) => {
    for (const f of Object.values(facesOf(h, za, zb))) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const u0 = -f.half + f.half * 2 * i / 5, u1 = -f.half + f.half * 2 * (i + 1) / 5, a = lerp(y0, y1, j / 3), b = lerp(y0, y1, (j + 1) / 3);
      bag.quad(f.P(u0, a), f.P(u1, a), f.P(u1, b), f.P(u0, b), rgb(color), 1);
    }
    bag.quad(V3(-h, y1, zb), V3(h, y1, zb), V3(h, y1, za), V3(-h, y1, za), rgb(color, 0.6), 1);
    bag.quad(V3(-h, y0, za), V3(h, y0, za), V3(h, y0, zb), V3(-h, y0, zb), rgb(color, 0.5), 1);
  };
  core(hx, z0, z1, 0.05, two ? g1 : wallTop, plaster);
  const doorU = smithy ? -hx * 0.48 : [-hx * 0.42, hx * 0.42, 0][rnd() * (w > 4.6 ? 3 : 2) | 0];
  const doorW = 0.98, doorH = 1.98;
  for (const [name, f] of Object.entries(G)) footing(bag, rnd, f, 0.44, stoneCol, name === 'front' ? [doorU, doorW / 2 + 0.05] : null, name === 'front');
  const top = two ? g1 - 0.09 : wallTop - 0.08;
  for (const [name, f] of Object.entries(G)) {
    const H = f.half, front = name === 'front';
    timber(bag, rnd, f, -H - 0.03, 0.46, front ? doorU - doorW / 2 - 0.1 : H + 0.03, 0.46, 0.13);
    if (front) timber(bag, rnd, f, doorU + doorW / 2 + 0.1, 0.46, H + 0.03, 0.46, 0.13);
    timber(bag, rnd, f, -H - 0.04, top, H + 0.04, top, 0.16, {t: 0.13, bow: 0});
    for (const s of [-1, 1]) if (front || name === 'back') timber(bag, rnd, f, s * (H - 0.04), 0.42, s * (H - 0.06 + rnd() * 0.04), top, 0.19, {t: 0.15});
    else timber(bag, rnd, f, s * (H - 0.04), 0.42, s * (H - 0.04), top, 0.17, {t: 0.12});
    // openings and the studs and braces between them
    const openings = [];
    if (front) {
      openings.push([doorU, doorW + 0.2]);
      const free = doorU === 0 ? [-hx * 0.6, hx * 0.6] : [doorU > 0 ? -hx * 0.4 : hx * 0.4];
      if (!smithy) for (const u of free) { openings.push([u, 0.95, true]); }
      else openings.push([hx * 0.45, 0.95, true]);
    } else if (name === 'back') openings.push([(rnd() - 0.5) * hx, 0.9, true]);
    else if (H > 1.2) openings.push([0, 0.85, true]);
    for (const [u, ow, isWin] of openings) {
      if (!isWin) continue;
      const ww = ow - 0.2, wy = 1.12, wh = 0.84;
      shutters.push(...windowAt(bag, panes, rnd, f, u, wy, ww, wh, paint, rnd() < 0.35));
      timber(bag, rnd, f, u - ww / 2 - 0.02, wy - 0.1, u + ww / 2 + 0.02, wy - 0.1, 0.09, {off: 0.015});
      if (front) flowerBox(bag, rnd, f, u, wy, ww);
    }
    // studs at bay ends, braces where there is room
    const marks = [-H, ...openings.sort((a, b) => a[0] - b[0]).flatMap(([u, ow]) => [u - ow / 2, u + ow / 2]), H];
    for (let i = 0; i < marks.length; i += 2) {
      const a = marks[i], b = marks[i + 1], gap = b - a;
      if (gap < 0.22) continue;
      if (i > 0) timber(bag, rnd, f, a + 0.02, 0.5, a + 0.02, top, 0.11);
      if (i + 2 < marks.length) timber(bag, rnd, f, b - 0.02, 0.5, b - 0.02, top, 0.11);
      if (gap > 0.6) {
        const end = i === 0 ? 1 : i + 2 >= marks.length ? -1 : (rnd() < 0.5 ? 1 : -1);
        const lo = end > 0 ? a + 0.1 : b - 0.1, hi = end > 0 ? b - 0.08 : a + 0.08;
        timber(bag, rnd, f, lo, 0.52, hi, top - 0.08, 0.12, {bow: rnd() < 0.7 ? 0.09 : 0, off: 0.018});
        if (gap > 1.25) timber(bag, rnd, f, (a + b) / 2 + 0.12 * end, 0.5, (a + b) / 2 - 0.06 * end, top, 0.1, {off: 0.012});
      } else timber(bag, rnd, f, a, 1.5, b, 1.45 + rnd() * 0.15, 0.09, {off: 0.015});
    }
  }

  /* the doorway: a warm room behind the leaf, posts, a cambered lintel and a step */
  const F = G.front;
  panes.add([F.P(doorU - doorW / 2, 0.1, 0.008), F.P(doorU + doorW / 2, 0.1, 0.008), F.P(doorU + doorW / 2, doorH + 0.08, 0.008), F.P(doorU - doorW / 2, doorH + 0.08, 0.008)],
    [0x070506, 0x070506, 0x0d0a0c, 0x0d0a0c], [[0x9a4c18, 1], [0x9a4c18, 1], [0xffb458, 1.1], [0xffb458, 1.1]], 'door');
  { // what you glimpse past an open door: a table with a candle, a shelf of jars and a stool, as dark shapes on the warm wall
    const sil = (u0, y0, u1, y1, lit, off = 0.014) => panes.add([F.P(doorU + u0, y0, off), F.P(doorU + u1, y0, off), F.P(doorU + u1, y1, off), F.P(doorU + u0, y1, off)], 0x060405, lit, 'door');
    sil(-0.49, 0.1, 0.49, 0.34, 0x4a200c);
    sil(-0.08, 0.72, 0.44, 0.79, 0x3a170a); sil(-0.03, 0.3, 0.03, 0.72, 0x3a170a); sil(0.33, 0.3, 0.39, 0.72, 0x3a170a);
    sil(0.16, 0.79, 0.21, 0.96, 0x6a3010); sil(0.165, 0.96, 0.205, 1.04, 0xfff0b0, 0.018);
    sil(0.02, 0.79, 0.11, 0.9, 0x55240c);
    sil(-0.42, 1.42, 0.06, 1.47, 0x3a170a);
    for (const [u, w, h] of [[-0.38, 0.09, 0.15], [-0.25, 0.07, 0.1], [-0.13, 0.11, 0.19]]) sil(u, 1.47, u + w, 1.47 + h, 0x52260e);
    sil(-0.36, 0.3, -0.32, 0.58, 0x3a170a); sil(-0.16, 0.3, -0.12, 0.58, 0x3a170a); sil(-0.4, 0.56, -0.08, 0.62, 0x3a170a);
  }
  for (const s of [-1, 1]) bag.beam(F.P(doorU + s * (doorW / 2 + 0.07), 0.05, 0.07), F.P(doorU + s * (doorW / 2 + 0.06), doorH + 0.08, 0.07), 0.15, 0.18, rgb(TIMBER[2], 1.15), 2, {up: F.n});
  bag.beam(F.P(doorU - doorW / 2 - 0.2, doorH + 0.07, 0.08), F.P(doorU + doorW / 2 + 0.2, doorH + 0.07, 0.08), 0.17, 0.21, rgb(TIMBER[0], 1.05), 2, {up: F.n, bow: [0, 0.09, 0]});
  bag.box(F.P(doorU, 0.07, 0.24), [doorW + 0.34, 0.15, 0.46], rgb(stoneCol, 1.05), 4, {ch: 0.045, jit: 0.02, rnd});

  /* upper floor, jettied */
  let roofZ0 = z0, roofZ1 = z1, roofHx = hx;
  if (two) {
    const uh = hx + 0.1, ua = z0 - 0.08, ub = z1 + 0.26, U = facesOf(uh, ua, ub);
    roofZ0 = ua; roofZ1 = ub; roofHx = uh;
    core(uh, ua, ub, g1 + 0.06, wallTop, plaster);
    for (let i = 0; i < 7; i++) { // joist ends under the jetty
      const u = lerp(-hx + 0.12, hx - 0.12, i / 6);
      bag.beam(F.P(u, g1 - 0.02, -0.05), F.P(u, g1 - 0.02, 0.36), 0.12, 0.13, rgb(TIMBER[1], 0.85 + rnd() * 0.3), 2, {up: [0, 1, 0]});
    }
    for (const s of [-1, 1]) bag.beam(F.P(s * (hx - 0.05), g1 - 0.62, 0.05), F.P(s * (hx - 0.05), g1 - 0.08, 0.3), 0.14, 0.12, rgb(TIMBER[0]), 2, {bow: [0, 0.04, -0.09], up: [1, 0, 0]});
    for (const [name, f] of Object.entries(U)) {
      const H = f.half, front = name === 'front';
      timber(bag, rnd, f, -H - 0.05, g1 + 0.09, H + 0.05, g1 + 0.09, 0.19, {t: 0.15});
      timber(bag, rnd, f, -H - 0.04, wallTop - 0.08, H + 0.04, wallTop - 0.08, 0.16, {t: 0.12});
      for (const s of [-1, 1]) timber(bag, rnd, f, s * (H - 0.04), g1 + 0.1, s * (H - 0.04), wallTop, 0.17, {t: 0.12});
      const wins = front ? [-H * 0.48, H * 0.48] : name === 'back' ? [] : [0];
      for (const u of wins) shutters.push(...windowAt(bag, panes, rnd, f, u, 3.18, 0.68, 0.76, paint, rnd() < 0.5));
      for (const u of wins) for (const s of [-1, 1]) timber(bag, rnd, f, u + s * 0.44, g1 + 0.12, u + s * 0.44, wallTop - 0.08, 0.1, {off: 0.015});
      if (front) {
        flowerBox(bag, rnd, f, wins[rnd() * 2 | 0], 3.18, 0.68);
        // a herringbone pair in the middle bay
        timber(bag, rnd, f, 0, g1 + 0.12, 0, wallTop - 0.08, 0.11);
        for (const s of [-1, 1]) timber(bag, rnd, f, s * 0.02, 3.2, s * (H * 0.48 - 0.5), wallTop - 0.14, 0.1, {off: 0.012});
      } else if (name === 'back') { for (const s of [-1, 1]) timber(bag, rnd, f, s * (H - 0.15), g1 + 0.12, s * 0.15, wallTop - 0.1, 0.12, {bow: 0.1}); timber(bag, rnd, f, 0, g1 + 0.12, 0, wallTop, 0.11); }
      else for (const s of [-1, 1]) timber(bag, rnd, f, s * (H - 0.12), g1 + 0.12, s * 0.52, wallTop - 0.12, 0.11, {bow: 0.08});
    }
  }

  /* roof and gables */
  const sideGable = !smithy && (rnd() < 0.45);   // true: the gable faces the lane
  const rh = sideGable ? (roofZ1 - roofZ0) / 2 : roofHx, rz = sideGable ? roofHx : (roofZ1 - roofZ0) / 2, mid = (roofZ0 + roofZ1) / 2;
  const top3 = new Bag(), gablePanes = new Panes();
  const R = roof(top3, rnd, {halfX: rh, halfZ: rz, wallY: wallTop, type: roofType, color: roofCol, endOver: smithy ? 0.16 : (sideGable ? 0.45 : 0.34), over: smithy ? 0.3 : 0.45, pitch: (roofType === 'thatch' ? 1.2 : 1.1) * (rz > 2.2 ? 0.9 : 1) * (two ? 0.95 : 1.02)});
  const gableH = R.ridgeY - wallTop;
  for (const e of [-1, 1]) {
    const f = face(e * rh, 0, e, 0, rz);
    top3.tri(f.P(-rz, wallTop - 0.02, -0.01), f.P(rz, wallTop - 0.02, -0.01), f.P(0, R.ridgeY - 0.12, -0.01), rgb(plaster), 1);
    timber(top3, rnd, f, -rz - 0.02, wallTop + 0.02, rz + 0.02, wallTop + 0.02, 0.14);
    const cy = wallTop + gableH * 0.4;
    timber(top3, rnd, f, -rz * 0.56, cy + 0.34, rz * 0.56, cy + 0.34, 0.11);
    timber(top3, rnd, f, 0, cy + 0.34, 0, R.ridgeY - 0.2, 0.12);
    for (const s of [-1, 1]) {
      timber(top3, rnd, f, s * 0.3, wallTop + 0.05, s * 0.3, cy + 0.34, 0.09);
      timber(top3, rnd, f, s * (rz - 0.25), wallTop + 0.05, s * 0.34, cy + 0.28, 0.1, {bow: 0.07, off: 0.012});
    }
    // a little attic window
    const wy = wallTop + 0.22, ww = 0.34, wh = Math.min(0.5, gableH * 0.3);
    gablePanes.add([f.P(-ww / 2, wy, 0.012), f.P(ww / 2, wy, 0.012), f.P(ww / 2, wy + wh, 0.012), f.P(0, wy + wh + 0.14, 0.012), f.P(-ww / 2, wy + wh, 0.012)], 0x222f40, 0xf0a648);
    for (const [a, b] of [[[-ww / 2, wy], [-ww / 2, wy + wh]], [[ww / 2, wy], [ww / 2, wy + wh]], [[-ww / 2, wy], [ww / 2, wy]], [[-ww / 2, wy + wh], [0, wy + wh + 0.16]], [[0, wy + wh + 0.16], [ww / 2, wy + wh]], [[0, wy], [0, wy + wh + 0.12]]])
      top3.beam(f.P(a[0], a[1], 0.045), f.P(b[0], b[1], 0.045), a[0] === 0 && b[0] === 0 ? 0.03 : 0.065, 0.07, rgb(TIMBER[2], 1.2), 2, {up: f.n, ch: 0.012});
  }
  const M = new THREE.Matrix4().makeRotationY(sideGable ? Math.PI / 2 : 0).setPosition(0, 0, mid);
  bag.add(top3, M);
  { const v = V3(0, 0, 0); for (let i = 0; i < gablePanes.p.length; i += 3) { v.fromArray(gablePanes.p, i).applyMatrix4(M); panes.p.push(v.x, v.y, v.z); }
    const base = panes.p.length / 3 - gablePanes.p.length / 3; panes.d.push(...gablePanes.d); panes.l.push(...gablePanes.l); (panes.g.lit ||= []).push([base, panes.p.length / 3]); }

  /* chimney */
  let chimney;
  if (!smithy) {
    const s = rnd() < 0.5 ? -1 : 1;
    const along = s * rh * 0.55, across = -rz * 0.32;
    const x = sideGable ? across * (rnd() < 0.5 ? 1 : -1) : along, z = mid + (sideGable ? -Math.abs(along) : across);
    const local = sideGable ? R.heightAt(-(z - mid), x) : R.heightAt(x, z - mid);
    chimney = chimneyStack(bag, rnd, x, z, local - 0.35, R.ridgeY + 0.55 + rnd() * 0.3, stoneCol);
  }

  /* dressing */
  if (!smithy) {
    const side = rnd() < 0.5 ? G.left : G.right;
    const kind = rnd();
    if (kind < 0.55) woodpile(bag, rnd, side, -side.half * 0.35);
    else { barrel(bag, rnd, side.P(side.half * 0.55, 0, 0.36).x, side.P(side.half * 0.55, 0, 0.36).z); barrel(bag, rnd, side.P(side.half * 0.55 - 0.55, 0, 0.3).x, side.P(side.half * 0.55 - 0.55, 0, 0.3).z, 0.23, 0.55); }
    if (rnd() < 0.8) { const s = rnd() < 0.5 ? -1 : 1; ivy(bag, rnd, G.front, s * (hx - 0.2), two ? 3.4 : 2.3, two ? 66 : 60); }
    else ivy(bag, rnd, side, side.half * 0.6, 2.2, 60);
  } else dressSmithy(bag, panes, rnd, {hx, w, d, z1, stoneCol, roofCol, roofType, wallTop, G}, c => { chimney = c; });

  /* a lantern by the door */
  {
    const s = doorU > 0 ? -1 : 1, p = F.P(doorU + s * (doorW / 2 + 0.3), 1.72, 0.2);
    bag.beam(F.P(doorU + s * (doorW / 2 + 0.3), 1.98, 0.02), p.clone().add(V3(0, 0.16, 0)), 0.025, 0.025, rgb(0x262320), 0, {ch: 0});
    const r = 0.07, ring = y => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => V3(p.x + a, p.y + y, p.z + b));
    const lo = ring(-0.11), hi = ring(0.07);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; panes.add([lo[j], lo[i], hi[i], hi[j]], 0x39414a, 0xffcc70); bag.beam(lo[i], hi[i], 0.022, 0.022, rgb(0x1f1d1b), 0, {ch: 0, caps: false}); }
    bag.lathe([p.x, p.y + 0.07, p.z], [[0.125, 0], [0.02, 0.1]], rgb(0x23201e), 0, {sides: 4, flat: true, phase: Math.PI / 4});
    bag.lathe([p.x, p.y - 0.14, p.z], [[0.02, 0], [0.1, 0.03]], rgb(0x23201e), 0, {sides: 4, flat: true, phase: Math.PI / 4});
  }

  /* baked grime and shade, then the crooked warp */
  bag.shade((x, y, z, nx, ny) => {
    let k = 1;
    if (y < 0.6) k *= 0.72 + 0.47 * Math.max(0, y);
    if (Math.abs(ny) < 0.6) {
      if (y > wallTop - 0.55 && y < wallTop) k *= 1 - 0.34 * (y - (wallTop - 0.55)) / 0.55;
      if (two && y > g1 - 0.6 && y < g1 - 0.05 && z > 0) k *= 1 - 0.34 * (y - (g1 - 0.6)) / 0.55;
    }
    return k;
  });
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6], lean = (rnd() - 0.5) * 0.07;
  const warp = v => {
    const k = clamp(v.y / 1.8, 0, 1), y = v.y, x = v.x, z = v.z;
    v.x += k * (lean * (y - 1) + 0.045 * Math.sin(y * 1.7 + ph[0]) + 0.02 * Math.sin(z * 1.3 + ph[3]));
    v.z += k * (0.04 * Math.sin(y * 1.4 + ph[1]) + 0.02 * Math.sin(x * 1.1 + ph[2]));
    v.y += k * 0.035 * Math.sin(x * 1.6 + z * 1.2 + ph[2]);
  };
  bag.warp(warp); panes.warp(warp);
  if (chimney) { const v = V3(chimney[0], chimney[1], chimney[2]); warp(v); chimney = [v.x, v.y, v.z]; }

  const body = bag.mesh3(); body.name = 'body';
  const glow = panes.mesh(); glow.name = 'panes';
  root.add(body, glow);

  /* the door leaf */
  const leaf = doorLeaf(rnd, doorW - 0.02, doorH - 0.04, paint).mesh3(); leaf.name = 'door';
  const hinge = F.P(doorU - doorW / 2 + 0.01, 0.12, 0.08); warp(hinge);
  leaf.position.copy(hinge); root.add(leaf);

  /* shutters: one instanced leaf, hinged at x=0 */
  const sg = new Bag();
  for (let i = 0; i < 3; i++) sg.box([(i + 0.5) / 3, 0, 0], [0.315, 1, 0.045], rgb(paint, 0.82 + i * 0.14), 2, {ch: 0});
  for (const y of [-0.32, 0.32]) sg.box([0.48, y, 0.031], [0.9, 0.09, 0.022], rgb(paint, 0.6), 2, {ch: 0, axis: [1, 0, 0]});
  for (const y of [-0.32]) sg.box([0.14, y, 0.046], [0.26, 0.035, 0.012], rgb(0x22201e), 0, {ch: 0});
  const shut = new THREE.InstancedMesh(sg.geometry(), villageMaterial(), Math.max(1, shutters.length));
  shut.name = 'shutters'; shut.castShadow = shut.receiveShadow = true; shut.count = shutters.length;
  root.add(shut);
  const hinges = shutters.map(s => { const p = s.f.P(s.u, s.y, 0.115); warp(p); return {...s, p, slop: (rnd() - 0.5) * 0.12}; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), scl = V3(1, 1, 1), e = new THREE.Euler();
  let shutNow = -1;
  const setShutters = k => {
    if (k === shutNow) return;
    shutNow = k;
    hinges.forEach((s, i) => {
      const a = lerp(2.82 + s.slop, 0, k), ux = s.f.u[0] * s.side, uz = s.f.u[2] * s.side;
      const dx = ux * Math.cos(a) + s.f.n[0] * Math.sin(a), dz = uz * Math.cos(a) + s.f.n[2] * Math.sin(a);
      e.set(0, Math.atan2(-dz, dx), s.slop * 0.35 * (1 - k));
      m4.compose(s.p, q.setFromEuler(e), scl.set(s.w, s.h, 1));
      shut.setMatrixAt(i, m4);
    });
    shut.instanceMatrix.needsUpdate = true;
  };
  setShutters(0);
  shut.computeBoundingSphere();

  root.userData.size = {w, d};
  root.userData.chimney = chimney;
  root.userData.doorAt = [hinge.x + doorW / 2, 0, z1];
  root.userData.pose = (t = 0, o) => {
    const {lit = 0, shutters: sh = 0, door = 0, forge = smithy ? 0.6 : 0} = opts(o);
    panes.set('lit', clamp(lit, 0, 1) * (lit > 0 ? 0.95 + 0.05 * Math.sin(t * 7 + seed) * Math.sin(t * 3.3) : 1));
    panes.set('door', clamp(lit, 0, 1) * (door > 0 ? 1 : 0.06));
    if (smithy) panes.set('forge', clamp(forge * (0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3)), 0, 1.2));
    setShutters(clamp(sh, 0, 1));
    if (door < 0) { // battered: the leaf jumps in its frame on each blow
      const beat = Math.pow(Math.max(0, Math.sin(t * 7.4)), 6) * -door;
      leaf.rotation.y = beat * (0.11 + 0.03 * Math.sin(t * 41));
      leaf.position.set(hinge.x + Math.sin(t * 53) * 0.015 * beat, hinge.y, hinge.z - 0.05 * beat);
    } else { leaf.rotation.y = 1.55 * clamp(door, 0, 1); leaf.position.copy(hinge); }
  };
  root.userData.pose(0);
  return root;
}

/* ---------- the smithy's open porch ---------- */
function dressSmithy(bag, panes, rnd, c, setChimney) {
  const {hx, w, d, z1, stoneCol, roofCol, roofType} = c;
  const front = d / 2 - 0.12, wood = () => rgb(TIMBER[0], 0.85 + rnd() * 0.3), iron = rgb(0x3a3a40);
  // posts, plate, braces and a lean-to roof
  for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) {
    bag.box([x, 0.12, front], [0.34, 0.26, 0.34], rgb(stoneCol), 4, {ch: 0.06, jit: 0.03, rnd});
    bag.beam([x, 0.2, front], [x, 2.34, front], 0.2, 0.2, wood(), 2, {ch: 0.035});
    bag.beam([x, 1.72, front], [x - Math.sign(x) * 0.62, 2.3, front], 0.11, 0.1, wood(), 2, {bow: [0, -0.06, 0]});
    bag.beam([x, 2.42, front], [x, 2.86, z1], 0.14, 0.13, wood(), 2);
  }
  bag.beam([-w / 2 - 0.05, 2.38, front], [w / 2 + 0.05, 2.38, front], 0.18, 0.18, wood(), 2, {bow: [0, -0.05, 0], ch: 0.03});
  const rows = 4, cols = 9;
  const at = (i, k, lift) => V3(lerp(-w / 2 - 0.1, w / 2 + 0.1, i / cols), lerp(2.98, 2.4, k / rows) + lift + Math.sin(i * 1.7 + k) * 0.02 - 0.05 * Math.sin(i / cols * Math.PI), lerp(z1 + 0.02, front + 0.2, k / rows));
  const col = roofType === 'thatch' ? 0x74503c : roofCol;
  for (let k = 0; k < rows; k++) for (let i = 0; i < cols; i++) {
    const t = 0.8 + rnd() * 0.35, j = (rnd() - 0.5) * 0.05;
    const a = at(i, k, 0.08), b = at(i + 1, k, 0.08), cc = at(i + 1, k + 1, 0.14), dd = at(i, k + 1, 0.14);
    cc.z += j; dd.z += j;
    bag.quad(a, dd, cc, b, rgb(col, t), 5);
    bag.quad(dd, at(i, k + 1, 0.07), at(i + 1, k + 1, 0.07), cc, rgb(col, t * 0.5), 5);
  }
  bag.quad(at(0, 0, 0.06), at(cols, 0, 0.06), at(cols, rows, 0.06), at(0, rows, 0.06), rgb(0x3a2a1c), 2, V3(0, 0, 1));
  // packed floor of flags
  for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) bag.box([lerp(-w / 2 + 0.36, w / 2 - 0.36, i / 6), 0.025, lerp(z1 + 0.3, front - 0.1, k / 2)], [(w - 0.2) / 7, 0.05, (front - z1) / 3], rgb(stoneCol, 0.55 + rnd() * 0.3), 4, {ch: 0.015, jit: 0.02, rnd});
  // the forge: stone hearth, hood and flue, on the right
  const fx = hx - 0.58, fz = z1 + 0.55;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) bag.box([fx + (i - 1) * 0.33 + (row % 2) * 0.04, 0.14 + row * 0.24, fz], [0.34, 0.25, 0.8 - row * 0.02], rgb(stoneCol, 0.6 + rnd() * 0.4), 4, {ch: 0.05, jit: 0.02, rnd});
  for (const [dx, dz, sx, sz] of [[0, 0.33, 1.06, 0.14], [0, -0.33, 1.06, 0.14], [0.46, 0, 0.14, 0.52], [-0.46, 0, 0.14, 0.52]]) bag.box([fx + dx, 0.82, fz + dz], [sx, 0.13, sz], rgb(stoneCol, 0.75), 4, {ch: 0.035, jit: 0.015, rnd});
  panes.add([V3(fx - 0.4, 0.785, fz + 0.27), V3(fx + 0.4, 0.785, fz + 0.27), V3(fx + 0.4, 0.785, fz - 0.27), V3(fx - 0.4, 0.785, fz - 0.27)], 0x140a08, 0x7a1c06, 'forge');
  for (let i = 0; i < 24; i++) {
    const x = fx + (rnd() - 0.5) * 0.6, z = fz + (rnd() - 0.5) * 0.4, r = 0.035 + rnd() * 0.05, y = 0.8 + rnd() * 0.02;
    const hot = 1 - Math.hypot(x - fx, z - fz) * 2;
    if (rnd() < 0.35) bag.blob([x, y, z], [r, r * 0.6, r], rgb(0x1a1412), 0, {ry: rnd() * 6, jit: 0.5, rnd});
    else panes.add([V3(x - r, y + 0.03, z), V3(x, y + 0.045, z + r), V3(x + r, y + 0.03, z), V3(x, y + 0.045, z - r)], 0x2a1008, hot > 0.5 ? rgb(0xffb030, 2) : rgb(0xff5a10, 1.5), 'forge');
  }
  for (let i = 0; i < 4; i++) { // little tongues of flame
    const x = fx + (rnd() - 0.5) * 0.4, z = fz + (rnd() - 0.5) * 0.2, h = 0.14 + rnd() * 0.18;
    panes.add([V3(x - 0.05, 0.82, z), V3(x + 0.05, 0.82, z), V3(x + (rnd() - 0.5) * 0.08, 0.82 + h, z)], 0x1a0c08, rgb(0xff8a20, 1.8), 'forge');
  }
  const hood = y => { const t = clamp((y - 1.5) / 0.7, 0, 1); return [lerp(0.55, 0.22, t), lerp(0.42, 0.2, t)]; };
  const ringAt = y => { const [a, b] = hood(y); return [V3(fx - a, y, fz - 0.1 + b), V3(fx + a, y, fz - 0.1 + b), V3(fx + a, y, fz - 0.1 - b), V3(fx - a, y, fz - 0.1 - b)]; };
  const lo = ringAt(1.5), hi = ringAt(2.2);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; bag.quad(lo[i], lo[j], hi[j], hi[i], rgb(0x6a5a50, i % 2 ? 0.8 : 1), 4); bag.beam(lo[i], lo[j], 0.08, 0.06, iron, 0, {up: [0, 1, 0]}); }
  bag.quad(lo[3], lo[2], lo[1], lo[0], rgb(0x120c0a), 0);
  setChimney(chimneyStack(bag, rnd, fx, fz - 0.12, 2.15, 4.15, stoneCol, 0.02));
  // anvil on a stump, at the front left of the fire
  const ax = 0.12, az = front - 0.42;
  bag.lathe([ax, 0, az], [[0.27, 0], [0.22, 0.1], [0.21, 0.44], [0.001, 0.45]], rgb(0x6e4c30), 2, {sides: 9, flat: true});
  bag.box([ax, 0.49, az], [0.3, 0.09, 0.2], iron, 0, {ch: 0.025});
  bag.box([ax, 0.59, az], [0.16, 0.14, 0.13], iron, 0, {ch: 0.02});
  bag.box([ax + 0.02, 0.71, az], [0.42, 0.12, 0.19], rgb(0x55565e), 0, {ch: 0.025});
  bag.beam([ax - 0.18, 0.72, az], [ax - 0.45, 0.735, az], 0.12, 0.09, rgb(0x55565e), 0, {taper: 0.12, up: [0, 1, 0]});
  // hammer on the anvil, tongs, horseshoes and tools on the back wall
  bag.beam([ax + 0.06, 0.8, az - 0.18], [ax + 0.1, 0.8, az + 0.18], 0.035, 0.035, rgb(0x8a6038), 2);
  bag.box([ax + 0.1, 0.81, az + 0.19], [0.15, 0.08, 0.08], iron, 0, {ch: 0.015});
  const F = c.G.front;
  bag.beam(F.P(0.05, 1.72, 0.08), F.P(1.05, 1.72, 0.08), 0.07, 0.05, wood(), 2, {up: F.n});
  for (let i = 0; i < 5; i++) {
    const u = 0.12 + i * 0.21, len = 0.34 + rnd() * 0.28;
    bag.beam(F.P(u, 1.72, 0.12), F.P(u + (rnd() - 0.5) * 0.05, 1.72 - len, 0.12), 0.028, 0.028, i % 2 ? iron : rgb(0x8a6038), 0, {ch: 0});
    if (i % 2) bag.box(F.P(u, 1.72 - len, 0.12), [0.11, 0.08, 0.05], iron, 0, {ch: 0.012});
    else bag.beam(F.P(u - 0.06, 1.72 - len, 0.12), F.P(u + 0.06, 1.72 - len - 0.06, 0.12), 0.035, 0.03, iron, 0, {ch: 0});
  }
  for (let i = 0; i < 3; i++) {
    const pts = []; for (let k = 0; k <= 6; k++) { const a = -0.55 + k / 6 * 4.25; pts.push(F.P(hx - 1.55 - i * 0.02 + Math.cos(a) * 0.08, 2.18 - i * 0.2 + Math.sin(a) * 0.09, 0.09)); }
    bag.tube(pts, 0.018, iron, 0, {sides: 4});
  }
  barrel(bag, rnd, -hx + 0.3, front - 0.42, 0.28, 0.66);
  for (let i = 0; i < 6; i++) bag.blob([fx - 0.75 + (rnd() - 0.5) * 0.3, 0.08 + rnd() * 0.05, fz + (rnd() - 0.5) * 0.3], [0.09, 0.07, 0.09], rgb(0x17130f), 0, {ry: rnd() * 6, jit: 0.4, rnd});
}
