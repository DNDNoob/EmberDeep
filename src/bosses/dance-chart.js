// The Boogie Man's dance charts, pure so they can be tested on their own (docs/mobs.md, "Bosses and dance battles").
import {mulberry32} from '../lib/rng.js';
// ---- the Boogie Man's dance charts: arrows in four lanes (0 left, 1 down, 2 up, 3 right), the same for everyone with the same seed.
// Round 1 is a steady quarter-note walk; later rounds add eighth notes, jumps (two lanes at once) and a quicker tempo.
export function danceChart(seed, round) {
  const rnd = mulberry32((seed >>> 0) || 1);
  const bpm = Math.min(96 + 14 * (round - 1), 168), beat = 60 / bpm, bars = 6 + Math.min(round, 4);
  const notes = [];let last = -1;
  for (let b = 0; b < bars * 4; b++) {
    const t = b * beat;
    let lane = (rnd() * 4) | 0;if (lane === last && rnd() < 0.7) lane = (lane + 1 + ((rnd() * 3) | 0)) % 4;last = lane;
    notes.push({t, lane});
    if (round >= 2 && rnd() < 0.12 + 0.06 * round) {let l2 = (lane + 1 + ((rnd() * 3) | 0)) % 4;notes.push({t, lane: l2})}   // a jump
    if (round >= 2 && b % 2 === 1 && rnd() < 0.2 + 0.08 * round) notes.push({t: t + beat / 2, lane: (lane + 2) % 4});           // an eighth
  }
  notes.sort((p, q) => p.t - q.t || p.lane - q.lane);
  return {bpm, beat, len: bars * 4 * beat, notes};
}
// how a press lines up with a note: 'perfect', 'good' or null (a miss)
export const JUDGE = {perfect: 0.075, good: 0.15};
export function judge(dt) {dt = Math.abs(dt);return dt <= JUDGE.perfect ? 'perfect' : dt <= JUDGE.good ? 'good' : null}
