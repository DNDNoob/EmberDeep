import {spawnSync} from 'node:child_process';

export function ffmpeg(args, input) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args],
    {input, maxBuffer: 8 * 1024 * 1024});
  if (result.error?.code === 'ENOENT') throw new Error('Install FFmpeg and make ffmpeg available on PATH.');
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString().trim() || 'FFmpeg could not process the image.');
  return result.stdout;
}

export function writePng(path, pixels, width, height, format) {
  ffmpeg(['-f', 'rawvideo', '-pixel_format', format, '-video_size', `${width}x${height}`,
    '-i', 'pipe:0', '-frames:v', '1', '-update', '1', '-y', path], pixels);
}
