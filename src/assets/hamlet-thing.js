// The night thing: a gaunt heap of black roots, wet straw and torn cloth under a pale mask, about 2.7 m tall.
// Geometry is baked once, on the first build, and shared by every instance and severed limb.
import * as THREE from 'three';
import {sculptIndexed, simplify, sdRoundCone, sdEllipsoid, smin, ssub, fbm, setSeed} from '../sculpt.js';
import {mulberry32} from '../lib/rng.js';
import {clamp, lerp, smoothstep, TAU} from '../lib/math.js';
import {Bag, villageMaterial, rgb, V3, opts} from './hamlet-kit.js';

const ROOT_C = [0x43372d, 0x574636, 0x2c2521, 0x69584a], STRAW = [0xb29a5a, 0x937e48, 0xcbb26c, 0x74623a], RAG = [0x80738a, 0x8e5a50, 0x627870, 0x9a856a];
const MASK = 0xd9d0bb;
const UPPER = 0.92, FORE = 1.02, THIGH = 0.68, SHIN = 0.66, ANKLE = 0.17;
const SHOULDER = [0.36, 0.7, 0.14], HIP = [0.17, -0.02, -0.03], HEAD = [0, 0.83, 0.5];
export const ARM_L = 1, ARM_R = 2, LEG_L = 4, LEG_R = 8;

const pick = (rnd, a) => a[rnd() * a.length | 0];

/** straw blades: thin double-sided slivers from `at` along `dir` */
function straw(bag, rnd, at, dir, len, n, spread = 0.5, droop = 0.35) {
  for (let i = 0; i < n; i++) {
    const d = V3(dir[0] + (rnd() - 0.5) * spread * 2, dir[1] + (rnd() - 0.5) * spread * 2, dir[2] + (rnd() - 0.5) * spread * 2).normalize();
    const base = V3(at[0] + (rnd() - 0.5) * 0.09, at[1] + (rnd() - 0.5) * 0.07, at[2] + (rnd() - 0.5) * 0.09);
    const l = len * (0.55 + rnd() * 0.75), mid = base.clone().addScaledVector(d, l * 0.55), tip = base.clone().addScaledVector(d, l);
    tip.y -= l * droop * rnd();
    const side = V3(0, 0, 0).crossVectors(d, V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)).normalize().multiplyScalar(0.008 + rnd() * 0.008);
    const col = rgb(pick(rnd, STRAW), 0.75 + rnd() * 0.5);
    const a = base.clone().add(side), b = base.clone().sub(side), m1 = mid.clone().addScaledVector(side, 0.6), m2 = mid.clone().addScaledVector(side, -0.6);
    bag.leaf(a, b, m1, col, 3); bag.leaf(b, m2, m1, col, 3); bag.leaf(m1, m2, tip, rgb(col, 1.25), 3);
  }
}

/** a torn strip of cloth hanging from a..b, ragged at the bottom */
function rag(bag, rnd, a, b, len, out, color) {
  const cols = 6, rows = 6, A = V3(...a), B = V3(...b), O = V3(...out);
  const ends = Array.from({length: cols + 1}, (_, i) => len * (i % 2 ? 0.74 + rnd() * 0.2 : 0.94 + rnd() * 0.28));
  const at = (i, j) => {
    const k = j / rows, p = A.clone().lerp(B, i / cols);
    p.x += (p.x - (A.x + B.x) / 2) * k * 0.55 + Math.sin(i * 3.1 + j * 1.7) * 0.018;
    p.z += Math.cos(i * 2.6 + j * 1.1) * 0.022 * (1 + k) + Math.sin(i * 1.7) * 0.016 * k;
    p.addScaledVector(O, Math.sin(k * 1.9) * (0.6 + 0.4 * Math.sin(i * 2.3)));
    p.y -= ends[i] * k;
    return p;
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (j >= 3 && rnd() < 0.12) continue;   // holes
    const col = rgb(color, (i % 2 ? 0.8 : 1) * (0.92 + rnd() * 0.16) * (1 - j * 0.06));
    const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), s = at(i, j + 1);
    bag.leaf(p, s, q, col, 8); bag.leaf(q, s, r, col, 8);
  }
}

/** twisted roots wound about a bone running from the origin down to (0,-len,0) */
function bone(bag, rnd, len, r0, r1, strands = 3) {
  const n = 6;
  bag.tube([[0, 0.03, 0], [0.01, -len * 0.5, 0.012], [0, -len - 0.02, 0]], [r0 * 0.7, (r0 + r1) * 0.3, r1 * 0.7], rgb(ROOT_C[2]), 2, {sides: 5});
  for (let s = 0; s < strands; s++) {
    const ph = s / strands * TAU + rnd(), turn = 2.2 + rnd() * 1.6, pts = [], radii = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, rr = lerp(r0, r1, k) * (0.78 + 0.35 * Math.sin(k * Math.PI)) * (0.8 + rnd() * 0.45);
      const a = ph + k * turn;
      pts.push([Math.cos(a) * rr + (rnd() - 0.5) * 0.015, 0.02 - len * k, Math.sin(a) * rr + (rnd() - 0.5) * 0.015]);
      radii.push(lerp(r0, r1, k) * (0.5 + rnd() * 0.2));
    }
    bag.tube(pts, radii, rgb(pick(rnd, ROOT_C), 0.85 + rnd() * 0.35), 2, {sides: 5});
  }
  // knots at the joint and a couple of snapped rootlets
  bag.blob([0, -len, 0], [r1 * 1.35, r1 * 1.5, r1 * 1.35], rgb(ROOT_C[1]), 2, {jit: 0.35, rnd});
  for (let i = 0; i < 3; i++) {
    const y = -len * (0.2 + rnd() * 0.7), a = rnd() * TAU, d = [Math.cos(a), 0.2 - rnd(), Math.sin(a)];
    bag.tube([[d[0] * r1, y, d[2] * r1], [d[0] * (r1 + 0.07), y + d[1] * 0.07, d[2] * (r1 + 0.07)], [d[0] * (r1 + 0.11), y + d[1] * 0.14 - 0.04, d[2] * (r1 + 0.1)]], [0.018, 0.012, 0.004], rgb(pick(rnd, ROOT_C), 1.2), 2, {sides: 3});
  }
}

/** a hand of long hooked fingers below the wrist at y; fingers hook toward +z */
function hand(bag, rnd, y, side) {
  bag.blob([0, y - 0.05, 0], [0.095, 0.11, 0.06], rgb(ROOT_C[0]), 2, {detail: 1, jit: 0.25, rnd, smooth: true});
  const fingers = [[-0.085, 0.4], [-0.03, 0.5], [0.032, 0.47], [0.085, 0.36]];
  for (const [x, l] of fingers) {
    const sp = x * 1.7;
    const pts = [[x * 0.7, y - 0.07, 0], [x + sp * 0.3, y - l * 0.45, -0.035], [x + sp * 0.65, y - l * 0.8, 0.02], [x + sp * 0.75, y - l * 0.93, 0.12], [x + sp * 0.75, y - l * 0.88, 0.19]];
    bag.tube(pts, [0.028, 0.025, 0.02, 0.013, 0.002], rgb(pick(rnd, ROOT_C), 1.05 + rnd() * 0.25), 2, {sides: 5});
    bag.tube([pts[3], [pts[4][0], pts[4][1], pts[4][2] + 0.015], [pts[4][0], pts[4][1] + 0.05, pts[4][2] + 0.04]], [0.014, 0.01, 0.001], rgb(0x9a8d74), 0, {sides: 4});
  }
  bag.tube([[-side * 0.07, y - 0.02, 0.03], [-side * 0.17, y - 0.12, 0.08], [-side * 0.18, y - 0.22, 0.17]], [0.028, 0.018, 0.003], rgb(ROOT_C[1]), 2, {sides: 5});
}

function armBags(side) {
  const rnd = mulberry32(side > 0 ? 311 : 977);
  const up = new Bag(), fore = new Bag();
  bone(up, rnd, UPPER, 0.095, 0.052);
  straw(up, rnd, [side * 0.04, -0.06, -0.03], [side * 0.5, -0.5, -0.6], 0.3, 22, 0.5);
  straw(up, rnd, [0, -UPPER + 0.05, -0.04], [0, 0.2, -1], 0.18, 9, 0.6);
  rag(up, rnd, [-0.07, -0.1, -0.08], [0.09, -0.16, -0.07], 0.45, [0, 0, -0.08], pick(rnd, RAG));
  bone(fore, rnd, FORE, 0.06, 0.048);
  straw(fore, rnd, [0, -FORE * 0.82, -0.02], [0, -1, -0.45], 0.2, 14, 0.45, 0.1);
  rag(fore, rnd, [-0.06, -FORE * 0.55, -0.05], [0.06, -FORE * 0.62, -0.06], 0.3, [0, 0, -0.06], pick(rnd, RAG));
  hand(fore, rnd, -FORE - 0.02, side);
  return [up.geometry(), fore.geometry()];
}

function legBags(side) {
  const rnd = mulberry32(side > 0 ? 521 : 743);
  const thigh = new Bag(), shin = new Bag(), foot = new Bag();
  bone(thigh, rnd, THIGH, 0.11, 0.062);
  straw(thigh, rnd, [side * 0.05, -0.08, 0], [side * 0.6, -1, -0.2], 0.34, 30, 0.45, 0.2);
  rag(thigh, rnd, [side * 0.1, -0.02, -0.1], [side * 0.1, -0.05, 0.1], 0.5, [side * 0.07, 0, 0], pick(rnd, RAG));
  bone(shin, rnd, SHIN, 0.065, 0.048);
  straw(shin, rnd, [0, -SHIN + 0.12, 0], [0, -1, 0.1], 0.19, 20, 0.6, 0.1);
  // the foot: a knot of roots splayed on the ground (ankle at the origin, ground at -ANKLE)
  foot.blob([0, -0.04, 0], [0.085, 0.09, 0.09], rgb(ROOT_C[0]), 2, {detail: 1, jit: 0.3, rnd});
  for (const [x, z, l] of [[-0.14, 0.2, 1], [0.01, 0.3, 1.1], [0.14, 0.19, 1], [0.02, -0.19, 0.8]]) {
    foot.tube([[0, -0.03, 0], [x * 0.6, -0.08, z * 0.55], [x, -ANKLE + 0.03, z], [x * 1.12, -ANKLE + 0.008, z * 1.28]], [0.055, 0.038 * l, 0.022, 0.004], rgb(pick(rnd, ROOT_C), 0.9 + rnd() * 0.3), 2, {sides: 5});
  }
  return [thigh.geometry(), shin.geometry(), foot.geometry()];
}

/* ---------- the body ---------- */
function torsoBag() {
  const rnd = mulberry32(4242), bag = new Bag();
  setSeed(9);
  const spine = [[0, 0, -0.02, 0.17], [0, 0.22, 0, 0.12], [0, 0.46, 0.02, 0.21], [0, 0.66, 0.06, 0.23], [0, 0.73, 0.28, 0.11]];
  const sdf = (x, y, z) => {
    let d = 9;
    for (let i = 0; i + 1 < spine.length; i++) { const a = spine[i], b = spine[i + 1]; d = smin(d, sdRoundCone(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3]), 0.09); }
    d = smin(d, sdEllipsoid(x, y - 0.68, z + 0.1, 0.27, 0.2, 0.2), 0.12);   // the hunch
    for (const s of [-1, 1]) d = smin(d, sdRoundCone(x, y, z, 0, 0.62, 0.02, s * SHOULDER[0], SHOULDER[1], SHOULDER[2] - 0.04, 0.14, 0.08), 0.08);
    d = smin(d, sdRoundCone(x, y, z, -HIP[0], -0.02, -0.03, HIP[0], -0.02, -0.03, 0.11, 0.11), 0.08);
    d = ssub(d, sdEllipsoid(x, y - 0.42, z - 0.25, 0.11, 0.16, 0.13), 0.06);   // a hollow under the ribs
    // grooves of wound root
    return d + 0.022 * Math.sin(Math.atan2(x, z) * 9 + y * 17 + fbm(x * 4, y * 4, z * 4) * 5) + 0.035 * fbm(x * 9, y * 9, z * 9);
  };
  const m = simplify(sculptIndexed(sdf, [-0.56, -0.24, -0.45, 0.56, 1.02, 0.48], 0.034), 3200);
  bag.mesh(m, (x, y, z) => { const n = fbm(x * 7, y * 3, z * 7); return n > 0.08 ? 0x55402e : n < -0.08 ? 0x2a211c : 0x3c2e24; }, 2);
  // ribs of pale dead wood round the hollow
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const y = 0.29 + i * 0.09, w = 0.16 + i * 0.025;
    bag.tube([[s * 0.06, y + 0.1, -0.17], [s * w * 1.12, y + 0.05, 0.02], [s * w * 0.75, y - 0.005, 0.17 + i * 0.012], [s * 0.035, y - 0.03, 0.17 + i * 0.015]], [0.028, 0.026, 0.018, 0.006], rgb(0x6d5a41, 0.8 + rnd() * 0.3), 2, {sides: 5});
  }
  // roots wound round the body
  for (let r = 0; r < 13; r++) {
    const a0 = rnd() * TAU, turn = (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd() * 2.4), y0 = -0.1 + rnd() * 0.4, y1 = y0 + 0.3 + rnd() * 0.5, pts = [], radii = [];
    const th = 0.016 + rnd() * 0.026;
    for (let i = 0; i <= 6; i++) {
      const k = i / 6, y = Math.min(0.86, lerp(y0, y1, k)), a = a0 + turn * k;
      let lo = 0, hi = 0.6;   // march out to the body surface
      for (let j = 0; j < 9; j++) { const md = (lo + hi) / 2; if (sdf(Math.sin(a) * md, y, Math.cos(a) * md + 0.02) < 0) lo = md; else hi = md; }
      pts.push([Math.sin(a) * (lo + th * 0.5), y, Math.cos(a) * (lo + th * 0.5) + 0.02]); radii.push(th * (1 - 0.6 * k));
    }
    bag.tube(pts, radii, rgb(pick(rnd, ROOT_C), 0.9 + rnd() * 0.4), 2, {sides: 5});
  }
  // thorny spine
  for (let i = 0; i < 7; i++) {
    const y = 0.12 + i * 0.12, z = -0.17 - 0.13 * Math.sin(i / 7 * Math.PI), l = 0.09 + 0.12 * Math.sin((i + 1) / 8 * Math.PI);
    bag.tube([[0, y, z + 0.04], [(rnd() - 0.5) * 0.08, y + l * 0.45, z - l * 0.65], [(rnd() - 0.5) * 0.1, y + l * 1.1, z - l * 0.8]], [0.034, 0.017, 0.001], rgb(ROOT_C[1], 1.1), 2, {sides: 5});
  }
  // a mantle of wet straw over hunch and shoulders
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI * 0.82 + Math.PI * 1.64 * (i / 25), y = 0.74 + rnd() * 0.1 - Math.abs(a) * 0.03;
    const x = Math.sin(a) * 0.33, z = -Math.cos(a) * 0.21 + 0.03;
    straw(bag, rnd, [x, y, z], [Math.sin(a) * 0.9, -0.35 + rnd() * 0.45, -Math.cos(a) * 0.8], 0.34, 12, 0.35, 0.7);
  }
  for (let i = 0; i < 12; i++) { const a = rnd() * TAU; straw(bag, rnd, [Math.sin(a) * 0.19, 0.02, Math.cos(a) * 0.15 - 0.02], [Math.sin(a) * 0.5, -1, Math.cos(a) * 0.5], 0.36, 9, 0.3, 0.1); }
  // torn cloth: a cape from the shoulders and a clout at the hips
  for (const s of [-1, 1]) {
    rag(bag, rnd, [s * 0.05, 0.82, -0.29], [s * 0.34, 0.77, -0.16], 0.78, [s * 0.03, 0, -0.17], RAG[0]);
    rag(bag, rnd, [s * 0.34, 0.75, -0.13], [s * 0.45, 0.66, 0.14], 0.5, [s * 0.11, 0, -0.02], RAG[1]);
    rag(bag, rnd, [s * 0.03, 0.04, 0.15], [s * 0.2, 0.05, 0.09], 0.48, [0, 0, 0.07], RAG[s > 0 ? 3 : 2]);
  }
  rag(bag, rnd, [-0.16, 0.06, -0.15], [0.16, 0.06, -0.15], 0.62, [0, 0, -0.1], RAG[2]);
  // the neck: a braid of roots reaching up to the back of the mask
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, c = Math.cos(a), sn = Math.sin(a);
    bag.tube([[c * 0.11, 0.7 + sn * 0.07, 0.12], [c * 0.075 - sn * 0.03, 0.82 + sn * 0.06, 0.3], [-sn * 0.07, 0.84 + c * 0.065, 0.46]], [0.042, 0.03, 0.024], rgb(pick(rnd, ROOT_C), 0.9 + rnd() * 0.4), 2, {sides: 5});
  }
  // a length of rope knotted across the chest
  bag.tube([[-0.34, 0.74, 0.14], [-0.14, 0.6, 0.27], [0.05, 0.42, 0.21], [0.16, 0.22, 0.14], [0.19, 0.08, 0.1]], 0.016, rgb(0x8a7450), 8, {sides: 5});
  return bag;
}

// the head's own space: origin at the neck joint, face toward +z
function headBags() {
  const rnd = mulberry32(1357), head = new Bag(), jaw = new Bag();
  setSeed(3);
  const mask = (x, y, z) => {
    const nx = x / (1 - clamp(-y * 1.15, 0, 0.5));   // narrows to the chin
    let d = sdEllipsoid(nx, y - 0.075, z - 0.06, 0.15, 0.225, 0.115);
    d = smin(d, sdEllipsoid(x, y - 0.17, z - 0.11, 0.135, 0.07, 0.08), 0.05);   // heavy brow
    for (const s of [-1, 1]) d = ssub(d, sdEllipsoid((x - s * 0.064) * 0.98 + (y - 0.105) * s * 0.2, (y - 0.105) - (x - s * 0.064) * s * 0.35, z - 0.17, 0.042, 0.031, 0.07), 0.02);
    d = ssub(d, sdEllipsoid(x, y + 0.115, z - 0.14, 0.11, 0.085, 0.13), 0.02);   // the mouth opening
    d = ssub(d, sdRoundCone(x, y, z, 0.035, 0.31, 0.12, 0.005, 0.19, 0.185, 0.006, 0.012), 0.008);   // crack
    d = ssub(d, sdRoundCone(x, y, z, 0.005, 0.19, 0.185, 0.03, 0.135, 0.185, 0.012, 0.004), 0.008);
    return d + 0.004 * fbm(x * 22, y * 22, z * 22);
  };
  const m = simplify(sculptIndexed(mask, [-0.19, -0.18, -0.09, 0.19, 0.34, 0.23], 0.012), 2200);
  head.mesh(m, (x, y, z) => {
    let k = 1;
    const eye = Math.min(Math.hypot((x - 0.064) * 0.8, y - 0.1), Math.hypot((x + 0.064) * 0.8, y - 0.1));
    k *= 0.14 + 0.86 * smoothstep(0.032, 0.07, eye);
    k *= 0.3 + 0.7 * smoothstep(0.075, 0.14, Math.hypot(x, (y + 0.115) * 1.25));
    if (z < 0.05) k *= 0.45;
    const crack = Math.abs(x - (0.02 - (y - 0.2) * 0.12 + 0.012 * Math.sin(y * 70)));
    if (y > 0.13 && crack < 0.009) k *= 0.3;
    for (const s of [-1, 1]) if (y < 0.09 && y > -0.06 && Math.abs(x - s * (0.066 + 0.008 * Math.sin(y * 90))) < 0.008 + (y + 0.06) * 0.03) k *= 0.5;   // tear stains
    return rgb(MASK, k * (0.9 + 0.35 * fbm(x * 14, y * 14, z * 14)));
  }, 1, V3(1, 0, 0));
  // skull of roots behind the mask
  head.blob([0, 0.08, -0.03], [0.14, 0.18, 0.12], rgb(ROOT_C[2]), 2, {detail: 1, jit: 0.22, rnd});
  for (let i = 0; i < 11; i++) {
    const a = -1.9 + 3.8 * i / 10, x = Math.sin(a) * 0.15;
    head.tube([[x * 0.8, 0.02 + Math.cos(a) * 0.23, 0.05], [x * 1.3, 0.09 + Math.cos(a) * 0.19, -0.08], [x * 1.0, -0.06 + rnd() * 0.08, -0.17]], [0.027, 0.02, 0.008], rgb(pick(rnd, ROOT_C), 1), 2, {sides: 5});
  }
  straw(head, rnd, [0, 0.2, -0.08], [0, 0.4, -1], 0.3, 26, 0.7, 0.6);
  for (const s of [-1, 1]) straw(head, rnd, [s * 0.14, 0.02, -0.04], [s * 0.5, -0.8, -0.3], 0.34, 16, 0.3, 0.2);
  // upper teeth: long uneven splinters
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.02, l = 0.035 + (i % 3 === 1 ? 0.05 : 0.015) * (0.7 + rnd()), z = 0.15 - x * x * 7;
    head.tube([[x, -0.045, z], [x * 1.02 + (rnd() - 0.5) * 0.012, -0.045 - l, z + 0.012]], [0.0085, 0.0008], rgb(0xc9ba92, 0.8 + rnd() * 0.3), 0, {sides: 4});
  }
  head.blob([0, -0.1, 0.02], [0.085, 0.09, 0.05], rgb(0x180606), 0, {detail: 1});
  // antlers of black twigs, one snapped short
  const antler = (s, scale) => {
    const P = (x, y, z) => [s * x * scale, 0.22 + (y - 0.22) * scale, z * scale];
    const main = [P(0.07, 0.24, -0.02), P(0.2, 0.38, -0.05), P(0.32, 0.46, -0.04), P(0.37, 0.62, 0.02), P(0.33, 0.76, 0.08)];
    head.tube(main, [0.036, 0.029, 0.022, 0.014, 0.002], rgb(ROOT_C[1], 1.15), 2, {sides: 6});
    head.tube([main[1], P(0.2, 0.52, 0.03), P(0.13, 0.63, 0.1)], [0.022, 0.013, 0.002], rgb(ROOT_C[3]), 2, {sides: 5});
    head.tube([main[2], P(0.46, 0.5, -0.02), P(0.55, 0.6, 0.02)], [0.018, 0.011, 0.002], rgb(ROOT_C[1], 1.2), 2, {sides: 5});
    head.tube([main[3], P(0.46, 0.66, -0.04), P(0.49, 0.74, -0.05)], [0.012, 0.007, 0.001], rgb(ROOT_C[3]), 2, {sides: 4});
  };
  antler(1, 1.0); antler(-1, 0.84);

  // the jaw, hinged at its own origin (which sits at head (0,-0.045,0.02))
  const jm = (x, y, z) => {
    let d = sdRoundCone(Math.abs(x), y, z, 0.092, 0, 0, 0.055, -0.115, 0.1, 0.022, 0.022);
    d = smin(d, sdRoundCone(Math.abs(x), y, z, 0.055, -0.115, 0.1, 0, -0.14, 0.13, 0.022, 0.028), 0.02);
    return d + 0.006 * fbm(x * 30, y * 30, z * 30);
  };
  jaw.mesh(simplify(sculptIndexed(jm, [-0.14, -0.19, -0.05, 0.14, 0.05, 0.18], 0.012), 500), (x, y, z) => rgb(MASK, 0.55 + 0.3 * smoothstep(0, 0.12, z)), 1, V3(1, 0, 0));
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.019, l = 0.03 + (i % 3 === 2 ? 0.05 : 0.014) * (0.7 + rnd()), z = 0.128 - Math.abs(x) * 0.6, y = -0.128 + Math.abs(x) * 0.5;
    jaw.tube([[x, y, z], [x * 1.02, y + l, z + 0.012]], [0.008, 0.0008], rgb(0xc9ba92, 0.75 + rnd() * 0.3), 0, {sides: 4});
  }
  jaw.tube([[0, -0.01, 0.0], [0, -0.095, 0.07], [0.012, -0.13, 0.1]], [0.03, 0.022, 0.006], rgb(0x3a0f10), 0, {sides: 5});   // tongue root
  return [head.geometry(), jaw.geometry()];
}

function stumpBag(dir) {
  const rnd = mulberry32(61), b = new Bag();
  b.tube([[0, 0, 0], [dir[0] * 0.09, dir[1] * 0.09, dir[2] * 0.09]], [0.085, 0.06], rgb(ROOT_C[0]), 2, {sides: 7, tip: 0});
  b.blob([dir[0] * 0.095, dir[1] * 0.095, dir[2] * 0.095], [0.045, 0.045, 0.045], rgb(0x9a7a52), 2, {jit: 0.5, rnd, detail: 1});
  for (let i = 0; i < 6; i++) {
    const j = () => (rnd() - 0.5) * 0.09;
    b.tube([[dir[0] * 0.07 + j() * 0.6, dir[1] * 0.07 + j() * 0.6, dir[2] * 0.07 + j() * 0.6], [dir[0] * 0.2 + j(), dir[1] * 0.2 + j(), dir[2] * 0.2 + j()]], [0.018, 0.001], rgb(0xb59566, 0.8 + rnd() * 0.3), 2, {sides: 4});
  }
  straw(b, rnd, [dir[0] * 0.06, dir[1] * 0.06, dir[2] * 0.06], dir, 0.24, 14, 0.5, 0.4);
  return b.geometry();
}

let KIT = null;
function kit() {
  if (KIT) return KIT;
  const rim = villageMaterial({rim: 0x4d6aa8});
  rim.userData.shared = true; rim.dispose = () => {};
  const [head, jaw] = headBags();
  const eye = new THREE.IcosahedronGeometry(0.021, 1);
  KIT = {
    material: rim,
    torso: torsoBag().geometry(), head, jaw, eye,
    arm: {1: armBags(1), [-1]: armBags(-1)}, leg: {1: legBags(1), [-1]: legBags(-1)},
    stump: {armL: stumpBag([0.85, -0.45, 0]), armR: stumpBag([-0.85, -0.45, 0]), legL: stumpBag([0.15, -1, 0]), legR: stumpBag([-0.15, -1, 0])},
  };
  return KIT;
}
const meshOf = (geo, material) => { const m = new THREE.Mesh(geo, material); m.castShadow = true; m.receiveShadow = true; return m; };

/* ---------- posing ---------- */
// two-bone reach: turn `upper` (joint at its position) and `lower` so the far end meets `target`, bending toward `pole`.
// target and pole are in the parent space of `upper`.
const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
function aim(obj, dir, hint) {   // local -y along dir, local +z as near `hint` as it can be
  _y.copy(dir).multiplyScalar(-1).normalize();
  _z.copy(hint).addScaledVector(_y, -hint.dot(_y));
  if (_z.lengthSq() < 1e-6) _z.set(1, 0, 0).addScaledVector(_y, -_y.x);
  _z.normalize(); _x.crossVectors(_y, _z);
  obj.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
function reach(upper, lower, L1, L2, target, pole, hint) {
  _d.subVectors(target, upper.position);
  const d = clamp(_d.length(), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.005);
  _d.normalize();
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  const ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  _e.copy(_d).multiplyScalar(ca * L1).addScaledVector(_p, Math.sqrt(1 - ca * ca) * L1);   // elbow, from the shoulder
  const elbow = _e.clone(), wrist = _d.clone().multiplyScalar(d);
  aim(upper, elbow, hint);
  const fore = wrist.sub(elbow), inv = _q.copy(upper.quaternion).invert();
  fore.applyQuaternion(inv);
  aim(lower, fore, hint.clone().applyQuaternion(inv));
}

const CURVE = k => k * k * (3 - 2 * k);
const mixV = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function nightThingModel() {
  const K = kit(), M = K.material;
  const root = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(), jaw = new THREE.Group();
  root.add(hips); hips.add(torso);
  torso.add(meshOf(K.torso, M));
  torso.add(head); head.position.set(...HEAD); head.scale.setScalar(1.12);
  head.add(meshOf(K.head, M));
  head.add(jaw); jaw.position.set(0, -0.045, 0.02); jaw.add(meshOf(K.jaw, M));
  const eyeMat = new THREE.MeshBasicMaterial({color: 0xff7a1a, fog: false, toneMapped: false});
  const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(K.eye, eyeMat); e.position.set(s * 0.063, 0.102, 0.125); head.add(e); return e; });
  const limbs = {}, lower = {}, feet = {}, stumps = {};
  for (const [name, s] of [['armL', 1], ['armR', -1]]) {
    const up = new THREE.Group(), lo = new THREE.Group();
    up.position.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]); lo.position.y = -UPPER;
    up.add(meshOf(K.arm[s][0], M), lo); lo.add(meshOf(K.arm[s][1], M)); torso.add(up);
    limbs[name] = up; lower[name] = lo;
  }
  for (const [name, s] of [['legL', 1], ['legR', -1]]) {
    const up = new THREE.Group(), lo = new THREE.Group(), foot = new THREE.Group();
    up.position.set(s * HIP[0], HIP[1], HIP[2]); lo.position.y = -THIGH; foot.position.y = -SHIN;
    up.add(meshOf(K.leg[s][0], M), lo); lo.add(meshOf(K.leg[s][1], M), foot); foot.add(meshOf(K.leg[s][2], M)); hips.add(up);
    limbs[name] = up; lower[name] = lo; feet[name] = foot;
  }
  for (const name of Object.keys(limbs)) {
    const st = meshOf(K.stump[name], M);
    st.position.copy(limbs[name].position);
    (name[0] === 'a' ? torso : hips).add(st); st.visible = false; stumps[name] = st;
  }
  root.userData.limbs = limbs;
  root.userData.stumps = stumps;

  const inv = new THREE.Matrix4(), tgt = new THREE.Vector3(), pole = new THREE.Vector3(), hint = new THREE.Vector3(), nm = new THREE.Matrix3();
  root.userData.pose = (t = 0, o) => {
    const {speed = 0, state = 'idle', attack = 0, fallen = 0, limbs: mask = 15, flinch = 0} = opts(o);
    const has = {armL: !!(mask & ARM_L), armR: !!(mask & ARM_R), legL: !!(mask & LEG_L), legR: !!(mask & LEG_R)};
    const legs = has.legL + has.legR, arms = has.armL + has.armR, pound = state === 'pound';
    for (const n in limbs) { limbs[n].visible = has[n]; stumps[n].visible = !has[n]; }
    // speed is a 0..1 gait; values above 1 are read as m/s (8.2 = a flat run)
    const sp = clamp(speed > 1 ? speed / 8.2 : speed, 0, 1), fl = CURVE(clamp(flinch, 0, 1)), fa = CURVE(clamp(fallen, 0, 1));
    const ph = t * (3.4 + 6.2 * sp), breath = Math.sin(t * 1.9), twitch = Math.pow(Math.max(0, Math.sin(t * 0.83) * Math.sin(t * 2.17)), 8);

    // body carriage
    let hy = 1.2 + 0.022 * breath - 0.14 * sp, hz = -0.05, pitch = 0.3 + 0.025 * breath + 0.42 * sp, roll = Math.sin(t * 0.7) * 0.025, yaw = 0;
    let nod = -0.12 - 0.34 * sp, turn = Math.sin(t * 0.61) * 0.22 + twitch * 0.5, tilt = 0.14 + Math.sin(t * 0.37) * 0.16 + twitch * 0.35, gape = 0.12 + 0.08 * Math.max(0, breath) + twitch * 0.5;
    const hands = {armL: [0.66, 0.42 + 0.02 * breath, 0.66], armR: [-0.7, 0.38 + 0.02 * breath, 0.52]};
    const paws = {legL: [0.27, ANKLE, 0.02], legR: [-0.27, ANKLE, -0.08]};
    if (sp > 0.01) {
      hy += Math.abs(Math.sin(ph)) * 0.09 * sp; roll += Math.sin(ph) * 0.07 * sp; yaw = Math.sin(ph) * 0.12 * sp;
      for (const [n, off] of [['legL', 0], ['legR', Math.PI]]) { paws[n][2] += Math.sin(ph + off) * 0.55 * sp; paws[n][1] += Math.max(0, Math.cos(ph + off)) * 0.34 * sp; }
      for (const [n, off] of [['armL', Math.PI], ['armR', 0]]) { hands[n][2] += Math.sin(ph + off) * 0.6 * sp + 0.2 * sp; hands[n][1] += Math.max(0, Math.cos(ph + off)) * 0.4 * sp; }
    }
    if (legs === 1) { // a lurching hop: gather, spring, land hard
      const n = has.legL ? 'legL' : 'legR', s = has.legL ? 1 : -1;
      const u = (t * (1.5 + 1.3 * sp)) % 1, air = sp > 0.01 ? Math.max(0, Math.sin((u - 0.25) / 0.75 * Math.PI)) * (u > 0.25 ? 1 : 0) : 0;
      const crouch = sp > 0.01 ? (u < 0.25 ? Math.sin(u / 0.25 * Math.PI) : 0) : 0;
      hy = 1.08 - 0.16 * crouch + 0.38 * air * sp + 0.015 * breath; roll = -s * (0.2 + 0.07 * Math.sin(t * 2.3)); pitch += 0.12 + 0.18 * crouch;
      paws[n] = [s * 0.07, ANKLE + 0.32 * air * sp, 0.05 - 0.16 * air];
      for (const [a, side] of [['armL', 1], ['armR', -1]]) hands[a] = [side * (0.7 + 0.12 * air), 0.4 + 0.5 * air * sp, 0.5 + 0.25 * air];
      if (arms === 2) { const prop = has.legL ? 'armR' : 'armL'; hands[prop][1] = 0.34 + 0.2 * air; hands[prop][2] = 0.55; }
    } else if (legs === 0) { // drags itself along by its arms
      hy = 0.6 + 0.025 * breath; hz = -0.15; pitch = arms ? 1.12 : 1.35; roll = Math.sin(ph * 0.5) * 0.14 * sp; yaw = Math.sin(ph * 0.5) * 0.2 * sp;
      nod = -0.95; hy += sp * 0.06 * Math.abs(Math.sin(ph * 0.5));
      for (const [n, side, off] of [['armL', 1, 0], ['armR', -1, Math.PI]]) {
        const c = sp > 0.01 ? Math.sin(ph * 0.5 + off) : 0, lift = sp > 0.01 ? Math.max(0, Math.cos(ph * 0.5 + off)) : 0;
        hands[n] = [side * 0.66, 0.3 + lift * 0.3 * sp, 1.12 + c * 0.55 * sp];
      }
      if (!arms) { hy = 0.5 + 0.1 * Math.max(0, Math.sin(ph)) * sp; nod = -1.2; }
    }
    if (arms === 0 && legs > 0) { pitch += 0.32; nod -= 0.28; gape += 0.3; hz -= 0.06; }
    else if (arms === 1) roll += (has.armL ? 0.1 : -0.1);

    if (pound) { // beats on a door ahead of it
      const beat = (t * 1.45) % 2;
      const blow = (u) => u < 0.68 ? CURVE(u / 0.68) : 1 - clamp((u - 0.68) / 0.14, 0, 1);   // 0 on the door, 1 raised
      const rl = blow(beat % 1), which = beat < 1 ? 'armL' : 'armR';
      pitch = (legs ? 0.2 : 0.8) + 0.2 * (1 - rl) - 0.1 * rl; nod = 0.05; gape = 0.35 + 0.4 * (1 - rl);
      for (const [n, side] of [['armL', 1], ['armR', -1]]) {
        const k = n === which || arms === 1 ? rl : 0.25;
        hands[n] = mixV([side * 0.24, legs ? 1.55 : 0.8, 1.15], [side * 0.62, legs ? 2.65 : 1.5, 0.35], k);
      }
      if (!arms) { const butt = blow((t * 1.2) % 1); pitch = 0.2 + 0.75 * (1 - butt); hz = -0.1 + 0.28 * (1 - butt); gape = 0.9; }
    }

    if (state === 'scream') { // head thrown back, jaw unhinged, fingers splayed wide
      const sh = Math.sin(t * 37) * 0.035;
      pitch = legs ? 0.02 : 0.85; nod = -0.55 + sh * 2; turn = sh * 3; tilt = sh * 2; gape = 1.3;
      for (const [n, side] of [['armL', 1], ['armR', -1]]) hands[n] = [side * (1.45 + sh), legs ? 1.5 : 0.75, 0.15];
    }
    if (attack > 0) { // 0..0.5 rears back, 0.5..0.68 strikes, then draws back
      const a = clamp(attack, 0, 1);
      const wind = a < 0.5 ? CURVE(a / 0.5) : 1 - CURVE(clamp((a - 0.5) / 0.16, 0, 1));
      const hit = a < 0.5 ? 0 : a < 0.68 ? CURVE((a - 0.5) / 0.18) : 1 - CURVE((a - 0.68) / 0.32);
      const low = legs === 0;
      pitch += (low ? -0.55 : -0.5) * wind + (low ? 0.28 : arms ? 0.55 : 0.7) * hit;
      hy += (low ? 0.28 : 0.1) * wind - (low ? 0 : 0.14) * hit;
      hz += -0.2 * wind + (low ? 0.75 : arms ? 0.35 : 0.55) * hit;
      nod += 0.2 * wind - (arms ? 0.2 : 0.45) * hit + wind * 0.15; tilt += 0.45 * wind;
      gape = lerp(gape, 1.25, wind); gape = lerp(gape, arms ? 0.5 : 1.3, hit * (a < 0.6 ? 1 : 0.3));
      for (const [n, side] of [['armL', 1], ['armR', -1]]) {
        hands[n] = mixV(hands[n], [side * 1.05, low ? 1.45 : 2.75, low ? 0.2 : -0.05], wind);
        hands[n] = mixV(hands[n], [side * 0.22, low ? 0.45 : 1.15, low ? 2.1 : 1.7], hit);
      }
    }
    if (fl > 0) { // recoils, arms over its face
      const shake = Math.sin(t * 31) * 0.03 * fl;
      pitch = lerp(pitch, legs ? -0.14 : 0.75, fl); hz -= 0.2 * fl; hy -= (legs ? 0.12 : 0) * fl; yaw += 0.35 * fl;
      nod = lerp(nod, 0.3, fl); turn = lerp(turn, 0.75, fl) + shake * 3; tilt = lerp(tilt, -0.3, fl); gape = lerp(gape, 0.75, fl);
      const fy = legs ? hy + 0.92 : hy + 0.55, fz = legs ? 0.52 : 0.95;
      hands.armL = mixV(hands.armL, [-0.08 + shake, fy + 0.22, fz + 0.1], fl);
      hands.armR = mixV(hands.armR, [-0.3, fy - 0.02 + shake, fz], fl);
    }
    if (fa > 0) { // comes apart into a heap
      hy = lerp(hy, 0.34, fa); pitch = lerp(pitch, 1.52, fa); roll = lerp(roll, 0.35, fa); nod = lerp(nod, -0.35, fa); tilt = lerp(tilt, 0.9, fa); gape = lerp(gape, 0.7, fa);
      hands.armL = mixV(hands.armL, [1.3, 0.12, 0.7], fa); hands.armR = mixV(hands.armR, [-1.1, 0.12, 1.1], fa);
      paws.legL = mixV(paws.legL, [0.75, 0.12, -0.85], fa); paws.legR = mixV(paws.legR, [-0.55, 0.12, -1.0], fa);
    }

    torso.scale.set(1 + 0.15 * fa, 1 - 0.3 * fa, 1 - 0.3 * fa);
    head.position.set(HEAD[0] + 0.2 * fa, HEAD[1], HEAD[2] + 0.12 * fa);
    hips.position.set(0, hy, hz); hips.rotation.set(0, yaw * 0.4, roll);
    torso.rotation.set(pitch, yaw, roll * 0.3);
    head.rotation.set(nod - pitch * 0.55, turn - yaw, tilt, 'YXZ');
    jaw.rotation.x = Math.max(0, gape) * 0.95;
    jaw.scale.y = 1 + Math.max(0, gape - 0.6) * 0.55;   // opens far too wide
    hips.updateMatrix(); torso.updateMatrix();

    const solve = (name, parent, L1, L2, target, px, py, pz) => {
      inv.copy(parent).invert(); nm.setFromMatrix4(inv);
      tgt.set(target[0], target[1], target[2]).applyMatrix4(inv);
      pole.set(px, py, pz).applyMatrix3(nm);
      hint.set(0, 0, 1).applyMatrix3(nm);
      reach(limbs[name], lower[name], L1, L2, tgt, pole, hint);
    };
    const torsoM = new THREE.Matrix4().multiplyMatrices(hips.matrix, torso.matrix);
    for (const [n, s] of [['armL', 1], ['armR', -1]]) if (has[n]) solve(n, torsoM, UPPER, FORE, hands[n], s * 0.9, 0.25 + (legs === 0 ? 0.8 : 0), -0.7);
    for (const [n, s] of [['legL', 1], ['legR', -1]]) if (has[n]) {
      solve(n, hips.matrix, THIGH, SHIN, paws[n], s * 0.45, 0, 1);
      // keep the foot flat: undo the chain above it
      feet[n].quaternion.copy(hips.quaternion).multiply(limbs[n].quaternion).multiply(lower[n].quaternion).invert();
    }
    const flick = 0.82 + 0.18 * Math.sin(t * 13) * Math.sin(t * 7.7);
    const glow = (1 - 0.92 * fa) * (1 - 0.5 * fl) * flick;
    eyeMat.color.setRGB(2.1 * glow, 0.46 * glow, 0.03 * glow);
    const blink = (t * 0.29) % 1 < 0.03 ? 0.15 : 1;
    for (const e of eyes) e.scale.set(1, blink * (1 - 0.6 * fl), 1);
  };
  root.userData.pose(0);
  return root;
}

/** a severed limb on the ground. which: 'armL'|'armR'|'legL'|'legR' or the limb bit 1|2|4|8 */
export function nightThingLimb(which = 'armL') {
  const name = typeof which === 'number' ? {1: 'armL', 2: 'armR', 4: 'legL', 8: 'legR'}[which] || 'armL' : which;
  const K = kit(), M = K.material, s = name.endsWith('L') ? 1 : -1, arm = name.startsWith('arm');
  const root = new THREE.Group(), lay = new THREE.Group(), up = new THREE.Group(), lo = new THREE.Group();
  const len = arm ? UPPER : THIGH;
  const parts = arm ? K.arm[s] : K.leg[s];
  up.add(meshOf(parts[0], M), lo); lo.position.y = -len; lo.add(meshOf(parts[1], M));
  let foot = null;
  if (!arm) { foot = meshOf(parts[2], M); foot.position.y = -SHIN; foot.rotation.x = 0.9; lo.add(foot); }
  const wound = meshOf(K.stump[name], M); wound.rotation.z = name.startsWith('arm') ? -s * 2.05 : Math.PI; wound.scale.setScalar(0.7); up.add(wound);
  up.rotation.y = arm ? Math.PI : s * Math.PI / 2;   // hooked fingers bite into the ground
  lay.add(up); lay.rotation.x = -Math.PI / 2; root.add(lay);
  const rest = arm ? -0.62 * s : 0.7 * s;
  const set = (t, tw) => {
    const j = tw * Math.pow(Math.max(0, Math.sin(t * 5.3 + s) * Math.sin(t * 1.7 + 2 * s) + 0.25), 2);
    const bend = rest + j * Math.sin(t * 17) * 0.4;
    lo.rotation.set(arm ? 0 : bend, 0, arm ? bend : 0);
    up.rotation.z = j * Math.sin(t * 23) * 0.1;
  };
  set(0, 0);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true), c = box.getCenter(V3(0, 0, 0));
  lay.position.set(-c.x, -box.min.y * 0.9, -c.z);
  root.userData.pose = (t = 0, o) => { const {twitch = 0} = opts(o); set(t, clamp(twitch, 0, 1)); };
  return root;
}
