import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ffmpeg} from './media.mjs';

const MAX_IMAGE_SIZE = 384;

export function readSilhouette(path, mode, panel) {
  return readSilhouetteSource(path, mode, panel).silhouette;
}

export function readSilhouetteSource(path, mode, panel) {
  const source = panel === undefined ? '' : `crop=trunc(iw/3):ih:${panel}*trunc(iw/3):0,`;
  const filter = `scale=${MAX_IMAGE_SIZE}:${MAX_IMAGE_SIZE}:force_original_aspect_ratio=decrease,format=rgba`;
  let image;
  if (mode === 'rembg') {
    const input = source
      ? ffmpeg(['-i', resolve(path), '-vf', source + filter, '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', 'pipe:1'])
      : readFileSync(path);
    const result = spawnSync('rembg', ['i', '-m', 'u2netp'], {input, maxBuffer: 64 * 1024 * 1024});
    if (result.error?.code === 'ENOENT') throw new Error('Install rembg with CLI support and add it to PATH.');
    if (result.error) throw result.error;
    if (result.status !== 0 || !result.stdout.length) {
      throw new Error(result.stderr.toString().trim() || 'rembg did not produce a cutout.');
    }
    image = decode(['-i', 'pipe:0'], filter, result.stdout);
    mode = 'alpha';
  } else {
    image = decode(['-i', resolve(path)], source + filter);
  }
  return {silhouette: foreground(image, mode), rgba: image.bytes};
}

export function readTurnaroundSources(path) {
  const frames = [0, 1, 2].map(i =>
    `[in${i}]crop=trunc(iw/3):ih:${i}*trunc(iw/3):0,scale=${MAX_IMAGE_SIZE}:${MAX_IMAGE_SIZE}:force_original_aspect_ratio=decrease,format=rgba[p${i}]`);
  const filter = ['[0:v]split=3[in0][in1][in2]', ...frames, '[p0][p1][p2]hstack=inputs=3'].join(';');
  const {width, height, bytes} = decode(['-i', resolve(path)], filter, undefined, '-filter_complex');
  if (width % 3) throw new Error('The turnaround could not be split into three views.');
  const panelWidth = width / 3, stride = panelWidth * 4;
  return [0, 1, 2].map(panel => {
    const rgba = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
      const start = (3 * y + panel) * stride;
      bytes.copy(rgba, y * stride, start, start + stride);
    }
    return {silhouette: foreground({width: panelWidth, height, bytes: rgba}, 'auto'), rgba};
  });
}

function decode(inputArgs, filter, input, filterOption = '-vf') {
  const result = ffmpeg([...inputArgs, filterOption, filter, '-frames:v', '1', '-c:v', 'pam', '-f', 'image2pipe', 'pipe:1'], input);
  const marker = 'ENDHDR\n';
  const headerEnd = result.indexOf(marker);
  if (headerEnd < 0) throw new Error('Could not decode an image frame.');
  const header = result.subarray(0, headerEnd).toString('ascii');
  const width = Number(header.match(/^WIDTH (\d+)$/m)?.[1]);
  const height = Number(header.match(/^HEIGHT (\d+)$/m)?.[1]);
  const bytes = result.subarray(headerEnd + marker.length);
  if (!width || !height || bytes.length !== width * height * 4) throw new Error('Could not decode an RGBA image frame.');
  return {width, height, bytes};
}

function foreground({width, height, bytes}, mode) {
  const border = [];
  let transparent = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x !== 0 && x !== width - 1 && y !== 0 && y !== height - 1) continue;
      const i = 4 * (y * width + x);
      border.push(i);
      transparent += Number(bytes[i + 3] < 128);
    }
  }
  if (mode === 'auto' && transparent > border.length / 2) mode = 'alpha';
  let background, threshold;
  if (mode === 'auto') {
    background = [0, 1, 2].map(channel => {
      const values = border.map(i => bytes[i + channel]).sort((a, b) => a - b);
      return values[Math.floor(values.length / 2)];
    });
    const variation = border.map(i => colorDistance(bytes, i, background)).sort((a, b) => a - b);
    const spread = variation[Math.floor(0.94 * variation.length)];
    if (spread > 32) throw new Error('Background varies at the image border. Try --segment rembg or a transparent cutout.');
    threshold = Math.max(24, spread + 12);
  }
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const offset = i * 4;
    if (bytes[offset + 3] < 128) continue;
    if (mode === 'alpha') pixels[i] = 1;
    if (mode === 'mask') {
      const luminance = 0.2126 * bytes[offset] + 0.7152 * bytes[offset + 1] + 0.0722 * bytes[offset + 2];
      pixels[i] = Number(luminance >= 128);
    }
    if (mode === 'auto') pixels[i] = Number(colorDistance(bytes, offset, background) >= threshold);
  }
  const {mask, bounds} = largestComponent(pixels, width, height);
  const [left, top, right, bottom] = bounds;
  if (right - left < 7 || bottom - top < 7) throw new Error('No usable object silhouette was found.');
  if (left === 0 || right === width - 1 || top === 0 || bottom === height - 1) {
    throw new Error('The object touches the frame. Include a visible margin around the entire prop.');
  }
  return {mask, width, height, bounds};
}

function colorDistance(bytes, offset, background) {
  return Math.max(
    Math.abs(bytes[offset] - background[0]),
    Math.abs(bytes[offset + 1] - background[1]),
    Math.abs(bytes[offset + 2] - background[2]),
  );
}

function largestComponent(pixels, width, height) {
  const queue = new Int32Array(pixels.length);
  let largest = new Int32Array();
  for (let start = 0; start < pixels.length; start++) {
    if (!pixels[start]) continue;
    let length = 1;
    queue[0] = start;
    pixels[start] = 0;
    for (let read = 0; read < length; read++) {
      const i = queue[read];
      const x = i % width, y = Math.floor(i / width);
      for (let oy = Math.max(0, y - 1); oy <= Math.min(height - 1, y + 1); oy++) {
        for (let ox = Math.max(0, x - 1); ox <= Math.min(width - 1, x + 1); ox++) {
          const neighbor = oy * width + ox;
          if (!pixels[neighbor]) continue;
          pixels[neighbor] = 0;
          queue[length++] = neighbor;
        }
      }
    }
    if (length > largest.length) largest = queue.slice(0, length);
  }
  let left = width, top = height, right = -1, bottom = -1;
  for (const i of largest) {
    const x = i % width, y = Math.floor(i / width);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
    pixels[i] = 1;
  }
  return {mask: pixels, bounds: [left, top, right, bottom]};
}
