/* ---------- Listening to the player ----------
   Turns the player's microphone into words for the characters nearby (src/conversation.js). An AudioWorklet taps the mic,
   the sound is brought down to 16 kHz, cut into utterances, and each one is written out by Whisper in the browser
   (`ears` in local-ai.js), or else by the AI helper's /transcribe, or else not at all.
   Nothing is kept or analyzed unless the listener is active (somebody is in earshot and the mic is live), and audio goes
   nowhere but the worker or the helper. It is never stored.

     const L=createListener({context:()=>audioContext, ears, helper:async wavBlob=>text|null,
       onHeard:(text,{seconds})=>..., onState:state=>..., saying:()=>[lines being said aloud right now]});
     await L.attach(micStream); L.setActive(true); L.setMode('open'|'ptt'); L.press(); L.release(); L.detach();
   state: 'off' | 'idle' | 'hearing' | 'thinking'. In 'ptt' mode call release() before setActive(false), or the words are dropped.
   The voice detection, resampling, WAV writing and transcript cleaning are pure (node tools/listen_test.mjs). */

export const RATE=16000;
const FRAME=320,FRAME_S=FRAME/RATE,MAX_QUEUE=3,HELPER_MS=20000,STALE_MS=25000;

/* ---------- sound ---------- */
export const rms=a=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*a[i];return a.length?Math.sqrt(s/a.length):0};
// brings a stream of chunks from one sample rate to another (averaging on the way down), carrying the remainder over
export function createResampler(from,to=RATE){
  if(from===to)return chunk=>Float32Array.from(chunk);
  const step=from/to;let rest=new Float32Array(0),at=0;
  return chunk=>{
    const buf=new Float32Array(rest.length+chunk.length);buf.set(rest);buf.set(chunk,rest.length);
    const out=[];
    if(step>1)while(at+step<=buf.length+1e-6){
      const end=at+step;let sum=0;
      for(let i=Math.floor(at);i<end&&i<buf.length;i++)sum+=buf[i]*(Math.min(end,i+1)-Math.max(at,i));
      out.push(sum/step);at=end;
    }else while(at+1<buf.length){const i=Math.floor(at),k=at-i;out.push(buf[i]*(1-k)+buf[i+1]*k);at+=step}
    const used=Math.min(buf.length,Math.floor(at+1e-6));rest=buf.slice(used);at-=used;
    return Float32Array.from(out);
  };
}
export const resample=(samples,from,to=RATE)=>createResampler(from,to)(samples);

// float samples -> a 16-bit mono WAV file (ArrayBuffer)
export function encodeWav(samples,rate=RATE){
  const buf=new ArrayBuffer(44+samples.length*2),v=new DataView(buf);
  const tag=(at,s)=>{for(let i=0;i<4;i++)v.setUint8(at+i,s.charCodeAt(i))};
  tag(0,'RIFF');v.setUint32(4,36+samples.length*2,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
  tag(36,'data');v.setUint32(40,samples.length*2,true);
  for(let i=0;i<samples.length;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]||0))*32767),true);
  return buf;
}

/* Cuts 16 kHz sound into utterances: {samples, seconds (the voiced stretch), loudness (rms of its loud parts)}.
   Open mic: push() it everything; speech is what stands well above a noise floor that follows the room.
   Push to talk: hold(), push() while held, release(). */
export function createDetector({preRoll=0.3,quiet=0.7,min=0.35,max=15,threshold=0.012}={}){
  const PRE=Math.round(preRoll/FRAME_S),HUSH=Math.round(quiet/FRAME_S),TOP=Math.round(max/FRAME_S),TAIL=10,START=3;
  let carry=new Float32Array(0),floor=0.004,ring=[],frames=null,held=false,loud=0,silent=0,first=0,last=0,power=0,voiced=0;
  const drop=()=>{ring=[];frames=null;loud=silent=first=last=power=voiced=0};
  const note=(level,at)=>{power+=level*level;voiced++;last=at};
  function take(){
    const seconds=(last-first)*FRAME_S,keep=frames.slice(0,Math.min(frames.length,last+TAIL));
    const u=voiced&&seconds>=min-1e-9?{samples:new Float32Array(keep.length*FRAME),seconds:+seconds.toFixed(2),loudness:+Math.sqrt(power/voiced).toFixed(4)}:null;
    if(u)keep.forEach((f,i)=>u.samples.set(f,i*FRAME));
    drop();return u;
  }
  function frame(f){
    const level=rms(f),on=Math.max(threshold,floor*3),off=Math.max(threshold*0.66,floor*2);
    if(held){
      if(!frames)return null;   // the longest utterance has gone; nothing more until the key comes up
      frames.push(f);
      if(level>threshold*0.66){if(!voiced)first=frames.length-1;note(level,frames.length)}
      return frames.length>=TOP?take():null;
    }
    floor+=(level-floor)*(level<floor?0.3:frames?0.001:0.003);
    if(!frames){
      ring.push(f);if(ring.length>PRE+START)ring.shift();
      loud=level>on?loud+1:0;
      if(loud>=START){
        frames=ring;ring=[];first=frames.length-loud;silent=0;power=voiced=0;
        for(let i=first;i<frames.length;i++)note(rms(frames[i]),i+1);
      }
      return null;
    }
    frames.push(f);
    if(level>off){silent=0;note(level,frames.length)}else silent++;
    if(silent>=HUSH)return take();
    if(frames.length>=TOP){   // a sound that never stops is the room, not a voice: hear it as such from now on
      floor=Math.max(floor,Math.min(...frames.map(rms)));return take();
    }
    return null;
  }
  return {
    // returns the utterances this sound finished
    push(chunk){
      const buf=new Float32Array(carry.length+chunk.length);buf.set(carry);buf.set(chunk,carry.length);
      const out=[];let at=0;
      for(;at+FRAME<=buf.length;at+=FRAME){const u=frame(buf.slice(at,at+FRAME));if(u)out.push(u)}
      carry=buf.slice(at);return out;
    },
    hold(){drop();held=true;frames=[];carry=new Float32Array(0)},
    release(){if(!held)return null;held=false;const u=frames?take():null;drop();return u},
    reset(){drop();held=false;carry=new Float32Array(0)},
    get speaking(){return !held&&!!frames||held&&!!voiced},
    // held down: how long it has been quiet since the last thing said (0 while nothing has been said yet)
    get hush(){return held&&frames&&voiced?(frames.length-last)*FRAME_S:0},
    get floor(){return floor},
  };
}

/* ---------- words ---------- */
// what Whisper writes for silence and noise
const GHOSTS=new Set(['you','thank you for watching','thanks for watching','thank you so much for watching','please subscribe','please subscribe to my channel',
  'like and subscribe','subtitles by the amaraorg community','transcription by castingwords','the end']);
const THANKS=new Set(['thank you','thanks','thank you very much','thank you so much']);
const bare=s=>s.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu,'').replace(/\s+/g,' ').trim();
// the words worth passing on, or ''. seconds and loudness of the utterance: a clearly voiced "thank you" is kept
export function cleanTranscript(text,{seconds=0,loudness=0}={}){
  const t=(typeof text==='string'?text:'').replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|<[^>]*>|[♪♫]+/g,' ').replace(/\s+/g,' ').trim().slice(0,240);
  const low=bare(t);
  if(!low)return '';
  // one hallucinated phrase, or the same one over and over
  const parts=t.split(/[.!?…]+/).map(bare).filter(Boolean),one=parts.every(p=>p===parts[0])?parts[0]:low;
  if(GHOSTS.has(one))return '';
  if(THANKS.has(one)&&!(seconds>=0.5&&loudness>=0.03&&parts.length<2))return '';
  return t;
}
const said=s=>String(s??'').toLowerCase().replace(/['’]/g,'').match(/[\p{L}\p{N}]+/gu)||[];
// is this mostly what a character is saying right now (their voice leaking into an open mic)?
export function isEcho(text,lines){
  const a=said(text);if(!a.length)return false;
  return (Array.isArray(lines)?lines:[lines]).some(line=>{
    const b=said(line);if(!b.length)return false;
    const hay=' '+b.join(' ')+' ';
    if(a.length<3)return a.length===2?hay.includes(' '+a.join(' ')+' '):b.length===1&&b[0]===a[0];
    const have=new Set(b),most=a.filter(w=>have.has(w)).length/a.length>=0.7;
    return most&&a.some((w,i)=>i+3<=a.length&&hay.includes(' '+a.slice(i,i+3).join(' ')+' '));
  });
}

/* ---------- the listener ---------- */
const TAP=`class Tap extends AudioWorkletProcessor{
  constructor(){super();this.b=new Float32Array(1024);this.n=0;this.port.onmessage=()=>{this.n=0}}
  process(inputs){
    const c=inputs[0]&&inputs[0][0];
    if(c)for(let i=0;i<c.length;i++){this.b[this.n++]=c[i];if(this.n===this.b.length){this.port.postMessage(this.b.slice(0));this.n=0}}
    return true;
  }
}
registerProcessor('emberdeep-tap',Tap);`;
const modules=new WeakMap();
function tapModule(ac){
  let p=modules.get(ac);
  if(!p){
    const url=URL.createObjectURL(new Blob([TAP],{type:'text/javascript'}));
    p=ac.audioWorklet.addModule(url).finally(()=>URL.revokeObjectURL(url));
    modules.set(ac,p);p.catch(()=>modules.delete(ac));
  }
  return p;
}
const within=(p,ms)=>new Promise(done=>{const t=setTimeout(()=>done(null),ms);Promise.resolve(p).then(v=>{clearTimeout(t);done(v??null)},()=>{clearTimeout(t);done(null)})});

export function createListener({context,ears,helper,onHeard,onState,saying,mode='open',detector,now=()=>Date.now()}={}){
  const det=detector||createDetector();
  let active=false,ptt=mode==='ptt',holding=false,state='off',pending=0,epoch=0,turn=0,chain=Promise.resolve();
  const during=new Set();   // lines characters were saying while this utterance was spoken
  const overhear=()=>{try{for(const line of saying?.()||[])during.add(line)}catch{}};
  let mic=null,src=null,tap=null,sink=null,wired=false,rate=0,down=null;
  function update(){
    const next=active&&det.speaking?'hearing':pending?'thinking':active?'idle':'off';
    if(next!==state){state=next;try{onState?.(state)}catch(e){console.warn(e)}}
  }
  function wire(){
    const want=active&&!!tap&&!!src;
    if(want===wired)return;
    wired=want;
    try{if(want){tap.port.postMessage('clear');src.connect(tap)}else src?.disconnect(tap)}catch{}
  }
  // words for one utterance: here, else the helper, else here again even if slow. A model still downloading isn't waited for
  async function write(u){
    let t=null;
    const cold=ears?.state==='off'||ears?.state==='loading';
    if(cold)ears.warm?.();
    else if(ears?.usable())t=await within(ears.transcribe(u.samples),STALE_MS);
    if(t==null&&helper)t=await within(helper(new Blob([encodeWav(u.samples)],{type:'audio/wav'})),HELPER_MS);
    if(t==null&&!cold&&ears?.usable(true))t=await within(ears.transcribe(u.samples,{force:true}),STALE_MS);
    return t;
  }
  function finished(u){
    if(!u)return;
    // taken when the words end and all the while they were said: a character's line may be over before the pause that ends them
    overhear();const lines=[...during];during.clear();
    if(pending>=MAX_QUEUE)return;
    const mine=epoch,at=now();
    pending++;
    chain=chain.then(async()=>{
      try{
        if(mine!==epoch)return;
        const text=cleanTranscript(await write(u),u);
        if(mine===epoch&&text&&now()-at<STALE_MS&&!isEcho(text,lines))onHeard?.(text,{seconds:u.seconds});
      }catch(e){console.warn(e)}
      finally{pending--;update()}
    });
  }
  // sound from the tap (public for tests)
  function feed(samples,from=RATE){
    if(!active||ptt&&!holding)return;
    if(from!==rate){rate=from;down=createResampler(from)}
    if(det.speaking)overhear();
    for(const u of det.push(down(samples)))finished(u);
    if(det.speaking)overhear();else during.clear();
    update();
  }
  const clear=()=>{holding=false;down=null;rate=0;during.clear();det.reset()};
  function unhook(){
    wired=false;
    for(const n of [src,tap,sink])try{n?.disconnect()}catch{}
    if(tap)tap.port.onmessage=null;
    src=tap=sink=mic=null;
  }
  return {
    // the player's mic (voice.js V.stream); false when it can't be tapped here
    async attach(stream){
      if(stream&&stream===mic)return true;
      const mine=++turn;unhook();
      try{
        const ac=context?.();if(!ac?.audioWorklet||!stream)return false;
        mic=stream;
        await tapModule(ac);
        if(mine!==turn)return false;
        src=ac.createMediaStreamSource(stream);
        tap=new AudioWorkletNode(ac,'emberdeep-tap');
        sink=ac.createGain();sink.gain.value=0;tap.connect(sink);sink.connect(ac.destination);   // a node is only run when it leads somewhere
        tap.port.onmessage=e=>feed(e.data,ac.sampleRate);
        wire();return true;
      }catch(e){console.warn(e);if(mine===turn)unhook();return false}
    },
    detach(){turn++;epoch++;unhook();active=false;clear();update()},
    // only while somebody is in earshot and the mic is live; words already finished are still written out
    setActive(on){
      if(!!on===active)return;
      active=!!on;clear();wire();update();
    },
    setMode(m){const next=m==='ptt';if(next!==ptt){ptt=next;clear();update()}},
    press(){if(active&&ptt&&!holding){holding=true;down=null;rate=0;det.hold();update()}},
    release(){if(!holding)return;holding=false;finished(det.release());during.clear();update()},
    feed,
    idle:()=>chain,
    get state(){return state},
    get active(){return active},
    get hush(){return holding?det.hush||0:0},
  };
}
