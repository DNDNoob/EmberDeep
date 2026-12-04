import {readFileSync, writeFileSync} from 'node:fs';
import {cudaOptimize} from './cuda.mjs';
import {randomSource} from './geometry.mjs';
import {generateProps, trainingGrid, VIEW_ANGLES} from './prop-data.mjs';
import {silhouetteDistance} from './volume.mjs';

export const MULTIVIEW_WEIGHTS = new URL('./multiview-weights.json', import.meta.url);
export const VIEW_SETS = [[0], [0, 90], [0, 90, 45], [0, 90, 180]];
const PROFILE_ROWS = [0.38, 0.22, 0.0, -0.22, -0.38];
const VIEW_FEATURES = 4 + PROFILE_ROWS.length;
const INPUTS = 4 + VIEW_FEATURES * VIEW_ANGLES.length;
const HIDDEN = 28;
const START_2 = HIDDEN * (INPUTS + 1);
const START_3 = START_2 + HIDDEN * (HIDDEN + 1);
const WEIGHTS = START_3 + HIDDEN + 1;
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

function encodeView({yaw, silhouette}) {
  const {mask, width, bounds} = silhouette;
  const [left, top, right, bottom] = bounds;
  const size = bottom - top + 1;
  const cy = (top + bottom) / 2;
  const angle = yaw * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  const profile = PROFILE_ROWS.map(y => {
    const row = Math.round(cy - size * y) * width;
    let count = 0;
    for (let col = left; col <= right; col++) count += mask[row + col];
    return count / size;
  });
  return {c, s, profile, distance: silhouetteDistance(silhouette)};
}

function featuresFor(views) {
  return (x, y, z, output) => {
    output[0] = Math.abs(x) * 2;
    output[1] = y * 2;
    output[2] = Math.abs(z) * 2;
    let hull = -1;
    for (let i = 0; i < views.length; i++) {
      const view = views[i];
      const offset = 4 + i * VIEW_FEATURES;
      if (!view) {
        output.fill(0, offset, offset + VIEW_FEATURES);
        continue;
      }
      const {c, s, distance, profile} = view;
      const u = c * x - s * z;
      const d = distance(u, y);
      hull = Math.max(hull, d);
      output[offset] = 1;
      output[offset + 1] = clamp(d * 10, -2, 2);
      output[offset + 2] = clamp(distance(0, y) * 10, -2, 2);
      output[offset + 3] = Math.abs(u) * 2;
      output.set(profile, offset + 4);
    }
    output[3] = clamp(hull * 10, -2, 2);
    return hull;
  };
}

function dense(weights, input, offset, output) {
  const stride = input.length + 1;
  for (let j = 0; j < output.length; j++) {
    let value = weights[offset + input.length];
    for (let i = 0; i < input.length; i++) value += input[i] * weights[offset + i];
    output[j] = Math.max(0, value);
    offset += stride;
  }
}

function forward(weights, input, one, two) {
  dense(weights, input, 0, one);
  dense(weights, one, START_2, two);
  let result = weights[START_3 + HIDDEN];
  for (let i = 0; i < HIDDEN; i++) result += two[i] * weights[START_3 + i];
  return result;
}

function backward(weights, gradient, input, output, delta, inputDelta, offset) {
  inputDelta.fill(0);
  for (let j = 0; j < output.length; j++) {
    const dz = output[j] > 0 ? delta[j] : 0;
    for (let i = 0; i < input.length; i++) {
      gradient[offset + i] += dz * input[i];
      inputDelta[i] += dz * weights[offset + i];
    }
    gradient[offset + input.length] += dz;
    offset += input.length + 1;
  }
}

export function loadMultiview(path = MULTIVIEW_WEIGHTS) {
  const checkpoint = JSON.parse(readFileSync(path, 'utf8'));
  if (checkpoint.version !== 1 || !Array.isArray(checkpoint.weights) ||
      checkpoint.weights.length !== WEIGHTS || !checkpoint.weights.every(Number.isFinite)) {
    throw new Error('Expected a version 1 multiview-weights checkpoint.');
  }
  return Float64Array.from(checkpoint.weights);
}

export function learnedDistance(weights, views) {
  const features = featuresFor(VIEW_ANGLES.map(yaw => {
    const view = views.find(item => item.yaw === yaw);
    return view ? encodeView(view) : undefined;
  }));
  const input = new Float32Array(INPUTS);
  const one = new Float32Array(HIDDEN), two = new Float32Array(HIDDEN);
  const correction = () => clamp(forward(weights, input, one, two) / 10, 0, 0.22) - 0.0075;
  const distance = (x, y, z) => {
    const base = features(x, y, z, input);
    return base + correction();
  };
  distance.offset = (x, y, z) => {
    features(x, y, z, input);
    return correction();
  };
  return distance;
}

export function learnedFilter(weights, views) {
  const distance = learnedDistance(weights, views);
  return (x, y, z) => distance(x, y, z) < 0;
}

function makeExamples(dataset, seed, shouldStop) {
  const examples = [];
  const random = randomSource(seed ^ 21244);
  for (const {sdf, views} of dataset) {
    if (shouldStop()) return null;
    const grid = trainingGrid(sdf);
    const encoded = views.map(encodeView);
    for (const angles of VIEW_SETS) {
      const features = featuresFor(encoded.map((view, i) => angles.includes(VIEW_ANGLES[i]) ? view : undefined));
      let collected = 0;
      while (collected < 128) {
        const index = Math.floor(random() * grid.length);
        const label = grid.targetAt(index);
        if (Math.abs(label) > 0.095 && random() > 0.15) continue;
        const input = new Float32Array(INPUTS);
        const base = features(...grid.coordinatesAt(index), input);
        if (base > 0.024 || (base < -0.11 && random() > 0.35)) continue;
        examples.push({input, target: clamp((label - base) * 10, -0.25, 2.2)});
        collected++;
      }
    }
  }
  return examples;
}

export function trainMultiview({
  count, epochs, path, log = console.log, dataSeed = 383129, seed = 93812,
  learningRate = 0.0022, initialWeights, shouldStop = () => false,
  device = 'cpu', deadline = null, variantRate = 0, dataset,
}) {
  log(`Generating calibrated views and signed-distance training points from ${count} procedural props.`);
  const examples = makeExamples(dataset ?? generateProps(dataSeed, count, variantRate), seed ^ 93812, shouldStop);
  if (!examples || shouldStop()) return false;
  const random = randomSource(seed);
  let shuffleSeed = seed >>> 0;
  const weights = initialWeights ? initialWeights.slice() : Float64Array.from({length: WEIGHTS}, (_, i) => {
    const value = random();
    shuffleSeed = value * 2 ** 32;
    return (value - 0.5) * (i < START_3 ? 0.37 : 0.08);
  });
  if (device === 'cuda') {
    const result = cudaOptimize(examples, {inputs: INPUTS, hidden: HIDDEN, weights, shuffleSeed, epochs, learningRate, deadline});
    if (result.stopped || shouldStop()) return false;
    log(`Finished ${epochs} optimizer epochs on ${result.gpu} in ${result.optimizerSeconds.toFixed(2)} s.`);
    saveCheckpoint(result.weights, {trainingDevice: result.gpu, optimizerSeconds: result.optimizerSeconds});
    return true;
  }
  const started = performance.now();
  const gradient = new Float64Array(WEIGHTS);
  const momentum = new Float64Array(WEIGHTS), variance = new Float64Array(WEIGHTS);
  const one = new Float32Array(HIDDEN), two = new Float32Array(HIDDEN);
  const dOne = new Float32Array(HIDDEN), dTwo = new Float32Array(HIDDEN), dInput = new Float32Array(INPUTS);
  const order = Array.from(examples.keys());
  let step = 0;
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    let absoluteError = 0;
    const rate = learningRate * (0.22 + 0.78 * (1 + Math.cos(Math.PI * epoch / epochs)) / 2);
    for (let start = 0; start < order.length; start += 96) {
      if (shouldStop()) return false;
      const end = Math.min(start + 96, order.length);
      gradient.fill(0);
      for (let i = start; i < end; i++) {
        const {input, target} = examples[order[i]];
        const error = forward(weights, input, one, two) - target;
        absoluteError += Math.abs(error);
        const delta = clamp(error, -0.25, 0.25);
        gradient[START_3 + HIDDEN] += delta;
        for (let k = 0; k < HIDDEN; k++) {
          gradient[START_3 + k] += delta * two[k];
          dTwo[k] = delta * weights[START_3 + k];
        }
        backward(weights, gradient, one, two, dTwo, dOne, START_2);
        backward(weights, gradient, input, one, dOne, dInput, 0);
      }
      step++;
      const bias1 = 1 - 0.9 ** step, bias2 = 1 - 0.999 ** step;
      for (let i = 0; i < weights.length; i++) {
        const g = gradient[i] / (end - start);
        momentum[i] = 0.9 * momentum[i] + 0.1 * g;
        variance[i] = 0.999 * variance[i] + 0.001 * g * g;
        weights[i] -= rate * (momentum[i] / bias1) / (Math.sqrt(variance[i] / bias2) + 1e-8);
      }
    }
    if ((epoch + 1) % 5 === 0 || epoch + 1 === epochs) {
      log(`Epoch ${epoch + 1}/${epochs}, mean absolute residual error ${(absoluteError / examples.length / 10).toFixed(4)}.`);
    }
  }
  if (shouldStop()) return false;
  saveCheckpoint(weights, {trainingDevice: 'CPU', optimizerSeconds: (performance.now() - started) / 1000});
  return true;

  function saveCheckpoint(values, hardware) {
    const weightsJson = Array.from(values, value => Number(value.toPrecision(9)));
    writeFileSync(path, JSON.stringify({version: 1, count, epochs, dataSeed, seed, learningRate, ...hardware, weights: weightsJson}) + '\n');
  }
}
