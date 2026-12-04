import {distanceField, randomSource, renderField} from './geometry.mjs';
import {signedGrid} from './volume.mjs';

export const VIEW_ANGLES = [0, 90, 45, 180];
export const FAMILIES = ['lantern', 'bottle', 'stool'];
const GRID = [53, 61, 53];
const PITCH = 0.02;

function body(kind, x, y, z, roundness, py, px = 0, pz = 0) {
  const field = distanceField(kind, [x, y, z, roundness]);
  return (qx, qy, qz) => field(qx - px, qy - py, qz - pz);
}

export function proceduralProp(family, random, varied = false) {
  const range = (lo, hi) => lo + (hi - lo) * random();
  let parts;
  if (family === 'lantern') {
    const radius = range(0.18, 0.27);
    const ring = range(0.11, 0.15);
    const wire = range(0.025, 0.039);
    const ringY = 0.5 - ring - wire;
    parts = [
      body(1, radius, 0.083, radius, 0.28, -0.417),
      body(1, radius * range(0.77, 0.89), 0.24, radius * range(0.89, 0.96), 0.50, -0.14),
      body(1, radius * range(0.98, 1.12), 0.048, radius * 1.12, 0.45, 0.12),
      body(1, range(0.065, 0.094), 0.065, 0.094, 0.32, 0.19),
      (x, y, z) => Math.hypot(Math.hypot(x, y - ringY) - ring, z) - wire,
    ];
  } else if (family === 'bottle') {
    const radius = range(0.18, 0.31);
    const shoulder = range(0.07, 0.22);
    const neck = range(0.062, 0.109);
    const halfBody = (shoulder + 0.5) / 2;
    parts = [
      body(1, radius, halfBody, radius, range(0.44, 0.78), shoulder - halfBody),
      body(1, neck, (0.46 - shoulder + 0.04) / 2, neck, 0.32, (0.46 + shoulder - 0.04) / 2),
      body(1, neck * range(1.05, 1.29), 0.05, neck * 1.29, 0.32, 0.45),
    ];
  } else {
    const w = range(0.28, 0.43), d = range(0.24, 0.40);
    const seat = range(0.06, 0.11);
    const foot = range(0.047, 0.078);
    const inset = range(0.73, 0.87);
    const halfLeg = 0.5 - seat * 0.80;
    parts = [body(0, w, seat, d, range(0.34, 0.71), 0.5 - seat)];
    for (const x of [-w * inset, w * inset]) {
      for (const z of [-d * inset, d * inset]) {
        parts.push(body(1, foot, halfLeg, foot, 0.35, halfLeg - 0.5, x, z));
      }
    }
  }
  if (varied) {
    if (family === 'lantern') {
      const width = range(0.035, 0.07);
      for (const x of [-0.17, 0.17]) parts.push(body(0, width, 0.19, width, 0.35, -0.13, x, 0.13));
    } else if (family === 'bottle') {
      const bulge = range(0.17, 0.25);
      parts.push(body(1, bulge, 0.055, bulge, 0.35, -0.38));
    } else {
      const rail = range(0.026, 0.039);
      parts.push(body(0, 0.23, rail, rail, 0.42, -0.21, 0, 0.21));
    }
  }
  return (x, y, z) => {
    let distance = Infinity;
    for (const part of parts) distance = Math.min(distance, part(x, y, z));
    return distance;
  };
}

export function makeView(sdf, yaw, size, {stepScale = 1} = {}) {
  const rendered = renderField(sdf, size, yaw, false, {pitchDegrees: 0, span: 1.42, stepScale});
  let left = size, top = size, right = -1, bottom = -1;
  const mask = Uint8Array.from(rendered, (value, i) => {
    if (!value) return 0;
    const x = i % size, y = Math.floor(i / size);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
    return 1;
  });
  return {yaw, silhouette: {mask, width: size, height: size, bounds: [left, top, right, bottom]}};
}

export function* generateProps(seed, count, variantRate = 0) {
  const random = randomSource(seed);
  for (let index = 0; index < count; index++) {
    const family = FAMILIES[index % FAMILIES.length];
    const sdf = proceduralProp(family, random, variantRate > 0 && random() < variantRate);
    const size = 92 + Math.floor(37 * random());
    yield {family, sdf, views: VIEW_ANGLES.map(yaw => makeView(sdf, yaw, size))};
  }
}

// Re-distance the union's actual surface on a finer grid for training labels.
export function trainingGrid(sdf) {
  const [nx, ny, nz] = GRID;
  const solid = new Uint8Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    const z = coordinate(k, nz);
    for (let j = 0; j < ny; j++) {
      const y = coordinate(j, ny);
      for (let i = 0; i < nx; i++) solid[i + nx * (j + ny * k)] = Number(sdf(coordinate(i, nx), y, z) < 0);
    }
  }
  const distances = signedGrid(solid, GRID);
  return {
    length: distances.length,
    targetAt(index) { return distances[index] * PITCH; },
    coordinatesAt(index) {
      return [
        coordinate(index % nx, nx),
        coordinate(Math.floor(index / nx) % ny, ny),
        coordinate(Math.floor(index / (nx * ny)), nz),
      ];
    },
  };
}

function coordinate(index, size) {
  return (index - (size - 1) / 2) * PITCH;
}
