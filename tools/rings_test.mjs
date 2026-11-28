// node tools/rings_test.mjs [--shots DIR]
// The Turning Rings: a round maze of ten rings round a middle room with the way down in it. Checks the floor (where it turns up, the
// rings, the exit in the middle, three shards, everything reachable, the lift's way in), then a turn: every 30 seconds two rings turn a
// quarter turn opposite ways, the maze stays in one piece, the walls you bump into are where the ring is mid-turn, and you (and the
// things in the ring) are carried round with it. --shots saves pictures.
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
import {mkdirSync} from 'node:fs';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = {shots: ''};
for (let i = 2; i < process.argv.length; i++) A[process.argv[i].replace(/^--/, '')] = process.argv[++i];
if (A.shots) mkdirSync(A.shots, {recursive: true});
const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const pg = await (await b.newContext({viewport: {width: 1280, height: 720}})).newPage(), errs = [];
pg.setDefaultTimeout(900000);
pg.on('pageerror', e => errs.push(String(e)));
pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.addInitScript(q => { localStorage.setItem('emberdeep.quality', JSON.stringify(q)); }, A.shots ? 'medium' : 'low');
await pg.goto(pathToFileURL(resolve(root, 'index.html')).href);
await pg.waitForFunction(() => window.__game && window.__game.startRun, null, {timeout: 120000});
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
const frames = n => pg.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async name => { if (A.shots) { await frames(4); await pg.screenshot({path: resolve(A.shots, name + '.png')}); console.log('  shot', name); } };

const where = await pg.evaluate(() => { const g = window.__game, out = [];
  for (let d = 1; d <= 60; d++) if (g.floorKind(d) === 'rings') out.push(d);
  return out; });
check(where.length >= 4 && where[0] === 6 && where.every(d => d % 8 === 6), 'the Turning Rings turn up on floors ' + where.join(', '));

const floor = await pg.evaluate(() => {
  const g = window.__game;g.startRun('RINGS', 6, true);const F = g.F, RG = F.rings, P = g.P, W = F.W, c = RG.c;
  const shards = F.items.filter(i => i.type === 'shard');
  const rings = new Set();for (let i = 0; i < W * W; i++) if (RG.layer[i] > 0) rings.add(RG.layer[i]);
  // everything open is reachable from where you start
  const seen = new Uint8Array(W * W), st = [Math.floor(P.z) * W + Math.floor(P.x)];seen[st[0]] = 1;let n = 1, open = 0;
  for (let i = 0; i < W * W; i++) if (F.g[i] === 0) open++;
  while (st.length) { const i = st.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * W && !seen[j] && F.g[j] === 0) { seen[j] = 1; n++; st.push(j); } }
  return {kind: F.kind, name: F.name, W, rings: rings.size, exit: [F.exit.tx, F.exit.ty], c, shards: shards.length, shardRing: shards.map(s => RG.layer[s.ty * W + s.tx]),
    reach: n, open, lift: !!F.lift, start: [Math.floor(P.x), Math.floor(P.z)], startRing: RG.layer[Math.floor(P.z) * W + Math.floor(P.x)], doors: F.sdoors.length,
    monsters: F.shades.length, children: g.worldMeshInfo ? g.worldMeshInfo() : -1};
});
check(floor.kind === 'rings' && floor.name === 'The Turning Rings' && floor.rings === 10, 'a round maze of ten rings (' + JSON.stringify({kind: floor.kind, rings: floor.rings, W: floor.W}) + ')');
check(floor.exit[0] === floor.c && floor.exit[1] === floor.c, 'the way down is in the very middle');
check(floor.shards === 3 && floor.shardRing.every(k => k >= 1), 'three shards out in the rings (rings ' + floor.shardRing + ')');
check(floor.startRing === 10 && floor.lift, 'you come in from the lift at the outermost ring');
check(floor.reach >= floor.open - 1, 'every open tile can be reached from the start (' + floor.reach + ' of ' + floor.open + ')');
await pg.evaluate(() => { const g = window.__game, P = g.P;P.pitch = 0; });
await shot('rings-01-start');

// a turn: stand in a ring that will turn, wind the clock on, and watch
const turn = await pg.evaluate(() => {
  const g = window.__game, F = g.F, RG = F.rings, P = g.P, W = F.W, out = {};
  let warned = false;
  RG.t = 26.5;
  for (let k = 0; k < 30 * 4 && !RG.anim; k++) { P.hp = 99; g.update(1 / 30); if (RG.warned) warned = true; }
  out.warned = warned;out.byClock = !!RG.anim;
  for (let k = 0; k < 150 && RG.anim; k++) { P.hp = 99; g.update(1 / 30); }
  // now stand in a ring and turn it, with things lying in it
  const pick = g.ringsOptions(RG, F.g, F.start.tx, F.start.ty)[0];
  const spot = RG.tiles[pick.a].find(i => F.g[i] === 0 && [i - 1, i + 1, i - W, i + W].every(j => F.g[j] === 0 && RG.layer[j] === pick.a));
  P.x = spot % W + 0.5;P.z = ((spot / W) | 0) + 0.5;g.onTileChange();const mine = pick.a;
  const q0 = RG.q.slice(), g0 = F.g.slice(), x0 = P.x, z0 = P.z, yaw0 = P.yaw;
  const things = F.items.filter(i => !i.got && (RG.layer[i.ty * W + i.tx] === pick.a || RG.layer[i.ty * W + i.tx] === pick.b)).slice(0, 5).map(i => ({i, x: i.x, z: i.z}));
  g.ringsStartForTest(pick);
  out.started = !!RG.anim;const A = RG.anim;out.pair = A ? [A.a, A.b, A.da] : null;
  const carried = A && (A.a === mine || A.b === mine);
  // mid-turn: you are carried, and the walls you bump into are where the ring is now
  for (let k = 0; k < 45; k++) { P.hp = 99; g.update(1 / 30); }
  out.mid = RG.anim ? +RG.anim.ang.toFixed(2) : -1;
  out.movedMid = Math.hypot(P.x - x0, P.z - z0);
  for (let k = 0; k < 90 && RG.anim; k++) { P.hp = 99; g.update(1 / 30); }
  out.done = !RG.anim;
  const dq = RG.q.map((v, k) => ((v - q0[k]) % 4 + 4) % 4);out.dq = dq;
  out.turned = dq.filter(v => v).length === 2 && dq.filter(v => v === 1).length === 1 && dq.filter(v => v === 3).length === 1;
  // g agrees with each ring's raster at its new turn
  let bad = 0;for (let k = 1; k <= 10; k++) { const t = F.g.slice(); g.ringsRaster(RG, t, k, RG.q[k]); for (const i of RG.tiles[k]) if (t[i] !== F.g[i]) bad++; }out.bad = bad;
  // a turned ring is the same tiles, turned
  let same = 0, n = 0;const k1 = A.a;for (const i of RG.tiles[k1]) { const x = i % W, y = (i / W) | 0, [tx, ty] = g.ringsTurn(x, y, RG.c, RG.q[k1] - q0[k1]); n++; if (g0[i] === F.g[ty * W + tx]) same++; }out.same = same === n;
  out.carried = carried;out.moved = Math.hypot(P.x - x0, P.z - z0);out.inOpen = F.g[Math.floor(P.z) * W + Math.floor(P.x)] !== 1;
  out.yaw = +(((P.yaw - yaw0) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI).toFixed(2);
  out.things = things.map(q => +Math.hypot(q.i.x - q.x, q.i.z - q.z).toFixed(2));out.thingsOpen = things.every(q => F.g[q.i.ty * W + q.i.tx] !== 1);
  // still all one piece
  const seen = new Uint8Array(W * W), st = [F.start.ty * W + F.start.tx];seen[st[0]] = 1;let r = 1, open = 0;
  for (let i = 0; i < W * W; i++) if (F.g[i] === 0) open++;
  while (st.length) { const i = st.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * W && !seen[j] && F.g[j] === 0) { seen[j] = 1; r++; st.push(j); } }
  out.connected = r >= open - 1;
  out.meshRot = RG.meshes.slice(1).map(m => +(m.rotation.y / (Math.PI / 2)).toFixed(3));
  return out;
});
check(turn.warned && turn.byClock, 'every 30 seconds a turn comes, and a few seconds before it the floor shudders');
check(turn.started && turn.done && turn.turned, 'two rings turn a quarter turn each, opposite ways (' + JSON.stringify(turn.pair) + ', ' + turn.dq.join('') + ')');
check(turn.bad === 0 && turn.same, 'the turned rings are the same walls, turned (' + turn.bad + ' tiles off)');
check(turn.meshRot.every(v => Math.abs(v - Math.round(v)) < 1e-3), 'and the drawn rings end on exact quarter turns (' + turn.meshRot.join(' ') + ')');
check(turn.connected, 'the maze stays in one piece');
check(!turn.carried || turn.moved > 1 && turn.inOpen && Math.abs(Math.abs(turn.yaw) - Math.PI / 2) < 0.05, 'standing in a turning ring you go round with it (' + (turn.carried ? 'carried ' + turn.moved.toFixed(1) + ' m, turned ' + turn.yaw : 'not in a turning ring this time') + ')');
check(turn.things.every(d => d > 0.5) && turn.thingsOpen, 'and so do the things lying in it (' + turn.things.join(', ') + ')');

// collision mid-turn: a point that is stone in the turning ring's present position is solid, and one that is open is not
const mid = await pg.evaluate(() => {
  const g = window.__game, F = g.F, RG = F.rings, W = F.W;
  const o = g.ringsOptions(RG, F.g, F.start.tx, F.start.ty)[0];g.ringsStartForTest(o);
  for (let k = 0; k < 45; k++) g.update(1 / 30);
  const A = RG.anim, ang = A.ang, cc = RG.c + 0.5;let agree = 0, n = 0;
  for (const i of RG.tiles[A.a]) { const x = i % W + 0.5, y = ((i / W) | 0) + 0.5, ph = A.da * ang, dx = x - cc, dz = y - cc;
    const wx = cc + dx * Math.cos(ph) - dz * Math.sin(ph), wz = cc + dx * Math.sin(ph) + dz * Math.cos(ph);   // where this tile's middle is now
    if (RG.layer[Math.floor(wz) * W + Math.floor(wx)] !== A.a) continue;n++;if (g.solidAt(wx, wz) === (F.g[i] === 1)) agree++; }
  for (let k = 0; k < 120 && RG.anim; k++) g.update(1 / 30);
  return {agree, n, ang: +ang.toFixed(2)};
});
check(mid.n > 50 && mid.agree / mid.n > 0.97, 'mid-turn, the walls are solid where the ring has carried them (' + mid.agree + ' of ' + mid.n + ' at ' + mid.ang + ' rad)');
if (A.shots) {
  await pg.evaluate(() => { const g = window.__game, F = g.F, RG = F.rings, P = g.P;
    const o = g.ringsOptions(RG, F.g, F.start.tx, F.start.ty)[0];g.ringsStartForTest(o);for (let k = 0; k < 40; k++) g.update(1 / 30);
    P.x = RG.c + 0.5;P.z = RG.c + 1.6;P.yaw = Math.PI / 2;P.pitch = -0.05;g.onTileChange(); });
  await shot('rings-02-turning');
  await pg.evaluate(() => { const g = window.__game, F = g.F, P = g.P;for (let k = 0; k < 120 && F.rings.anim; k++) g.update(1 / 30);P.x = F.rings.c + 0.5;P.z = F.rings.c + 0.5;P.yaw = Math.PI / 2;g.onTileChange(); });
  await shot('rings-03-middle');
}
check(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
