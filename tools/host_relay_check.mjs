// Checks src/ai/host-relay.js: a guest's asks reach the host's AI helper and voice server through the room,
// only for the game's own asks, size-capped and rate-limited, and only from the room's host back.
import {createAiRelay, LIMITS} from '../src/ai/host-relay.js';
import assert from 'node:assert/strict';

const tick = () => new Promise(r => setTimeout(r, 0));
function room(){
  const nodes = new Map();
  const net = {
    add(id, opts){
      const r = createAiRelay({
        send: (m, to) => queueMicrotask(() => { for(const [pid, n] of nodes) if(pid !== id && (!to || to === pid)) n.relay.onMessage(structuredClone(m), id); }),
        sendBinary: (buf, meta, to) => queueMicrotask(() => { const n = nodes.get(to); if(n) n.relay.onBinary(buf.slice(0), {...meta}, id); }),
        ...opts,
      });
      nodes.set(id, {relay: r});
      return r;
    },
  };
  return net;
}

const helperCalls = [];
let share = {any: true, brain: true, voice: true};
const net = room();
const host = net.add('H', {
  hostId: () => null,
  sharing: () => share,
  helper: async (path, body) => { helperCalls.push(path); return {line: 'hello ' + body.who}; },
  speech: async text => new Uint8Array([1, 2, 3, text.length]).buffer,
  offers: async () => ({brain: share.brain, voice: share.voice}),
});
const guest = net.add('G', {hostId: () => 'H', sharing: () => ({any: false}), helper: async () => null, speech: async () => null, offers: async () => ({})});
const stranger = net.add('X', {hostId: () => 'H', sharing: () => ({any: false}), helper: async () => null, speech: async () => null, offers: async () => ({})});

// before the host says what it shares, a guest asks nothing
assert.equal(await guest.ask('/npc', {who: 'a'}, 200), null);
await host.announce(); await tick(); await tick();
assert.deepEqual(guest.hostShares(), {brain: true, voice: true});

// an ask goes to the host's helper and comes back
assert.deepEqual(await guest.ask('/npc', {who: 'Ossi'}, 1000), {line: 'hello Ossi'});
// open talk and its notes are the game's own asks too
for(const path of ['/talk', '/notes', '/choices']) assert.deepEqual(await guest.ask(path, {who: 'Gorrum'}, 1000), {line: 'hello Gorrum'});
assert.deepEqual(helperCalls.slice(-3), ['/talk', '/notes', '/choices']);
// follow-ups and notes waiting never shut a reply out, and follow-ups don't use up a guest's asks
{
  const gate = [];
  const busy = createAiRelay({send: m => { if(m.k === 'aiAns') busy.done.push(m); }, sendBinary(){}, hostId: () => null, sharing: () => ({any: true, brain: true}),
    helper: path => new Promise(r => gate.push({path, r})), speech: async () => null, offers: async () => ({})});
  busy.done = [];
  for(const [q, path] of [['1', '/choices'], ['2', '/notes'], ['3', '/choices'], ['4', '/talk']]) busy.onMessage({k: 'aiAsk', q, path, body: {}}, 'G');
  assert.deepEqual(gate.map(g => g.path), ['/choices', '/notes', '/talk']);
  for(const g of gate.splice(0)) g.r({}); await tick(); await tick();
  for(let i = 0; i < LIMITS.perMinute.more + 3; i++){ busy.onMessage({k: 'aiAsk', q: 'm' + i, path: '/choices', body: {}}, 'G'); gate.splice(0).forEach(g => g.r({})); await tick(); await tick(); }
  busy.onMessage({k: 'aiAsk', q: 't', path: '/talk', body: {}}, 'G'); assert.equal(gate.length, 1);
  gate[0].r({});
}
// a path the game doesn't use never leaves the guest, and the host refuses one sent by hand
assert.equal(await guest.ask('/admin', {who: 'x'}, 200), null);
const before = helperCalls.length;
host.onMessage({k: 'aiAsk', q: 'zz1', path: '/v1/models', body: {}}, 'G'); await tick();
host.onMessage({k: 'aiAsk', q: 'zz2', path: '/npc', body: {who: 'x'.repeat(LIMITS.body + 10)}}, 'G'); await tick();
host.onMessage({k: 'aiAsk', q: 'zz3', path: '/npc', body: 'text'}, 'G'); await tick();
assert.equal(helperCalls.length, before, 'refused asks never reach the helper');

// a spoken line comes back as WAV bytes; a bad speaker name or a long line is refused
const wav = await guest.say('Welcome, friend.', 'bazaar_ossi', null, 1000);
assert.ok(wav instanceof ArrayBuffer && wav.byteLength === 4);
assert.equal(await guest.say('x'.repeat(LIMITS.text + 1), 'keeper', null, 200), null);
assert.equal(await guest.say('hi', '../etc', null, 200), null);

// an answer from someone who isn't the host is ignored
const pending = guest.ask('/npc', {who: 'slow'}, 300);
guest.onMessage({k: 'aiAns', q: 'whatever', j: {line: 'forged'}}, 'X');
assert.deepEqual(await pending, {line: 'hello slow'});
// a stranger's aiHost doesn't make it the host
guest.onMessage({k: 'aiHost', brain: false, voice: false}, 'X');
assert.deepEqual(guest.hostShares(), {brain: true, voice: true});

// rate limit: at most LIMITS.perMinute.ask asks a minute from one guest (X heard the host's broadcast too)
let answered = 0;
for(let i = 0; i < LIMITS.perMinute.ask + 5; i++){ if(await stranger.ask('/npc', {who: 'n' + i}, 500)) answered++; }
assert.equal(answered, LIMITS.perMinute.ask, 'per-guest limit holds');
// another guest still gets answers
assert.deepEqual(await guest.ask('/npc', {who: 'G'}, 500), {line: 'hello G'});

// the host stops sharing: guests get told, and a hand-sent ask gets no helper call
share = {any: false, brain: true, voice: true};
await host.announce(); await tick(); await tick();
assert.deepEqual(guest.hostShares(), {brain: false, voice: false});
const n = helperCalls.length;
host.onMessage({k: 'aiAsk', q: 'zz4', path: '/npc', body: {who: 'y'}}, 'G'); await tick();
assert.equal(helperCalls.length, n);

// the host leaving ends every wait
share = {any: true, brain: true, voice: true};
await host.announce(); await tick(); await tick();
const slowHost = createAiRelay({send: () => {}, sendBinary: () => {}, hostId: () => 'H', sharing: () => ({any: false}), helper: async () => null, speech: async () => null, offers: async () => ({})});
slowHost.onMessage({k: 'aiHost', brain: true, voice: true}, 'H');
const left = slowHost.ask('/npc', {who: 'z'}, 5000);
slowHost.peerLeft('H');
assert.equal(await left, null);
assert.deepEqual(slowHost.hostShares(), {brain: false, voice: false});

console.log('host relay ok: asks and voices round-trip, unknown paths, big bodies, bad names, forged answers and over-limit asks refused');
