// The chapel: enterable stone nave with a corner bell tower. Origin at the doorway center, front +z, nave to z=-10.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {clamp, lerp, TAU} from '../lib/math.js';
import {Bag, Panes, rgb, V3, opts, villageMaterial} from './hamlet-kit.js';
import {roof} from './hamlet-cottage.js';
import {glassTexture} from './hamlet-glass.js';

const STONE = 0xa49a8a, DRESSED = 0xb8ab94, LIME = 0xd9cfb8, SLATE = 0x687784, OAK = 0x6b4426, DARK = 0x3d2a1b, IRON = 0x2b2a2e;
const WALL_H = 3.9, T = 0.42;
const SMOOTH = V3(1, 0, 0);   // on plaster, an axis means: swept and whole, no chipped patches

// pointed (two-center) arch: height above the springing at du from the middle of an opening w wide
const archY = (du, w, k = 1) => Math.sqrt(Math.max(0, w * w - (Math.abs(du) + w / 2) ** 2)) * k;
// a flat frame: P(u,y,d) with d meters outward from the wall's outer face
const frame = (origin, u, n) => Object.assign((a, y, d = 0) => V3(origin[0] + u[0] * a + n[0] * d, y, origin[2] + u[2] * a + n[2] * d), {u, n});

/**
 * A wall with arched openings: outer stone face, inner face, and dressed reveals. openings: [{u,w,sill,spring,k}]
 */
function wall(bag, F, u0, u1, y0, top, openings, o = {}) {
  const t = o.t ?? T, outer = o.outer ?? STONE, inner = o.inner ?? LIME, ik = o.innerKind ?? 1;
  const cuts = new Set([u0, u1]);
  for (const op of openings) for (let i = 0; i <= 6; i++) cuts.add(op.u - op.w / 2 + op.w * i / 6);
  for (let x = u0; x < u1; x += 1.7) cuts.add(x);
  const xs = [...cuts].sort((a, b) => a - b).filter((v, i, a) => v >= u0 && v <= u1 && (i === 0 || v - a[i - 1] > 0.02));
  const quad2 = (a, b, ya0, yb0, yb1, ya1) => {
    if (ya1 - ya0 < 0.01 && yb1 - yb0 < 0.01) return;
    bag.quad(F(a, ya0), F(b, yb0), F(b, yb1), F(a, ya1), rgb(outer), 4);
    if (o.inside !== false) bag.quad(F(b, yb0, -t), F(a, ya0, -t), F(a, ya1, -t), F(b, yb1, -t), rgb(inner), ik, ik === 1 ? SMOOTH : null);
  };
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1], m = (a + b) / 2;
    const op = openings.find(q => Math.abs(m - q.u) < q.w / 2);
    const ta = typeof top === 'function' ? top(a) : top, tb = typeof top === 'function' ? top(b) : top;
    if (!op) { quad2(a, b, y0, y0, tb, ta); continue; }
    const za = op.spring + archY(a - op.u, op.w, op.k), zb = op.spring + archY(b - op.u, op.w, op.k);
    quad2(a, b, y0, y0, op.sill, op.sill);
    quad2(a, b, za, zb, tb, ta);
    // soffit and sill
    bag.quad(F(a, za), F(b, zb), F(b, zb, -t), F(a, za, -t), rgb(DRESSED, 0.75), 4);
    if (op.sill > y0 + 0.02) bag.quad(F(a, op.sill, 0.06), F(b, op.sill, 0.06), F(b, op.sill, -t), F(a, op.sill, -t), rgb(DRESSED, 0.9), 4);
  }
  for (const op of openings) for (const s of [-1, 1]) { // jambs
    const x = op.u + s * op.w / 2, a = F(x, op.sill), b = F(x, op.sill, -t), c = F(x, op.spring, -t), d = F(x, op.spring);
    if (s < 0) bag.quad(a, b, c, d, rgb(DRESSED, 0.75), 4); else bag.quad(b, a, d, c, rgb(DRESSED, 0.75), 4);
  }
}

/** dressed voussoirs and jamb stones standing proud of an arched opening */
function surround(bag, rnd, F, op, wide = 0.2, d = 0.05, n = 5, plain = false) {
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const du = s * op.w / 2 * (1 - i / n), y = op.spring + archY(du, op.w, op.k); pts.push([du * (1 + wide / op.w * 0.95), y + wide * 0.45 * (0.3 + i / n)]); }
    for (let i = 0; i < n; i++) bag.beam(F(op.u + pts[i][0], pts[i][1], d - 0.04), F(op.u + pts[i + 1][0], pts[i + 1][1], d - 0.04), wide * (0.92 + rnd() * 0.18), 0.15, rgb(DRESSED, 0.8 + rnd() * 0.35), 4, {up: F.n, ch: plain ? 0 : 0.028, caps: !plain});
    const rows = Math.max(1, Math.round((op.spring - op.sill) / (plain ? 0.44 : 0.36))), h = (op.spring - op.sill) / rows;
    for (let i = 0; i < rows; i++) {
      const w = i % 2 ? wide : wide * 1.5;
      bag.box(F(op.u + s * (op.w / 2 + w / 2 - 0.015), op.sill + h * (i + 0.5), d - 0.04), F.n[0] ? [0.14, h - 0.02, w] : [w, h - 0.02, 0.14], rgb(DRESSED, 0.8 + rnd() * 0.35), 4, {ch: plain ? 0 : 0.025});
    }
  }
}

/** a leaded lancet: diamonds of colored glass in the opening, seen from both sides */
function lancet(bag, panes, rnd, F, op, depth) {
  const top = y => y, n = 4, col = [0x3a63b0, 0x3a63b0, 0xf0a93a, 0x3f7a45, 0xb33a2c, 0x6f9bd6];
  // seen from outside after dusk: the candles inside warm every pane
  const amber = rgb(0xffa648), out = c => rgb(c, 1.0).map((v, i) => v * 0.45 + amber[i] * 0.55);
  for (let i = 0; i < n; i++) {
    const a = op.u - op.w / 2 + op.w * i / n, b = a + op.w / n;
    const ya = op.spring + archY(a - op.u, op.w, op.k), yb = op.spring + archY(b - op.u, op.w, op.k);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const la = lerp(op.sill, ya, r / rows), lb = lerp(op.sill, yb, r / rows), ha = lerp(op.sill, ya, (r + 1) / rows), hb = lerp(op.sill, yb, (r + 1) / rows);
      const c = col[rnd() * col.length | 0];
      const pts = [F(a, top(la), -depth), F(b, lb, -depth), F(b, hb, -depth), F(a, ha, -depth)];
      panes.add(pts, rgb(c, 0.16), out(c), 'out'); panes.add(pts.slice().reverse(), rgb(c, 0.16), rgb(c, 0.9));
    }
  }
  const bar = (p, q) => { for (const d of [-depth + 0.015, -depth - 0.015]) bag.beam(F(p[0], p[1], d), F(q[0], q[1], d), 0.025, 0.02, rgb(0x1c1a1c), 0, {ch: 0, up: F.n}); };
  bar([op.u, op.sill], [op.u, op.spring + archY(0, op.w, op.k)]);
  for (let r = 1; r < 4; r++) { const y = lerp(op.sill, op.spring + 0.1, r / 3.4); bar([op.u - op.w / 2, y], [op.u + op.w / 2, y]); }
}

function buttress(bag, rnd, F, u, h = 3.2) {
  const stone = () => rgb(STONE, 0.85 + rnd() * 0.35);
  const block = (y0, y1, d, w) => {
    const rows = Math.max(1, Math.round((y1 - y0) / 0.42)), hh = (y1 - y0) / rows;
    for (let i = 0; i < rows; i++) bag.box(F(u, y0 + hh * (i + 0.5), d / 2 - 0.02), F.n[0] ? [d, hh - 0.012, w] : [w, hh - 0.012, d], stone(), 4, {ch: 0, jit: 0.015, rnd});
  };
  const cap = (y, d, up, w) => {
    const a = F(u - w / 2, y, d), b = F(u + w / 2, y, d), c = F(u + w / 2, y + up, 0), e = F(u - w / 2, y + up, 0), al = F(u - w / 2, y, 0), bl = F(u + w / 2, y, 0);
    const inside = F(u, y + 0.02, d * 0.3);
    bag.face([a, b, c, e], inside, rgb(DRESSED, 0.85), 4); bag.face([a, e, al], inside, rgb(DRESSED, 0.7), 4); bag.face([b, bl, c], inside, rgb(DRESSED, 0.7), 4);
  };
  block(0, h * 0.55, 0.52, 0.52);
  cap(h * 0.55, 0.54, 0.34, 0.54);
  block(h * 0.55, h, 0.32, 0.46);
  cap(h, 0.36, 0.4, 0.5);
}

function quoins(bag, rnd, x, z, sx, sz, y0, y1) {
  const n = Math.round((y1 - y0) / 0.34), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const long = i % 2 ? 0.56 : 0.34, short = i % 2 ? 0.34 : 0.56;
    bag.box([x - sx * (long / 2 - 0.05), y0 + h * (i + 0.5), z - sz * (short / 2 - 0.05)], [long, h - 0.015, short], rgb(DRESSED, 0.76 + rnd() * 0.3), 4, {ch: y0 + h * i < 2.2 ? 0.03 : 0, jit: 0.014, rnd});
  }
}

function pew(bag, rnd, x, z) {
  const oak = () => rgb(OAK, 0.82 + rnd() * 0.3), ax = {axis: [1, 0, 0], ch: 0.016};
  bag.box([x, 0.45, z], [1.62, 0.07, 0.42], oak(), 2, ax);
  bag.box([x, 0.84, z + 0.2], [1.62, 0.24, 0.055], oak(), 2, {...ax, rx: 0.1});
  bag.box([x, 0.6, z + 0.19], [1.62, 0.1, 0.045], oak(), 2, ax);
  bag.box([x, 0.2, z - 0.02], [1.5, 0.07, 0.07], oak(), 2, ax);
  for (const s of [-1, 1]) {
    const px = x + s * 0.81;
    bag.box([px, 0.34, z + 0.01], [0.085, 0.68, 0.5], oak(), 2, {ch: 0.02});
    bag.box([px, 0.86, z + 0.21], [0.085, 0.42, 0.12], oak(), 2, {ch: 0.02, rx: 0.1});
    bag.gem([px, 1.12, z + 0.235], 0.085, oak(), 2);
  }
}

function candle(bag, flames, rnd, x, y, z, h) {
  bag.lathe([x, y, z], [[0.028, 0], [0.026, h], [0.001, h + 0.008]], rgb(0xf0e6cc), 0, {sides: 6});
  bag.tri(V3(x + 0.028, y + h - 0.01, z), V3(x + 0.04, y + h * 0.55, z), V3(x + 0.02, y + h - 0.015, z + 0.022), rgb(0xf0e6cc), 0);
  flames.push([x, y + h + 0.012, z, rnd() * 9]);
}

export function chapelModel({seed = 1} = {}) {
  const rnd = mulberry32((seed * 7919 + 17) >>> 0);
  const root = new THREE.Group(), bag = new Bag(), panes = new Panes(), flames = [];

  const front = frame([0, 0, 0], [1, 0, 0], [0, 0, 1]);
  const back = frame([0, 0, -10], [-1, 0, 0], [0, 0, -1]);
  const right = frame([3.5, 0, -5], [0, 0, -1], [1, 0, 0]);
  const left = frame([-3.5, 0, -5], [0, 0, 1], [-1, 0, 0]);

  /* walls */
  const door = {u: 0, w: 1.6, sill: 0, spring: 1.75, k: 1};
  wall(bag, front, -3.5, 3.5, 0, WALL_H, [door]);
  wall(bag, back, -3.5, 3.5, 0, WALL_H, []);
  const sideWins = [-2.1, 1.7].map(u => ({u, w: 0.78, sill: 1.35, spring: 2.6, k: 1}));
  for (const F of [right, left]) {
    wall(bag, F, -4.58, 4.58, 0, WALL_H, sideWins);
    for (const op of sideWins) { surround(bag, rnd, F, op, 0.17, 0.05, 4, true); lancet(bag, panes, rnd, F, op, 0.2); }
    for (const u of [-4.55, -0.2, 4.55]) buttress(bag, rnd, F, u);
  }
  surround(bag, rnd, front, door, 0.25, 0.09, 6);
  { // an inner arch order, set back in the doorway reveal
    const inner = frame([0, 0, -T], [-1, 0, 0], [0, 0, -1]);
    surround(bag, rnd, inner, door, 0.14, 0.03, 4, true);
  }
  // corners and plinth
  for (const [x, z, sx, sz] of [[3.5, 0, 1, 1], [3.5, -10, 1, -1], [-3.5, -10, -1, -1]]) quoins(bag, rnd, x, z, sx, sz, 0, WALL_H);
  const plinth = (F, a, b) => { for (let u = a; u < b - 0.1;) { const len = Math.min(0.5 + rnd() * 0.4, b - u); bag.box(F(u + len / 2, 0.17, 0.02), F.n[0] ? [0.18, 0.34, len - 0.015] : [len - 0.015, 0.34, 0.18], rgb(DRESSED, 0.6 + rnd() * 0.3), 4, {ch: F === front ? 0.04 : 0, jit: 0.022, rnd}); u += len; } };
  plinth(front, -3.55, -1.05); plinth(front, 1.05, 3.55); plinth(back, -3.55, 3.55); plinth(right, -5.05, 5.05); plinth(left, -5.05, 5.05);
  // the step and the two doors folded back against the front wall
  bag.box([0, 0.02, 0.36], [2.3, 0.06, 0.7], rgb(DRESSED, 0.8), 4, {ch: 0.025, jit: 0.015, rnd});
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (1.14 + i * 0.19), h = 1.75 + archY(0.8 - (i + 0.5) * 0.19, 1.6) - 0.02;
      bag.box([x + s * 0.02, h / 2 + 0.06, 0.115], [0.18, h, 0.07], rgb(OAK, 0.75 + rnd() * 0.3), 2, {ch: 0.015});
    }
    for (const y of [0.5, 1.6]) {
      bag.box([s * 1.42, y, 0.165], [0.72, 0.07, 0.025], rgb(IRON), 0, {ch: 0.008});
      for (let i = 0; i < 4; i++) bag.gem([s * (1.14 + i * 0.19), y, 0.19], 0.024, rgb(0x55504a));
    }
  }

  /* gables with a rose window over the door and a stone cross */
  const PITCH = 1.02, ridgeY = WALL_H + 3.5 * PITCH;
  for (const [F, inZ] of [[front, -T], [back, -T]]) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = -3.5 + 7 * i / n, b = -3.5 + 7 * (i + 1) / n, ta = WALL_H + (3.5 - Math.abs(a)) * PITCH - 0.06, tb = WALL_H + (3.5 - Math.abs(b)) * PITCH - 0.06;
      const mid = a < 0 && b > 0;
      const seg = (p, q, yp, yq) => { bag.quad(F(p, WALL_H), F(q, WALL_H), F(q, yq), F(p, yp), rgb(STONE), 4); bag.quad(F(q, WALL_H, inZ), F(p, WALL_H, inZ), F(p, yp, inZ), F(q, yq, inZ), rgb(LIME), 1, SMOOTH); };
      if (mid) { seg(a, 0, ta, ridgeY - 0.14); seg(0, b, ridgeY - 0.14, tb); } else seg(a, b, ta, tb);
    }
  }
  { // rose window
    const cy = 5.2, r = 0.52, N = 8;
    const at = (a, rr, d) => front(Math.cos(a) * rr, cy + Math.sin(a) * rr, d);
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, b = (i + 1) / N * TAU, c = [0xb33a2c, 0x3a63b0, 0xf0a93a, 0x3a63b0][i % 4];
      panes.add([at(0, 0, 0.02), at(a, r, 0.02), at(b, r, 0.02)], rgb(c, 0.15), rgb(c, 1.3));
      bag.beam(at(a, r + 0.08, 0.02), at(b, r + 0.08, 0.02), 0.19, 0.18, rgb(DRESSED, 0.75 + rnd() * 0.35), 4, {up: [0, 0, 1], ch: 0.03, caps: true});
      if (i % 2 === 0) bag.beam(at(a, 0.1, 0.04), at(a, r, 0.04), 0.035, 0.04, rgb(DRESSED), 4, {up: [0, 0, 1], ch: 0});
      bag.beam(at(a, 0.17, 0.045), at(b, 0.17, 0.045), 0.035, 0.04, rgb(DRESSED), 4, {up: [0, 0, 1], ch: 0});
    }
  }
  for (const [z, s] of [[-0.14, 1], [-9.86, -1]]) { // copings and apex cross
    for (const sx of [-1, 1]) {
      const pts = [0, 0.5, 1].map(k => V3(sx * 3.72 * (1 - k), lerp(WALL_H - 0.12, ridgeY + 0.3, k) - 0.1 * Math.sin(Math.PI * k), z + s * 0.17));
      for (let i = 0; i < 2; i++) bag.beam(pts[i], pts[i + 1], 0.22, 0.4, rgb(DRESSED, 0.7 + i * 0.1), 4, {up: [0, 0, 1], ch: 0.04, caps: true});
    }
    const y = ridgeY + 0.3, cz = z + s * 0.17;
    bag.box([0, y + 0.3, cz], [0.13, 0.6, 0.13], rgb(DRESSED), 4, {ch: 0.025});
    bag.box([0, y + 0.4, cz], [0.42, 0.12, 0.12], rgb(DRESSED), 4, {ch: 0.025});
  }

  /* roof: ridge along z, its underside is the ceiling */
  {
    const r = new Bag();
    roof(r, rnd, {halfX: 4.86, halfZ: 3.5, wallY: WALL_H, type: 'slate', color: SLATE, over: 0.42, endOver: 0.0, pitch: PITCH, sag: 0.14});
    bag.add(r, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0.1, -5));
  }
  for (const z of [-3.3, -6.4, -9.2]) { // arch-braced trusses, kept high so the great window reads from the door
    const oak = () => rgb(DARK, 0.9 + rnd() * 0.3);
    bag.beam([-1.75, 5.35, z], [1.75, 5.35, z], 0.18, 0.17, oak(), 2, {bow: [0, 0.07, 0]});
    bag.beam([0, 5.4, z], [0, ridgeY - 0.2, z], 0.14, 0.14, oak(), 2);
    for (const s of [-1, 1]) {
      bag.beam([s * 3.2, 3.95, z], [0, ridgeY - 0.22, z], 0.16, 0.14, oak(), 2);
      bag.beam([s * 3.08, 2.95, z], [s * 2.35, 4.35, z], 0.13, 0.12, oak(), 2, {bow: [-s * 0.1, 0.04, 0]});
      bag.beam([s * 2.35, 4.35, z], [s * 1.2, 5.3, z], 0.12, 0.11, oak(), 2, {bow: [-s * 0.04, 0.14, 0]});
    }
  }

  /* the bell tower over the front left corner */
  const tx = -2.42, tz = -1.06, th = 1.24, H = 4.2;   // H: how far the tower stands above its first belfry height
  const tf = [frame([tx, 0, tz + th], [1, 0, 0], [0, 0, 1]), frame([tx + th, 0, tz], [0, 0, -1], [1, 0, 0]), frame([tx, 0, tz - th], [-1, 0, 0], [0, 0, -1]), frame([tx - th, 0, tz], [0, 0, 1], [-1, 0, 0])];
  quoins(bag, rnd, tx - th, tz + th, -1, 1, 0, 6.85 + H);
  quoins(bag, rnd, tx + th, tz + th, 1, 1, WALL_H, 6.85 + H);
  quoins(bag, rnd, tx - th, tz - th, -1, -1, WALL_H, 6.85 + H);
  quoins(bag, rnd, tx + th, tz - th, 1, -1, WALL_H, 6.85 + H);
  buttress(bag, rnd, front, tx - th + 0.28, 3.4);
  tf.forEach((F, i) => {
    const slits = [{u: 0, w: 0.34, sill: 8.3, spring: 9.15, k: 1}];
    wall(bag, F, -th, th, WALL_H - 0.3, 6.85 + H, i === 0 ? [{u: 0, w: 0.34, sill: 5.0, spring: 5.65, k: 1}, ...slits] : i === 1 || i === 3 ? slits : [], {inside: false, t: 0.2});
    for (const op of i === 2 ? [] : slits) { surround(bag, rnd, F, op, 0.11, 0.04, 3, true); panes.add([F(-0.17, 8.3, -0.1), F(0.17, 8.3, -0.1), F(0.17, 9.15, -0.1), F(0, 9.45, -0.1), F(-0.17, 9.15, -0.1)], 0x0c0d12, 0x2a1a0c); }
    bag.beam(F(-th - 0.06, 7.0, 0.02), F(th + 0.06, 7.0, 0.02), 0.16, 0.18, rgb(DRESSED, 0.8), 4, {up: F.n, ch: 0.04, caps: true});
    // the belfry: an arched opening on every side
    const op = {u: 0, w: 1.3, sill: 7.2 + H, spring: 8.02 + H, k: 0.85};
    wall(bag, F, -th + 0.08, th - 0.08, 6.95 + H, 9.15 + H, [op], {t: 0.26, inner: STONE, innerKind: 4});
    surround(bag, rnd, F, op, 0.14, 0.04, 3, true);
    for (const y of [6.9 + H, 9.18 + H]) bag.beam(F(-th - 0.1, y, 0.02), F(th + 0.1, y, 0.02), 0.2, 0.24, rgb(DRESSED, 0.75 + rnd() * 0.2), 4, {up: F.n, ch: 0.05, caps: true});
    for (let k = -1; k <= 1; k++) bag.beam(F(k * 0.3, 7.22 + H, -0.12), F(k * 0.3, 7.62 + H, -0.12), 0.08, 0.08, rgb(DARK), 2, {up: F.n, ch: 0});
    bag.beam(F(-0.66, 7.62 + H, -0.12), F(0.66, 7.62 + H, -0.12), 0.09, 0.11, rgb(DARK, 1.2), 2, {up: F.n});
  });
  panes.add([tf[0](-0.17, 5.0, -0.1), tf[0](0.17, 5.0, -0.1), tf[0](0.17, 5.65, -0.1), tf[0](0, 5.95, -0.1), tf[0](-0.17, 5.65, -0.1)], 0x0c0d12, 0x2a1a0c);
  bag.quad(V3(tx - th, 6.95 + H, tz + th), V3(tx + th, 6.95 + H, tz + th), V3(tx + th, 6.95 + H, tz - th), V3(tx - th, 6.95 + H, tz - th), rgb(DARK), 2);
  { // the spire: eight crooked sides of slate
    const base = 9.26 + H, tip = V3(tx - 0.13, 13.9 + H, tz + 0.06), n = 8;
    const ring = (k) => {
      const y = lerp(base, tip.y, k), r = lerp(1.62, 0, Math.pow(k, 0.82)) + (k === 0 ? 0.1 : 0);
      return Array.from({length: n}, (_, i) => { const a = i / n * TAU + Math.PI / 8, sq = i % 1 === 0 ? 1 : 1; return V3(lerp(tx, tip.x, k * k) + Math.sin(a) * r * sq, y, lerp(tz, tip.z, k * k) + Math.cos(a) * r * sq); });
    };
    const ks = [0, 0.09, 0.3, 0.55, 0.8, 0.985], rings = ks.map(ring);
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      bag.quad(rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i], rgb(SLATE, 0.82 + rnd() * 0.36), 5);
    }
    bag.face(rings[0], V3(tx, base + 1, tz), rgb(DARK), 2);
    for (let i = 0; i < n; i += 1) bag.beam(rings[0][i], rings[1][i], 0.07, 0.07, rgb(SLATE, 0.55), 5, {ch: 0});
    const top = tip.clone();
    bag.beam(top.clone().add(V3(0, -0.15, 0)), top.clone().add(V3(0, 0.75, 0)), 0.035, 0.035, rgb(IRON), 0, {ch: 0});
    bag.blob(top.clone().add(V3(0, 0.08, 0)), [0.11, 0.13, 0.11], rgb(0xc99a3a), 0, {detail: 1, smooth: true});
    const y = top.y + 0.55; // weathercock
    const P = (a, b) => V3(top.x + a, y + b, top.z);
    for (const tri of [[[-0.2, 0.05], [0.12, 0.02], [0.02, 0.2]], [[0.06, 0.1], [0.22, 0.26], [0.26, 0.1]], [[-0.2, 0.05], [-0.42, 0.3], [-0.12, 0.14]], [[-0.2, 0.05], [-0.44, 0.1], [-0.16, 0.1]]]) bag.leaf(P(...tri[0]), P(...tri[1]), P(...tri[2]), rgb(0xc99a3a));
  }

  /* inside: flagstones, pews, altar, candles */
  for (let j = 0; j < 9; j++) {
    const z = -T - (10 - 2 * T) * (j + 0.5) / 9;
    let x = -3.1;
    while (x < 3.05) { const w = Math.min(0.62 + rnd() * 0.55, 3.1 - x); bag.box([x + w / 2, 0.0, z], [w - 0.035, 0.05, (10 - 2 * T) / 9 - 0.035], rgb(STONE, 0.55 + rnd() * 0.45), 4, {ch: 0, jit: 0.01, rnd}); x += w; }
  }
  bag.quad(V3(-3.15, 0.008, -T + 0.3), V3(3.15, 0.008, -T + 0.3), V3(3.15, 0.008, -9.6), V3(-3.15, 0.008, -9.6), rgb(0x2e271f), 4);
  bag.quad(V3(-0.55, 0.034, -0.3), V3(0.55, 0.034, -0.3), V3(0.55, 0.034, -7.95), V3(-0.55, 0.034, -7.95), rgb(0x7a2028), 8);
  for (const s of [-1, 1]) bag.quad(V3(s * 0.55 - 0.05, 0.036, -0.3), V3(s * 0.55 + 0.05, 0.036, -0.3), V3(s * 0.55 + 0.05, 0.036, -7.95), V3(s * 0.55 - 0.05, 0.036, -7.95), rgb(0xc99a3a), 8);
  const pews = [];
  for (const z of [-3.7, -5.5]) for (const x of [-1.75, 1.75]) { pew(bag, rnd, x, z); pews.push({x, z: z + 0.05, hw: 0.87, hd: 0.28}); }
  // altar: stone table with a linen cloth, top at y=1
  bag.box([0, 0.09, -8.5], [1.86, 0.18, 0.9], rgb(DRESSED, 0.65), 4, {ch: 0.04});
  for (const s of [-1, 1]) bag.box([s * 0.62, 0.55, -8.5], [0.34, 0.74, 0.62], rgb(DRESSED, 0.8), 4, {ch: 0.05});
  bag.box([0, 0.55, -8.7], [0.95, 0.74, 0.16], rgb(DRESSED, 0.55), 4, {ch: 0.02});
  bag.box([0, 0.955, -8.5], [1.86, 0.09, 0.82], rgb(DRESSED), 4, {ch: 0.025});
  { // runner over the front edge, with a woven sun
    const z = -8.085;
    bag.quad(V3(-0.4, 0.34, z + 0.012), V3(0.4, 0.34, z + 0.012), V3(0.4, 1.0, z), V3(-0.4, 1.0, z), rgb(0xe8dfca), 8);
    bag.quad(V3(-0.4, 1.002, z), V3(0.4, 1.002, z), V3(0.4, 1.002, -8.9), V3(-0.4, 1.002, -8.9), rgb(0xe8dfca), 8);
    bag.quad(V3(-0.4, 0.34, z + 0.016), V3(0.4, 0.34, z + 0.016), V3(0.4, 0.41, z + 0.016), V3(-0.4, 0.41, z + 0.016), rgb(0x7a2028), 8);
    for (let i = 0; i < 9; i++) bag.tri(V3(-0.4 + i * 0.089, 0.34, z + 0.014), V3(-0.356 + i * 0.089, 0.27, z + 0.02), V3(-0.311 + i * 0.089, 0.34, z + 0.014), rgb(0xc99a3a), 8);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = (aa, r) => V3(Math.cos(aa) * r, 0.68 + Math.sin(aa) * r, z + 0.018); bag.tri(p(a - 0.13, 0.09), p(a, i % 2 ? 0.15 : 0.19), p(a + 0.13, 0.09), rgb(0xc99a3a), 8); bag.tri(V3(0, 0.68, z + 0.018), p(a - 0.27, 0.085), p(a + 0.27, 0.085), rgb(0xd8ac4a), 8); }
  }
  for (const [x, z, h] of [[-0.78, -8.6, 0.3], [-0.6, -8.42, 0.17], [0.62, -8.6, 0.24], [0.8, -8.45, 0.34]]) {
    bag.lathe([x, 1.0, z], [[0.075, 0], [0.028, 0.035], [0.05, 0.06]], rgb(0xc99a3a), 0, {sides: 7});
    candle(bag, flames, rnd, x, 1.05, z, h);
  }
  for (const s of [-1, 1]) { // standing candelabra
    const x = s * 2.25, z = -8.7;
    bag.lathe([x, 0, z], [[0.24, 0], [0.06, 0.09], [0.035, 0.2], [0.03, 0.7], [0.055, 0.76], [0.028, 0.82], [0.028, 1.3]], rgb(IRON), 0, {sides: 7});
    bag.tube([[x - 0.26, 1.38, z], [x - 0.2, 1.23, z], [x, 1.18, z], [x + 0.2, 1.23, z], [x + 0.26, 1.38, z]], 0.018, rgb(IRON), 0, {sides: 4});
    for (const [dx, y] of [[-0.26, 1.38], [0, 1.3], [0.26, 1.38]]) { bag.lathe([x + dx, y, z], [[0.015, 0], [0.055, 0.03]], rgb(IRON), 0, {sides: 6}); candle(bag, flames, rnd, x + dx, y + 0.025, z, 0.16 + rnd() * 0.08); }
  }
  // wall sconces by the side windows
  for (const s of [-1, 1]) for (const z of [-4.95, -7.6]) {
    bag.beam([s * 3.08, 1.72, z], [s * 2.9, 1.82, z], 0.03, 0.03, rgb(IRON), 0, {ch: 0});
    bag.lathe([s * 2.9, 1.8, z], [[0.015, 0], [0.06, 0.035]], rgb(IRON), 0, {sides: 6});
    candle(bag, flames, rnd, s * 2.9, 1.83, z, 0.2);
  }

  /* the great window in the north wall, above the altar */
  const gw = 2.32, gy = 1.55, gs = 3.3, apex = gy + gw * 148 / 112;
  const north = frame([0, 0, -10 + T], [1, 0, 0], [0, 0, 1]);
  const gTop = du => Math.min(apex, gs + archY(du, gw, (apex - gs) / (gw * 0.866)));
  const glassGeo = new THREE.BufferGeometry();
  {
    const pos = [], uv = [], N = 16;
    const push = (u, y) => { const p = north(u, y, 0.03); pos.push(p.x, p.y, p.z); uv.push(u / gw + 0.5, (y - gy) / (apex - gy)); };
    for (let i = 0; i < N; i++) { const a = -gw / 2 + gw * i / N, b = a + gw / N; push(a, gy); push(b, gy); push(b, gTop(b)); push(a, gy); push(b, gTop(b)); push(a, gTop(a)); }
    glassGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    glassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    glassGeo.computeBoundingSphere();
  }
  surround(bag, rnd, north, {u: 0, w: gw, sill: gy, spring: gs, k: (apex - gs) / (gw * 0.866)}, 0.18, 0.1, 6);
  bag.box([0, gy - 0.08, -10 + T + 0.1], [gw + 0.5, 0.14, 0.24], rgb(DRESSED, 0.85), 4, {ch: 0.035});
  { // outside of the window: plain leaded lights
    const out = frame([0, 0, -10], [-1, 0, 0], [0, 0, -1]);
    const op = {u: 0, w: 1.7, sill: 1.9, spring: 3.4, k: 1};
    surround(bag, rnd, out, op, 0.18, 0.06, 4, true);
    lancet(bag, panes, rnd, out, op, -0.012);
  }

  bag.shade((x, y, z, nx, ny) => {
    let k = 1;
    if (y < 0.7 && Math.abs(ny) < 0.5) k *= 0.7 + 0.43 * y;
    if (y > WALL_H - 0.6 && y < WALL_H && Math.abs(ny) < 0.5) k *= 1 - 0.3 * (y - WALL_H + 0.6) / 0.6;
    return k;
  });
  const body = bag.mesh3(villageMaterial({unique: true})); body.name = 'body';
  root.userData.lift = body.material.userData.lift;
  const glow = panes.mesh(); glow.name = 'panes';
  const glassMat = new THREE.MeshBasicMaterial({map: glassTexture()});
  const glass = new THREE.Mesh(glassGeo, glassMat); glass.name = 'stained-glass';

  /* candle flames: one instanced teardrop */
  const fg = new THREE.OctahedronGeometry(1, 0).scale(0.02, 0.05, 0.02);
  { const p = fg.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(p.getY(i) > 0.01 ? [3.2, 1.3, 0.25] : [3.4, 2.6, 1.0], i * 3); fg.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const flame = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({vertexColors: true}), flames.length);
  flame.name = 'flames';

  /* the bell, hung on its yoke, and the rope */
  const bell = new THREE.Group(); bell.position.set(tx, 8.55 + H, tz);
  const bb = new Bag();
  bb.lathe([0, 0, 0], [[0.56, -0.86], [0.49, -0.76], [0.4, -0.56], [0.36, -0.32], [0.33, -0.19], [0.2, -0.09], [0.001, -0.06]], rgb(0x8a6428), 0, {sides: 14});
  bb.lathe([0, 0, 0], [[0.001, -0.4], [0.3, -0.6], [0.5, -0.855], [0.56, -0.86]], rgb(0x2c200f), 0, {sides: 14});
  bb.lathe([0, 0, 0], [[0.525, -0.8], [0.545, -0.76], [0.48, -0.73]], rgb(0xd8ac52), 0, {sides: 14});
  bb.beam([-1.0, 0.0, 0], [1.0, 0.0, 0], 0.17, 0.2, rgb(DARK, 1.3), 2, {caps: true});
  bb.blob([0, -0.84, 0], [0.09, 0.09, 0.09], rgb(IRON), 0, {detail: 1, smooth: true});
  bb.beam([0, -0.35, 0], [0, -0.82, 0], 0.04, 0.04, rgb(IRON), 0, {ch: 0});
  bell.add(bb.mesh3());
  const rb = new Bag();
  const RX = -2.2, RZ = -1.6;
  rb.tube([[RX, 1.14, RZ], [RX, 3.0, RZ], [RX, 5.6, RZ], [tx + 0.2, 7.9 + H, tz - 0.3]], 0.019, rgb(0xb89a68), 8, {sides: 5});
  rb.lathe([RX, 1.14, RZ], [[0.012, -0.05], [0.04, 0.02], [0.05, 0.14], [0.048, 0.36], [0.022, 0.44]], rgb(0xa8333a), 8, {sides: 7, color: i => rgb(i === 2 ? 0xe8dfca : 0xa8333a)});
  const rope = rb.mesh3(); rope.name = 'rope';
  root.add(body, glow, glass, flame, bell, rope);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(1, 1, 1), p = V3(0, 0, 0);
  root.userData.walls = [
    {x: -3.29, z: -5, hw: 0.23, hd: 5}, {x: 3.29, z: -5, hw: 0.23, hd: 5}, {x: 0, z: -9.79, hw: 3.5, hd: 0.23},
    {x: -2.15, z: -0.21, hw: 1.35, hd: 0.21}, {x: 2.15, z: -0.21, hw: 1.35, hd: 0.21},
    {x: 0, z: -8.5, hw: 0.95, hd: 0.46}, ...pews,
    ...[-1, 1].flatMap(sx => [-9.55, -4.8, -0.45].map(z => ({x: sx * 3.73, z, hw: 0.26, hd: 0.26}))),
    ...[-1, 1].map(sx => ({x: sx * 2.25, z: -8.7, hw: 0.28, hd: 0.2})),
  ];
  root.userData.rope = [RX, 1.1, RZ];
  root.userData.pose = (t = 0, o) => {
    const {lit = 1, ring = 0, dusk = 0} = opts(o);
    const l = clamp(lit, 0, 1);
    panes.set('lit', l);
    panes.set('out', l * (0.22 + 0.62 * clamp(dusk, 0, 1)));
    glassMat.color.setScalar(0.42 + 0.78 * l);
    flames.forEach(([x, y, z, ph], i) => {
      const f = l * (0.85 + 0.15 * Math.sin(t * 11 + ph) * Math.sin(t * 6.3 + ph * 2));
      p.set(x + Math.sin(t * 3 + ph) * 0.004, y + 0.045 * f, z);
      q.setFromAxisAngle(V3(0, 0, 1), Math.sin(t * 4.7 + ph) * 0.09);
      m4.compose(p, q, s.set(f, f * (0.9 + 0.2 * Math.sin(t * 8 + ph * 3)), f));
      flame.setMatrixAt(i, m4);
    });
    flame.instanceMatrix.needsUpdate = true;
    const swing = Math.sin(t * 5.2) * clamp(ring, 0, 1);
    bell.rotation.x = swing * 0.75;
    rope.position.y = swing * 0.22;
  };
  root.userData.pose(0);
  flame.computeBoundingSphere();
  return root;
}
