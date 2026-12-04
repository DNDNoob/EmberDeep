import {readFile,rename,stat,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {bakeFabricationAsset} from './fabrication-server.mjs';
import {fabricationCoverageRegressions} from './fabrication-color.mjs';

const {values} = parseArgs({options: {
  weights: {type: 'string'}, campaign: {type: 'string'}, samples: {type: 'string', default: '3'},
  'text-comparison': {type: 'boolean'},
  'prop-resolution': {type: 'string', default: '72'},
  'figure-resolution': {type: 'string', default: '108'},
  stride: {type: 'string', default: '2'},
}});
const integers = [values.samples, values['prop-resolution'], values['figure-resolution'], values.stride].map(Number);
const [samples, propResolution, figureResolution, refinementStride] = integers;
if (!integers.every(n => Number.isSafeInteger(n) && n > 0) || Math.min(propResolution, figureResolution) < 8) {
  throw new Error('Use positive integer options and resolutions of at least eight.');
}
const root = fileURLToPath(new URL('./image-to-sdf/', import.meta.url));
const fixtures = [
  ['lantern', join(root, 'examples/lantern-sheet.jpg'), propResolution],
  ['pine tree', join(root, 'examples/pine-tree-sheet.jpg'), propResolution],
  ['human cartographer', fileURLToPath(new URL('../shots/fabrication-person/person-sheet.jpg', import.meta.url)), figureResolution],
];
async function benchmark(weights, cases = fixtures, mode = 'image') {
  const modelBytes = weights ? (await stat(weights)).size : 0;
  const results = [];
  for (const [prompt, sheet, resolution] of cases) {
    for (let trial = 1; trial <= samples; trial++) {
      const start = performance.now();
      const {buffer, coverage, timing} = await bakeFabricationAsset({
        root, sheet, weights, prompt, mode, resolution, refinementStride, measureCoverage: mode === 'image' && trial === samples,
      });
      const workerMs = +(performance.now() - start - timing.coverageMs).toFixed(1);
      results.push({prompt, resolution, trial, vertices: buffer.readUInt32LE(4), triangles: buffer.readUInt32LE(8),
        ...Object.fromEntries(Object.entries(timing).map(([key, time]) => [key, +time.toFixed(1)])), workerMs, coverage});
    }
  }
  const passed = modelBytes < 1_000_000_000 && results.every(result => result.bakeMs < 1000);
  return {weights, modelBytes, refinementStride, passed, results};
}

let output;
const defaultWeights = join(root, 'runs/three-hour-2026-12-03/champion-0053.json');
if (values['text-comparison']) {
  if (values.campaign) throw new Error('Choose --text-comparison or --campaign.');
  const cases = [
    ['A squat cobalt-blue enamel camping mug with a pale ivory rolled rim and thick handle', join(root, 'examples/mug-sheet.png'), propResolution],
    ['A forest-green pine tree with a brown trunk', join(root, 'examples/pine-tree-sheet.jpg'), propResolution],
  ];
  const image = await benchmark(values.weights ? resolve(values.weights) : defaultWeights, cases);
  // The text worker receives neither a reference path nor any model weights.
  const text = await benchmark(undefined, cases.map(([prompt, , resolution]) => [prompt, undefined, resolution]), 'text');
  output = {text, image, passed: text.passed && image.passed};
} else if (values.campaign) {
  if (values.weights) throw new Error('Choose --campaign or --weights.');
  const directory = resolve(values.campaign);
  const report = JSON.parse(await readFile(join(directory, 'report.json'), 'utf8'));
  const baseline = await benchmark(join(directory, 'baseline.json'));
  const candidate = report.bestCheckpoint === 'baseline.json' ? baseline : await benchmark(join(directory, report.bestCheckpoint));
  const fixtureRegressions = fabricationCoverageRegressions(baseline, candidate);
  const winner = report.passed && candidate.passed && !fixtureRegressions.length ? candidate : baseline;
  output = {baseline, candidate, fixtureRegressions, selection: winner.passed ? winner.weights : null, passed: winner.passed};
  const path = join(directory, 'bake-report.json');
  const staged = path + '.tmp';
  await writeFile(staged, JSON.stringify(output, null, 2) + '\n');
  await rename(staged, path);
} else {
  const weights = values.weights ? resolve(values.weights) : defaultWeights;
  output = await benchmark(weights);
}
console.log(JSON.stringify(output, null, 2));
if (!output.passed) process.exitCode = 1;
