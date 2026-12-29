// The host's AI for everyone in the room.
//
// When you host from the computer that runs the AI helper (tools/mimic_brain.py) and the voice server, a
// guest's ask that their own computer can't answer travels over the game's player-to-player connection to
// your browser, which passes it to your helper and voice server on 127.0.0.1 and sends the answer back.
// Nothing on the host's computer is opened to the internet: only players in the room can ask, only the
// game's own asks (RELAY_PATHS and a spoken line), each one checked and size-capped, and only so often.
// When someone else hosts, or the host shares nothing, guests use their own computer or the built-in lines.
//
// Messages (JSON over room.send):
//   host  -> guest  {k:'aiHost', brain, voice}            what the host shares, sent on join and on change
//   guest -> host   {k:'aiAsk', q, path, body}            one ask of the AI helper
//   host  -> guest  {k:'aiAns', q, j}                     its JSON answer, or j:null when it can't
//   guest -> host   {k:'aiSay', q, text, speaker, voice}  one line to speak
//   host  -> guest  binary {c:'aiVoice', q} (the WAV)     or {k:'aiAns', q, j:null}

export const RELAY_PATHS = new Set(['/npc', '/riddle', '/judge', '/pick', '/system', '/forge', '/talk', '/notes', '/choices']);
export const LIMITS = {
  body: 16000,        // characters of JSON in one ask
  text: 400,          // characters in one spoken line
  audio: 4 << 20,     // bytes of WAV sent back for one line
  perMinute: {ask: 20, say: 40, more: 20},   // per guest; more: follow-up replies (/choices), which don't use up the asks
  open: 2,            // asks one guest may have waiting at once
  hostOpen: 4,        // asks the host works on at once, for everyone
};
const NAME = /^[A-Za-z0-9_.-]{1,60}$/;

export function createAiRelay({send, sendBinary, hostId, sharing, helper, speech, offers, now = () => Date.now()}){
  // ---- guest side ----
  let offered = {brain: false, voice: false}, from = null, seq = 0;
  const waiting = new Map();   // q -> {done, kind}

  function settle(q, value){
    const w = waiting.get(q);
    if(!w) return;
    waiting.delete(q); clearTimeout(w.timer); w.done(value);
  }
  function request(kind, msg, ms){
    const host = hostId();
    if(!host || host !== from || !offered[kind === 'ask' ? 'brain' : 'voice']) return Promise.resolve(null);
    const q = (++seq).toString(36) + Math.random().toString(36).slice(2, 8);
    return new Promise(done => {
      const timer = setTimeout(() => settle(q, null), ms);
      waiting.set(q, {done, kind, timer});
      send({...msg, q}, host);
    });
  }

  // ---- host side ----
  const peers = new Map();   // id -> {open, ask:[times], say:[times]}
  let hostOpen = 0;
  // over: how many past the open limits this one may go
  function allowed(id, kind, over = 0){
    let p = peers.get(id);
    if(!p) peers.set(id, p = {open: 0, ask: [], say: [], more: []});
    const t = now(), list = p[kind];
    while(list.length && t - list[0] > 60000) list.shift();
    if(p.open >= LIMITS.open + over || hostOpen >= LIMITS.hostOpen + over || list.length >= LIMITS.perMinute[kind]) return null;
    list.push(t); p.open++; hostOpen++;
    return () => { p.open--; hostOpen--; };
  }
  async function answerAsk(m, id){
    const share = sharing();
    let release = null, j = null;
    try{
      if(!share.brain || typeof m.path !== 'string' || !RELAY_PATHS.has(m.path)) return;
      if(!m.body || typeof m.body !== 'object' || Array.isArray(m.body)) return;
      if(JSON.stringify(m.body).length > LIMITS.body) return;
      // a reply someone waits on may go one over, so follow-ups and notes never shut it out
      if(!(release = allowed(id, m.path === '/choices' ? 'more' : 'ask', m.path === '/talk' ? 1 : 0))) return;
      const r = await helper(m.path, m.body);
      if(r && typeof r === 'object') j = r;
    }catch{ j = null; }
    finally{ if(release) release(); send({k: 'aiAns', q: m.q, j}, id); }
  }
  async function answerSay(m, id){
    const share = sharing();
    let release = null, sent = false;
    try{
      if(!share.voice || typeof m.text !== 'string' || !m.text.trim() || m.text.length > LIMITS.text) return;
      if(typeof m.speaker !== 'string' || !NAME.test(m.speaker)) return;
      if(m.voice != null && (typeof m.voice !== 'string' || !NAME.test(m.voice))) return;
      if(!(release = allowed(id, 'say'))) return;
      const wav = await speech(m.text, m.speaker, m.voice || null);
      if(wav && wav.byteLength > 0 && wav.byteLength <= LIMITS.audio){ sendBinary(wav, {c: 'aiVoice', q: m.q}, id); sent = true; }
    }catch{ sent = false; }
    finally{ if(release) release(); if(!sent) send({k: 'aiAns', q: m.q, j: null}, id); }
  }

  return {
    // guest: one ask of the host's AI helper; its JSON, or null when the host shares none or can't answer
    ask(path, body, ms = 20000){ return RELAY_PATHS.has(path) ? request('ask', {k: 'aiAsk', path, body}, ms) : Promise.resolve(null); },
    // guest: one line spoken by the host's voice server; the WAV bytes, or null
    say(text, speaker, voice, ms = 15000){
      if(typeof text !== 'string' || !text.trim() || text.length > LIMITS.text || !NAME.test(String(speaker))) return Promise.resolve(null);
      return request('say', {k: 'aiSay', text, speaker, voice: voice || null}, ms);
    },
    hostShares: () => ({...offered}),
    // host: tell one guest (or everyone) what this computer shares
    async announce(to){
      if(!sharing().any) { send({k: 'aiHost', brain: false, voice: false}, to); return; }
      const o = await offers();
      send({k: 'aiHost', brain: !!o.brain, voice: !!o.voice}, to);
    },
    // every message: true when it was one of the relay's
    onMessage(m, id){
      if(!m || typeof m.k !== 'string' || !m.k.startsWith('ai')) return false;
      if(m.k === 'aiHost'){
        if(id === hostId()){ from = id; offered = {brain: m.brain === true, voice: m.voice === true}; }
        return true;
      }
      if(m.k === 'aiAns'){ if(id === from && typeof m.q === 'string') settle(m.q, m.j && typeof m.j === 'object' ? m.j : null); return true; }
      if(typeof m.q !== 'string' || m.q.length > 24) return true;
      if(m.k === 'aiAsk'){ if(sharing().any) void answerAsk(m, id); return true; }
      if(m.k === 'aiSay'){ if(sharing().any) void answerSay(m, id); return true; }
      return false;
    },
    // every binary message: true when it was a spoken line from the host
    onBinary(buf, meta, id){
      if(!meta || meta.c !== 'aiVoice') return false;
      const w = typeof meta.q === 'string' && waiting.get(meta.q);
      if(id === from && w && w.kind === 'say' && buf && buf.byteLength <= LIMITS.audio)
        settle(meta.q, buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      return true;
    },
    peerLeft(id){
      peers.delete(id);
      if(id === from){ offered = {brain: false, voice: false}; from = null; for(const q of [...waiting.keys()]) settle(q, null); }
    },
    reset(){ offered = {brain: false, voice: false}; from = null; peers.clear(); for(const q of [...waiting.keys()]) settle(q, null); },
  };
}
