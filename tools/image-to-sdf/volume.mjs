// Squared Euclidean distance transform. Each pass builds the lower envelope of
// parabolas for one grid axis, including lines with no seeds in that pass.
export function squaredDistances(solid, dimensions, target) {
  const [nx, ny, nz] = dimensions;
  const data = new Float32Array(solid.length);
  // Along the initial axis the only finite seed costs are zero. Two linear
  // scans find the nearest seed without building the parabola envelope.
  for (let row = 0; row < solid.length; row += nx) {
    let seed = -Infinity;
    for (let x = 0; x < nx; x++) {
      if (solid[row + x] === target) seed = x;
      data[row + x] = (x - seed) ** 2;
    }
    seed = Infinity;
    for (let x = nx - 1; x >= 0; x--) {
      if (solid[row + x] === target) seed = x;
      data[row + x] = Math.min(data[row + x], (seed - x) ** 2);
    }
  }
  const size = Math.max(nx, ny, nz);
  const line = new Float32Array(size);
  const sites = new Int32Array(size);
  const breaks = new Float64Array(size + 1);
  for (const [axis, stride] of [[1, nx], [2, nx * ny]]) {
    const length = dimensions[axis];
    if (length === 1) continue;
    for (let z = 0; z < (axis === 2 ? 1 : nz); z++) {
      for (let y = 0; y < (axis === 1 ? 1 : ny); y++) {
        for (let x = 0; x < nx; x++) {
          const base = x + nx * (y + ny * z);
          let last = -1;
          for (let p = 0; p < length; p++) {
            const cost = data[base + p * stride];
            line[p] = cost;
            if (!Number.isFinite(cost)) continue;
            let cut = -Infinity;
            while (last >= 0) {
              const q = sites[last];
              cut = (cost + p * p - line[q] - q * q) / (2 * (p - q));
              if (cut > breaks[last]) break;
              last--;
            }
            last++;
            sites[last] = p;
            breaks[last] = last === 0 ? -Infinity : cut;
          }
          if (last < 0) continue;
          breaks[last + 1] = Infinity;
          let site = 0;
          for (let p = 0; p < length; p++) {
            while (breaks[site + 1] < p) site++;
            const q = sites[site];
            data[base + p * stride] = (p - q) ** 2 + line[q];
          }
        }
      }
    }
  }
  return data;
}

export function signedGrid(solid, dimensions) {
  const outside = squaredDistances(solid, dimensions, 1);
  const inside = squaredDistances(solid, dimensions, 0);
  for (let i = 0; i < solid.length; i++) outside[i] = solid[i]
    ? 0.5 - Math.sqrt(inside[i])
    : Math.sqrt(outside[i]) - 0.5;
  return outside;
}

const silhouetteDistanceCache = new WeakMap();
export function silhouetteDistance(silhouette) {
  const existing = silhouetteDistanceCache.get(silhouette);
  if (existing) return existing;
  const {mask, width, height, bounds} = silhouette;
  const [left, top, right, bottom] = bounds;
  const size = bottom - top + 1;
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  const samples = signedGrid(mask, [width, height, 1]);
  const distance = (u, y) => {
    const col = cx + u * size, row = cy - y * size;
    const x = Math.max(0, Math.min(col, width - 1)), v = Math.max(0, Math.min(row, height - 1));
    const i = Math.min(width - 2, Math.floor(x)), j = Math.min(height - 2, Math.floor(v));
    const a = x - i, b = v - j;
    const p = i + j * width;
    const d = (1 - b) * ((1 - a) * samples[p] + a * samples[p + 1]) +
      b * ((1 - a) * samples[p + width] + a * samples[p + width + 1]);
    if (x === col && row === v) return d / size;
    return Math.hypot(d, x - col, v - row) / size;
  };
  silhouetteDistanceCache.set(silhouette, distance);
  return distance;
}

function projection({yaw, silhouette}) {
  const {mask, width, bounds} = silhouette;
  const [left, top, right, bottom] = bounds;
  const pixelsPerUnit = bottom - top + 1;
  const centerX = (left + right + 1) / 2;
  const centerY = (top + bottom + 1) / 2;
  const halfWidth = (right - left + 1) / (2 * pixelsPerUnit);
  const angle = yaw * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    c, s, halfWidth,
    accepts(x, y, z) {
      const u = c * x - s * z;
      if (Math.abs(u) >= halfWidth || Math.abs(y) >= 0.5) return false;
      const col = Math.floor(centerX + pixelsPerUnit * u);
      const row = Math.floor(centerY - pixelsPerUnit * y);
      return mask[row * width + col] === 1;
    },
  };
}

function smoothDistance(samples, dimensions) {
  const [nx, ny, nz] = dimensions;
  let input = samples, output = new Float32Array(samples.length);
  for (const [axis, stride] of [[0, 1], [1, nx], [2, nx * ny]]) {
    for (let z = 0; z < nz; z++) {
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const i = x + nx * (y + ny * z);
          const coord = axis === 0 ? x : axis === 1 ? y : z;
          output[i] = coord === 0 || coord === dimensions[axis] - 1
            ? input[i]
            : (input[i - stride] + 4 * input[i] + input[i + stride]) / 6;
        }
      }
    }
    [input, output] = [output, input];
  }
  return Int16Array.from(input, distance => (distance < 0 ? -1 : 1) * Math.max(1, Math.round(Math.abs(distance))));
}

function resolveCheckerboards(samples, [nx, ny, nz]) {
  const layer = nx * ny;
  let changed;
  do {
    changed = false;
    for (let z = 1; z < nz - 1; z++) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 1; x < nx - 1; x++) {
          const i = x + nx * y + layer * z;
          changed = resolveFace(i, 1, nx) || changed;
          changed = resolveFace(i, 1, layer) || changed;
          changed = resolveFace(i, nx, layer) || changed;
        }
      }
    }
  } while (changed);

  function resolveFace(a, u, v) {
    const b = a + u, c = a + v, d = a + u + v;
    const inside = samples[a] < 0;
    if ((samples[d] < 0) !== inside || (samples[b] < 0) === inside || (samples[c] < 0) === inside) return false;
    // EmberDeep surface nets share one vertex per cell. Join the inside
    // corners across ambiguous faces by moving the closest outside sample.
    const [p, q] = inside ? [b, c] : [a, d];
    samples[samples[p] <= samples[q] ? p : q] = -1;
    return true;
  }
}

function volumeDomain(views, resolution, depthRatio) {
  const projections = views.map(projection);
  const halfWidth = projections[0].halfWidth;
  const measuredDepth = Math.min(...projections.filter(({s}) => Math.abs(s) > 0.15)
    .map(({c, s, halfWidth: width}) => (width + Math.abs(c) * halfWidth) / Math.abs(s)));
  const halfDepth = Number.isFinite(measuredDepth) ? measuredDepth : halfWidth * depthRatio;
  const halfSizes = [halfWidth, 0.5, halfDepth];
  const step = 2 * Math.max(...halfSizes) / (resolution - 1);
  // An odd grid puts one sample on each center plane and leaves a positive border.
  const offsets = halfSizes.map(half => Math.ceil(half / step) + 3);
  const dimensions = offsets.map(offset => 2 * offset + 1);
  return {projections, halfDepth, step, offsets, dimensions, depthEstimated: !Number.isFinite(measuredDepth)};
}

function expandBounds(low, high, i, j, k) {
  low[0] = Math.min(low[0], i);
  low[1] = Math.min(low[1], j);
  low[2] = Math.min(low[2], k);
  high[0] = Math.max(high[0], i);
  high[1] = Math.max(high[1], j);
  high[2] = Math.max(high[2], k);
}

function packVolume({dimensions, offsets, step, depthEstimated}, solid, low, high, continuous) {
  if (high.some((end, axis) => end <= low[axis])) {
    throw new Error('The views have too little overlapping volume. Check their angles and alignment or try a higher resolution.');
  }
  const cell = 1.6 / Math.max(...high.map((end, axis) => end - low[axis] + 1));
  const origin = offsets.map(offset => -offset * cell);
  const distances = signedGrid(solid, dimensions);
  // Interpolation uses 64 quantization steps per cell.
  for (let i = 0; i < distances.length; i++) distances[i] *= 64;
  const samples = continuous
    ? preserveCrossings(distances, continuous, solid, dimensions, step)
    : smoothDistance(distances, dimensions);
  if (!samples.some(value => value < 0)) throw new Error('No volume remains after smoothing. Try a higher resolution.');
  resolveCheckerboards(samples, dimensions);
  return {dimensions, cell, origin, samples, scale: cell / step, depthEstimated};
}

function preserveCrossings(distances, continuous, solid, [nx, ny, nz], step) {
  const layer = nx * ny;
  const samples = Int16Array.from(distances, Math.round);
  const factor = 64 / step;
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = x + nx * y + layer * z;
        const value = solid[i];
        const crosses =
          (x > 0 && value !== solid[i - 1]) || (x + 1 < nx && value !== solid[i + 1]) ||
          (y > 0 && value !== solid[i - nx]) || (y + 1 < ny && value !== solid[i + nx]) ||
          (z > 0 && value !== solid[i - layer]) || (z + 1 < nz && value !== solid[i + layer]);
        if (crosses) {
          // The values at both ends of a sign-changing edge determine its zero crossing.
          samples[i] = (value ? -1 : 1) * Math.max(1, Math.round(Math.abs(continuous[i]) * factor));
        }
      }
    }
  }
  return samples;
}

export function reconstruct(views, resolution, depthRatio, keep = () => true) {
  const domain = volumeDomain(views, resolution, depthRatio);
  const {projections, halfDepth, offsets, step, dimensions: [nx, ny, nz]} = domain;
  const solid = new Uint8Array(nx * ny * nz);
  const low = [nx, ny, nz], high = [-1, -1, -1];
  for (let k = 0; k < nz; k++) {
    const z = (k - offsets[2]) * step;
    if (Math.abs(z) >= halfDepth && k !== offsets[2]) continue;
    for (let j = 0; j < ny; j++) {
      const y = (j - offsets[1]) * step;
      for (let i = 0; i < nx; i++) {
        const x = (i - offsets[0]) * step;
        if (!projections.every(view => view.accepts(x, y, z)) || !keep(x, y, z)) continue;
        solid[i + nx * (j + ny * k)] = 1;
        expandBounds(low, high, i, j, k);
      }
    }
  }
  return packVolume(domain, solid, low, high);
}

function cachedOffsets(offset, stride, [nx, ny, nz], offsets, step) {
  const mx = Math.ceil((nx - 1) / stride) + 1, my = Math.ceil((ny - 1) / stride) + 1;
  const mz = Math.ceil((nz - 1) / stride) + 1;
  const layer = mx * my;
  const cache = new Float32Array(layer * mz).fill(NaN);
  function sample(x, y, z, index) {
    const hit = cache[index];
    if (Number.isFinite(hit)) return hit;
    return cache[index] = offset((x * stride - offsets[0]) * step, (y * stride - offsets[1]) * step, (z * stride - offsets[2]) * step);
  }
  const mix = (a, b, t) => a + (b - a) * t;
  return (i, j, k) => {
    const x = Math.min(mx - 2, Math.floor(i / stride)), u = i / stride - x;
    const y = Math.min(my - 2, Math.floor(j / stride)), v = j / stride - y;
    const z = Math.min(mz - 2, Math.floor(k / stride)), w = k / stride - z;
    const a = x + mx * y + layer * z, b = a + layer;
    const lower = mix(mix(sample(x, y, z, a), sample(x + 1, y, z, a + 1), u),
      mix(sample(x, y + 1, z, a + mx), sample(x + 1, y + 1, z, a + mx + 1), u), v);
    const upper = mix(mix(sample(x, y, z + 1, b), sample(x + 1, y, z + 1, b + 1), u),
      mix(sample(x, y + 1, z + 1, b + mx), sample(x + 1, y + 1, z + 1, b + mx + 1), u), v);
    return mix(lower, upper, w);
  };
}

export function reconstructContinuous(views, resolution, depthRatio, refine, {refinementStride = 1} = {}) {
  const domain = volumeDomain(views, resolution, depthRatio);
  const {projections, halfDepth, offsets, step, dimensions: [nx, ny, nz]} = domain;
  const projected = views.map(({silhouette}, i) => {
    const {c, s} = projections[i];
    const distance = silhouetteDistance(silhouette);
    return (x, y, z) => distance(c * x - s * z, y);
  });
  const solid = new Uint8Array(nx * ny * nz);
  const continuous = new Float32Array(solid.length);
  const low = [nx, ny, nz], high = [-1, -1, -1];
  const interpolate = refinementStride > 1 && refine?.offset
    ? cachedOffsets(refine.offset, refinementStride, domain.dimensions, offsets, step) : null;
  for (let k = 0; k < nz; k++) {
    const z = (k - offsets[2]) * step;
    for (let j = 0; j < ny; j++) {
      const y = (j - offsets[1]) * step;
      for (let i = 0; i < nx; i++) {
        const x = (i - offsets[0]) * step;
        let distance = Math.abs(z) - halfDepth;
        for (const sample of projected) distance = Math.max(distance, sample(x, y, z));
        if (refine && distance <= 2 * step) {
          if (interpolate) distance += Math.max(0, interpolate(i, j, k));
          else distance = Math.max(distance, refine(x, y, z));
        }
        const index = i + nx * (j + ny * k);
        continuous[index] = distance;
        if (distance < 0) {
          solid[index] = 1;
          expandBounds(low, high, i, j, k);
        }
      }
    }
  }
  return packVolume(domain, solid, low, high, continuous);
}

// Kept self-contained so the same implementation runs in a generated module.
export function sampleField([nx, ny, nz], cell, [ox, oy, oz], samples) {
  const layer = nx * ny;
  return (x, y, z) => {
    const gx = (x - ox) / cell, gy = (y - oy) / cell, gz = (z - oz) / cell;
    const cx = Math.max(0, Math.min(nx - 1, gx));
    const cy = Math.max(0, Math.min(ny - 1, gy));
    const cz = Math.max(0, Math.min(nz - 1, gz));
    const i = Math.min(nx - 2, Math.floor(cx));
    const j = Math.min(ny - 2, Math.floor(cy));
    const k = Math.min(nz - 2, Math.floor(cz));
    const u = cx - i, v = cy - j, w = cz - k;
    const a = i + nx * j + layer * k;
    const b = a + layer;
    const lower = (1 - v) * ((1 - u) * samples[a] + u * samples[a + 1]) +
      v * ((1 - u) * samples[a + nx] + u * samples[a + nx + 1]);
    const upper = (1 - v) * ((1 - u) * samples[b] + u * samples[b + 1]) +
      v * ((1 - u) * samples[b + nx] + u * samples[b + nx + 1]);
    const distance = ((1 - w) * lower + w * upper) / 64;
    if (gx === cx && gy === cy && gz === cz) return distance * cell;
    return Math.hypot(distance, gx - cx, gy - cy, gz - cz) * cell;
  };
}

export function exportVolume({dimensions, origin, cell, samples}) {
  const bytes = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) bytes.writeInt16LE(samples[i], 2 * i);
  const data = bytes.toString('base64').match(/.{1,100}/g);
  const bounds = [...origin, ...origin.map((start, i) => start + cell * (dimensions[i] - 1))];
  return `// Generated by image-to-sdf photo. Y up, negative inside, front faces +Z.
export const bounds = ${JSON.stringify(bounds)};
export const cell = ${cell};
const encoded = [
${data.map(chunk => '  ' + JSON.stringify(chunk)).join(',\n')}
].join('');
const binary = atob(encoded);
const samples = new Int16Array(binary.length / 2);
for (let i = 0; i < samples.length; i++) {
  samples[i] = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
}
const sampleField = ${sampleField.toString()};
export const sdf = sampleField(${JSON.stringify(dimensions)}, cell, ${JSON.stringify(origin)}, samples);
`;
}
