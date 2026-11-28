// node tools/boss_mechanics_test.mjs [--shots DIR]
// Every boss but the Boogie Man is beaten its own way, worked with things in its arena. Weapons barely scratch a guarded boss; working its
// trick opens it up for a few seconds of full damage, and each opening only gives so much. This plays every trick through like a player:
//   King Ratbag: carry the cheese to a drain, he comes out to eat it, whack him (whacked enough he bolts); unbaited, he ambushes
//   The Gloop: blows knock it flying, bumpers bounce it, a furnace burns it
//   The Big Dill: he runs; the levers shut the gates; chase him down and he curls up
//   Mother Tallow: relight a candelabra (takes a moment), four lit and she is in the light; hurt her enough and she flares them out
//   The Grand Mimic: the chests shuffle; the wrong one bites, the right one opens it up
//   Sir Suckalot: walk bowling balls into his suction; the third bursts his bag
//   The Mime: he copies you, mirrored and late; a trapdoor and a lever drop him
//   The Cuckoo Clock: its hands sweep the floor (jump the low one); when it chimes, freeze, then hit the bird
//   The Ember Heart: blows on its beat hit hard, blows off it heal it
// --shots saves a screenshot of each at work.
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
import {mkdirSync} from 'node:fs';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = {shots: '', q: 'low'};
for (let i = 2; i < process.argv.length; i++) A[process.argv[i].replace(/^--/, '')] = process.argv[++i];
if (A.shots) mkdirSync(A.shots, {recursive: true});
const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const pg = await (await b.newContext({viewport: {width: 1280, height: 720}})).newPage(), errs = [];
pg.setDefaultTimeout(900000);
pg.on('pageerror', e => errs.push(String(e)));
pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.addInitScript(q => { localStorage.setItem('emberdeep.quality', JSON.stringify(q)); }, A.shots ? 'medium' : A.q);
await pg.goto(pathToFileURL(resolve(root, 'index.html')).href);
await pg.waitForFunction(() => window.__game && window.__game.startRun, null, {timeout: 120000});
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
const frames = n => pg.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
// a screenshot from where the player stands, looking at a spot (the page keeps running the game while it draws)
const shot = async (name, from, at, y = 0) => {
  if (!A.shots) return;
  await pg.evaluate(({from, at, y}) => { const g = window.__game, P = g.P;
    window.__view = () => { P.x = from[0]; P.z = from[1]; P.y = y; P.vy = 0; P.hp = 99; P.inv = 9; P.yaw = Math.atan2(at[1] - from[1], at[0] - from[0]); P.pitch = Math.atan2((at[2] || 0.3) - 0.9, Math.hypot(at[0] - from[0], at[1] - from[1])) - 0.3; };
    window.__view(); g.onTileChange(); }, {from, at, y});
  await frames(3);
  await pg.screenshot({path: resolve(A.shots, name + '.png')}); console.log('  shot', name);
  await pg.evaluate(() => { window.__view = null; });
};

await pg.evaluate(() => {
  const g = window.__game, P = g.P;
  window.__arena = i => { g.startRun('MECH' + i, 5 * (i + 1), true); P.hp = 99; P.inv = 0; P.ward = 0; P.fuel = 100; g.bossStart(); for (let k = 0; k < 3; k++) g.update(1 / 30); return g.F; };
  // run the game n frames; fn(k) each frame; hurt counts the hits you took
  window.__run = (n, fn) => { let hurt = 0; for (let k = 0; k < n; k++) { const h = P.hp; if (fn && fn(k) === false) break; g.update(1 / 30); if (P.hp < h) hurt++; P.hp = 99; P.fuel = 100; if (window.__view) window.__view(); } return hurt; };
  window.__go = (x, z) => { P.x = x; P.z = z; P.y = 0; P.vy = 0; g.onTileChange(); };
  window.__hit = (s, d, o) => g.wApply({i: g.F.shades.indexOf(s), d, ...(o || {})}, 'me');
});

// ---- King Ratbag
const rat = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {};window.__arena(0);const m = g.bMain(), seen = new Set();window.__go(8.5, 14);
  window.__run(240, () => { seen.add(m.state); });
  out.ambush = seen.has(4);out.hidden = seen.has(1) && seen.has(2);
  // a hidden rat cannot be hit
  const h0 = m.hp;m.state = 1;window.__hit(m, 5);out.hiddenSafe = m.hp === h0;
  const ch = g.BP.items.find(q => q.kind === 'cheese');out.cheese = !!ch;
  if (ch) { window.__go(ch.x, ch.z); window.__run(2); }
  out.carry = g.BP.carry;
  const pipe = g.BP.props.filter(p => p.kind === 'pipe')[0];window.__go(pipe.x + 0.45, pipe.z);window.__run(2);
  out.prompt = document.getElementById('prompt')?.textContent || '';g.bpUse();window.__run(1);out.baited = pipe.st === 1;
  window.__go(8.5, 13.5);
  window.__run(400, () => m.state !== 3);
  out.eats = m.state === 3 && Math.hypot(m.x - pipe.x, m.z - pipe.z) < 1.5;out.open = g.bossArmor(m);
  return out;
});
check(rat.hidden && rat.ambush, 'King Ratbag hides in the drains, rattles one, and bursts out to ambush when he is hungry');
check(rat.hiddenSafe, 'down a drain he cannot be hit');
check(rat.cheese && rat.carry === 'cheese', 'a wheel of cheese turns up, and you pick it up by walking over it');
check(rat.baited && /cheese/.test(rat.prompt), 'at a drain mouth you set the cheese (' + rat.prompt + ')');
check(rat.eats && rat.open > 1, 'he comes out of that drain to eat it, wide open (' + rat.open + 'x)');
await shot('rat-eating', [5.5, 6.5], [1.8, 4.5, 0.4]);
const rat2 = await pg.evaluate(() => {
  const g = window.__game, m = g.bMain(), h0 = m.hp;let n = 0;
  window.__run(150, k => { if (k % 6 === 0 && m.state === 3) { window.__hit(m, 4); n++; } return m.state === 3; });
  return {drop: (h0 - m.hp) / m.hpMax, n, state: m.state, fast: m.fast};
});
check(rat2.drop > 0.08 && rat2.drop < 0.16 && rat2.state === 5, 'whack him while he eats: he takes ' + (rat2.drop * 100).toFixed(0) + '% in ' + rat2.n + ' whacks, then bolts for the drains');

// ---- the Gloop
const gloop = await pg.evaluate(() => {
  const g = window.__game, out = {}, F = window.__arena(2), m = g.bMain();window.__go(8.5, 15);window.__run(20);
  m.x = 6;m.z = 8.5;m.state = 3;m.t = 9;m.stun = 0;
  window.__hit(m, 3, {dx: -1, dz: 0});out.flies = m.state === 7;const h0 = m.hp;
  window.__run(60, () => m.hp === h0);out.burn = (h0 - m.hp) / m.hpMax;out.furnace = g.BP.props.find(p => p.kind === 'furnace').st;
  // a bumper bounces it
  m.x = 8.5;m.z = 13.6;m.state = 3;m.t = 9;m.stun = 0;const bp = g.BP.props.find(p => p.kind === 'bumper' && Math.abs(p.x - 8.5) < 0.1);
  window.__hit(m, 3, {dx: 0, dz: -1});let bounced = false;window.__run(40, () => { if (bp.st === 1) bounced = true; });out.bounced = bounced;
  // a weapon alone barely scratches it
  m.state = 3;m.t = 9;const h1 = m.hp;window.__hit(m, 3, {dx: 0, dz: 0});out.chip = h1 - m.hp;
  // burned three times, it splits
  for (let k = 0; k < 3 && !m.dead; k++) { m.x = 4;m.z = 8.5;m.state = 3;m.stun = 0;window.__hit(m, 3, {dx: -1, dz: 0});window.__run(60, () => !m.dead && m.state === 7); }
  out.split = F.shades.filter(s => s.type === 6 && s.role === 'part' && !s.dead).length;
  return out;
});
check(gloop.flies && gloop.burn > 0.3, 'a blow knocks the Gloop flying, and into a furnace it burns (' + (gloop.burn * 100).toFixed(0) + '% of it)');
check(gloop.bounced, 'a bumper bounces it on');
check(gloop.chip > 0 && gloop.chip < 1, 'a weapon alone only chips it (' + gloop.chip.toFixed(2) + ')');
check(gloop.split === 2, 'burned three times, it splits in two (' + gloop.split + ' pieces)');
await shot('gloop-furnace', [5.5, 11], [1.2, 8.5, 0.6]);

// ---- the Big Dill
const dill = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {}, F = window.__arena(3), m = g.bMain(), W = F.W;
  window.__go(8.5, 15.5);window.__run(30);
  const fleeing = [];const d0 = Math.hypot(m.x - P.x, m.z - P.z);window.__go(m.x, m.z + 2.2);window.__run(30);out.runs = Math.hypot(m.x - P.x, m.z - P.z) > 2.6;
  // the levers shut the gates: walls for everyone
  const lv = g.BP.props.find(p => p.kind === 'glever'), gt = g.BP.props.find(p => p.kind === 'gate');
  g.bpAct(lv.i, 'me', {x: lv.x, z: lv.z});out.shut = gt.st === 1 && g.BSOLID.has(Math.floor(gt.z) * W + Math.floor(gt.x));
  // chase him: walk (no sprinting) along the shortest way to him
  const step = () => {
    const at = Math.floor(P.z) * W + Math.floor(P.x), to = Math.floor(m.z) * W + Math.floor(m.x);
    const prev = new Int32Array(W * F.H).fill(-1), q = [to];prev[to] = to;
    for (let h = 0; h < q.length; h++) { const i = q[h]; if (i === at) break; for (const j of [i - 1, i + 1, i - W, i + W]) if (prev[j] < 0 && F.g[j] === 0 && !g.BSOLID.has(j)) { prev[j] = i; q.push(j); } }
    let nx = m.x, nz = m.z;if (prev[at] >= 0 && at !== to) { const n = prev[at]; nx = n % W + 0.5; nz = Math.floor(n / W) + 0.5; }
    const dx = nx - P.x, dz = nz - P.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, 2.9 / 30);P.x += dx / d * v;P.z += dz / d * v;g.onTileChange();
  };
  let t = 0;window.__run(30 * 120, k => { t = k / 30; if (m.state === 5) return false; if (k % 450 === 0) for (const l of g.BP.props) if (l.kind === 'glever' && l.cd <= 0) g.bpAct(l.i, 'me', {x: l.x, z: l.z}); step(); });
  out.caught = m.state === 5;out.time = t;out.at = [m.x, m.z];out.from = [P.x + (P.x - m.x) * 0.8, P.z + (P.z - m.z) * 0.8];out.open = g.bossArmor(m);
  return out;
});
check(dill.runs, 'the Big Dill runs from you');
check(dill.shut, 'a lever shuts the greenhouse gates, and a shut gate is a wall');
check(dill.caught && dill.open > 1, 'chased into a corner, he curls up and is open (' + dill.time.toFixed(0) + ' s of chasing)');
await shot('dill-curled', dill.from, [...dill.at, 0.2]);

// ---- Mother Tallow
const tallow = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {}, F = window.__arena(4), m = g.bMain();window.__go(8.5, 15);window.__run(20);
  const C = g.BP.props.filter(p => p.kind === 'cand');out.lit0 = C.filter(c => c.st).length;out.armor0 = g.bossArmor(m);
  m.c2 = 99;m.state = 1;
  const c = C.find(c => !c.st);window.__go(c.x + 0.7, c.z);window.__run(2);out.prompt = document.getElementById('prompt')?.textContent || '';
  g.bpUse();window.__run(10);out.notYet = !c.st;window.__run(40);out.lit = c.st === 1;window.__run(2);
  out.ex = g.BP.x.ex;out.armor1 = g.bossArmor(m);
  // hurt her enough and she flares
  const h0 = m.hp;for (let k = 0; k < 20 && m.state !== 7; k++) window.__hit(m, 10);out.took = (h0 - m.hp) / m.hpMax;out.flare = m.state === 7;
  window.__run(40);out.after = C.filter(c => c.st).length;out.ex2 = g.BP.x.ex;
  // and she snuffs them herself
  for (const q of C) q.st = 1;m.c2 = 0;window.__run(30 * 12, () => C.some(q => !q.st) ? false : true);out.snuffs = C.filter(q => q.st).length < 7;
  return out;
});
check(tallow.lit0 === 3 && tallow.armor0 < 0.1, 'Mother Tallow starts in the dark with three candelabras lit, and weapons only scratch her');
check(/relight/.test(tallow.prompt) && tallow.notYet && tallow.lit, 'relighting a candelabra takes a moment beside it (' + tallow.prompt + ')');
check(tallow.ex === 1 && tallow.armor1 > 1, 'with four lit she stands in the light, open (' + tallow.armor1 + 'x)');
check(tallow.flare && tallow.took > 0.1 && tallow.took < 0.2 && tallow.after <= 2 && !tallow.ex2, 'hurt her enough (' + (tallow.took * 100).toFixed(0) + '%) and she flares and blows them out (' + tallow.after + ' left)');
check(tallow.snuffs, 'she goes round snuffing them herself');
await shot('tallow', [8.5, 13.5], [8.5, 7, 0.8]);

// ---- the Grand Mimic
const mimic = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {}, F = window.__arena(5), m = g.bMain();window.__go(8.5, 14);window.__run(10);
  const dec = () => F.shades.filter(s => s.type === 6 && s.role === 'decoy' && !s.dead);
  m.c3 = 0;window.__run(400, () => m.state !== 6);out.n = dec().length + 1;
  // mid-swap, the chests swing round each other
  let swung = false;window.__run(300, () => { if (m.state !== 6) return false; const S = g.BP.x.sh; for (const q of [m, ...dec()]) if (!S.slots.some(s => Math.hypot(s[0] - q.x, s[1] - q.z) < 0.05)) swung = true; });
  out.swung = swung;out.pick = m.state === 7;
  const real = g.mimicPos(F.shades.indexOf(m));out.agree = !!real && Math.hypot(real[0] - m.x, real[1] - m.z) < 0.01;
  // the wrong one bites
  P.inv = 0;const hp = P.hp;window.__hit(dec()[0], 2);out.bit = P.hp < hp;out.laughs = m.state === 8;out.gone = dec().length === 0;
  // next round: the right one
  window.__run(60);m.c3 = 0;window.__run(600, () => m.state !== 7);out.n2 = dec().length + 1;
  const h0 = m.hp;window.__hit(m, 2);out.found = m.state === 1 && g.bossArmor(m) > 1 && m.hp < h0;
  return out;
});
check(mimic.n === 4 && mimic.n2 === 5, 'the Mimic lines up with its decoys, one more chest each round (' + mimic.n + ', then ' + mimic.n2 + ')');
check(mimic.swung && mimic.pick && mimic.agree, 'they shuffle, swinging round each other, and stop for you to pick');
check(mimic.bit && mimic.laughs && mimic.gone, 'strike a wrong chest and it bites you');
check(mimic.found, 'strike the right one and it is dazed and open');
await pg.evaluate(() => { const g = window.__game, m = g.bMain();m.c3 = 0;window.__run(80); });
await shot('mimic-shuffle', [8.5, 13.5], [8.5, 8.5, 0.2]);

// ---- Sir Suckalot
const vac = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {}, F = window.__arena(6), m = g.bMain();window.__go(8.5, 15);window.__run(120);
  out.balls = g.BP.items.length;let clogs = 0, sawCone = false;
  window.__run(30 * 150, () => {
    if (m.state === 7) return false;
    if (!g.BP.carry) { const it = g.BP.items.find(q => !q.holder);if (it) window.__go(it.x, it.z);return; }
    if (g.BS.hz.some(h => h.k === 'cone' && h.fx === 'pull')) sawCone = true;
    if (m.state === 3) { const x = m.x + Math.cos(m.face) * 2, z = m.z + Math.sin(m.face) * 2; if (!g.BSOLID.size) window.__go(Math.max(1.4, Math.min(15.6, x)), Math.max(1.4, Math.min(15.6, z))); }
    else window.__go(8.5, 14.5);
    if (m.state === 4) clogs++;
  });
  out.cone = sawCone;out.burst = m.state === 7;out.open = g.bossArmor(m);
  return out;
});
check(vac.balls >= 2, 'bowling balls wait on the ball returns (' + vac.balls + ')');
check(vac.cone && vac.burst && vac.open > 1, 'walk balls into his suction: the third bursts his bag and he is on his back, open (' + vac.open + 'x)');
await shot('vac-burst', [8.5, 13], [8.5, 8, 0.3]);

// ---- the Mime
const mime = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {}, F = window.__arena(7), m = g.bMain();window.__go(8.5, 14);window.__run(30);
  out.pp = g.BP.x.pp;
  window.__go(12, 12);window.__run(9);const early = Math.hypot(m.x - 12, m.z - 5);window.__run(60);const late = Math.hypot(m.x - 12, m.z - 5);
  out.mirror = late < 0.4 && early > 0.8;
  const tr = g.BP.props.find(p => p.kind === 'trap'), lv = g.BP.props.find(p => p.kind === 'mlever' && p.x < 8);
  window.__go(tr.x, 17 - tr.z);window.__run(60);
  g.bpAct(lv.i, 'me', {x: lv.x, z: lv.z});window.__run(40);
  out.fell = m.state >= 9 && m.trap === tr.i;window.__run(20);out.open = g.bossArmor(m);
  return out;
});
check(mime.pp === 'me', 'the spotlight picks a player');
check(mime.mirror, 'the Mime copies the one in the spotlight, mirrored across the stage and a moment late');
check(mime.fell && mime.open > 1, 'walked onto a trapdoor when the lever is pulled, down he goes, stuck and open');
await shot('mime-trap', [6.5, 7.5], [4.5, 4.5, 0.1]);

// ---- the Cuckoo Clock
const clock = await pg.evaluate(() => {
  const g = window.__game, P = g.P, out = {}, F = window.__arena(8), m = g.bMain();window.__go(8.5, 15);window.__run(30);
  m.c3 = 99;m.c1 = 99;m.c2 = 99;
  // stand just ahead of the minute hand, out of the hour hand's way
  const put = () => { const a = g.handAng(0) + 0.25, r = 4;let x = 8.5 + Math.cos(a) * r, z = 8.5 + Math.sin(a) * r;window.__go(x, z); };
  put();let hurt = window.__run(30, () => { P.y = 0; });out.minute = hurt > 0;
  put();hurt = window.__run(30, () => { P.y = 0.5;P.vy = 0; });out.jumped = hurt === 0;
  // the chime: freeze, then the bird
  { let best = 0, bv = -1;for (let a = 0; a < 6.28; a += 0.1) { const d = Math.min(...[g.handAng(0), g.handAng(0) + Math.PI, g.handAng(1)].map(h => Math.abs(Math.atan2(Math.sin(a - h), Math.cos(a - h))))); if (d > bv) { bv = d; best = a; } }
    window.__go(8.5 + Math.cos(best) * 1.3, 8.5 + Math.sin(best) * 1.3); }   // a spot near the clock, out of the hands' way
  m.c3 = 0;
  hurt = window.__run(30 * 6, () => { if (m.state === 5) { P.vx = 0;P.vz = 0; } return m.state !== 6; });
  out.frozeOk = hurt === 0;out.bird = m.state === 6 && g.bossArmor(m) > 1;out.handsStopped = g.BP.x.hd[1] === 0;
  return out;
});
check(clock.minute && clock.jumped, 'the minute hand sweeps you off your feet, unless you jump it');
check(clock.frozeOk && clock.bird && clock.handsStopped, 'when it chimes the hands stop; stand still while it calls, and the bird hangs out, open');
await shot('clock-bird', [11.3, 10.2], [8.5, 8.5, 0.9]);

// ---- the Ember Heart
const heart = await pg.evaluate(() => {
  const g = window.__game, out = {}, F = window.__arena(9), m = g.bMain();window.__go(8.5, 14);window.__run(60);
  const bt = g.BP.x.bt;out.beat = !!bt;
  const h0 = m.hp;window.__hit(m, 3, {bt: 1});out.on = h0 - m.hp;
  const h1 = m.hp;window.__hit(m, 3, {bt: 0});out.off = m.hp - h1;
  // on the beat, as the clock tells it
  let on = 0, off = 0;for (let k = 0; k < 90; k++) { window.__run(1); if (g.heartOnBeat()) on++; else off++; }
  out.share = on / (on + off);
  let vents = 0;window.__run(30 * 8, () => { vents = Math.max(vents, g.BS.hz.filter(h => h.k === 'mark' && h.pillar).length); });out.vents = vents;
  return out;
});
check(heart.beat && heart.on > 6, 'a blow on the Heart\'s beat lands heavy (' + heart.on.toFixed(1) + ')');
check(heart.off > 1, 'a blow off the beat heals it (+' + heart.off.toFixed(1) + ')');
check(heart.share > 0.15 && heart.share < 0.45, 'the beat window is a fair slice of each beat (' + (heart.share * 100).toFixed(0) + '%)');
check(heart.vents >= 4, 'its vents erupt in patterns (' + heart.vents + ' at once)');
await shot('heart', [8.5, 14], [8.5, 8.5, 0.8]);

check(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
