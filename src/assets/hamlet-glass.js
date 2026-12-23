// The chapel's stained glass: load-time pixel art (docs/procedural-art.md section 8), four panes that show the hamlet's rule
// without words. Built into a DataTexture from a small palette rasterizer (no canvas, so it also works under node).
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';

export const GW = 112, GH = 148;
const PAL = [
  '#0c0a10', // 0 lead
  '#1b2a63', '#25408c', '#3a63b0', '#6f9bd6', // 1-4 night blues
  '#7a1f2a', '#b33a2c', '#e0672d', // 5-7 reds
  '#f0a93a', '#ffd764', '#fff0b8', // 8-10 golds
  '#1f4a34', '#3f7a45', // 11-12 greens
  '#4a2d55', '#7a4a7a', // 13-14 violets
  '#6a4a34', '#a9774a', '#e3b98a', // 15-17 browns and skin
  '#8b8f99', '#d8dce0', // 18-19 pale
  '#141018', '#2e2833', // 20-21 obsidian and the thing
  '#ff3b2e', // 22 eyes
];
const RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));

let pixels = null;
export function glassPixels() {
  if (pixels) return pixels;
  const rnd = mulberry32(90210), P = new Uint8Array(GW * GH).fill(0);
  let clip = [0, 0, GW, GH];
  const px = (x, y, c) => { x |= 0; y |= 0; if (x >= clip[0] && y >= clip[1] && x < clip[2] && y < clip[3]) P[y * GW + x] = c; };
  const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c); };
  const disc = (cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) px(cx + i, cy + j, c); };
  const line = (x0, y0, x1, y1, c, t = 1) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2 + 1; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (t === 1) px(Math.round(x), Math.round(y), c); else disc(Math.round(x), Math.round(y), t >> 1, c); } };
  const poly = (pts, c, edge = 0) => {
    const ys = pts.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y + 0.5) !== (by <= y + 0.5)) xs.push(ax + (y + 0.5 - ay) / (by - ay) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x < xs[k + 1] - 0.5 + 1e-6; x++) px(x, y, c);
    }
    if (edge !== null) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; line(p[0], p[1], q[0], q[1], edge); });
  };
  // leaded background: irregular quarries in the given tones
  const quarries = (x0, y0, w, h, tones) => {
    const seeds = [];
    for (let j = 0; j <= h / 9; j++) for (let i = 0; i <= w / 9; i++) seeds.push([x0 + i * 9 + rnd() * 7 - 2, y0 + j * 9 + rnd() * 7 - 2, tones[rnd() * tones.length | 0]]);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      let a = 1e9, b = 1e9, c = 0;
      for (const s of seeds) { const d = Math.hypot(x - s[0], y - s[1]); if (d < a) { b = a; a = d; c = s[2]; } else if (d < b) b = d; }
      px(x, y, b - a < 1.05 ? 0 : (rnd() < 0.07 ? tones[0] : c));
    }
  };
  const open = (x, y, w, h) => { clip = [x, y, x + w, y + h]; };
  const W = 50, H = 58, L = 4, R = 58, T = 24, B = 86;

  // the crown: a sun and a crescent moon between the lights
  quarries(0, 0, GW, T, [2, 3, 2]);
  disc(40, 14, 8, 8); disc(40, 14, 5, 9); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; line(40 + Math.cos(a) * 10, 14 + Math.sin(a) * 10, 40 + Math.cos(a) * 13, 14 + Math.sin(a) * 13, 9); }
  disc(73, 14, 9, 19); disc(77, 11, 8, 2); disc(56, 8, 2, 10);

  // 1. the bell rings; everyone is indoors by the fire
  open(L, T, W, H);
  quarries(L, T, W, H, [1, 2, 1, 13]);
  poly([[L, T + 52], [L + W, T + 52], [L + W, T + H], [L, T + H]], 11);
  poly([[L + 8, T + 30], [L + 25, T + 17], [L + 42, T + 30]], 5);
  poly([[L + 11, T + 30], [L + 39, T + 30], [L + 39, T + 53], [L + 11, T + 53]], 16);
  rect(L + 15, T + 34, 20, 15, 9); rect(L + 16, T + 35, 18, 6, 10);
  for (const [x, y, r] of [[L + 20, T + 41, 3], [L + 30, T + 42, 3], [L + 25, T + 45, 2]]) { disc(x, y, r, 15); poly([[x - r - 1, y + 8], [x - r, y + 3], [x + r, y + 3], [x + r + 1, y + 8]], x > L + 26 ? 14 : 5, null); }
  rect(L + 15, T + 49, 20, 1, 0); line(L + 25, T + 34, L + 25, T + 36, 0);
  poly([[L + 21, T + 12], [L + 22, T + 5], [L + 25, T + 3], [L + 28, T + 5], [L + 29, T + 12], [L + 31, T + 14], [L + 19, T + 14]], 9);
  disc(L + 25, T + 16, 1, 8);
  for (const s of [-1, 1]) for (const r of [10, 15]) for (let a = -0.6; a <= 0.6; a += 0.04) { px(L + 25 + s * Math.cos(a) * r, T + 9 + Math.sin(a) * r, 10); px(L + 25 + s * Math.cos(a) * (r + 1), T + 9 + Math.sin(a) * r, 8); }

  // 2. a lit lamp, and the dark thing flinching out of its light
  open(R, T, W, H);
  quarries(R, T, W, H, [1, 2, 1, 1]);
  disc(R + 36, T + 16, 20, 7); disc(R + 36, T + 16, 15, 8); disc(R + 36, T + 16, 10, 9);
  for (let i = 0; i < 9; i++) { const a = 1.5 + i * 0.28; line(R + 36 + Math.cos(a) * 12, T + 16 + Math.sin(a) * 12, R + 36 + Math.cos(a) * 26, T + 16 + Math.sin(a) * 26, i % 2 ? 9 : 8); }
  poly([[R, T + 52], [R + W, T + 52], [R + W, T + H], [R, T + H]], 11);
  rect(R + 35, T + 22, 3, 32, 0); rect(R + 33, T + 52, 7, 2, 0);
  poly([[R + 32, T + 12], [R + 40, T + 12], [R + 39, T + 22], [R + 33, T + 22]], 10);
  poly([[R + 30, T + 12], [R + 36, T + 6], [R + 42, T + 12]], 21);
  // body arched backwards, one long arm thrown up over its face
  poly([[R + 3, T + 52], [R + 6, T + 38], [R + 2, T + 28], [R + 7, T + 20], [R + 15, T + 22], [R + 17, T + 29], [R + 12, T + 38], [R + 16, T + 52], [R + 12, T + 52], [R + 9, T + 43], [R + 7, T + 52]], 20, 0);
  disc(R + 15, T + 19, 5, 20); disc(R + 15, T + 19, 4, 19);
  line(R + 12, T + 14, R + 6, T + 7, 20); line(R + 9, T + 10, R + 9, T + 6, 20); line(R + 16, T + 14, R + 17, T + 7, 20);
  line(R + 13, T + 30, R + 25, T + 24, 20, 3); line(R + 25, T + 24, R + 20, T + 13, 20, 3);
  for (const d of [-2, 1, 4]) line(R + 20, T + 14, R + 17 + d, T + 9, 20);
  px(R + 14, T + 19, 22); px(R + 13, T + 19, 22); px(R + 17, T + 21, 22);

  // 3. the black glass sword
  open(L, B, W, H);
  quarries(L, B, W, H, [5, 6, 5, 7]);
  const cx = L + 25;
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, c = i % 2 ? 9 : 10; poly([[cx, B + 24], [cx + Math.cos(a - 0.09) * 25, B + 24 + Math.sin(a - 0.09) * 29], [cx + Math.cos(a + 0.09) * 25, B + 24 + Math.sin(a + 0.09) * 29]], i % 2 ? 8 : 9, null); }
  disc(cx, B + 24, 13, 10); disc(cx, B + 24, 10, 19);
  poly([[cx, B + 55], [cx - 5, B + 45], [cx - 4, B + 20], [cx, B + 17], [cx + 4, B + 20], [cx + 5, B + 45]], 20, 0);
  line(cx, B + 20, cx, B + 50, 21); line(cx - 3, B + 24, cx - 3, B + 44, 14); line(cx - 3, B + 30, cx - 1, B + 36, 4);
  poly([[cx - 13, B + 14], [cx - 9, B + 18], [cx + 9, B + 18], [cx + 13, B + 14], [cx + 12, B + 20], [cx - 12, B + 20]], 8, 0);
  rect(cx - 2, B + 6, 5, 9, 15); for (let y = B + 7; y < B + 14; y += 2) line(cx - 2, y + 1, cx + 2, y, 16);
  disc(cx, B + 4, 3, 9); px(cx, B + 4, 6);

  // 4. the thing with limbs off, dawn behind it
  open(R, B, W, H);
  quarries(R, B, W, H, [3, 4, 14, 3]);
  disc(R + 38, B + 46, 17, 7); disc(R + 38, B + 46, 13, 8); disc(R + 38, B + 46, 8, 9);
  poly([[R, B + 46], [R + W, B + 46], [R + W, B + H], [R, B + H]], 12);
  poly([[R + 14, B + 44], [R + 9, B + 30], [R + 13, B + 18], [R + 25, B + 16], [R + 30, B + 25], [R + 26, B + 36], [R + 28, B + 44], [R + 23, B + 48], [R + 17, B + 48]], 20, 0);
  line(R + 24, B + 42, R + 31, B + 47, 20, 3); line(R + 31, B + 47, R + 27, B + 54, 20, 3); line(R + 27, B + 54, R + 32, B + 54, 20, 2);
  disc(R + 27, B + 17, 7, 20); disc(R + 28, B + 18, 5, 19);
  line(R + 24, B + 11, R + 19, B + 3, 20); line(R + 21, B + 6, R + 16, B + 5, 20); line(R + 30, B + 11, R + 33, B + 3, 20); line(R + 32, B + 6, R + 36, B + 5, 20);
  rect(R + 26, B + 17, 2, 2, 22); rect(R + 31, B + 17, 2, 2, 22); line(R + 27, B + 22, R + 31, B + 22, 0);
  // the one arm left
  line(R + 26, B + 26, R + 39, B + 31, 20, 3); line(R + 39, B + 31, R + 42, B + 45, 20, 3); for (const d of [-3, 0, 3]) line(R + 42, B + 45, R + 42 + d, B + 51, 20);
  // red stumps where an arm and a leg were, and the pieces on the ground
  disc(R + 11, B + 25, 2, 6); disc(R + 13, B + 46, 2, 6);
  line(R + 2, B + 53, R + 11, B + 50, 20, 3); line(R + 11, B + 50, R + 19, B + 54, 20, 3); for (const d of [-3, 0, 2]) line(R + 3, B + 53, R + 2 + d, B + 56, 20);
  disc(R + 19, B + 54, 2, 6);

  clip = [0, 0, GW, GH];
  // gilt borders round each light
  for (const [x, y] of [[L, T], [R, T], [L, B], [R, B]]) {
    for (let i = x - 2; i < x + W + 2; i++) for (const j of [y - 2, y - 1, y + H, y + H + 1]) px(i, j, j === y - 1 || j === y + H ? 0 : ((i >> 2) % 2 ? 8 : 9));
    for (let j = y - 2; j < y + H + 2; j++) for (const i of [x - 2, x - 1, x + W, x + W + 1]) px(i, j, i === x - 1 || i === x + W ? 0 : ((j >> 2) % 2 ? 8 : 9));
  }
  // grain: a few pixels a shade lighter, the way hand-blown glass catches light
  const up = {1: 2, 2: 3, 5: 6, 6: 7, 11: 12, 8: 9, 13: 14};
  for (let i = 0; i < P.length; i++) if (up[P[i]] && rnd() < 0.09) P[i] = up[P[i]];
  return (pixels = P);
}

let texture = null;
export function glassTexture() {
  if (texture) return texture;
  const P = glassPixels(), data = new Uint8Array(GW * GH * 4);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const c = RGB[P[(GH - 1 - y) * GW + x]], o = (y * GW + x) * 4;
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
  }
  texture = new THREE.DataTexture(data, GW, GH);
  texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace; texture.needsUpdate = true;
  return texture;
}
