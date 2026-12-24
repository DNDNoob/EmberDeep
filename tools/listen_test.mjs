// node tools/listen_test.mjs  -- the pure parts of src/ai/listen.js and the listener, on synthetic sound. No browser.
import assert from 'node:assert/strict';
import {RATE,rms,resample,createResampler,encodeWav,createDetector,cleanTranscript,isEcho,createListener} from '../src/ai/listen.js';

let seed=9;const rand=()=>(seed=(Math.imul(seed,48271)>>>0)%2147483647)/2147483647*2-1;
const noise=(s,a=0.002,rate=RATE)=>Float32Array.from({length:Math.round(s*rate)},()=>rand()*a);
const voice=(s,a=0.2,rate=RATE)=>Float32Array.from({length:Math.round(s*rate)},(_,i)=>Math.sin(i/rate*2*Math.PI*220)*a*(0.7+0.3*Math.sin(i/rate*25)));
const join=(...a)=>{const out=new Float32Array(a.reduce((n,x)=>n+x.length,0));let at=0;for(const x of a){out.set(x,at);at+=x.length}return out};
const run=(det,sound,chunk=333)=>{const out=[];for(let i=0;i<sound.length;i+=chunk)out.push(...det.push(sound.subarray(i,i+chunk)));return out};

/* ---- resampling ---- */
for(const from of [48000,44100,32000,16000,8000]){
  const out=resample(voice(1,0.5,from),from);
  assert(Math.abs(out.length-RATE)<=2,`${from}: ${out.length}`);
  assert(Math.abs(rms(out)-rms(voice(1,0.5)))<0.02,from+' keeps its level');
  const step=createResampler(from),parts=[];const src=voice(1,0.5,from);
  for(let i=0;i<src.length;i+=1024)parts.push(step(src.subarray(i,i+1024)));
  const chunked=join(...parts);
  assert(Math.abs(chunked.length-out.length)<=2,from+' in chunks');
  for(let i=0;i<chunked.length-2;i+=97)assert(Math.abs(chunked[i]-out[i])<1e-3,from+' same sound in chunks');
}

/* ---- WAV ---- */
const wav=new DataView(encodeWav(Float32Array.from([0,1,-1,2])));
assert.equal(wav.byteLength,52);assert.equal(wav.getUint32(24,true),16000);assert.equal(wav.getUint16(22,true),1);assert.equal(wav.getUint16(34,true),16);
assert.deepEqual([0,1,2,3].map(i=>wav.getInt16(44+i*2,true)),[0,32767,-32767,32767]);

/* ---- finding speech ---- */
{
  const got=run(createDetector(),join(noise(1),voice(1),noise(1.5)));
  assert.equal(got.length,1);const u=got[0];
  assert(Math.abs(u.seconds-1)<0.1,'seconds '+u.seconds);assert(u.loudness>0.08);
  assert(u.samples.length/RATE>1.3&&u.samples.length/RATE<1.6,'pre-roll and a short tail: '+u.samples.length/RATE);
  assert(rms(u.samples.subarray(0,RATE*0.25))<0.01,'starts before the voice does');
}
assert.equal(run(createDetector(),join(noise(1),voice(0.2),noise(1.5))).length,0,'too short');
assert.equal(run(createDetector(),noise(5)).length,0,'a quiet room');
assert.equal(run(createDetector(),join(noise(0.5),voice(0.6),noise(0.4),voice(0.6),noise(1))).length,1,'a breath is not the end');
assert.equal(run(createDetector(),join(noise(0.5),voice(0.6),noise(1),voice(0.6),noise(1))).length,2);
{
  const d=createDetector(),got=run(d,join(noise(0.5),voice(20),noise(1)));
  assert(got.length>=1&&got.every(u=>u.samples.length<=15*RATE),'15 seconds at most');
}
{ // a fan switched on is heard as the room after a while, and speech over it still gets through
  const d=createDetector();run(d,join(noise(1),noise(60,0.05)));
  assert(d.floor>0.015,'the floor follows the room: '+d.floor);assert(!d.speaking);
  const got=run(d,join(noise(1,0.05),voice(1,0.4),noise(1.5,0.05)));assert.equal(got.length,1);
}
{ // push to talk
  const d=createDetector();d.hold();run(d,join(noise(0.2),voice(0.8),noise(1)));const u=d.release();
  assert(u&&Math.abs(u.seconds-0.8)<0.1,'held');assert.equal(d.release(),null);
  d.hold();run(d,noise(2));assert.equal(d.release(),null,'silence held');
  d.hold();run(d,voice(0.2));assert.equal(d.release(),null,'a tap');
  d.hold();assert.equal(run(d,voice(17)).length,1);run(d,voice(2));assert.equal(d.release(),null);
}

/* ---- transcripts ---- */
for(const t of ['Thank you.','Thanks for watching!','you',' You. ','[BLANK_AUDIO]','(music)','.','...','♪ ♪','*coughs*','Thank you. Thank you.','Please subscribe!',null,undefined,4,''])
  assert.equal(cleanTranscript(t),'',JSON.stringify(t));
assert.equal(cleanTranscript('Thank you.',{seconds:0.9,loudness:0.09}),'Thank you.');
assert.equal(cleanTranscript('Thank you.',{seconds:0.9,loudness:0.01}),'');
assert.equal(cleanTranscript('you',{seconds:2,loudness:0.2}),'');
assert.equal(cleanTranscript(' [BLANK_AUDIO] Do you bake? (laughs) '),'Do you bake?');
assert.equal(cleanTranscript('Bye.'),'Bye.');assert.equal(cleanTranscript('Thank you for the soup.'),'Thank you for the soup.');
assert(cleanTranscript('word '.repeat(200)).length<=240);

/* ---- echo ---- */
const line='I like onion soup with burnt cheese on top, what about you?';
assert(isEcho('I like onion soup with burnt cheese',[line]));assert(isEcho('like onion soup with burned cheese on top',line));
assert(!isEcho('Do you like soup?',[line]));assert(!isEcho('Yes.',[line]));assert(!isEcho('What is your favorite metal?',[line]));
assert(!isEcho('',[line])&&!isEcho('hello there',[])&&!isEcho('hi',[null,undefined]));assert(isEcho('onion soup',[line]));

/* ---- the listener ---- */
const speech=join(noise(0.5,0.002,48000),voice(1,0.2,48000),noise(1.2,0.002,48000));
const feed=(L,s=speech)=>{for(let i=0;i<s.length;i+=1024)L.feed(s.subarray(i,i+1024),48000)};
function listener(o={}){
  const heard=[],states=[],calls=[];
  const ears={state:'ready',usable:()=>true,warm:()=>calls.push('warm'),transcribe:async(s,opt)=>{calls.push(opt?.force?'forced':'ears');return o.ears===undefined?'Do you bake?':o.ears}};
  const L=createListener({ears,helper:o.helper,saying:o.saying,onHeard:(t,i)=>heard.push([t,i.seconds]),onState:s=>states.push(s),...o.more?.(ears)});
  return {L,heard,states,calls,ears};
}
{
  const {L,heard,states,calls}=listener();
  feed(L);await L.idle();assert.equal(heard.length,0);assert.equal(calls.length,0,'inactive: nothing is analyzed');
  L.setActive(true);assert.equal(L.state,'idle');feed(L);await L.idle();
  assert.equal(heard.length,1);assert.equal(heard[0][0],'Do you bake?');assert(Math.abs(heard[0][1]-1)<0.1);
  assert(['idle','hearing','thinking'].every(s=>states.includes(s)));assert.equal(L.state,'idle');
  L.setActive(false);assert.equal(L.state,'off');
}
{ // half an utterance is thrown away when nobody is left to hear
  const {L,heard}=listener();L.setActive(true);feed(L,speech.subarray(0,48000));L.setActive(false);L.setActive(true);feed(L,noise(1.5,0.002,48000));await L.idle();
  assert.equal(heard.length,0);
}
{ // ears, then the helper (a WAV), then ears again even if slow
  let blob=null;const a=listener({ears:null,helper:async b=>{blob=b;return 'From the helper.'}});
  a.L.setActive(true);feed(a.L);await a.L.idle();assert.deepEqual(a.heard.map(h=>h[0]),['From the helper.']);
  assert.equal(blob.type,'audio/wav');assert.equal(new DataView(await blob.arrayBuffer()).getUint32(24,true),16000);
  const b=listener({ears:null,helper:async()=>null});b.L.setActive(true);feed(b.L);await b.L.idle();assert.deepEqual(b.calls,['ears','forced']);assert.equal(b.heard.length,0);
  const c=listener({helper:async()=>'no'});c.ears.state='loading';c.L.setActive(true);feed(c.L);await c.L.idle();
  assert.deepEqual(c.calls,['warm'],'a model still downloading is not waited for');assert.deepEqual(c.heard.map(h=>h[0]),['no']);
  const d=listener({helper:async()=>{throw new Error('down')},ears:null});d.L.setActive(true);feed(d.L);await d.L.idle();assert.equal(d.heard.length,0);
}
{ // a character's own voice, silence made into words, and push to talk
  const a=listener({saying:()=>['Do you bake? I burn everything.'],ears:'Do you bake? I burn everything.'});a.L.setActive(true);feed(a.L);await a.L.idle();assert.equal(a.heard.length,0);
  let talking=['Do you bake? I burn everything.'];
  const late=listener({saying:()=>talking,ears:'Do you bake? I burn everything.'});late.L.setActive(true);
  feed(late.L,speech.subarray(0,48000*1.5));talking=[];feed(late.L,speech.subarray(48000*1.5));await late.L.idle();
  assert.equal(late.heard.length,0,'their line was over before the pause that ends the words');
  feed(late.L);await late.L.idle();assert.equal(late.heard.length,1,'and said again afterwards, it is the player');
  const b=listener({ears:'Thanks for watching!'});b.L.setActive(true);feed(b.L);await b.L.idle();assert.equal(b.heard.length,0);
  const c=listener();c.L.setMode('ptt');c.L.press();feed(c.L);await c.L.idle();assert.equal(c.heard.length,0,'inactive');
  c.L.setActive(true);feed(c.L);await c.L.idle();assert.equal(c.heard.length,0,'key up');
  c.L.press();feed(c.L,voice(1,0.2,48000));assert.equal(c.L.state,'hearing');c.L.release();await c.L.idle();assert.equal(c.heard.length,1);
  c.L.press();feed(c.L,voice(1,0.2,48000));c.L.detach();await c.L.idle();assert.equal(c.heard.length,1);assert.equal(c.L.state,'off');
  assert.equal(await c.L.attach({}),false,'no audio context');
}
console.log('listen ok: resampling, WAV, speech found in noise, transcripts cleaned, echoes dropped, nothing analyzed while inactive');
