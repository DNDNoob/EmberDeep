// The hamlet's people: seven smooth storybook villagers. Eight meshes each (body, head, two upper arms, two forearms, two legs)
// on the shared village material; geometry is cached per role and seed variant.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {clamp, lerp, TAU} from '../lib/math.js';
import {Bag, villageMaterial, rgb, V3, opts} from './hamlet-kit.js';

const SKIN = [0xe8b48c, 0xd99a70, 0xc98660, 0xf0c4a0, 0xa56e4c];
const ROLES = {
  //         skin, hair,     top,      sleeve,   bottom,   shoes,    build
  smith:  {skin: 1, hair: 0x5a3220, top: 0x8a3b2c, sleeve: 0x8a3b2c, bottom: 0x3a3430, shoe: 0x2a1d14, w: 1.28, h: 1.02, belly: 1.06, style: 'bald'},
  baker:  {skin: 0, hair: 0xb06a2c, top: 0xe9e0cc, sleeve: 0xe9e0cc, bottom: 0x6a5a7a, shoe: 0x4a2e1c, w: 1.14, h: 0.97, belly: 1.3, style: 'bun', skirt: true},
  farmer: {skin: 2, hair: 0x8a6a3a, top: 0x5f7a46, sleeve: 0xd9cba6, bottom: 0x4a5a70, shoe: 0x3a2616, w: 1.0, h: 1.04, belly: 0.95, style: 'mop'},
  widow:  {skin: 3, hair: 0xc9c6c0, top: 0x332c38, sleeve: 0x332c38, bottom: 0x292430, shoe: 0x17141a, w: 0.92, h: 0.94, belly: 1, style: 'hood', skirt: true, stoop: 0.24},
  priest: {skin: 0, hair: 0x8f8a86, top: 0x26242c, sleeve: 0x26242c, bottom: 0x211f27, shoe: 0x141216, w: 0.98, h: 1.07, belly: 1.05, style: 'tonsure', skirt: true},
  boy:    {skin: 3, hair: 0x9a4a22, top: 0x3f6f9a, sleeve: 0xd8cdb4, bottom: 0x6a4a30, shoe: 0x3a2616, w: 0.94, h: 0.665, belly: 1, style: 'mop', kid: true},
  girl:   {skin: 0, hair: 0xe0b050, top: 0xb0383c, sleeve: 0xefe6d2, bottom: 0xb0383c, shoe: 0x4a2620, w: 0.92, h: 0.655, belly: 1, style: 'braids', skirt: true, kid: true},
};
const HIP = 0.74, NECK = 0.55, SH = [0.183, 0.45], UP = 0.27, LOW = 0.25;

/* a smooth deformed ball: f(x,y,z) on the unit sphere returns the surface point */
function ball(bag, f, color, kind = 0, nu = 18, nv = 13) {
  const P = [], T = [];
  for (let j = 0; j <= nv; j++) {
    const a = j / nv * Math.PI, y = -Math.cos(a), r = Math.sin(a);
    for (let i = 0; i < nu; i++) { const b = i / nu * TAU; P.push(...f(Math.sin(b) * r, y, Math.cos(b) * r)); }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu;
    if (j > 0) T.push(a, b, d);
    if (j < nv - 1) T.push(a, d, c);
  }
  bag.mesh({P, T}, color, kind);
}
const oval = (bag, at, rx, ry, rz, color, kind = 0, nu = 9, nv = 6) => ball(bag, (x, y, z) => [at[0] + x * rx, at[1] + y * ry, at[2] + z * rz], color, kind, nu, nv);

// head space: origin at the neck, face +z, about 0.34 tall
function headBag(role, R, rnd) {
  const b = new Bag(), skin = SKIN[R.skin];
  const C = [0, 0.165, 0.005], RX = 0.142, RY = 0.165, RZ = 0.142;
  const surf = (x, y, z) => {
    const jaw = y < -0.2 ? 1 - (-y - 0.2) * (role === 'smith' ? 0.1 : 0.26) : 1;
    return [C[0] + x * RX * jaw, C[1] + y * RY, C[2] + z * RZ * (y < -0.4 ? 1 - (-y - 0.4) * 0.12 : 1)];
  };
  ball(b, surf, (x, y, z) => {
    const cheek = Math.min(Math.hypot(x - 0.075, (y - 0.135) * 1.2), Math.hypot(x + 0.075, (y - 0.135) * 1.2));
    const k = clamp(1 - cheek / 0.055, 0, 1) * (z > 0.06 ? 1 : 0);
    const a = rgb(skin), c = rgb(0xd8605a);
    return [lerp(a[0], c[0], k * 0.65), lerp(a[1], c[1], k * 0.65), lerp(a[2], c[2], k * 0.65)];
  }, 0, 20, 14);
  const front = (x, y) => C[2] + RZ * Math.sqrt(Math.max(0.05, 1 - (x / RX) ** 2 - ((y - C[1]) / RY) ** 2));
  for (const s of [-1, 1]) {
    const ex = s * 0.05, ey = 0.19, z = front(ex, ey);
    oval(b, [ex, ey, z - 0.008], 0.027, 0.029, 0.014, 0xf4efe4, 0, 8, 6);
    oval(b, [ex * 0.96, ey - 0.002, z + 0.006], 0.0155, 0.0185, 0.008, role === 'girl' || role === 'priest' ? 0x2f4a66 : 0x2a1a10, 0, 8, 6);
    b.gem([ex * 0.96 + 0.006, ey + 0.008, z + 0.0145], 0.0048, rgb(0xffffff, 1.6));
    const old = role === 'widow', br = old || role === 'priest' ? 0x9a948e : R.hair;
    b.tube([[s * 0.022, ey + 0.044 - (role === 'smith' ? 0.01 : 0), front(0.022, ey + 0.045) + 0.002], [s * 0.055, ey + 0.054, front(0.055, ey + 0.054) + 0.004], [s * 0.087, ey + 0.043 - (old ? 0.008 : 0), front(0.085, ey + 0.04)]], [0.0085, 0.009, 0.004], rgb(br, 0.8), 0, {sides: 5});
    oval(b, [s * 0.14, 0.165, -0.005], 0.022, 0.038, 0.03, skin);
  }
  const nose = role === 'smith' || role === 'farmer' || role === 'priest' ? 1.2 : R.kid ? 0.78 : 0.95;
  oval(b, [0, 0.15, front(0, 0.15) + 0.008], 0.026 * nose, 0.027 * nose, 0.028 * nose, rgb(skin, 0.93).map((v, i) => i === 0 ? v * 1.12 : v));
  const smile = role === 'widow' ? -0.008 : role === 'smith' ? 0.004 : 0.012;
  b.tube([[-0.033, 0.098 + smile, front(0.033, 0.1) + 0.001], [0, 0.098 - smile * 0.4, front(0, 0.097) + 0.004], [0.033, 0.098 + smile, front(0.033, 0.1) + 0.001]], [0.003, 0.0068, 0.003], rgb(0x8a3a34), 0, {sides: 5});

  // hair: a shell just outside the skull with a hairline
  const hair = R.style === 'hood' ? 0xc9c6c0 : R.hair;
  const shell = (line, grow, color, lumps = 0.012) => ball(b, (x, y, z) => {
    const under = y < line(x, z);
    const g = under ? 0.93 : grow + Math.sin(x * 23 + y * 9) * Math.cos(z * 19 - y * 13) * lumps / RX;
    const p = surf(x, y, z);
    return [C[0] + (p[0] - C[0]) * g, C[1] + (p[1] - C[1]) * g, C[2] + (p[2] - C[2]) * g];
  }, color, 3, 18, 13);
  if (R.style === 'mop') shell((x, z) => z > 0.45 ? 0.6 - 0.12 * Math.abs(Math.sin(x * 11)) : z > 0 ? 0.12 : -0.45, 1.1, rgb(hair), 0.02);
  if (R.style === 'bun') { shell((x, z) => z > 0.4 ? 0.55 + 0.18 * x * x : -0.35, 1.09, rgb(hair)); oval(b, [0, 0.26, -0.13], 0.078, 0.07, 0.066, hair, 3); }
  if (R.style === 'braids') {
    shell((x, z) => z > 0.4 ? 0.5 - 0.2 * Math.abs(x) : -0.3, 1.1, rgb(hair));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) oval(b, [s * (0.145 + i * 0.012), 0.12 - i * 0.052, -0.03 + i * 0.008], 0.036 - i * 0.004, 0.038, 0.033 - i * 0.003, rgb(hair, i % 2 ? 0.85 : 1.1), 3, 8, 6);
      oval(b, [s * 0.19, -0.09, -0.005], 0.032, 0.014, 0.03, 0xc7343c);
    }
  }
  if (R.style === 'tonsure') shell((x, z) => z > 0.25 ? 2 : -0.35, 1.07, rgb(hair));
  if (R.style === 'bald') shell((x, z) => z > 0.2 || Math.abs(x) < 0.5 && z > -0.3 ? 2 : -0.3, 1.05, rgb(hair));
  if (R.style === 'bald') { // the smith's great beard
    ball(b, (x, y, z) => {
      const w = y < 0 ? 1 - y * y * 0.45 : 1;
      const tuft = 1 + 0.09 * Math.sin(x * 17 + y * 11) * Math.sin(z * 13);
      return [x * 0.128 * w * tuft, 0.035 + y * (y < 0 ? 0.145 : 0.058) * tuft + x * x * 0.075, 0.07 + z * 0.085 * w * tuft];
    }, rgb(R.hair), 3, 18, 12);
    for (const s of [-1, 1]) b.tube([[0, 0.122, front(0, 0.122) + 0.02], [s * 0.05, 0.115, 0.168], [s * 0.105, 0.075, 0.13]], [0.022, 0.02, 0.004], rgb(R.hair, 1.15), 3, {sides: 6});
  }

  /* headgear */
  if (role === 'baker') {
    b.lathe([0, 0.27, -0.005], [[0.13, 0], [0.128, 0.06], [0.175, 0.11], [0.18, 0.16], [0.12, 0.2], [0.001, 0.21]], rgb(0xf4efe2), 8, {sides: 16, wob: (t, y) => y > 0.08 ? 1 + 0.07 * Math.sin(t * 7) : 1});
    b.lathe([0, 0.262, -0.005], [[0.136, 0], [0.138, 0.04]], rgb(0xd9d2c0), 8, {sides: 16});
  }
  if (role === 'farmer') {
    const at = [0, 0.272, -0.012];
    b.lathe(at, [[0.285, -0.012], [0.25, 0.012], [0.13, 0.022], [0.122, 0.085], [0.09, 0.135], [0.001, 0.145]], rgb(0xd8b25c), 3, {sides: 18, wob: (t, y) => y < 0 ? 1 + 0.05 * Math.sin(t * 5) + 0.03 * Math.sin(t * 13) : 1});
    b.lathe(at, [[0.001, -0.002], [0.285, -0.014]], rgb(0x9a7a38), 3, {sides: 18});
    b.lathe(at, [[0.134, 0.022], [0.128, 0.055]], rgb(0x8a2f2a), 8, {sides: 18});
  }
  if (role === 'boy') {
    b.lathe([0, 0.268, -0.01], [[0.152, 0], [0.165, 0.04], [0.11, 0.085], [0.001, 0.095]], rgb(0x56633a), 8, {sides: 14});
    oval(b, [0, 0.272, 0.15], 0.085, 0.014, 0.07, 0x48542f, 8);
    oval(b, [0, 0.366, -0.01], 0.02, 0.012, 0.02, 0x48542f, 8);
  }
  if (role === 'widow') {
    // a deep hood that frames the face, falling to the shoulders
    ball(b, (x, y, z) => {
      const open = z > 0.35 && y > -0.75 && y < 0.82;
      const g = open ? 0.9 : 1.22 + 0.035 * Math.sin(x * 9 + y * 7);
      const p = surf(x, y, z), droop = y < -0.3 ? 1 + (-y - 0.3) * 0.5 : 1;
      return [p[0] * g * droop, C[1] + (p[1] - C[1]) * g, C[2] + (p[2] - C[2]) * g - 0.012 + (y > 0.6 && z > 0 ? 0.03 : 0)];
    }, rgb(0x2b2434), 8, 22, 15);
    const rim = [];
    for (let i = 0; i <= 14; i++) { const a = -2.5 + i / 14 * 5; rim.push([Math.sin(a) * 0.15, 0.17 + Math.cos(a) * 0.178, front(Math.sin(a) * 0.125, 0.17 + Math.cos(a) * 0.14) + 0.022]); }
    b.tube(rim, 0.015, rgb(0x4a3f58), 8, {sides: 5});
  }
  if (role === 'priest') b.lathe([0, -0.02, 0], [[0.092, 0], [0.078, 0.05]], rgb(0xf2eee2), 8, {sides: 14});
  return b;
}

// torso space: origin at the hips
function bodyBag(role, R, rnd) {
  const b = new Bag(), w = R.w, belly = R.belly;
  const top = rgb(R.top), prof = [[0.135, -0.04], [0.15 * belly, 0.07], [0.148 * belly, 0.17], [0.14, 0.27], [0.162, 0.37], [0.165, 0.43], [0.12, 0.5], [0.062, 0.545], [0.055, 0.57]];
  b.lathe([0, 0, 0], prof, top, 8, {sides: 16, sx: w * 1.06, sz: 0.78 * (0.6 + 0.4 * w)});
  oval(b, [0, 0.54, 0], 0.056, 0.06, 0.056, SKIN[R.skin]);
  const front = y => { let i = 0; while (i < prof.length - 2 && prof[i + 1][1] < y) i++; const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; return lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1)) * 0.78 * (0.6 + 0.4 * w); };
  for (const s of [-1, 1]) oval(b, [s * SH[0] * w * 0.88, SH[1], 0], 0.064, 0.054, 0.062, rgb(R.sleeve), 8);
  // the skirt: hem height, flare and the profile aprons must stay outside of
  const hem = R.kid ? -0.4 : -0.66, flare = role === 'priest' ? 0.215 : 0.265;
  const skirt = [[flare, hem], [flare * 0.9, hem * 0.62], [0.172 * belly, hem * 0.22], [0.152 * belly, 0.06]];
  const skirtZ = y => {
    if (!R.skirt || y > 0.06) return 0;
    let i = 0; while (i < skirt.length - 2 && skirt[i + 1][1] < y) i++;
    const [r0, y0] = skirt[i], [r1, y1] = skirt[i + 1];
    return lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1)) * 0.84 * 1.04;
  };
  /* a panel hugging the front of the body, for aprons and tabards */
  const panel = (y0, y1, wTop, wBot, color, off = 0.012, kind = 8, rows = 6) => {
    const at = (i, j) => {
      const k = j / rows, y = lerp(y1, y0, k), hw = lerp(wTop, wBot, k), u = i / 4 * 2 - 1, x = u * hw;
      const r = Math.max(skirtZ(y), y < -0.04 ? front(-0.04) + (-0.04 - y) * 0.05 : front(y));
      const rx = Math.max(0.16 * belly * w, r / 0.84 * w);
      return V3(x, y, r * Math.sqrt(Math.max(0.1, 1 - (x / rx) ** 2)) + off);
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < 4; i++) b.quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), color, kind);
  };
  const belt = (y, color, h = 0.05) => b.lathe([0, y, 0], [[0.15 * belly + 0.008, -h / 2], [0.152 * belly + 0.012, 0], [0.149 * belly + 0.007, h / 2]], color, 8, {sides: 16, sx: w * 1.06, sz: 0.78 * (0.6 + 0.4 * w)});
  if (R.skirt) {
    b.lathe([0, 0, 0], skirt, rgb(role === 'baker' ? R.bottom : R.top, role === 'priest' ? 1 : 0.92), 8, {sides: 20, sx: w, sz: 0.84, wob: (t, y) => 1 + 0.055 * Math.sin(t * 9) * clamp(-y / 0.5, 0, 1)});
    b.lathe([0, 0, 0], [[0.02, hem + 0.1], [flare * 0.98, hem]], rgb(R.bottom, 0.4), 8, {sides: 20, sx: w, sz: 0.84});
  } else {
    b.lathe([0, 0, 0], [[0.11, -0.11], [0.142, -0.04], [0.146, 0.04]], rgb(R.bottom), 8, {sides: 14, sx: w, sz: 0.8});
    b.lathe([0, 0, 0], [[0.02, -0.1], [0.11, -0.11]], rgb(R.bottom, 0.6), 8, {sides: 14, sx: w, sz: 0.8});
  }
  if (role === 'smith') {
    panel(-0.34, 0.36, 0.1, 0.165, rgb(0x6a4128), 0.022);
    for (const s of [-1, 1]) b.tube([[s * 0.085, 0.35, front(0.35) + 0.028], [s * 0.1, 0.47, front(0.47) + 0.015], [s * 0.07, 0.53, 0.01]], 0.016, rgb(0x4a2a18), 8, {sides: 5});
    belt(0.06, rgb(0x2e1c10), 0.06);
    b.box([0, 0.06, front(0.06) + 0.035], [0.07, 0.055, 0.015], rgb(0xb89a50), 0, {ch: 0.006});
    for (const [x, l] of [[-0.11, 0.17], [-0.07, 0.13]]) b.beam([x, 0.02, front(0.0) + 0.035], [x - 0.02, 0.02 - l, front(0) + 0.05], 0.018, 0.018, rgb(0x34343a), 0, {ch: 0});
  }
  if (role === 'baker') {
    panel(-0.48, 0.26, 0.09, 0.17, rgb(0xf6f1e2), 0.03);
    panel(0.26, 0.4, 0.075, 0.08, rgb(0xf6f1e2), 0.012, 8, 2);
    belt(0.14, rgb(0xb0453a), 0.045);
    for (let i = 0; i < 5; i++) oval(b, [(rnd() - 0.5) * 0.18, -0.05 - rnd() * 0.3, front(0) + 0.06 + 0.02 * rnd()], 0.014, 0.01, 0.006, 0xfffdf4);
  }
  if (role === 'farmer') {
    panel(0.0, 0.27, 0.085, 0.11, rgb(R.bottom), 0.016);
    for (const s of [-1, 1]) {
      b.tube([[s * 0.075, 0.27, front(0.27) + 0.022], [s * 0.105, 0.43, front(0.43) + 0.016], [s * 0.085, 0.52, -0.01], [s * 0.04, 0.3, -front(0.3) - 0.012], [s * 0.06, 0.05, -front(0.05) - 0.01]], 0.017, rgb(R.bottom, 0.85), 8, {sides: 5});
      b.blob([s * 0.075, 0.262, front(0.262) + 0.034], [0.018, 0.018, 0.012], rgb(0xc8a850), 0, {detail: 1, smooth: true});
    }
    belt(0.04, rgb(0x5a3a20));
    b.lathe([0, 0.485, 0], [[0.1, 0], [0.082, 0.04], [0.064, 0.058]], rgb(0xb0383c), 8, {sides: 12});
    b.tri(V3(-0.055, 0.5, 0.09), V3(0, 0.39, front(0.39) + 0.022), V3(0.055, 0.5, 0.09), rgb(0xb0383c), 8);
  }
  if (role === 'widow') {
    ball(b, (x, y, z) => { const droop = y < 0 ? y * (z > 0.3 && Math.abs(x) < 0.5 ? 0.21 : 0.13) : y * 0.075; return [x * 0.245, 0.45 + droop, z * 0.17]; }, rgb(0x3f3450), 8, 18, 10);
    belt(0.07, rgb(0x17121c), 0.035);
    oval(b, [0, 0.41, 0.17], 0.026, 0.03, 0.012, 0xc8c2b4);
  }
  if (role === 'priest') {
    for (const s of [-1, 1]) {
      const at = [[s * 0.06, 0.53, front(0.53) + 0.02], [s * 0.078, 0.38, front(0.38) + 0.02], [s * 0.07, 0.15, front(0.15) + 0.022], [s * 0.08, -0.15, 0.175], [s * 0.095, -0.4, 0.205]];
      for (let i = 0; i < 4; i++) b.beam(at[i], at[i + 1], 0.06, 0.012, rgb(0x6a2a5a), 8, {ch: 0});
      b.box([s * 0.095, -0.34, 0.215], [0.012, 0.07, 0.006], rgb(0xd8b25c), 0, {ch: 0});
      b.box([s * 0.095, -0.34, 0.215], [0.045, 0.012, 0.006], rgb(0xd8b25c), 0, {ch: 0});
    }
    belt(0.12, rgb(0x0f0d12), 0.06);
    b.box([0, 0.33, front(0.33) + 0.03], [0.016, 0.09, 0.012], rgb(0xd8b25c), 0, {ch: 0.003});
    b.box([0, 0.345, front(0.345) + 0.03], [0.056, 0.016, 0.012], rgb(0xd8b25c), 0, {ch: 0.003});
  }
  if (role === 'boy') {
    for (const s of [-1, 1]) panel2(b, s);
    belt(0.03, rgb(0x3a2616), 0.045);
    for (let i = 0; i < 3; i++) b.blob([0, 0.14 + i * 0.11, front(0.14 + i * 0.11) + 0.012], [0.017, 0.017, 0.01], rgb(0xd8b25c), 0, {detail: 1, smooth: true});
    b.lathe([0, 0.49, 0], [[0.1, 0], [0.085, 0.045], [0.062, 0.06]], rgb(0xd86a2a), 8, {sides: 12});
    b.tube([[0.04, 0.51, 0.09], [0.08, 0.4, 0.15], [0.095, 0.3, 0.15]], [0.028, 0.026, 0.02], rgb(0xd86a2a), 8, {sides: 5});
  }
  if (role === 'girl') {
    panel(-0.33, 0.2, 0.07, 0.14, rgb(0xf4ecd8), 0.026);
    belt(0.13, rgb(0xf4ecd8), 0.04);
    b.lathe([0, 0.49, 0], [[0.11, 0], [0.085, 0.04], [0.06, 0.055]], rgb(0xf4ecd8), 8, {sides: 14, wob: t => 1 + 0.06 * Math.sin(t * 10)});
    for (const s of [-1, 1]) b.tube([[0, 0.13, -0.13], [s * 0.1, 0.17, -0.15], [s * 0.09, 0.09, -0.15], [0, 0.13, -0.13], [s * 0.05, -0.05, -0.17]], 0.018, rgb(0xf4ecd8), 8, {sides: 4});
  }
  return b;
}
// the boy's waistcoat fronts
function panel2(b, s) {
  const at = (x, y, z) => V3(s * x, y, z);
  const q = [at(0.035, 0.05, 0.128), at(0.13, 0.05, 0.095), at(0.14, 0.42, 0.098), at(0.06, 0.46, 0.108)];
  if (s > 0) b.quad(q[0], q[1], q[2], q[3], rgb(0x6a4a30), 8); else b.quad(q[1], q[0], q[3], q[2], rgb(0x6a4a30), 8);
}

function armBags(role, R, side) {
  const up = new Bag(), fore = new Bag(), skin = SKIN[R.skin];
  const w = R.w > 1.1 ? 1.25 : 1, sl = rgb(R.sleeve), puff = role === 'girl' || role === 'baker';
  up.tube([[0, 0.02, 0], [0, -UP * 0.45, 0], [0, -UP, 0]], [0.06 * w * (puff ? 1.2 : 1), 0.053 * w, 0.044 * w], sl, 8, {sides: 10});
  oval(up, [0, -UP, 0], 0.045 * w, 0.045 * w, 0.045 * w, role === 'smith' ? skin : sl, role === 'smith' ? 0 : 8, 8, 6);
  const wide = role === 'priest' || role === 'widow';
  const rolled = role === 'smith' || role === 'baker' || role === 'farmer';
  if (rolled) {
    fore.tube([[0, 0, 0], [0, -LOW * 0.5, 0.004], [0, -LOW, 0.006]], [0.044 * w, 0.041 * w, 0.028 * w], rgb(skin), 0, {sides: 10});
    fore.lathe([0, -0.075, 0], [[0.047 * w, 0], [0.056 * w, 0.025], [0.05 * w, 0.075]], sl, 8, {sides: 10});
  } else {
    fore.tube([[0, 0, 0], [0, -LOW * 0.5, 0.004], [0, -LOW + 0.03, 0.006]], wide ? [0.046, 0.052, 0.068] : [0.045, 0.04, 0.034], sl, 8, {sides: 10, tip: 0});
    fore.lathe([0, -LOW + 0.01, 0.006], wide ? [[0.05, 0], [0.07, 0.022]] : [[0.038, 0], [0.038, 0.035]], rgb(role === 'girl' || role === 'boy' ? 0xf4ecd8 : 0x55485e), 8, {sides: 10});
    fore.tube([[0, -LOW + 0.05, 0.006], [0, -LOW, 0.006]], 0.026, rgb(skin), 0, {sides: 8});
  }
  // a mitten hand with a thumb
  const hy = -LOW - 0.045;
  oval(fore, [0, hy, 0.008], 0.033 * w, 0.05 * w, 0.042 * w, skin, 0, 9, 7);
  fore.tube([[-side * 0.018, hy + 0.02, 0.028], [-side * 0.03, hy - 0.012, 0.052]], [0.017, 0.013], rgb(skin), 0, {sides: 6});
  const wood = rgb(0x8a6038), iron = rgb(0x45454e);
  // what they hold (in the hand, along +z when the forearm points forward)
  if (side < 0) {
    if (role === 'smith') { fore.beam([0, hy + 0.01, -0.06], [0, hy + 0.01, 0.27], 0.03, 0.03, wood, 2, {caps: true}); fore.box([0, hy + 0.01, 0.29], [0.075, 0.15, 0.085], iron, 0, {ch: 0.018}); }
    if (role === 'farmer') { // the fork stands across the fist: upright when the forearm is level
      fore.beam([0, hy, -0.74], [0, hy, 0.72], 0.033, 0.033, wood, 2, {caps: true, up: [0, 1, 0]});
      fore.beam([-0.09, hy, 0.73], [0.09, hy, 0.73], 0.028, 0.028, iron, 0, {caps: true, up: [0, 1, 0]});
      for (const x of [-0.085, 0, 0.085]) fore.tube([[x, hy, 0.73], [x, hy - 0.025, 0.85], [x, hy - 0.01, 0.98]], [0.014, 0.011, 0.001], iron, 0, {sides: 5});
    }
    if (role === 'widow') {
      fore.beam([0, hy - 0.5, 0.02], [0, hy + 0.3, 0.02], 0.028, 0.028, wood, 2, {caps: true});
      const rnd = mulberry32(5);
      for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rnd() * 0.085; fore.tube([[0, hy - 0.46, 0.02], [Math.cos(a) * r, hy - 0.7, 0.02 + Math.sin(a) * r * 0.6]], [0.009, 0.002], rgb(0xa8904f, 0.7 + rnd() * 0.6), 3, {sides: 3}); }
      fore.lathe([0, hy - 0.5, 0.02], [[0.032, 0], [0.028, 0.05]], rgb(0x6a2a2a), 8, {sides: 8});
    }
    if (role === 'baker') { oval(fore, [0, hy + 0.01, 0.085], 0.06, 0.05, 0.12, 0xc8863c); for (let i = -1; i <= 1; i++) oval(fore, [0, hy + 0.057, 0.085 + i * 0.055], 0.04, 0.008, 0.012, 0xe8bc70); }
    if (role === 'boy') { fore.beam([0, hy + 0.01, -0.05], [0, hy + 0.01, 0.42], 0.028, 0.028, wood, 2, {caps: true}); fore.beam([-0.07, hy + 0.01, 0.07], [0.07, hy + 0.01, 0.07], 0.024, 0.024, wood, 2, {caps: true}); }
  } else {
    if (role === 'priest') { fore.box([0, hy - 0.005, 0.085], [0.13, 0.05, 0.17], rgb(0x6a2a20), 0, {ch: 0.008}); fore.box([0.006, hy - 0.005, 0.09], [0.125, 0.034, 0.165], rgb(0xece2c8), 0, {ch: 0}); fore.box([0, hy + 0.022, 0.085], [0.016, 0.006, 0.08], rgb(0xd8b25c), 0, {ch: 0}); fore.box([0, hy + 0.022, 0.095], [0.05, 0.006, 0.016], rgb(0xd8b25c), 0, {ch: 0}); }
    if (role === 'girl') {
      const by = hy - 0.12;
      fore.lathe([0, by, 0.03], [[0.001, -0.02], [0.075, 0], [0.1, 0.06], [0.104, 0.075]], rgb(0xa8783c), 3, {sides: 12});
      const h = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI; h.push([0, by + 0.07 + Math.cos(a) * 0.09, 0.03 + Math.sin(a) * 0.098]); }
      fore.tube(h, 0.011, rgb(0x8a5a2a), 2, {sides: 5});
      const rnd = mulberry32(8);
      for (let i = 0; i < 12; i++) { const x = (rnd() - 0.5) * 0.13, z = 0.03 + (rnd() - 0.5) * 0.13; oval(fore, [x, by + 0.07 + rnd() * 0.035, z], 0.026, 0.022, 0.026, [0xd8323c, 0xf2c23c, 0xf0ece0, 0x8a6ae0, 0x557f31, 0x557f31][rnd() * 6 | 0], 0, 6, 4); }
    }
  }
  return [up, fore];
}

function legBag(role, R, side) {
  const b = new Bag(), w = R.w > 1.1 ? 1.18 : 1;
  const sock = role === 'boy' ? 0xd8cdb4 : role === 'girl' ? 0xf4ecd8 : R.bottom;
  b.tube([[0, 0.02, 0], [0, -0.34, 0.012], [0, -HIP + 0.1, 0]], [0.08 * w, 0.058 * w, 0.048 * w], rgb(R.skirt || role === 'boy' ? sock : R.bottom), 8, {sides: 10});
  if (role === 'boy') b.lathe([0, -0.33, 0.01], [[0.072, 0], [0.078, 0.04], [0.082, 0.2]], rgb(R.bottom), 8, {sides: 10});
  // boots: ankle shaft and a round toe
  const fy = -HIP;
  b.lathe([0, fy + 0.045, 0], [[0.066 * w, 0], [0.056 * w, 0.06], [0.064 * w, 0.13], [0.058 * w, 0.145]], rgb(R.shoe), 0, {sides: 10});
  ball(b, (x, y, z) => [x * 0.072 * w, fy + 0.045 + y * (y > 0 ? 0.052 : 0.045), 0.04 + z * 0.115], rgb(R.shoe), 0, 12, 8);
  b.lathe([0, fy, 0.04], [[0.07 * w, 0], [0.07 * w, 0.016]], rgb(0x140e0a), 0, {sides: 10, sz: 1.62});
  return b;
}

const cache = new Map();
function parts(role, seed) {
  const key = role + ':' + (seed % 3);
  let p = cache.get(key);
  if (p) return p;
  const base = ROLES[role], rnd = mulberry32(role.length * 97 + role.charCodeAt(0) * 13 + (seed % 3) * 7919 + 3);
  const R = {...base, skin: (base.skin + (seed % 3 === 2 ? 4 : seed % 3)) % SKIN.length};
  const armL = armBags(role, R, 1), armR = armBags(role, R, -1);
  p = {R, body: bodyBag(role, R, rnd).geometry(), head: headBag(role, R, rnd).geometry(), upL: armL[0].geometry(), foreL: armL[1].geometry(), upR: armR[0].geometry(), foreR: armR[1].geometry(), legL: legBag(role, R, 1).geometry(), legR: legBag(role, R, -1).geometry()};
  cache.set(key, p);
  return p;
}

const mix3 = (a, b, k) => { for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k; };

export function villagerModel({role = 'farmer', seed = 0} = {}) {
  if (!ROLES[role]) role = 'farmer';
  const P = parts(role, seed >>> 0), R = P.R, M = villageMaterial();
  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const mesh = geo => { const m = new THREE.Mesh(geo, M); m.castShadow = true; m.receiveShadow = true; return m; };
  root.add(tilt); tilt.add(body);
  body.add(mesh(P.body), head); head.position.y = NECK; head.add(mesh(P.head));
  if (R.kid) head.scale.setScalar(1.16);
  const arms = [1, -1].map(s => {
    const up = new THREE.Group(), fore = new THREE.Group();
    up.position.set(s * SH[0] * R.w, SH[1], 0); fore.position.y = -UP;
    up.add(mesh(s > 0 ? P.upL : P.upR), fore); fore.add(mesh(s > 0 ? P.foreL : P.foreR)); body.add(up);
    return {up, fore, s};
  });
  const legs = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.082 * R.w, HIP, 0); g.add(mesh(s > 0 ? P.legL : P.legR)); tilt.add(g); return {g, s}; });
  root.scale.setScalar(R.h);
  const offset = (seed % 17) * 0.37 + role.length * 0.9;

  root.userData.pose = (time = 0, o) => {
    const {speed = 0, state = 'idle', fallen = 0, scared = 0, attack = 0} = opts(o);
    // speed is a 0..1 gait; values above 1 are read as m/s (5.5 = a flat run)
    const t = time + offset, sp = clamp(speed > 1 ? speed / 5.5 : speed, 0, 1), sc = clamp(scared, 0, 1), fa = clamp(fallen, 0, 1);
    const moving = sp > 0.02, ph = t * (6 + 5.5 * sp);
    let pitch = (R.stoop || 0) + 0.015 * Math.sin(t * 1.7) + (moving ? 0.05 + 0.22 * sp : 0), twist = 0, roll = 0, lift = 0;
    let nod = -(R.stoop || 0) * 0.7, turn = Math.sin(t * 0.53) * 0.3, cock = Math.sin(t * 0.37) * 0.06;
    // each arm: [swing forward (negative x rotation), splay out, elbow bend, twist]
    const A = [[0.04 * Math.sin(t * 1.7), 0.14, 0.22, 0], [-0.04 * Math.sin(t * 1.7), 0.14, 0.22, 0]];
    const L = [0, 0], LY = [0, 0];
    // carried things
    if (role === 'farmer') mix3(A[1], [0.35, 0.22, 1.2], 1);
    if (role === 'widow') { mix3(A[1], [0.55, 0.1, 0.75], 1); mix3(A[0], [0.3, 0.05, 0.9], 1); }
    if (role === 'priest') mix3(A[0], [0.35, 0.05, 1.3], 1);
    if (role === 'girl') mix3(A[0], [0.25, 0.3, 1.25], 1);
    if (role === 'baker') mix3(A[1], [0.25, 0.14, 1.25], 1);

    if (state === 'work' && !moving) {
      const beat = (t * 1.25) % 1, w = Math.sin(t * 3.2);
      if (role === 'smith') { // raise, hang, slam
        const lift_ = beat < 0.6 ? Math.sin(beat / 0.6 * Math.PI / 2) : Math.max(0, 1 - (beat - 0.6) / 0.14);
        A[1] = [0.35 + 2.0 * lift_, 0.25, 0.45 + 0.9 * lift_, 0]; A[0] = [0.75, 0.05, 0.9, 0];
        pitch += 0.3 - 0.18 * lift_; nod += 0.2; turn = 0; twist = -0.15 * lift_;
      } else if (role === 'baker') { // kneading
        A[0] = [0.75 + 0.22 * w, 0.02, 0.85 - 0.3 * w, 0]; A[1] = [0.75 - 0.22 * w, 0.02, 0.85 + 0.3 * w, 0];
        pitch += 0.2 + 0.05 * Math.abs(w); nod += 0.18; turn *= 0.2;
      } else if (role === 'farmer') { // pitching hay
        const s = Math.sin(t * 2.2), up = Math.max(0, s);
        A[1] = [0.5 + 1.0 * up, 0.15, 0.9 - 0.2 * up, 0]; A[0] = [0.8 + 0.7 * up, -0.25, 0.8, 0];
        pitch += 0.38 - 0.42 * up; twist = 0.3 * s; turn = 0;
      } else if (role === 'widow') { // sweeping
        const s = Math.sin(t * 2.5);
        A[1] = [0.6 + 0.16 * s, 0.02 - 0.1 * s, 0.55, 0]; A[0] = [0.75 + 0.16 * s, -0.3, 0.8, 0];
        pitch += 0.1; twist = 0.28 * s; turn = 0; nod += 0.2;
      } else if (role === 'priest') { // reading, a hand raised in blessing now and then
        const bless = Math.pow(Math.max(0, Math.sin(t * 0.7)), 3);
        A[0] = [0.6, -0.05, 1.35, 0]; mix3(A[1], [1.3, 0.25, 1.0, 0], bless); nod += 0.24 * (1 - bless); turn *= 0.3;
      } else if (role === 'boy') { // swordplay with a stick
        const s = Math.sin(t * 4.2);
        A[1] = [1.25 + 0.75 * s, 0.3, 0.5 - 0.3 * s, 0]; A[0] = [-0.4, 0.7, 0.9, 0];
        twist = 0.3 * s; L[0] = 0.45; L[1] = -0.4; lift = Math.max(0, Math.sin(t * 8.4)) * 0.04;
      } else { // hopscotch
        const hop = Math.abs(Math.sin(t * 4));
        lift = hop * 0.16; A[1] = [0.3, 0.5 + 0.35 * hop, 0.3, 0]; cock = 0.18 * Math.sin(t * 2);
        const which = Math.sin(t * 2) > 0 ? 0 : 1; L[which] = -0.6; LY[which] = 0.1;
      }
    } else if ((state === 'talk' || state === 'chat') && !moving) {
      const g = Math.sin(t * 2.6);
      mix3(A[role === 'priest' ? 1 : 0], [0.7 + 0.25 * g, 0.3, 1.25 + 0.3 * Math.sin(t * 4.1), 0], 0.8);
      turn = 0.1 * Math.sin(t * 1.3); nod += 0.08 * Math.sin(t * 3.4);
    }
    if (state === 'cheer') {
      const w = Math.sin(t * 8);
      A[0] = [2.75, 0.45 + 0.22 * w, 0.35 + 0.3 * w, 0]; A[1] = [2.75, 0.45 - 0.22 * w, 0.35 - 0.3 * w, 0];
      lift = moving ? lift : Math.max(0, Math.sin(t * 6)) * 0.13; nod = -0.3; pitch = (R.stoop || 0) * 0.4 - 0.05; cock = 0.1 * w;
    }
    if (moving) {
      const amp = 0.38 + 0.6 * sp;
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1;
        L[i] = Math.sin(ph) * amp * s; LY[i] = Math.max(0, Math.cos(ph) * s) * (0.05 + 0.13 * sp);
        const carry = (role === 'farmer' && i) || (role === 'widow') || (role === 'girl' && !i) || (role === 'priest' && !i) || (role === 'baker' && i);
        if (!carry) { A[i][0] += -Math.sin(ph) * amp * 0.9 * s; A[i][2] += 0.3 + 0.8 * sp; }
      }
      lift += Math.abs(Math.sin(ph)) * (0.025 + 0.06 * sp); twist += Math.sin(ph) * 0.1; roll = Math.cos(ph) * 0.03; turn *= 0.3;
    }
    if (attack > 0) { const a = clamp(attack, 0, 1), up = a < 0.5 ? a * 2 : Math.max(0, 1 - (a - 0.5) * 5); mix3(A[1], [0.6 + 2.1 * up, 0.25, 0.5, 0], a < 0.95 ? 1 : 0); }
    if (sc > 0) { // hands clutched to the head
      const s = Math.sin(t * 17) * 0.1;
      for (let i = 0; i < 2; i++) { const [a, sp_, e, tw] = A[i]; A[i] = [lerp(a, 2.45 + s * (i ? -1 : 1), sc), lerp(sp_, 0.62, sc), lerp(e, 2.2, sc), lerp(tw, -0.55, sc)]; }
      pitch += 0.12 * sc; nod = lerp(nod, -0.15, sc); turn = lerp(turn, Math.sin(t * 7) * 0.55, sc);
    }
    const cower = state === 'cower' && !moving ? 1 : 0;
    if (cower) { pitch += 0.42; nod += 0.22; L[0] = 0.5; L[1] = -0.3; lift -= 0.07; turn *= 0.3; twist = Math.sin(t * 23) * 0.04; }
    if (fa > 0) { // topples onto their back, limbs loose
      for (let i = 0; i < 2; i++) { mix3(A[i], [0.4, 1.25 - i * 0.3, 0.5, 0], fa); L[i] = lerp(L[i], i ? -0.25 : 0.15, fa); LY[i] *= 1 - fa; }
      lift *= 1 - fa; nod = lerp(nod, 0.1, fa); turn = lerp(turn, 0.6, fa); pitch = lerp(pitch, 0, fa); twist *= 1 - fa;
    }
    const k = fa * fa * (3 - 2 * fa);
    tilt.rotation.x = -Math.PI / 2 * k; tilt.position.y = 0.17 * k;
    body.position.y = HIP + lift; body.rotation.set(pitch, twist, roll, 'YXZ');
    head.rotation.set(nod - pitch * 0.35, turn - twist * 0.6, cock, 'YXZ');
    arms.forEach(({up, fore, s}, i) => {
      const [swing, splay, elbow, tw] = A[i];
      up.rotation.set(-swing, s * tw, s * splay, 'YXZ');
      fore.rotation.x = -elbow;
    });
    legs.forEach(({g}, i) => { g.rotation.x = -L[i]; g.position.y = HIP + lift * 0.9 + LY[i]; });
  };
  root.userData.role = role;
  root.userData.pose(0);
  return root;
}
