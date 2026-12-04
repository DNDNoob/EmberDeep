// node tools/char_probe.mjs [--file index.html] [--out hashes.json]  -- hashes what every NPC, the Keeper and the Groundskeeper emit.
// Drives window.__game.npcProbe / guardProbe (src/game.js) over many times and states (idle, near and looking, far, talking, blink frames, the LODs,
// walking, pitching, chewing, a party on the wheel) and prints one hash per step plus a digest per character. Run it on a build before a refactor and
// on the build after: the digests must match (animation slice 4 of docs/mobs.md was checked this way).
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
import {writeFileSync} from 'node:fs';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const file = resolve(arg('file', resolve(root, 'index.html'))), out = arg('out', '');
const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), pg = await b.newPage();
const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto(pathToFileURL(file).href);
await pg.waitForFunction(() => window.__game && window.__game.studio && window.__game.npcProbe, null, {timeout: 120000});
await pg.evaluate(() => window.__game.studio({type: 'keeper', dist: 1.1}));
// scenario builder (runs in node): a spec and a list of steps
const X = 10, Z = 10, eyes = {near: [X + 1.6, 0.7, Z + 0.3], side: [X - 0.4, 0.6, Z + 2.2], mid: [X + 7.5, 0.7, Z + 1], far: [X + 30, 0.7, Z - 12], high: [X + 2.5, 1.6, Z]};
const steps = (extra = {}) => {
  const S = [];
  let t = 0.2;
  for (const [name, e] of Object.entries(eyes)) for (let i = 0; i < 6; i++, t += 0.37) S.push({t, ex: e[0], ey: e[1], ez: e[2], ...extra});
  for (const bt of [3.05, 3.1, 3.15, 3.3]) S.push({t: bt, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], ...extra});          // blink frames for ph 1.3
  for (let i = 0; i < 5; i++, t += 0.21) S.push({t, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], talk: true, ...extra});     // talking
  for (let i = 0; i < 4; i++, t += 1.3) S.push({t, ex: eyes.side[0], ey: 0.7, ez: eyes.side[2], dtR: 0.1, ...extra});          // big frame steps
  for (const lod of [0, 1, 2]) S.push({t: t += 0.4, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], studio: true, lod, open: true, ...extra});
  S.push({t: t += 0.4, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], studio: true, blink: 0.5, lod: 0, ...extra});
  return S;
};
const base = {ph: 1.3, x: X, z: Z, used: true, gift: 0, tip: 0};
const cases = {
  keeper: [{...base, type: 'keeper'}, steps()],
  keeperLocked: [{...base, type: 'keeper', lock: true, lockHead: true}, steps()],
  keeperPosed: [{...base, type: 'keeper', lock: true, pose: [0.3, -0.2], ox: 0.1, oz: -0.05}, steps()],
  map: [{...base, type: 'lurk', guise: 'map'}, steps()],
  mapPh: [{...base, ph: 4.1, type: 'lurk', guise: 'map', yaw: 1.2}, steps()],
  lurkDelverGuise: [{...base, type: 'lurk', guise: 'delver'}, steps()],
  delver: [{...base, type: 'delver'}, steps()],
  delverWall: [{...base, type: 'delver', wy: 2.1}, steps()],
  pat: [{...base, type: 'pat'}, steps({safe: {wheel: {x: X + 3, z: Z + 2}}})],
  patDone: [{...base, type: 'pat'}, steps({safe: {wheel: {x: X - 3, z: Z - 2}}, done: false})],
  patYell: [{...base, type: 'pat'}, steps({yell: 1, done: false})],
  patShout: [{...base, type: 'pat'}, steps({party: 0.5})],
  patDance: [{...base, type: 'pat'}, [1.4, 2.0, 2.7, 3.3, 4.1, 5.5, 6.5, 7.5].map((p, i) => ({t: 1 + i * 0.3, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], party: p, safe: {wheel: {x: X + 3, z: Z + 2}}}))],
  patDead: [{...base, type: 'pat', fall: 1}, steps()],
  sales: [{...base, type: 'sales'}, steps({set: {walk: 0, mv: 0}})],
  salesWalk: [{...base, type: 'sales', walk: 2.2, mv: 1}, [0, 1, 2, 3, 4, 5].map(i => ({t: 1 + i * 0.3, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], set: {walk: 0.9 * i, mv: 0.5 + 0.1 * i, pitch: i % 2 === 0}}))],
  crunch: [{...base, type: 'crunch'}, steps({set: {walk: 0, mv: 0}})],
  crunchChew: [{...base, type: 'crunch'}, [0, 1, 2, 3, 4, 5].map(i => ({t: 1 + i * 0.3, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], set: {walk: 0.8 * i, mv: 1, chew: i % 2 === 0}}))],
  tickle: [{...base, type: 'tickle'}, steps({set: {walk: 0, mv: 0}})],
  tickleGig: [{...base, type: 'tickle'}, [0, 1, 2, 3, 4, 5].map(i => ({t: 1 + i * 0.3, ex: eyes.near[0], ey: 0.7, ez: eyes.near[2], set: {walk: 0.8 * i, mv: 1, gig: i / 5, reach: i % 2 ? 1 : 0.7}}))],
  brewer: [{...base, type: 'brewer'}, steps({safe: {brew: {cx: X + 0.6, cz: Z - 0.8}}})],
  brewerNoPot: [{...base, type: 'brewer'}, steps({safe: {}})],
  smith: [{...base, type: 'smith', lock: true}, steps({safe: {smith: {ax: X + 0.5, az: Z + 0.7}}})],
  smithNoAnvil: [{...base, type: 'smith', lock: true}, steps({safe: {}})],
};
const result = {}, digest = {};
for (const [k, [spec, S]] of Object.entries(cases)) {
  result[k] = await pg.evaluate(([sp, st]) => window.__game.npcProbe(sp, st), [spec, S]);
  digest[k] = hash(JSON.stringify(result[k].map(r => [r.n, r.buf, r.rig, r.out, r.st])));
}
const gsteps = [], G = {x: 15.5, z: 12.1};
for (let i = 0; i < 12; i++) gsteps.push({t: i * 0.13, guard: {x: G.x + i * 0.3, z: G.z - i * 0.1, face: i * 0.6 - 2, state: i % 3 === 0 ? 1 : 0, dead: false}});
gsteps.push({t: 3, guard: {x: G.x, z: G.z, face: 0, state: 1, dead: true}}, {t: 3.2, guard: {x: -1, z: 0, face: 0, state: 0, dead: false}}, {t: 3.4, guard: undefined});
const guard = await pg.evaluate(s => window.__game.guardProbe(s), gsteps);
result.groundskeeper = guard; digest.groundskeeperModel = guard.model; digest.groundskeeperPose = hash(JSON.stringify(guard.res));
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, '0'); }
for (const [k, v] of Object.entries(digest)) console.log(k.padEnd(18), typeof v === 'number' ? v.toString(16) : v, k in result && Array.isArray(result[k]) ? result[k].length + ' steps, ' + result[k].reduce((a, r) => a + r.n, 0) + ' prims, rigs ' + result[k].filter(r => r.rig).length : '');
console.log('ALL', hash(JSON.stringify(digest)));
if (out) writeFileSync(out, JSON.stringify({digest, result}, null, 1));
if (errs.length) console.log('page errors', errs.slice(0, 5));
await b.close();
process.exit(errs.length ? 1 : 0);
