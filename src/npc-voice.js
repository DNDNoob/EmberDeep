/* ---------- NPC voices: spoken dialogue for the characters of the maze ----------
   (voice.js is the player voice chat; this is the characters.)

   Prerecorded clips live in voice/<speaker>/<id>.ogg next to index.html (ids and speakers: voice-lines.js, generated from tools/voice/voice-lines.json).
   They are fetched lazily the first time a line is spoken, cached, and everything stays silent on file:// or a 404, so the clips can be added later.
   Lines the game builds at run time have no clip: sayText() speaks them live (Settings: "Live NPC voices", off by default), first with Kokoro
   in the player's browser when "Run AI on this computer" is on (ai/local-ai.js), otherwise or when that is too slow with the host's voice
   server when the room's host shares it (ai/host-relay.js), and then with this computer's voice server.

   Call sites stay thin, one call each:
     speak(text,{speaker,pos})        the line you already picked: its clip if the catalog knows the text, else live voice, else silence
     playLine(id,{pos,fallback})      a catalog id; fallback() runs only when neither a clip nor live voice can speak it
     sayText(text,{speaker,pos,fallback})   live voice only
     droidSay(text,{speaker,pos})     droid beeps and whistles made from the line (src/lib/droid.js), for machine talk; no setting needed
   o.live:true speaks that one call live even with "Live NPC voices" off (a speaker with its own switch, like the System AI's "Speak answers").
   VOICE_FX gives a speaker a timbre at playback, for clips, Kokoro and server audio alike ('digital': a light synthetic sheen).
   pos is {x,z} in world units (range, default 18, is how far it carries): the voice is placed in the maze (quieter with distance, panned). Without pos it is flat, like a dialogue box.
   Every call returns a promise of a handle {id,speaker,duration,done,stop()} or null when nothing played. A new line from a speaker stops
   that speaker's previous one.

   Graph: source -> gain -> pan -> npc bus (the "NPC voices" slider, music.js) -> master. */
import {VOICE_LINES} from './voice-lines.js';
import {clampMM as clamp} from './lib/math.js';
import {voice as browserTts} from './ai/local-ai.js';
import {kokoroVoice,browserOnly} from './ai/kokoro-voices.js';
import {droidChatter} from './lib/droid.js';

export {VOICE_LINES};
export const CLIP_DIR='voice/';
export const DEFAULT_URL='http://127.0.0.1:7798';
const RANGE=18,HEALTH_EVERY=60000,PROBE_MS=1500,SPEECH_MS=25000,CACHE_MAX=48;
// speaker -> playback effect (voiceFx below)
export const VOICE_FX={system_ai:'digital'};
// the NPC kinds of the maze -> catalog speaker
export const NPC_SPEAKER={keeper:'keeper',map:'ilse',delver:'brakk',pat:'pat',smith:'smith',brewer:'brewer',salesman:'salesman',crunch:'crunch_gremlin',tickle:'tickle_monster',granny:'granny'};

const norm=t=>String(t).trim().replace(/^[A-Za-z .]+: /,'').replace(/^["“]+|["”]+$/g,'').replace(/ It is in your hand\.$/,'').replace(/\s+/g,' ').toLowerCase();
let byText=null;
const index=()=>{if(!byText){byText=new Map();for(const[id,[,text,f]]of Object.entries(VOICE_LINES))if(f!==1)byText.set(norm(text),id)}return byText};
// the catalog id for a line of dialogue (exact text; a leading "Pat: " tag and quotes are ignored), or null
export const lineFor=text=>text==null?null:index().get(norm(text))||null;

let ac=null,bus=null,store=null,listener=null;
const cfg={live:false,url:DEFAULT_URL};
const clips=new Map(),made=new Map(),active=new Map(),want=new Map();   // url -> Promise<AudioBuffer|null>, live cache, speaker -> handle, speaker -> newest request
let health={at:-1e9,ok:false,p:null},seq=0;

// Inside a door room the player walks the room's own walker, while the maze position stays at the door, so voices placed in the
// room are heard from that walker. Rooms face (sin yaw, -cos yaw) (camera rotation -yaw); the maze faces (cos yaw, sin yaw).
export function roomListener(room){
  const b=room?.walker?.b;
  if(!b||!Number.isFinite(b.x)||!Number.isFinite(b.z))return null;
  return {x:b.x,z:b.z,yaw:(Number.isFinite(room.yaw)?room.yaw:0)-Math.PI/2};
}

// ac, the npc bus from initMusic, the settings store, and {listener:()=>({x,z,yaw})} for placing voices
export function initNpcVoice(ctx,npcBus,storage,opts){
  ac=ctx;bus=npcBus;listener=opts&&opts.listener||null;
  if(storage){store=storage;cfg.live=storage.get('npcLive',false)===true;const u=storage.get('npcUrl',DEFAULT_URL);cfg.url=typeof u==='string'&&u?u:DEFAULT_URL}
  clips.clear();active.clear();
}
export const getNpcVoiceSettings=()=>({live:cfg.live,url:cfg.url});
export function setNpcVoiceSettings(o){
  if(o.live!=null){cfg.live=!!o.live;if(store)store.set('npcLive',cfg.live);health.at=-1e9;if(cfg.live)browserTts.warm()}
  if(o.url!=null){cfg.url=String(o.url).trim().replace(/\/+$/,'')||DEFAULT_URL;if(store)store.set('npcUrl',cfg.url);health.at=-1e9}
  syncUi();
}
// wire the Settings controls (.npcLiveChk, .npcUrlIn) in the title, pause panel and lobby terminal
function syncUi(){
  document.querySelectorAll('.npcLiveChk').forEach(el=>{el.checked=cfg.live});
  document.querySelectorAll('.npcUrlIn').forEach(el=>{if(document.activeElement!==el)el.value=cfg.url});
}
export function bindNpcVoiceUi(){
  syncUi();
  document.querySelectorAll('.npcLiveChk').forEach(el=>el.addEventListener('change',()=>setNpcVoiceSettings({live:el.checked})));
  document.querySelectorAll('.npcUrlIn').forEach(el=>el.addEventListener('change',()=>setNpcVoiceSettings({url:el.value})));
}

function loadClip(url){
  if(clips.has(url))return clips.get(url);
  let p;
  if(!ac||location.protocol==='file:')p=Promise.resolve(null);   // straight from disk browsers refuse fetch: stay silent
  else p=fetch(url).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))).catch(()=>null);
  clips.set(url,p);return p;
}
// is the live voice server up? probed at most once a minute, the answer cached
function serverUp(){
  const now=Date.now();
  if(now-health.at<HEALTH_EVERY&&health.p)return health.p;
  health.at=now;
  health.p=within(PROBE_MS,s=>fetch(cfg.url+'/health',{signal:s}).then(r=>r.ok)).catch(()=>false).then(ok=>(health.ok=!!ok));
  return health.p;
}
function within(ms,fn){
  const c=typeof AbortController!=='undefined'?new AbortController():null,t=setTimeout(()=>c&&c.abort(),ms);
  return Promise.resolve().then(()=>fn(c&&c.signal)).finally(()=>clearTimeout(t));
}
// the voice server's WAV for one line, or a thrown error (status set when the server refused the line)
function serverWav(text,speaker,voice,s){
  return fetch(cfg.url+'/v1/audio/speech',{method:'POST',headers:{'Content-Type':'application/json'},signal:s,
    body:JSON.stringify({model:'qwen3-tts',input:text,voice:voice||'doorsim.'+speaker,response_format:'wav'})})
    .then(r=>{if(!r.ok)throw Object.assign(new Error(r.status),{status:r.status});return r.arrayBuffer()});
}
const decode=b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no));
function remember(key,buf){made.set(key,buf);if(made.size>CACHE_MAX)made.delete(made.keys().next().value);return buf}
async function synth(text,speaker,voice){
  const key=speaker+'|'+voice+'|'+text;
  if(made.has(key))return made.get(key);
  return remember(key,await within(SPEECH_MS,s=>serverWav(text,speaker,voice,s).then(decode)));
}
// For a host sharing its voices with the room (ai/host-relay.js): this computer's voice server's WAV for one line,
// or null when the server is down or refuses it
export async function serverSpeech(text,speaker,voice){
  if(!await serverUp())return null;
  return within(SPEECH_MS,s=>serverWav(text,speaker,voice,s)).catch(()=>null);
}
export const voiceServerUp=()=>serverUp();
// For a guest: the host's voice server, reached through the room (a function (text,speaker,voice) => WAV or null)
let roomVoice=null;
export function setRoomVoice(fn){roomVoice=typeof fn==='function'?fn:null}
async function roomSynth(text,speaker,voice){
  const key='room|'+speaker+'|'+voice+'|'+text;
  if(made.has(key))return made.get(key);
  const wav=await roomVoice(text,speaker,voice).catch(()=>null);
  if(!wav)return null;
  const buf=await decode(wav).catch(()=>null);
  return buf?remember(key,buf):null;
}

export function stopSpeaker(speaker){
  want.set(speaker,++seq);
  const h=active.get(speaker);if(h)h.stop();
}
export function stopAllNpcVoices(){for(const s of new Set([...active.keys(),...want.keys()]))stopSpeaker(s)}

// 'digital': the dry voice plus a short, light comb (7 ms, a little feedback) for a synthetic sheen, a gentle presence lift
// and a trimmed low rumble. Pitch is untouched. Returns {input,output,nodes}; every node is disconnected when the line ends.
function voiceFx(kind){
  if(kind!=='digital'||!ac.createDelay||!ac.createBiquadFilter)return null;
  const input=ac.createGain(),out=ac.createGain(),dry=ac.createGain(),wet=ac.createGain();
  const comb=ac.createDelay(0.05),fb=ac.createGain(),lift=ac.createBiquadFilter(),hp=ac.createBiquadFilter();
  comb.delayTime.value=0.007;fb.gain.value=0.32;dry.gain.value=0.8;wet.gain.value=0.38;
  lift.type='highshelf';lift.frequency.value=3200;lift.gain.value=3;
  hp.type='highpass';hp.frequency.value=110;
  input.connect(dry);dry.connect(out);
  input.connect(comb);comb.connect(fb);fb.connect(comb);comb.connect(wet);wet.connect(out);
  out.connect(lift);lift.connect(hp);
  return {input,output:hp,nodes:[input,out,dry,wet,comb,fb,lift,hp]};
}
function start(buf,id,speaker,pos,ticket,range=RANGE){
  if(!buf||!ac||!bus||want.get(speaker)!==ticket)return null;   // a newer line took over while this one loaded
  let k=1,pan=0;
  if(pos&&listener){
    const L=listener(),dx=pos.x-L.x,dz=pos.z-L.z,d=Math.hypot(dx,dz);
    if(d>range)return null;
    k=Math.max(0.15,1-d/range);pan=d<0.3?0:clamp((dx*-Math.sin(L.yaw||0)+dz*Math.cos(L.yaw||0))/d,-1,1);
  }
  const old=active.get(speaker);if(old)old.stop();
  const src=ac.createBufferSource(),g=ac.createGain();src.buffer=buf;g.gain.value=k;
  const fx=voiceFx(VOICE_FX[speaker]);
  let out=g;if(fx){src.connect(fx.input);fx.output.connect(g)}else src.connect(g);
  if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;g.connect(p);out=p}
  out.connect(bus);
  let fin;const done=new Promise(r=>{fin=r});
  const h={id,speaker,duration:buf.duration,done,stopped:false,stop(){if(h.stopped)return;h.stopped=true;try{src.stop()}catch(e){}end()}};
  const end=()=>{try{out.disconnect()}catch(e){}if(fx)for(const n of fx.nodes)try{n.disconnect()}catch(e){}if(active.get(speaker)===h)active.delete(speaker);fin(h)};
  src.onended=end;active.set(speaker,h);src.start();
  return h;
}

// Kokoro in the browser: an AudioBuffer, or null when it is off, too slow or failed (the voice server goes next)
async function browserSynth(text,speaker,force=false){
  const key='kokoro|'+speaker+'|'+text;
  if(made.has(key))return made.get(key);
  const [v,speed]=kokoroVoice(speaker);
  const r=await browserTts.say(text,v,speed,{force});
  if(!r||!r.samples.length)return null;
  const buf=ac.createBuffer(1,r.samples.length,r.rate);buf.copyToChannel(r.samples,0);
  made.set(key,buf);if(made.size>CACHE_MAX)made.delete(made.keys().next().value);
  return buf;
}
// speak with live voice if enabled: Kokoro in the browser first, then the host's shared voice server, then this computer's,
// then Kokoro again even if it was slow (when no server answered); resolves a handle or null
async function live(text,speaker,voice,pos,ticket,id,range,force=false){
  if(!(cfg.live||force)||!ac)return null;
  const h=await liveTry(text,speaker,voice,pos,ticket,id,range);
  if(h||want.get(speaker)!==ticket||voice||browserTts.usable()||!browserTts.usable(true))return h;
  const buf=await browserSynth(text,speaker,true);
  return buf?start(buf,id||null,speaker,pos,ticket,range):null;
}
async function liveTry(text,speaker,voice,pos,ticket,id,range){
  if(!voice&&browserTts.usable()){   // a named server voice (voice) is one Kokoro doesn't have
    const buf=await browserSynth(text,speaker);
    if(buf)return start(buf,id||null,speaker,pos,ticket,range);
    if(want.get(speaker)!==ticket)return null;
  }
  if(!voice&&browserOnly(speaker))return null;   // no voice server has a voice for them: don't ask one, line after line
  if(roomVoice){   // in a room whose host shares its voices: the host's voice server next
    const buf=await roomSynth(text,speaker,voice);
    if(buf)return start(buf,id||null,speaker,pos,ticket,range);
    if(want.get(speaker)!==ticket)return null;
  }
  if(!await serverUp())return null;
  try{return start(await synth(text,speaker,voice),id||null,speaker,pos,ticket,range)}
  catch(e){
    // the server answered but refused this one line (an unknown voice, say): skip the line, keep the server.
    // A timeout, a lost connection or a server error marks it down until the next health probe.
    if(e&&e.status>=400&&e.status<500)return null;
    health.ok=false;health.at=Date.now();health.p=Promise.resolve(false);return null;
  }
}

export async function playLine(id,o={}){
  const e=VOICE_LINES[id];if(!e||!ac)return o.fallback&&o.fallback(),null;
  const [speaker,text,flags]=e,ticket=++seq;want.set(speaker,ticket);
  let h=null;
  if(flags===0)h=start(await loadClip(CLIP_DIR+speaker+'/'+id+'.ogg'),id,speaker,o.pos,ticket,o.range);
  if(!h&&want.get(speaker)===ticket&&flags!==2)h=await live(text,speaker,o.voice,o.pos,ticket,id,o.range,o.live===true);
  if(!h&&want.get(speaker)===ticket&&!stale(o,speaker,ticket)&&o.fallback)o.fallback();
  return h;
}
const stale=(o,speaker,ticket)=>o.pos&&listener&&(()=>{const L=listener();return Math.hypot(o.pos.x-L.x,o.pos.z-L.z)>(o.range||RANGE)})();

// a line built at run time: live voice only (opts.fallback runs when that is off or the server is down)
export async function sayText(text,o={}){
  const speaker=o.speaker||'narrator',ticket=++seq;want.set(speaker,ticket);
  const h=ac?await live(String(text),speaker,o.voice,o.pos,ticket,null,o.range,o.live===true):null;
  if(!h&&want.get(speaker)===ticket&&o.fallback)o.fallback();
  return h;
}

// the one call for dialogue: a catalog line plays its clip, anything else is spoken live
export function speak(text,o={}){
  const id=lineFor(text);
  return id?playLine(id,o):sayText(String(text).replace(/^[A-Za-z .]+: /,'').replace(/^["“]+|["”]+$/g,''),o);
}

// droid chatter for a line (src/lib/droid.js): made here, always plays (no voice setting), placed like any voice
export function droidSay(text,o={}){
  const speaker=o.speaker||'narrator',ticket=++seq;want.set(speaker,ticket);
  if(!ac)return Promise.resolve(null);
  const key='droid|'+text;let buf=made.get(key);
  if(!buf){const {samples,rate}=droidChatter(String(text));if(!samples.length)return Promise.resolve(null);
    buf=ac.createBuffer(1,samples.length,rate);buf.copyToChannel(samples,0);remember(key,buf)}
  return Promise.resolve(start(buf,null,speaker,o.pos,ticket,o.range));
}

// like speak() but only for lines the catalog knows: captions and narration that are not dialogue stay silent
export function sayKnown(text,o={}){
  const id=text&&lineFor(text);
  return id?playLine(id,o):Promise.resolve(null);
}
