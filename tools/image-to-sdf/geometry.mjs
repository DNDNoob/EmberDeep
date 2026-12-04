export const HALF_SIZE = 0.8;
export const SHAPES = ['rounded box', 'rounded cylinder'];
export const INPUT_SIZE = 72;
const PROBES = 16;
export const FEATURE_COUNT = 1 + 4 * PROBES;

export function distanceField(shape, [hx, hy, hz, roundness]) {
  const r = Math.min(hx, hy, hz) * roundness;
  if (shape === 0) {
    return (x, y, z) => {
      const a = Math.abs(x) - hx + r;
      const b = Math.abs(y) - hy + r;
      const c = Math.abs(z) - hz + r;
      const u = Math.max(a, 0), v = Math.max(b, 0), w = Math.max(c, 0);
      return Math.sqrt(u * u + v * v + w * w) + Math.min(Math.max(a, b, c), 0) - r;
    };
  }
  return (x, y, z) => {
    const a = Math.sqrt(x * x + z * z) - hx + r;
    const b = Math.abs(y) - hy + r;
    const u = Math.max(a, 0), v = Math.max(b, 0);
    return Math.sqrt(u * u + v * v) + Math.min(Math.max(a, b), 0) - r;
  };
}

export function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function randomShape(random) {
  const kind = Math.floor(2 * random());
  const x = 0.27 + 0.53 * random();
  const y = 0.27 + 0.53 * random();
  const z = kind === 0 ? 0.27 + 0.53 * random() : x;
  const scale = HALF_SIZE / Math.max(x, y, z);
  return {kind, params: [x * scale, y * scale, z * scale, 0.04 + 0.36 * random()]};
}

export function render(kind, params, size = INPUT_SIZE, yawDegrees = 38, rgb = false) {
  return renderField(distanceField(kind, params), size, yawDegrees, rgb);
}

export function renderField(sdf, size, yawDegrees, rgb, {pitchDegrees = 24, stepScale = 1, span = 2.8} = {}) {
  const yaw = yawDegrees * Math.PI / 180;
  const pitch = pitchDegrees * Math.PI / 180;
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const [dx, dy, dz] = [sy * cp, sp, cy * cp];
  const pixels = new Uint8Array(size * size * (rgb ? 3 : 1));
  const maxSteps = Math.ceil(64 / stepScale);
  for (let row = 0; row < size; row++) {
    const v = (0.5 - (row + 0.5) / size) * span;
    for (let col = 0; col < size; col++) {
      const u = ((col + 0.5) / size - 0.5) * span;
      const ox = cy * u - sy * sp * v;
      const oy = cp * v;
      const oz = -sy * u - cy * sp * v;
      const index = row * size + col;
      let x, y, z, hit = false;
      for (let t = 2.5, step = 0; t >= -2.5 && step < maxSteps; step++) {
        x = ox + dx * t;
        y = oy + dy * t;
        z = oz + dz * t;
        const distance = sdf(x, y, z);
        if (distance < 0.0005) {
          hit = true;
          break;
        }
        t -= distance * stepScale;
      }
      if (!rgb) {
        pixels[index] = hit ? 255 : 0;
        continue;
      }
      if (!hit) {
        pixels.set([22, 29, 41], index * 3);
        continue;
      }
      const e = 0.001;
      const nx = sdf(x + e, y, z) - sdf(x - e, y, z);
      const ny = sdf(x, y + e, z) - sdf(x, y - e, z);
      const nz = sdf(x, y, z + e) - sdf(x, y, z - e);
      const light = Math.max(0, (0.24 * nx + 0.83 * ny + 0.50 * nz) / Math.hypot(nx, ny, nz));
      const shade = 0.32 + 0.68 * light;
      pixels.set([Math.round(130 * shade), Math.round(221 * shade), Math.round(204 * shade)], index * 3);
    }
  }
  return pixels;
}

function scan(mask, size, first, last, axis, swap) {
  const at = i => swap ? mask[i * size + axis] : mask[axis * size + i];
  let start = first;
  while (start <= last && !at(start)) start++;
  if (start > last) return [0, 0];
  let end = last;
  while (!at(end)) end--;
  const length = last + 1 - first;
  return [2 * (start - first) / length - 1, 2 * (end + 1 - first) / length - 1];
}

export function silhouetteFeatures(mask, size) {
  let left = size, right = -1, top = size, bottom = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!mask[y * size + x]) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const width = right - left + 1, height = bottom - top + 1;
  if (width < 8 || height < 8) throw new Error('The silhouette is empty or too small.');
  const features = [Math.log2(width / height)];
  for (let i = 0; i < PROBES; i++) {
    const fraction = (i + 0.5) / PROBES;
    features.push(...scan(mask, size, left, right, top + Math.floor(height * fraction), false));
    features.push(...scan(mask, size, top, bottom, left + Math.floor(width * fraction), true));
  }
  return features;
}
