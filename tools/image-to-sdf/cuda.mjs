import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const TRAINER = fileURLToPath(new URL('./cuda-train.py', import.meta.url));

function invoke(args) {
  const result = spawnSync('python', [TRAINER, ...args], {
    encoding: 'utf8', maxBuffer: 1024 * 1024, windowsHide: true,
  });
  if (result.error?.code === 'ENOENT') throw new Error('CUDA training requires python on PATH.');
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || 'The CUDA optimizer exited without a checkpoint.');
  return JSON.parse(result.stdout);
}

export function probeCuda() {
  return invoke(['--probe']);
}

export function cudaOptimize(examples, options) {
  const temp = mkdtempSync(join(tmpdir(), 'emberdeep-cuda-'));
  const dataset = join(temp, 'training.bin');
  const config = join(temp, 'config.json');
  try {
    const stride = options.inputs + 1;
    const data = new Float32Array(stride * examples.length);
    for (let i = 0; i < examples.length; i++) {
      data.set(examples[i].input, i * stride);
      data[i * stride + options.inputs] = examples[i].target;
    }
    writeFileSync(dataset, Buffer.from(data.buffer));
    writeFileSync(config, JSON.stringify({...options, weights: [...options.weights]}));
    return invoke(['--dataset', dataset, '--config', config]);
  } finally {
    for (const path of [dataset, config]) {
      try {
        unlinkSync(path);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    rmdirSync(temp);
  }
}
