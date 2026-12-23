// Hamlet street furniture and dressings: lamp post, well house, the way-home gate, dry-stone walls, hay cart, barrels,
// bread table, washing line, scarecrow, signpost and the obsidian sword. Base at y=0, front +z, meters.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {clamp, lerp, TAU} from '../lib/math.js';
import {Bag, Panes, villageMaterial, rgb, V3, opts} from './hamlet-kit.js';
import {roof, barrel} from './hamlet-cottage.js';

const STONE = 0x8d8476, DRESSED = 0xb0a48c, OAK = 0x6e4a2c, DARK = 0x46301f, IRON = 0x2a2a30, STRAW = 0xc9a24c;
const pick = (rnd, a) => a[rnd() * a.length | 0];
const rng = seed => mulberry32((seed * 2246822519 + 12345) >>> 0);
function still(bag, ...extra) {
  const g = new THREE.Group();
  g.add(bag.mesh3(), ...extra);
  g.userData.pose = () => {};
  return g;
}

/* ---------- street lamp ---------- */
const LAMP_HEAD = 2.55;
export function lampPostModel() {
  const rnd = rng(7), b = new Bag();
  const iron = rgb(IRON);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box([Math.sin(a) * 0.16, 0.06, Math.cos(a) * 0.16], [0.2, 0.14, 0.16], rgb(STONE, 0.7 + rnd() * 0.45), 4, {ch: 0.035, ry: a, jit: 0.02, rnd}); }
  b.lathe([0, 0.08, 0], [[0.13, 0], [0.12, 0.06], [0.07, 0.14], [0.085, 0.2], [0.05, 0.28], [0.042, 0.5], [0.032, 2.0], [0.052, 2.05], [0.03, 2.1], [0.028, 2.3]], iron, 0, {sides: 8, flat: true});
  for (const s of [-1, 1]) { // scrolled brackets
    const pts = [[s * 0.03, 1.82, 0], [s * 0.19, 1.98, 0], [s * 0.3, 2.14, 0], [s * 0.31, 2.27, 0], [s * 0.24, 2.3, 0], [s * 0.2, 2.24, 0], [s * 0.23, 2.19, 0]];
    b.tube(pts, [0.016, 0.016, 0.015, 0.014, 0.012, 0.01, 0.008], iron, 0, {sides: 4});
  }
  b.beam([-0.32, 2.14, 0], [0.32, 2.14, 0], 0.025, 0.02, iron, 0, {ch: 0, caps: true});
  b.lathe([0, 2.28, 0], [[0.02, 0], [0.1, 0.035], [0.14, 0.06], [0.13, 0.085]], iron, 0, {sides: 4, flat: true, phase: Math.PI / 4});
  const lo = 2.36, hi = 2.73;
  const ring = (y, r) => [[-r, r], [r, r], [r, -r], [-r, -r]].map(([x, z]) => V3(x, y, z));
  const A = ring(lo, 0.1), B = ring(hi, 0.15);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.beam(A[i], B[i], 0.022, 0.022, iron, 0, {ch: 0});
    b.beam(A[i], A[j], 0.025, 0.025, iron, 0, {ch: 0});
    b.beam(B[i], B[j], 0.03, 0.03, iron, 0, {ch: 0});
    b.beam(A[i].clone().lerp(A[j], 0.5), B[i].clone().lerp(B[j], 0.5), 0.01, 0.01, iron, 0, {ch: 0});
  }
  b.lathe([0, hi, 0], [[0.25, -0.005], [0.22, 0.03], [0.1, 0.1], [0.05, 0.15], [0.055, 0.17]], iron, 0, {sides: 4, flat: true, phase: Math.PI / 4});
  b.lathe([0, hi, 0], [[0.001, 0.01], [0.25, -0.005]], rgb(IRON, 0.6), 0, {sides: 4, flat: true, phase: Math.PI / 4});
  b.lathe([0, hi + 0.17, 0], [[0.02, 0], [0.04, 0.035], [0.012, 0.07], [0.001, 0.13]], iron, 0, {sides: 6, flat: true});
  b.lathe([0, lo - 0.01, 0], [[0.045, 0], [0.03, 0.07], [0.012, 0.08]], rgb(0xb08a3a), 0, {sides: 6});

  const g = still(b);
  // glass and flame
  const pp = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const v of [A[i], A[j], B[j], A[i], B[j], B[i]]) pp.push(v.x * 0.94, v.y, v.z * 0.94); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.computeBoundingSphere();
  const glassMat = new THREE.MeshBasicMaterial({color: 0x223040, transparent: true, opacity: 0.3, depthWrite: false});
  const glass = new THREE.Mesh(pg, glassMat); glass.name = 'glass';
  const fg = new THREE.LatheGeometry([[0.001, 0], [0.04, 0.035], [0.035, 0.08], [0.015, 0.13], [0.001, 0.19]].map(p => new THREE.Vector2(...p)), 8);
  { const P = fg.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = P.getY(i) / 0.19; c.set([1.0, 0.72 - 0.5 * k, 0.22 - 0.2 * k], i * 3); } fg.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const flameMat = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const flame = new THREE.Mesh(fg, flameMat); flame.name = 'flame'; flame.position.y = lo + 0.07;
  g.add(glass, flame);
  g.userData.head = [0, LAMP_HEAD, 0];
  g.userData.pose = (t = 0, o) => {
    const {lit = 0} = opts(o), l = clamp(lit, 0, 1);
    const f = 0.88 + 0.08 * Math.sin(t * 13.1) * Math.sin(t * 5.7) + 0.04 * Math.sin(t * 29);
    flame.visible = l > 0.01;
    flame.scale.set(l * (0.9 + 0.2 * f), l * f * 1.15, l * (0.9 + 0.2 * f));
    flame.rotation.z = Math.sin(t * 7.3) * 0.07;
    glassMat.color.setRGB(lerp(0.016, 1.5, l * f), lerp(0.03, 0.62, l * f), lerp(0.05, 0.12, l * f));
    glassMat.opacity = lerp(0.3, 0.5, l);
  };
  g.userData.pose(0);
  return g;
}

/* ---------- well ---------- */
export function wellHouseModel({seed = 1} = {}) {
  const rnd = rng(seed + 11), b = new Bag();
  for (let row = 0; row < 3; row++) {
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = (i + row * 0.5) / n * TAU;
      b.box([Math.sin(a) * 0.78, 0.13 + row * 0.24, Math.cos(a) * 0.78], [0.37, 0.235, 0.24], rgb(STONE, 0.72 + rnd() * 0.5), 4, {ch: 0.05, ry: a, jit: 0.022, rnd});
    }
  }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box([Math.sin(a) * 0.8, 0.8, Math.cos(a) * 0.8], [0.51, 0.09, 0.34], rgb(DRESSED, 0.75 + rnd() * 0.35), 4, {ch: 0.03, ry: a, jit: 0.012, rnd}); }
  b.lathe([0, 0, 0], [[0.001, 0.42], [0.68, 0.42]].reverse(), rgb(0x10202c), 0, {sides: 16});
  b.lathe([0, 0, 0], [[0.67, 0.84], [0.67, 0.4]], rgb(STONE, 0.35), 4, {sides: 16});
  b.box([0, 0.03, 0], [2.3, 0.06, 2.3], rgb(STONE, 0.6), 4, {ch: 0.02, ry: 0.78});
  for (const s of [-1, 1]) {
    b.beam([s * 0.82, 0.3, 0], [s * 0.79, 2.25, 0], 0.15, 0.15, rgb(OAK, 0.8 + rnd() * 0.3), 2, {ch: 0.03});
    for (const z of [-1, 1]) b.beam([s * 0.8, 1.75, z * 0.04], [s * 0.8, 2.22, z * 0.45], 0.08, 0.08, rgb(DARK, 1.2), 2);
    b.beam([s * 0.8, 2.2, -0.62], [s * 0.8, 2.2, 0.62], 0.11, 0.11, rgb(DARK, 1.2), 2, {caps: true});
    b.beam([s * 0.8, 2.22, 0], [s * 0.8, 2.72, 0], 0.09, 0.09, rgb(DARK, 1.2), 2);
  }
  b.beam([-0.95, 1.62, 0], [0.95, 1.62, 0], 0.13, 0.13, rgb(OAK, 1.1), 2, {ch: 0.04, caps: true});
  const coil = [];
  for (let i = 0; i <= 56; i++) { const a = i / 8 * TAU; coil.push([-0.18 + i * 0.0065, 1.62 + Math.cos(a) * 0.082, Math.sin(a) * 0.082]); }
  b.tube(coil, 0.016, rgb(0xb89a68), 8, {sides: 3});
  b.tube([[0.96, 1.62, 0], [1.05, 1.62, 0], [1.05, 1.36, 0.06], [1.18, 1.36, 0.06]], 0.022, rgb(IRON), 0, {sides: 5});
  b.tube([[0.1, 1.55, 0.08], [0.1, 1.2, 0.08]], 0.014, rgb(0xb89a68), 8, {sides: 4});
  b.lathe([0.1, 0.85, 0.08], [[0.001, 0.02], [0.13, 0], [0.165, 0.26], [0.145, 0.26], [0.12, 0.05]], rgb(OAK), 2, {sides: 10, flat: true});
  for (const y of [0.9, 1.06]) b.lathe([0.1, y, 0.08], [[0.142 + (y - 0.9) * 0.14, 0], [0.155 + (y - 0.9) * 0.14, 0.03]], rgb(IRON), 0, {sides: 10, flat: true});
  const h = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI; h.push([0.1 + Math.sin(a) * 0.15, 1.1 + Math.cos(a) * 0.11, 0.08]); }
  b.tube(h, 0.012, rgb(IRON), 0, {sides: 4});
  roof(b, rnd, {halfX: 0.82, halfZ: 0.62, wallY: 2.3, type: 'slate', color: 0x8a5436, over: 0.34, endOver: 0.28, pitch: 0.95, sag: 0.06});
  for (const e of [-1, 1]) {
    const x = e * 0.86, p = [V3(x, 2.28, -0.62), V3(x, 2.28, 0.62), V3(x, 2.88, 0)];
    b.tri(e > 0 ? p[1] : p[0], e > 0 ? p[0] : p[1], p[2], rgb(OAK, 0.8), 2);
  }
  const g = still(b);
  g.userData.radius = 1.0;
  return g;
}

/* ---------- the way home: a plank door in a stone arch ---------- */
export function gateModel({seed = 3} = {}) {
  const rnd = rng(seed + 29), b = new Bag(), panes = new Panes();
  const W = 1.16, SPRING = 1.72, R = W / 2;
  const stone = (f = 1) => rgb(DRESSED, f * (0.72 + rnd() * 0.42));
  for (const s of [-1, 1]) {
    let y = 0, i = 0;
    while (y < SPRING - 0.05) {
      const h = Math.min(0.26 + rnd() * 0.14, SPRING - y), w = i % 2 ? 0.34 : 0.5;
      b.box([s * (R + w / 2), y + h / 2, 0], [w, h - 0.012, 0.52], stone(), 4, {ch: 0.04, jit: 0.015, rnd});
      y += h; i++;
    }
    // buttressing shoulders
    b.box([s * (R + 0.66), 0.28, 0], [0.34, 0.56, 0.62], stone(0.85), 4, {ch: 0.07, jit: 0.035, rnd});
    b.box([s * (R + 0.6), 0.76, 0], [0.28, 0.4, 0.5], stone(0.9), 4, {ch: 0.07, jit: 0.035, rnd});
  }
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * Math.PI, key = i === 4, rr = R + 0.21 + (key ? 0.05 : 0);
    b.box([Math.cos(a) * rr, SPRING + Math.sin(a) * rr, 0], [0.43 + (key ? 0.08 : 0), (R + 0.3) * Math.PI / N - 0.01, key ? 0.6 : 0.54], stone(key ? 1.15 : 1), 4, {ch: 0.04, rz: a, jit: 0.012, rnd});
  }
  // stepped cap, moss tufts and a little iron lantern hook
  for (let i = 0; i < 5; i++) b.box([(i - 2) * 0.42, SPRING + R + 0.5 - Math.abs(i - 2) * 0.17, 0], [0.45, 0.13, 0.64], stone(0.8), 4, {ch: 0.04, rz: (2 - i) * 0.19, jit: 0.02, rnd});
  for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI, rr = R + 0.45 + rnd() * 0.1; b.blob([Math.cos(a) * rr, SPRING + Math.sin(a) * rr, (rnd() - 0.5) * 0.5], [0.1, 0.05, 0.09], rgb(pick(rnd, [0x3f6b2a, 0x2f5524, 0x557f31])), 0, {jit: 0.5, rnd, ry: rnd() * 6}); }
  b.box([0, 0.03, 0.34], [1.5, 0.07, 0.62], stone(0.75), 4, {ch: 0.03, jit: 0.02, rnd});
  const g = still(b);
  // the light beyond (seen through the pane, and whole when the door swings)
  const arch = (w, spring, z, n = 8) => { const pts = [V3(-w / 2, 0.02, z), V3(w / 2, 0.02, z)]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; pts.push(V3(Math.cos(a) * w / 2, spring + Math.sin(a) * w / 2, z)); } return pts; };
  { const pts = arch(W, SPRING, -0.18); panes.add(pts, 0x2a1c12, pts.map(q => [q.y < 0.1 ? 0x9a4a14 : q.y > 2.1 ? 0xffd890 : q.y > 1.6 ? 0xffe2a0 : 0xe89038, 1]), 'beyond'); }
  panes.add(arch(W, SPRING, -0.19).reverse(), 0x2a1c12, 0x2a1c12, 'back');
  const beyond = panes.mesh({toneMapped: false}); beyond.name = 'beyond';
  panes.set('beyond', 1);
  g.add(beyond);
  // the door leaf, hinged at its left edge
  const hinge = new THREE.Group(); hinge.position.set(-R + 0.01, 0.05, 0.02);
  const d = new Bag(), n = 6, pw = (W - 0.02) / n;
  const top = x => SPRING - 0.05 + Math.sqrt(Math.max(0, (R - 0.01) ** 2 - (x - R + 0.01) ** 2));
  const wx0 = R - 0.19, wx1 = R + 0.15, wy0 = 1.42, wy1 = 1.84;   // the window hole
  for (let i = 0; i < n; i++) {
    const x0 = pw * i + 0.005, x1 = pw * (i + 1) - 0.005, c = rgb(0x8a5a30, 0.8 + rnd() * 0.35);
    const cuts = [x0, x1];
    if (wx0 > x0 && wx0 < x1) cuts.push(wx0);
    if (wx1 > x0 && wx1 < x1) cuts.push(wx1);
    cuts.sort((p, q) => p - q);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k], e = cuts[k + 1], m = (a + e) / 2, hole = m > wx0 && m < wx1;
      const seg = (ya, yb0, yb1) => {
        const f = (z) => [V3(a, ya, z), V3(e, ya, z), V3(e, yb1, z), V3(a, yb0, z)];
        const F = f(0.04), B = f(-0.04);
        d.quad(F[0], F[1], F[2], F[3], c, 2); d.quad(B[1], B[0], B[3], B[2], c, 2);
        d.quad(F[3], F[2], B[2], B[3], c, 2); d.quad(B[0], B[1], F[1], F[0], c, 2);
        d.quad(B[0], F[0], F[3], B[3], c, 2); d.quad(F[1], B[1], B[2], F[2], c, 2);
      };
      if (hole) { seg(0, wy0, wy0); seg(wy1, top(a), top(e)); } else seg(0, top(a), top(e));
    }
  }
  for (const y of [0.42, 1.2]) {
    d.box([R * 0.86, y, 0.055], [W * 0.8, 0.085, 0.025], rgb(IRON), 0, {ch: 0.008});
    for (let i = 0; i < 6; i++) d.gem([0.1 + i * 0.17, y, 0.075], 0.022, rgb(0x6a655c));
  }
  for (const [x, y, w, h] of [[(wx0 + wx1) / 2, wy0, 0.42, 0.06], [(wx0 + wx1) / 2, wy1, 0.42, 0.06], [wx0, (wy0 + wy1) / 2, 0.06, 0.42], [wx1, (wy0 + wy1) / 2, 0.06, 0.42], [(wx0 + wx1) / 2, (wy0 + wy1) / 2, 0.022, 0.42], [(wx0 + wx1) / 2, (wy0 + wy1) / 2, 0.34, 0.022]]) d.box([x, y, 0.045], [w, h, 0.035], rgb(DARK, 1.1), 2, {ch: 0.008});
  const ring = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU; ring.push([W - 0.2 + Math.sin(a) * 0.075, 1.0 + Math.cos(a) * 0.075, 0.07]); }
  d.tube(ring, 0.014, rgb(0xc99a3a), 0, {sides: 5});
  d.blob([W - 0.2, 1.08, 0.055], [0.04, 0.04, 0.035], rgb(0xc99a3a), 0, {detail: 1, smooth: true});
  hinge.add(d.mesh3()); g.add(hinge);
  g.userData.walls = [{x: -0.95, z: 0, hw: 0.45, hd: 0.3}, {x: 0.95, z: 0, hw: 0.45, hd: 0.3}];
  g.userData.pane = [0, 1.63, 0.06];
  g.userData.pose = (t = 0, o) => {
    const {open = 0} = opts(o);
    hinge.rotation.y = -1.75 * clamp(open, 0, 1);
    panes.set('beyond', 0.9 + 0.1 * Math.sin(t * 1.7));
  };
  g.userData.pose(0);
  return g;
}

/* ---------- walls, cart and dressings ---------- */
export function stoneWallModel({length = 4, seed = 1} = {}) {
  const rnd = rng(seed + 41), b = new Bag(), half = length / 2;
  for (let row = 0; row < 3; row++) {
    let x = -half;
    while (x < half - 0.02) {
      let len = 0.3 + rnd() * 0.36;
      if (half - x - len < 0.2) len = half - x;
      const h = 0.23 + rnd() * 0.07;
      b.box([x + len / 2, row * 0.22 + h / 2, (rnd() - 0.5) * 0.04], [len - 0.012, h, 0.46 - row * 0.05 + rnd() * 0.05], rgb(STONE, 0.66 + rnd() * 0.55), 4, {ch: row === 0 ? 0 : 0.05, jit: 0.034, rnd, ry: (rnd() - 0.5) * 0.12});
      x += len;
    }
  }
  let x = -half;
  while (x < half - 0.1) { // cap stones set on edge
    const w = Math.min(0.13 + rnd() * 0.09, half - x);
    b.box([x + w / 2, 0.76 + rnd() * 0.04, 0], [w - 0.012, 0.24 + rnd() * 0.08, 0.38 + rnd() * 0.06], rgb(STONE, 0.7 + rnd() * 0.5), 4, {ch: 0.04, rz: -0.18 + (rnd() - 0.5) * 0.3, jit: 0.02, rnd});
    x += w;
  }
  for (let i = 0; i < length * 3; i++) { const x = -half + rnd() * length, z = (rnd() < 0.5 ? -1 : 1) * (0.24 + rnd() * 0.06); for (let k = 0; k < 4; k++) b.leaf(V3(x + k * 0.03 - 0.02, 0, z), V3(x + k * 0.03 + 0.01, 0, z), V3(x + k * 0.04 - 0.07, 0.14 + rnd() * 0.16, z + (rnd() - 0.5) * 0.08), rgb(pick(rnd, [0x55752c, 0x40602a, 0x6f8434]))); }
  const g = still(b);
  g.userData.size = {w: length, d: 0.5};
  return g;
}

function hay(b, rnd, at, rx, ry, rz, blades) {
  b.blob(at, [rx, ry, rz], rgb(STRAW, 0.85), 3, {detail: 2, jit: 0.16, rnd, smooth: true});
  for (let i = 0; i < blades; i++) {
    const a = rnd() * TAU, u = rnd(), r = Math.sqrt(1 - u * u);
    const d = V3(Math.sin(a) * r, u, Math.cos(a) * r), p = V3(at[0] + d.x * rx * 0.94, at[1] + d.y * ry * 0.94, at[2] + d.z * rz * 0.94);
    const tip = p.clone().add(V3(d.x * 0.14 + (rnd() - 0.5) * 0.2, d.y * 0.08 + (rnd() - 0.6) * 0.14, d.z * 0.14 + (rnd() - 0.5) * 0.2));
    b.leaf(p.clone().add(V3(0.014, 0, 0)), p.clone().add(V3(-0.014, 0.008, 0.01)), tip, rgb(STRAW, 0.7 + rnd() * 0.65), 3);
  }
}

export function cartModel({seed = 1} = {}) {
  const rnd = rng(seed + 53), b = new Bag(), oak = f => rgb(OAK, f * (0.82 + rnd() * 0.32));
  for (const s of [-1, 1]) { // spoked wheels
    const x = s * 0.72, cz = -0.25, r = 0.5, n = 12;
    const at = (a, rr) => V3(x, r + Math.sin(a) * rr, cz + Math.cos(a) * rr);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, c = (i + 1) / n * TAU;
      b.beam(at(a, r - 0.04), at(c, r - 0.04), 0.085, 0.08, oak(0.8), 2, {up: [1, 0, 0]});
      b.beam(at(a, r + 0.005), at(c, r + 0.005), 0.025, 0.1, rgb(IRON), 0, {up: [1, 0, 0], ch: 0});
      if (i % 2 === 0) b.beam(at(a, 0.08), at(a, r - 0.06), 0.055, 0.05, oak(1.05), 2, {up: [1, 0, 0], ch: 0});
    }
    b.beam([x - 0.09, r, cz], [x + 0.09, r, cz], 0.17, 0.17, oak(0.7), 2, {ch: 0.045, caps: true, up: [0, 1, 0]});
    b.blob([x + s * 0.1, r, cz], [0.04, 0.05, 0.05], rgb(IRON), 0, {detail: 1});
    for (let i = 0; i < 5; i++) b.box([s * 0.57, 0.86, -0.95 + i * 0.38], [0.05, 0.42, 0.07], oak(0.85), 2, {ch: 0.012, rz: -s * 0.18});
    b.beam([s * 0.6, 0.92, -1.1], [s * 0.63, 0.92, 0.75], 0.05, 0.11, oak(1.1), 2);
    b.beam([s * 0.62, 1.07, -1.12], [s * 0.66, 1.07, 0.77], 0.055, 0.075, oak(1.0), 2, {caps: true});
    b.beam([s * 0.46, 0.6, 0.6], [s * 0.34, 0.07, 1.85], 0.075, 0.075, oak(0.95), 2, {caps: true});
  }
  b.beam([-0.72, 0.5, -0.25], [0.72, 0.5, -0.25], 0.09, 0.09, rgb(IRON), 0);
  for (let i = 0; i < 6; i++) b.box([-0.48 + i * 0.192, 0.64, -0.2], [0.18, 0.06, 1.85], oak(1), 2, {ch: 0.012, axis: [0, 0, 1]});
  b.box([0, 0.83, -1.1], [1.12, 0.32, 0.05], oak(0.9), 2, {ch: 0.012, axis: [1, 0, 0]});
  b.box([0, 0.24, 0.78], [0.1, 0.5, 0.1], oak(0.8), 2, {ch: 0.015, rx: -0.2});
  hay(b, rnd, [0, 0.82, -0.35], 0.58, 0.55, 0.78, 260);
  hay(b, rnd, [0.12, 1.18, -0.55], 0.36, 0.28, 0.4, 70);
  hay(b, rnd, [0.95, 0.04, 0.35], 0.32, 0.14, 0.3, 50);
  b.beam([-0.3, 0.9, -0.3], [-0.05, 1.9, -0.55], 0.035, 0.035, oak(1.2), 2);
  for (const x of [-0.09, 0, 0.09]) b.tube([[-0.05 + x * 0.3, 1.9, -0.55], [-0.05 + x, 1.98, -0.57], [-0.03 + x, 2.14, -0.61]], [0.013, 0.011, 0.002], rgb(IRON), 0, {sides: 4});
  const g = still(b);
  g.userData.size = {w: 1.65, d: 3.1};
  return g;
}

function sack(b, rnd, x, z, color = 0xb89a6a) {
  b.lathe([x, 0, z], [[0.14, 0], [0.24, 0.08], [0.23, 0.26], [0.17, 0.4], [0.07, 0.47], [0.11, 0.55], [0.001, 0.54]], rgb(color, 0.85 + rnd() * 0.25), 8, {sides: 11, wob: (t, y) => 1 + 0.07 * Math.sin(t * 3 + y * 11)});
  b.lathe([x, 0, z], [[0.075, 0.455], [0.09, 0.47], [0.075, 0.485]], rgb(0x6a4a28), 8, {sides: 9});
}

export function barrelsModel({seed = 1} = {}) {
  const rnd = rng(seed + 61), b = new Bag();
  barrel(b, rnd, -0.33, -0.05, 0.31, 0.8);
  barrel(b, rnd, 0.3, -0.12, 0.26, 0.66);
  sack(b, rnd, 0.22, 0.32);
  if (rnd() < 0.7) {
    b.box([-0.36, 0.93, -0.05], [0.36, 0.26, 0.34], rgb(OAK, 1.15), 2, {ch: 0.015, ry: 0.4, axis: [1, 0, 0]});
    for (let i = 0; i < 7; i++) b.blob([-0.36 + (rnd() - 0.5) * 0.24, 1.07, -0.05 + (rnd() - 0.5) * 0.22], [0.065, 0.065, 0.065], rgb(pick(rnd, [0xb8342c, 0xd8702c, 0x8aa838])), 0, {detail: 1, smooth: true});
  }
  const g = still(b);
  g.userData.size = {w: 1.25, d: 0.9};
  return g;
}

function pumpkin(b, rnd, x, y, z, r) {
  b.lathe([x, y, z], [[r * 0.3, 0], [r * 0.85, r * 0.18], [r, r * 0.65], [r * 0.85, r * 1.15], [r * 0.35, r * 1.3], [0.001, r * 1.18]], rgb(pick(rnd, [0xd9761f, 0xc85a18, 0xe0902a])), 0, {sides: 16, wob: t => 1 - 0.12 * Math.abs(Math.sin(t * 4))});
  b.tube([[x, y + r * 1.16, z], [x + 0.012, y + r * 1.45, z], [x + 0.045, y + r * 1.55, z + 0.01]], [0.022, 0.016, 0.01], rgb(0x5a6a24), 2, {sides: 5});
}

export function marketTableModel({seed = 1} = {}) {
  const rnd = rng(seed + 71), b = new Bag(), oak = () => rgb(OAK, 0.85 + rnd() * 0.3);
  for (let i = 0; i < 4; i++) b.box([0, 0.82, -0.3 + i * 0.2], [1.8, 0.07, 0.19], oak(), 2, {ch: 0.012, axis: [1, 0, 0]});
  for (const x of [-0.75, 0.75]) { for (const s of [-1, 1]) b.beam([x, 0, s * 0.34], [x, 0.8, -s * 0.18], 0.09, 0.07, oak(), 2, {up: [1, 0, 0]}); b.box([x, 0.76, 0], [0.09, 0.08, 0.7], oak(), 2, {ch: 0.012}); }
  b.beam([-0.75, 0.36, 0], [0.75, 0.36, 0], 0.06, 0.05, oak(), 2);
  // a checked cloth hanging over the front
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const x = -0.45 + i * 0.1, y = [0.862, 0.862, 0.72, 0.6], z = [-0.05, 0.42, 0.45, 0.455], w = k => Math.sin((i + k) * 1.8) * 0.012 * j;
    b.quad(V3(x, y[j + 1], z[j + 1] + w(0)), V3(x + 0.1, y[j + 1], z[j + 1] + w(1)), V3(x + 0.1, y[j], z[j] + w(1) * 0.5), V3(x, y[j], z[j] + w(0) * 0.5), rgb((i + j) % 2 ? 0xb8443a : 0xede3cc), 8);
  }
  for (let i = 0; i < 6; i++) { // loaves
    const x = -0.38 + (i % 3) * 0.24 + rnd() * 0.04, z = -0.02 + (i / 3 | 0) * 0.2, y = 0.92;
    b.blob([x, y, z], [0.11, 0.07, 0.075], rgb(0xc4843a, 0.85 + rnd() * 0.3), 0, {detail: 2, smooth: true, ry: (rnd() - 0.5) * 0.8, jit: 0.05, rnd});
    for (const k of [-1, 0, 1]) b.beam([x + k * 0.045 - 0.012, y + 0.068 - Math.abs(k) * 0.008, z - 0.035], [x + k * 0.045 + 0.012, y + 0.068 - Math.abs(k) * 0.008, z + 0.035], 0.016, 0.008, rgb(0xe8c078), 0, {ch: 0, up: [0, 1, 0]});
  }
  pumpkin(b, rnd, 0.55, 0.855, -0.05, 0.15);
  pumpkin(b, rnd, 0.72, 0.855, 0.18, 0.09);
  pumpkin(b, rnd, -0.7, 0, 0.45, 0.2);
  pumpkin(b, rnd, -0.42, 0, 0.56, 0.12);
  b.lathe([-0.68, 0.86, -0.08], [[0.11, 0], [0.16, 0.12], [0.165, 0.14]], rgb(0xa8783c), 3, {sides: 12});
  for (let i = 0; i < 9; i++) b.blob([-0.68 + (rnd() - 0.5) * 0.2, 0.97 + rnd() * 0.04, -0.08 + (rnd() - 0.5) * 0.2], [0.05, 0.052, 0.05], rgb(pick(rnd, [0xb8342c, 0xc8462c, 0x8aa838])), 0, {detail: 1, smooth: true});
  const g = still(b);
  g.userData.size = {w: 1.85, d: 0.9};
  return g;
}

export function washingLineModel({seed = 1} = {}) {
  const rnd = rng(seed + 83), b = new Bag();
  for (const s of [-1, 1]) {
    b.beam([s * 1.45, 0, 0], [s * 1.52, 1.9, 0], 0.11, 0.11, rgb(OAK, 0.8 + rnd() * 0.3), 2, {ch: 0.03, caps: true});
    b.beam([s * 1.33, 1.76, 0], [s * 1.68, 1.86, 0], 0.06, 0.06, rgb(DARK, 1.3), 2, {caps: true});
  }
  const lineY = x => 1.84 - 0.16 * (1 - (x / 1.5) ** 2);
  b.tube(Array.from({length: 11}, (_, i) => [-1.5 + i * 0.3, lineY(-1.5 + i * 0.3), 0]), 0.009, rgb(0xb89a68), 8, {sides: 4});
  const g = still(b), flaps = [];
  const items = [[-0.98, 0.5, 'shirt', 0xe8e2d0], [-0.32, 0.55, 'sheet', 0x7a94ac], [0.36, 0.42, 'dress', 0xb8584a], [0.98, 0.36, 'shirt', 0xd8c078]];
  for (const [x, w, kind, color] of items) {
    const c = new Bag(), y0 = lineY(x);
    const panel = (x0, x1, top, bot, wt, wb, col) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const at = (a, k) => { const u = lerp(x0, x1, a / 4), f = k / 3; return V3(u * lerp(wt, wb, f), lerp(top, bot, f) + (lineY(x + u) - y0), Math.sin(a * 2.2 + k) * 0.03 * f); };
        const sh = 0.86 + 0.14 * ((i + 1) % 2);
        c.leaf(at(i, j), at(i, j + 1), at(i + 1, j + 1), rgb(col, sh), 8); c.leaf(at(i, j), at(i + 1, j + 1), at(i + 1, j), rgb(col, sh), 8);
      }
    };
    if (kind === 'sheet') panel(-w / 2, w / 2, 0, -0.85, 1, 1.03, color);
    else if (kind === 'dress') { panel(-w / 2, w / 2, 0, -0.3, 0.8, 0.62, color); panel(-w / 2, w / 2, -0.3, -0.82, 0.62, 1.3, color); }
    else { panel(-w / 2, w / 2, 0, -0.55, 1, 0.94, color); for (const s of [-1, 1]) c.leaf(V3(s * w * 0.48, 0, 0), V3(s * w * 0.95, -0.3, 0.02), V3(s * w * 0.48, -0.19, 0), rgb(color, 0.8), 8); }
    for (const s of [-1, 1]) c.box([s * w * 0.36, lineY(x + s * w * 0.36) - y0, 0], [0.03, 0.08, 0.035], rgb(0x8a6038), 2, {ch: 0});
    const m = c.mesh3(); m.position.set(x, y0 - 0.008, 0); g.add(m); flaps.push(m);
  }
  g.userData.size = {w: 3.1, d: 0.3};
  g.userData.pose = (t = 0, o) => {
    const {wind = 0.5} = opts(o);
    flaps.forEach((m, i) => { m.rotation.x = wind * (0.14 * Math.sin(t * 1.9 + i * 1.3) + 0.06 * Math.sin(t * 5.1 + i * 2.7) + 0.1); });
  };
  g.userData.pose(0);
  return g;
}

export function scarecrowModel({seed = 1} = {}) {
  const rnd = rng(seed + 97), b = new Bag();
  const tuft = (at, dir, n, len) => { for (let i = 0; i < n; i++) { const d = V3(dir[0] + (rnd() - 0.5), dir[1] + (rnd() - 0.5), dir[2] + (rnd() - 0.5)).normalize(), p = V3(...at); b.leaf(p.clone().add(V3(0.012, 0, 0)), p.clone().add(V3(-0.012, 0.01, 0.008)), p.clone().addScaledVector(d, len * (0.6 + rnd() * 0.7)), rgb(STRAW, 0.75 + rnd() * 0.6), 3); } };
  b.beam([0, 0, 0], [0.03, 1.78, 0], 0.09, 0.09, rgb(DARK, 1.2), 2);
  b.beam([-0.68, 1.34, 0], [0.7, 1.42, 0], 0.07, 0.07, rgb(DARK, 1.2), 2);
  const coat = pick(rnd, [0x6a5a3a, 0x4a5a6a, 0x7a3a2a]);
  b.lathe([0.02, 0.72, 0], [[0.29, 0], [0.2, 0.3], [0.21, 0.6], [0.17, 0.72], [0.07, 0.78]], rgb(coat), 8, {sides: 14, sz: 0.62, wob: (t, y) => y < 0.1 ? 1 + 0.12 * Math.sin(t * 7) : 1 + 0.04 * Math.sin(t * 5 + y * 9)});
  for (const s of [-1, 1]) {
    b.tube([[s * 0.13, 1.4, 0], [s * 0.34, 1.39 + (s > 0 ? 0.01 : -0.02), 0], [s * 0.55, 1.37 + (s > 0 ? 0.05 : -0.04), 0]], [0.1, 0.075, 0.065], rgb(coat, 0.9), 8, {sides: 9, tip: 0});
    tuft([s * 0.56, 1.37 + (s > 0 ? 0.05 : -0.04), 0], [s, -0.3, 0], 30, 0.17);
    tuft([s * 0.09, 0.75, 0.03], [s * 0.1, -1, 0], 26, 0.24);
  }
  tuft([0.02, 1.52, 0.04], [0, -0.35, 0.6], 40, 0.14);
  for (const [x, y, w, h, c] of [[-0.09, 1.02, 0.11, 0.1, 0xb8904a], [0.1, 1.25, 0.08, 0.09, 0x5a7a4a], [0.08, 0.88, 0.09, 0.08, 0x8a4a5a]]) b.box([x, y, 0.135 - (y - 0.9) * 0.02], [w, h, 0.012], rgb(c), 8, {ch: 0, rz: (rnd() - 0.5) * 0.5});
  b.tube([[-0.19, 1.04, 0.09], [0, 1.02, 0.15], [0.21, 1.05, 0.09]], 0.018, rgb(0x8a7450), 8, {sides: 5});
  // sack head with stitched eyes and mouth
  b.lathe([0.02, 1.5, 0], [[0.06, 0], [0.16, 0.09], [0.175, 0.22], [0.13, 0.34], [0.001, 0.37]], rgb(0xc4a878), 8, {sides: 14, wob: (t, y) => 1 + 0.04 * Math.sin(t * 4 + y * 17)});
  for (const s of [-1, 1]) for (const d of [-1, 1]) b.beam([0.02 + s * 0.065 - 0.028, 1.74 - d * 0.028, 0.168], [0.02 + s * 0.065 + 0.028, 1.74 + d * 0.028, 0.168], 0.013, 0.01, rgb(0x1a120c), 0, {ch: 0});
  for (let i = 0; i < 5; i++) b.beam([-0.06 + i * 0.04, 1.615 + (i % 2) * 0.022, 0.168], [-0.02 + i * 0.04, 1.637 - (i % 2) * 0.022, 0.168], 0.011, 0.01, rgb(0x1a120c), 0, {ch: 0});
  b.lathe([0.0, 1.8, -0.01], [[0.32, -0.015], [0.19, 0.025], [0.14, 0.05], [0.12, 0.17], [0.07, 0.25], [0.12, 0.31]], rgb(0x4a3a26), 3, {sides: 14, wob: (t, y) => y < 0.02 ? 1 + 0.1 * Math.sin(t * 3) + 0.05 * Math.sin(t * 9) : 1});
  b.lathe([0.0, 1.8, -0.01], [[0.001, -0.005], [0.32, -0.018]], rgb(0x32261a), 3, {sides: 14});
  // a crow that is not at all scared
  const cx = 0.6, cy = 1.5;
  b.blob([cx, cy, 0], [0.07, 0.06, 0.11], rgb(0x15141c), 0, {detail: 1, smooth: true, rx: -0.3});
  b.blob([cx, cy + 0.06, 0.09], [0.045, 0.045, 0.048], rgb(0x15141c), 0, {detail: 1, smooth: true});
  b.tube([[cx, cy + 0.06, 0.12], [cx, cy + 0.045, 0.19]], [0.018, 0.001], rgb(0xd8a030), 0, {sides: 4});
  b.leaf(V3(cx - 0.03, cy, -0.07), V3(cx + 0.03, cy, -0.07), V3(cx, cy - 0.04, -0.24), rgb(0x1a1824));
  const g = still(b);
  g.userData.size = {w: 1.4, d: 0.5};
  return g;
}

export function signpostModel({seed = 1} = {}) {
  const rnd = rng(seed + 101), b = new Bag();
  b.beam([0, 0, 0], [0.09, 2.05, 0], 0.13, 0.13, rgb(OAK, 0.9), 2, {ch: 0.035, caps: true, bow: [-0.04, 0, 0]});
  b.lathe([0.09, 2.04, 0], [[0.1, 0], [0.11, 0.03], [0.001, 0.14]], rgb(DARK), 2, {sides: 6, flat: true});
  [[1.82, 0.15, 1], [1.55, -0.5, -1], [1.29, 0.9, 1]].forEach(([y, yaw, dir]) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v, z) => V3(0.07 * y / 2 + c * u * dir + s * z, y + v, -s * u * dir + c * z);
    const col = rgb(0x9a7248, 0.82 + rnd() * 0.3), shape = [[-0.16, -0.095], [0.5, -0.095], [0.65, 0], [0.5, 0.095], [-0.16, 0.095]];
    const F = shape.map(([u, v]) => P(u, v, 0.095)), B = shape.map(([u, v]) => P(u, v, 0.05)), mid = P(0.2, 0, 0.072);
    b.face(F, mid, col, 2); b.face(B, mid, col, 2);
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; b.face([F[i], F[j], B[j], B[i]], mid, rgb(col, 0.75), 2); }
    for (let i = 0; i < 4; i++) { const u = 0.04 + i * 0.1; b.beam(P(u, -0.035 + rnd() * 0.02, 0.1), P(u + 0.05, 0.035 - rnd() * 0.02, 0.1), 0.016, 0.006, rgb(0x2a1a0e), 0, {ch: 0, up: [s, 0, c]}); }
  });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.blob([Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17], [0.11, 0.07, 0.1], rgb(STONE, 0.7 + rnd() * 0.5), 4, {jit: 0.4, rnd}); }
  return still(b);
}

/* ---------- the obsidian sword ---------- */
export function obsidianSwordModel() {
  const rnd = rng(131), root = new THREE.Group();
  const stoneB = new Bag(), hilt = new Bag(), gold = 0xd8a93c;
  // knapped volcanic glass: irregular edges, two ridges of facets, every facet its own shade
  const st = [[0.13, 0.042], [0.21, 0.052], [0.31, 0.066], [0.42, 0.058], [0.53, 0.07], [0.64, 0.056], [0.74, 0.06], [0.83, 0.04], [0.9, 0.022]];
  const L = [], R = [], F = [], B = [];
  st.forEach(([y, w], i) => {
    L.push(V3(-w * (0.88 + rnd() * 0.3), y + (rnd() - 0.5) * 0.035, 0));
    R.push(V3(w * (0.88 + rnd() * 0.3), y + (rnd() - 0.5) * 0.035, 0));
    const t = 0.021 * (1 - i / 14), x = (rnd() - 0.5) * 0.02;
    F.push(V3(x, y + 0.02, t)); B.push(V3(-x, y - 0.015, -t));
  });
  const tip = V3(0.006, 0.975, 0);
  const shade = () => pick(rnd, [0x08070b, 0x0e0c14, 0x17141f, 0x0a0e16, 0x2c2a3c, 0x050406, 0x050406, 0x4a4a62]);
  const tri = (a, b, c) => stoneB.tri(a, b, c, rgb(shade()));
  for (let i = 0; i + 1 < st.length; i++) {
    tri(L[i], F[i], L[i + 1]); tri(F[i], F[i + 1], L[i + 1]); tri(F[i], R[i], F[i + 1]); tri(R[i], R[i + 1], F[i + 1]);
    tri(B[i], L[i], L[i + 1]); tri(B[i], L[i + 1], B[i + 1]); tri(R[i], B[i], B[i + 1]); tri(R[i], B[i + 1], R[i + 1]);
  }
  const n = st.length - 1;
  tri(L[n], F[n], tip); tri(F[n], R[n], tip); tri(B[n], L[n], tip); tri(R[n], B[n], tip);
  tri(F[0], L[0], R[0]); tri(L[0], B[0], R[0]);
  // bright knapped edges
  const edge = new Bag();
  for (const E of [L, R]) { const pts = [...E, tip]; for (let i = 0; i + 1 < pts.length; i++) edge.beam(pts[i], pts[i + 1], 0.0055, 0.0055, rgb(pick(rnd, [0x8a84b0, 0xb8c0d8, 0x5a5478])), 0, {ch: 0}); }
  const obsMat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.1, metalness: 0.5, emissive: 0x020104});
  const edgeMat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.2, metalness: 0.3, emissive: 0x151030});
  const blade = stoneB.mesh3(obsMat); blade.name = 'blade';
  // hilt: swept gold quillons, leather grip, faceted pommel with a red stone
  for (const s of [-1, 1]) {
    hilt.tube([[0, 0.112, 0], [s * 0.07, 0.108, 0], [s * 0.125, 0.125, 0], [s * 0.15, 0.162, 0]], [0.027, 0.02, 0.015, 0.008], rgb(gold), 0, {sides: 7});
    hilt.blob([s * 0.152, 0.17, 0], [0.016, 0.016, 0.016], rgb(gold), 0, {detail: 1, smooth: true});
  }
  hilt.box([0, 0.118, 0], [0.085, 0.05, 0.056], rgb(gold), 0, {ch: 0.014});
  for (const z of [-0.03, 0.03]) hilt.gem([0, 0.12, z], 0.017, rgb(0xa8182a));
  hilt.tube([[0, -0.095, 0], [0, 0, 0], [0, 0.095, 0]], [0.02, 0.025, 0.022], rgb(0x4a2416), 8, {sides: 9, tip: 0});
  const wrap = []; for (let i = 0; i <= 48; i++) { const a = i / 8 * TAU, y = -0.085 + i / 48 * 0.175; wrap.push([Math.cos(a) * 0.025, y, Math.sin(a) * 0.025]); }
  hilt.tube(wrap, 0.0055, rgb(0x7a4228), 8, {sides: 4});
  hilt.lathe([0, -0.155, 0], [[0.001, 0], [0.03, 0.012], [0.038, 0.032], [0.022, 0.052], [0.027, 0.062]], rgb(gold), 0, {sides: 8, flat: true});
  const hiltMat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.34, metalness: 0.55, emissive: 0x140c02});
  // the glint: a four-point star that runs up the blade
  const star = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU, ra = i % 2 ? 0.14 : 1, rb = i % 2 ? 1 : 0.14; sp.push(0, 0, 0, Math.cos(a) * ra, Math.sin(a) * ra, 0, Math.cos(b) * rb, Math.sin(b) * rb, 0); }
  star.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); star.computeBoundingSphere();
  const glintMat = new THREE.MeshBasicMaterial({color: 0xbfc8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide});
  const glint = new THREE.Mesh(star, glintMat); glint.name = 'glint';
  root.add(blade, edge.mesh3(edgeMat), hilt.mesh3(hiltMat), glint);
  root.userData.blade = [0.13, 0.975];
  root.userData.pose = (t = 0, o) => {
    const {glint: g = 0.4} = opts(o), k = (t * 0.55) % 1, u = clamp(k / 0.45, 0, 1), on = k < 0.45 ? Math.sin(u * Math.PI) : 0;
    const a = clamp(g, 0, 1);
    glint.visible = on * a > 0.01;
    glint.position.set(-0.018 + 0.03 * u, 0.18 + u * 0.74, 0.03);
    glint.scale.setScalar(0.02 + 0.09 * on * a);
    glint.rotation.z = u * 1.2;
    glintMat.opacity = on * a;
    obsMat.emissive.setRGB(0.001 + 0.004 * a, 0.0005 + 0.002 * a, 0.002 + 0.012 * a);
  };
  root.userData.pose(0);
  return root;
}
