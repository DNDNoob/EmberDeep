// A North American raccoon as a signed-distance model, ray-marched in its own frame the way the Still Wood birds are
// (src/assets/sdf-bird.js). The mask, the pale muzzle, the dark paws and the ringed tail are the field's materials, not a texture.
// Catalog model sdfRaccoonModel({scale}), re-exported by creatures.js. Feet sit near y=0. pose(t,{phase,sniff,wag}).
import * as THREE from 'three';
import {adaptPose} from '../lib/anim.js';

const boxGeo = new THREE.BoxGeometry(1.8, 1.5, 3.1);
boxGeo.translate(0, 0.48, -0.12);

const VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = `
precision highp float;
uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform vec3 uCam;
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uFog;
uniform float uFogD;
uniform float uTime;
uniform float uPhase;
uniform float uSniff;
uniform float uWag;
uniform float uSteps;
uniform float uShadow;
uniform float uAo;
uniform float uBump;
varying vec3 vPos;

vec2 H(float d, float id) { return vec2(d, id); }
vec2 uMin2(vec2 a, vec2 b) { return a.x <= b.x ? a : b; }
vec2 uSmin(vec2 a, vec2 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / max(k, 1e-4), 0.0, 1.0);
  float d = mix(b.x, a.x, h) - k * h * (1.0 - h);
  return vec2(d, h > 0.5 ? a.y : b.y);
}
vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// t = 0 at the rump, 1 at the black tip. Thick, drooping, then a little lift at the end.
float headPitch() { return -0.34 + uSniff * 0.42; }
vec3 headPivot() { return vec3(0.0, 0.33, 0.20); }
vec3 skullOff() { return vec3(0.0, 0.0, 0.10); }
vec3 headLocal(vec3 p) {
  return rotX(p - headPivot(), headPitch()) - skullOff();
}
vec3 headWorld(vec3 h) {
  return headPivot() + rotX(h + skullOff(), -headPitch());
}

vec3 tailAt(float t) {
  float wag = sin(uTime * 1.45 + t * 1.6) * uWag * t * t;
  float y = 0.20 - smoothstep(0.0, 0.58, t) * 0.12 + smoothstep(0.78, 1.0, t) * 0.03;
  float z = -0.24 - t * 0.86;
  return vec3(wag, y, z);
}
float tailRadius(float t) {
  float bush = sin(clamp(t, 0.0, 1.0) * 3.14159);
  return (0.06 + bush * 0.09) * (1.0 - smoothstep(0.8, 1.0, t) * 0.4);
}

vec2 leg(vec3 p, vec3 hip, float swing, float side, float front) {
  float lift = smoothstep(0.2, 1.0, swing) * 0.065;
  float reach = swing * (front > 0.5 ? 0.04 : 0.03);
  float thick = front > 0.5 ? 0.042 : 0.055;
  vec3 knee = hip + vec3(side * 0.006, -0.058, (front - 0.5) * 0.018 + reach * 0.3);
  vec3 pawC = vec3(hip.x + side * 0.018, 0.016 + lift, hip.z + (front > 0.5 ? 0.085 : -0.045) + reach);
  vec3 ankle = vec3(pawC.x, pawC.y + 0.018, pawC.z - 0.008);
  float thigh = sdCapsule(p, hip, knee, thick);
  float shin = sdCapsule(p, knee, ankle, thick * 0.58);
  vec3 pawP = p - pawC;
  float paw = sdEllipsoid(pawP, vec3(front > 0.5 ? 0.05 : 0.044, 0.016, 0.055));
  for (int i = 0; i < 4; i++) {
    float u = (float(i) - 1.5) * 0.016;
    paw = min(paw, sdEllipsoid(pawP - vec3(u + side * 0.004, -0.002, 0.048), vec3(0.012, 0.008, 0.018)));
  }
  vec2 limb = uSmin(H(thigh, 0.0), H(shin, 6.0), 0.028);
  return uSmin(limb, H(paw, 6.0), 0.018);
}

vec2 tailField(vec3 p) {
  vec2 t = H(1e5, 7.0);
  for (int i = 0; i < 10; i++) {
    float u = float(i) / 9.0;
    t = uSmin(t, H(sdSphere(p - tailAt(u), tailRadius(u)), 7.0), 0.07);
  }
  return t;
}

float coat(vec3 p, float d, float id) {
  if (id > 3.5 && id < 6.5) return d;
  float n = noise(vec2(p.x * 22.0 + p.y * 11.0, p.z * 18.0));
  return d - 0.0035 - n * 0.004;
}

vec2 raccoon(vec3 p) {
  float breath = sin(uTime * 1.5) * 0.003;
  // low belly, high arch over the middle of the back, round haunches
  vec2 body = H(sdCapsule(p, vec3(0.0, 0.22 + breath, -0.14), vec3(0.0, 0.38 + breath, 0.0), 0.102), 0.0);
  body = uSmin(body, H(sdCapsule(p, vec3(0.0, 0.38 + breath, 0.0), vec3(0.0, 0.25, 0.12), 0.096), 0.0), 0.05);
  body = uSmin(body, H(sdEllipsoid(p - vec3(0.0, 0.20, -0.15), vec3(0.155, 0.10, 0.13)), 0.0), 0.05);
  body = uSmin(body, H(sdEllipsoid(p - vec3(0.0, 0.21, 0.08), vec3(0.135, 0.09, 0.11)), 0.0), 0.045);
  body = uSmin(body, H(sdEllipsoid(p - vec3(0.0, 0.135, 0.0), vec3(0.115, 0.048, 0.13)), 0.0), 0.04);
  body = uSmin(body, H(sdCapsule(p, vec3(0.0, 0.24, 0.10), vec3(0.0, 0.31, 0.20), 0.07), 0.0), 0.04);

  vec3 h = headLocal(p);
  float skull = sdEllipsoid(h, vec3(0.140, 0.104, 0.098));
  float muzzle = sdEllipsoid(h - vec3(0.0, -0.040, 0.082), vec3(0.050, 0.036, 0.055));
  float chin = sdEllipsoid(h - vec3(0.0, -0.062, 0.055), vec3(0.042, 0.022, 0.038));
  float nose = min(
    sdEllipsoid(h - vec3(0.0, -0.020, 0.128), vec3(0.022, 0.015, 0.016)),
    sdEllipsoid(h - vec3(0.0, -0.010, 0.120), vec3(0.016, 0.010, 0.012))
  );
  vec2 head = uSmin(H(skull, 2.0), H(muzzle, 2.0), 0.04);
  head = uSmin(head, H(chin, 2.0), 0.03);
  head = uSmin(head, H(nose, 4.0), 0.01);
  for (int s = 0; s < 2; s++) {
    float side = s == 0 ? -1.0 : 1.0;
    head = uSmin(head, H(sdEllipsoid(h - vec3(side * 0.058, 0.040, 0.062), vec3(0.036, 0.012, 0.016)), 2.0), 0.018);
  }
  body = uSmin(body, head, 0.045);

  vec2 ears = H(1e5, 3.0);
  for (int s = 0; s < 2; s++) {
    float side = s == 0 ? -1.0 : 1.0;
    vec3 e = h - vec3(side * 0.090, 0.096, -0.008);
    e = rotZ(e, side * -0.42);
    e = rotX(e, -0.2);
    float ear = sdEllipsoid(e, vec3(0.042, 0.046, 0.016));
    float cup = sdEllipsoid(e - vec3(0.0, -0.006, 0.010), vec3(0.022, 0.026, 0.010));
    ears = uMin2(ears, H(max(ear, -cup), 3.0));
  }
  body = uSmin(body, ears, 0.014);

  vec2 eyes = H(1e5, 5.0);
  for (int s = 0; s < 2; s++) {
    float side = s == 0 ? -1.0 : 1.0;
    vec3 c = h - vec3(side * 0.064, 0.002, 0.086);
    eyes = uMin2(eyes, H(sdSphere(c, 0.024), 5.0));
  }
  body = uMin2(body, eyes);

  float ph = uPhase * 6.2831853;
  vec2 legs = H(1e5, 6.0);
  legs = uMin2(legs, leg(p, vec3(-0.10, 0.17, 0.12), sin(ph), -1.0, 1.0));
  legs = uMin2(legs, leg(p, vec3( 0.10, 0.17, 0.12), sin(ph + 3.14159), 1.0, 1.0));
  legs = uMin2(legs, leg(p, vec3(-0.11, 0.16, -0.12), sin(ph + 3.14159), -1.0, 0.0));
  legs = uMin2(legs, leg(p, vec3( 0.11, 0.16, -0.12), sin(ph), 1.0, 0.0));
  body = uSmin(body, legs, 0.03);
  body = uSmin(body, tailField(p), 0.055);

  vec2 hair = H(1e5, 8.0);
  for (int s = 0; s < 2; s++) {
    float side = s == 0 ? -1.0 : 1.0;
    for (int i = 0; i < 3; i++) {
      vec3 root = headWorld(vec3(side * 0.046, -0.032, 0.09));
      float fy = float(i) - 1.0;
      vec3 tip = root + vec3(side * 0.18, fy * 0.06, 0.02 + fy * 0.015);
      hair = uMin2(hair, H(sdCapsule(p, root, tip, 0.0036), 8.0));
    }
  }
  body = uMin2(body, hair);
  body.x = coat(p, body.x, body.y);
  return body;
}

vec2 mapR(vec3 p) {
  float box = max(max(abs(p.x) - 0.62, abs(p.y - 0.28) - 0.48), abs(p.z + 0.28) - 1.15);
  if (box > 0.35) return H(box, 0.0);
  return raccoon(p);
}
float mapD(vec3 p) { return mapR(p).x; }

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0014, -0.0014);
  return normalize(e.xyy * mapD(p + e.xyy) + e.yyx * mapD(p + e.yyx) + e.yxy * mapD(p + e.yxy) + e.xxx * mapD(p + e.xxx));
}
float softShadow(vec3 ro, vec3 rd) {
  if (uShadow < 0.5) return 1.0;
  float res = 1.0;
  float t = 0.03;
  int steps = int(uShadow);
  for (int i = 0; i < 10; i++) {
    if (i >= steps) break;
    float h = mapD(ro + rd * t);
    if (h < 0.002) return 0.25;
    res = min(res, 12.0 * h / t);
    t += clamp(h, 0.02, 0.2);
    if (t > 2.2) break;
  }
  return clamp(res, 0.28, 1.0);
}
float ambientOcclusion(vec3 p, vec3 n) {
  if (uAo < 0.5) return 1.0;
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 1; i <= 4; i++) {
    float h = 0.018 * float(i);
    occ += (h - mapD(p + n * h)) * sca;
    sca *= 0.8;
  }
  return clamp(1.0 - 1.6 * occ, 0.0, 1.0);
}

float tailParam(vec3 p) {
  float best = 1e5;
  float bt = 0.0;
  for (int i = 0; i <= 16; i++) {
    float t = float(i) / 16.0;
    float d = length(p - tailAt(t));
    if (d < best) { best = d; bt = t; }
  }
  return bt;
}

vec3 fur(vec3 p, vec3 n) {
  float grit = noise(vec2(p.y * 28.0 + p.x * 16.0, p.z * 22.0));
  float clump = noise(vec2(p.z * 11.0 + p.y * 7.0, p.x * 9.0));
  float speckle = noise(vec2(p.x * 46.0 + p.z * 31.0, p.y * 52.0));
  vec3 dark = vec3(0.16, 0.14, 0.12);
  vec3 ash = vec3(0.62, 0.60, 0.56);
  vec3 warm = vec3(0.42, 0.34, 0.26);
  vec3 col = mix(dark, ash, smoothstep(0.28, 0.78, grit));
  col = mix(col, warm, clump * 0.45);
  col = mix(col, vec3(0.78, 0.76, 0.70), smoothstep(0.62, 0.92, speckle) * 0.7);
  col = mix(col, dark * 0.7, smoothstep(0.72, 0.95, 1.0 - speckle) * 0.35);
  float spine = exp(-abs(p.x) * 16.0) * smoothstep(0.15, 0.55, n.y);
  col = mix(col, vec3(0.10, 0.09, 0.08), spine * 0.72);
  float belly = smoothstep(-0.15, -0.7, n.y);
  col = mix(col, vec3(0.86, 0.82, 0.74), belly * 0.82);
  return col;
}

vec3 shadeCoat(vec3 p, vec3 n, float id) {
  vec3 col = fur(p, n);
  vec3 h = headLocal(p);
  bool ear = id > 2.5 && id < 3.5;
  bool nose = id > 3.5 && id < 4.5;
  bool paw = id > 5.5 && id < 6.5;
  bool tail = id > 6.5 && id < 7.5;
  bool hair = id > 7.5;
  if (!ear && !tail && !hair && !nose) {
    float sock = smoothstep(0.17, 0.04, p.y) * smoothstep(0.05, 0.10, abs(p.x));
    col = mix(col, vec3(0.07, 0.06, 0.055), sock * 0.85);
  }
  if (!ear && !tail && length(h) < 0.32) {
    float ax = abs(h.x);
    // Crown stays the grizzle. The pale brow is only a band over the mask.
    float brow = smoothstep(0.012, 0.032, h.y) * (1.0 - smoothstep(0.055, 0.085, h.y));
    brow *= 1.0 - smoothstep(0.09, 0.14, ax);
    brow *= smoothstep(-0.04, 0.02, h.z);
    // Mask: thin across the bridge, flaring down the cheeks, stopping before the ear and the nose leather.
    float lower = -0.12;
    float upper = 0.046;
    float inY = smoothstep(lower, lower + 0.028, h.y) * (1.0 - smoothstep(upper, upper + 0.016, h.y));
    float inZ = smoothstep(-0.12, -0.035, h.z) * (1.0 - smoothstep(0.11, 0.145, h.z));
    float mask = inY * inZ;
    float muzzle = smoothstep(0.055, 0.105, h.z) * (1.0 - smoothstep(-0.02, 0.005, h.y));
    muzzle *= 1.0 - smoothstep(0.032, 0.068, ax);
    float chinW = smoothstep(-0.03, -0.065, h.y) * smoothstep(0.0, 0.07, h.z);
    chinW *= 1.0 - smoothstep(0.04, 0.08, ax);
    float white = max(muzzle, chinW);
    col = mix(col, vec3(0.95, 0.92, 0.86), brow * (1.0 - mask));
    col = mix(col, vec3(0.03, 0.027, 0.025), mask * (1.0 - white));
    col = mix(col, vec3(0.97, 0.95, 0.90), white * (1.0 - mask * 0.25));
    float slash = smoothstep(0.028, 0.04, h.y) * (1.0 - smoothstep(0.048, 0.062, h.y));
    slash *= smoothstep(0.02, 0.04, ax) * (1.0 - smoothstep(0.07, 0.10, ax));
    slash *= smoothstep(0.02, 0.07, h.z);
    col = mix(col, vec3(0.96, 0.93, 0.88), slash);
  }
  if (ear) {
    float rim = smoothstep(0.045, 0.105, h.y);
    float inner = clamp(dot(n, normalize(vec3(0.0, -0.2, 1.0))) * 0.5 + 0.5, 0.0, 1.0);
    col = mix(vec3(0.18, 0.16, 0.14), vec3(0.95, 0.92, 0.86), clamp(rim * 0.9 + inner * 0.4, 0.0, 1.0));
  }
  if (nose) col = vec3(0.025, 0.02, 0.018);
  if (paw) {
    float sock = smoothstep(0.11, 0.04, p.y);
    col = mix(fur(p, n) * 0.55, vec3(0.05, 0.045, 0.04), 0.35 + sock * 0.65);
  }
  if (tail) {
    float t = tailParam(p);
    float w = fract(t * 6.0 + 0.04);
    float ring = smoothstep(0.02, 0.12, w) * (1.0 - smoothstep(0.40, 0.52, w));
    vec3 light = vec3(0.83, 0.80, 0.74);
    vec3 dark = vec3(0.045, 0.04, 0.038);
    col = mix(light, dark, ring);
    col = mix(fur(p, n), col, smoothstep(0.0, 0.12, t));
    col = mix(col, dark, smoothstep(0.84, 0.96, t));
    col *= 0.86 + 0.22 * noise(vec2(t * 30.0, p.x * 24.0 + p.y * 18.0));
  }
  if (hair) col = vec3(0.96, 0.94, 0.90);
  return col;
}

vec3 shadeR(vec3 p, vec3 rd, vec2 hit) {
  vec3 n = calcNormal(p);
  if (uBump > 0.5 && (hit.y < 3.5 || hit.y > 6.5)) {
    float hair = noise(vec2(p.x * 70.0, p.z * 40.0 + p.y * 20.0));
    vec3 up = normalize(vec3(0.0, 0.2, 1.0));
    n = normalize(n + (hair - 0.5) * cross(n, up) * 0.22);
  }
  if (hit.y > 4.5 && hit.y < 5.5) {
    vec3 hEye = headLocal(p);
    float side = hEye.x >= 0.0 ? 1.0 : -1.0;
    vec3 e = (hEye - vec3(side * 0.064, 0.002, 0.086)) / 0.024;
    float glint = 1.0 - smoothstep(0.12, 0.42, length(e.xy - vec2(-0.28, 0.32)));
    float catchL = pow(clamp(dot(n, normalize(uSun - rd)), 0.0, 1.0), 36.0);
    return vec3(0.012, 0.01, 0.01) + vec3(0.95, 0.93, 0.88) * max(glint, catchL);
  }
  vec3 albedo = shadeCoat(p, n, hit.y);
  float ndl = dot(n, uSun);
  float wrap = clamp((ndl + 0.22) / 1.22, 0.0, 1.0);
  float sh = softShadow(p + n * 0.02, uSun);
  float occ = ambientOcclusion(p, n);
  vec3 amb = mix(vec3(0.38, 0.36, 0.34), vec3(0.72, 0.70, 0.66), n.y * 0.5 + 0.5);
  float fre = pow(clamp(1.0 - dot(n, -rd), 0.0, 1.0), 2.6);
  vec3 col = albedo * (wrap * sh * uSunCol * 1.02 + amb * occ);
  col += vec3(0.85, 0.82, 0.76) * fre * 0.035;
  if (hit.y > 3.5 && hit.y < 4.5) col += uSunCol * pow(clamp(dot(reflect(-uSun, n), -rd), 0.0, 1.0), 24.0) * 0.35;
  return col;
}

void main() {
  vec3 ro = uCam;
  vec3 rd = normalize(vPos - ro);
  float t = 0.001;
  bool hitB = false;
  vec2 bh = H(1e5, 0.0);
  int steps = int(uSteps);
  for (int i = 0; i < 96; i++) {
    if (i >= steps) break;
    vec3 pos = vPos + rd * t;
    if (abs(pos.x) > 1.15 || pos.y < -0.45 || pos.y > 1.4 || pos.z < -1.9 || pos.z > 1.7 || t > 6.5) break;
    bh = mapR(pos);
    if (bh.x < 0.0012 + t * 0.0004) { hitB = true; break; }
    t += max(bh.x * 0.72, 0.0014);
  }
  if (!hitB) discard;
  vec3 pos = vPos + rd * t;
  vec3 col = shadeR(pos, rd, bh);
  vec4 hitW = uModel * vec4(pos, 1.0);
  float dist = length(cameraPosition - hitW.xyz);
  float fog = 1.0 - exp(-uFogD * uFogD * dist * dist);
  col = mix(col, uFog, clamp(fog, 0.0, 1.0));
  vec4 clip = uProj * uView * hitW;
  gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const _inv = new THREE.Matrix4();
const _cam = new THREE.Vector3();
const _sun = new THREE.Vector3();
const _pos = new THREE.Vector3();
const SUN_W = new THREE.Vector3(28, 40, 18).normalize();

/**
 * A raccoon about 0.38 m at the shoulder before scale. pose(t,{phase,sniff,wag}):
 * phase is the walk cycle (0 stands), sniff dips the nose (0..1), wag is how far the tail swings.
 */
export function sdfRaccoonModel({scale = 1} = {}, low = false) {
  const uniforms = {
    uCam: { value: new THREE.Vector3(0, 0.4, 2) },
    uModel: { value: new THREE.Matrix4() },
    uView: { value: new THREE.Matrix4() },
    uProj: { value: new THREE.Matrix4() },
    uSun: { value: SUN_W.clone() },
    uSunCol: { value: new THREE.Color(0xfff3e0).multiplyScalar(1.15) },
    uFog: { value: new THREE.Color(0x9a9a9a) },
    uFogD: { value: low ? 0.04 : 0.02 },
    uTime: { value: 0 },
    uPhase: { value: 0 },
    uSniff: { value: 0 },
    uWag: { value: 0.35 },
    uSteps: { value: low ? 40 : 80 },
    uShadow: { value: low ? 0 : 8 },
    uAo: { value: low ? 0 : 1 },
    uBump: { value: low ? 0 : 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    toneMapped: true,
    fog: false,
  });
  const mesh = new THREE.Mesh(boxGeo, material);
  mesh.scale.setScalar(scale);
  mesh.frustumCulled = true;
  mesh.name = 'Raccoon';
  mesh.onBeforeRender = (_r, scene, camera) => {
    mesh.updateWorldMatrix(true, false);
    uniforms.uModel.value.copy(mesh.matrixWorld);
    uniforms.uView.value.copy(camera.matrixWorldInverse);
    uniforms.uProj.value.copy(camera.projectionMatrix);
    _inv.copy(mesh.matrixWorld).invert();
    _cam.copy(camera.position).applyMatrix4(_inv);
    uniforms.uCam.value.copy(_cam);
    _sun.copy(SUN_W).transformDirection(_inv);
    uniforms.uSun.value.copy(_sun);
    if (scene.fog && scene.fog.density) uniforms.uFogD.value = scene.fog.density;
    const dist = camera.position.distanceTo(mesh.getWorldPosition(_pos));
    const far = dist > 18;
    uniforms.uSteps.value = low ? (far ? 28 : 48) : (far ? 40 : 84);
    uniforms.uShadow.value = !low && dist < 12 ? 8 : 0;
    uniforms.uAo.value = !low && dist < 14 ? 1 : 0;
    uniforms.uBump.value = dist < 10 ? 1 : 0;
  };
  mesh.userData.pose = (time, phase = 0, sniff = 0, wag = 0.35) => {
    uniforms.uTime.value = time || 0;
    uniforms.uPhase.value = phase || 0;
    uniforms.uSniff.value = sniff || 0;
    uniforms.uWag.value = wag == null ? 0.35 : wag;
  };
  return adaptPose(mesh, ['phase', 'sniff', 'wag']);
}
