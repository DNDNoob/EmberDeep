// Sound effects: one shared synth and one table of named sounds. See docs/sound.md ("Adding a sound").
//
//   import {sfx} from './sfx.js';   sfx('pick');   sfx('trollRoar',{v:0.6});
//
// The primitives are tone() and noise(): a pitched blip and a band-passed noise burst, both played on the sound-effects bus
// (the "sfx" volume slider). Every named sound lives in src/sfx/<feature>.js and is a list of steps or a function over the primitives.
// game.js binds the audio graph once (bindAudio, called from initAudio); until then every call is a silent no-op, exactly like the old
// inline helpers. src/ambience.js (the beds) and src/music.js (the soundtrack) are separate systems and are not part of this table.
import {clamp} from './lib/math.js';
import {SOUNDS} from './sfx/index.js';

let ac=null,bus=null,noiseBuf=null;
const env={back:()=>false};   // game state a sound may read (set by game.js with setSfxEnv): back = the Humming Rooms (the steps change)

export function bindAudio(ctx,sfxBus,buf){ac=ctx||null;bus=sfxBus||null;noiseBuf=buf||null}
export function setSfxEnv(e){Object.assign(env,e)}
export const audioReady=()=>!!ac;

// freq Hz, dur s, oscillator type, peak gain (default 0.2), delay s, slide = Hz added to freq by the end (exponential), pan -1..1
export function tone(freq,dur,type,vol,when,slide,pan){
  if(!ac)return;
  const t=ac.currentTime+(when||0),o=ac.createOscillator(),g=ac.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(freq,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.2,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);let out=g;
  if(pan&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p);out=p}
  out.connect(bus);o.start(t);o.stop(t+dur+0.05);
}
// dur s, peak gain, band-pass centre Hz, Q (default 1), delay s
export function noise(dur,vol,freq,q,when){
  if(!ac)return;
  const t=ac.currentTime+(when||0),s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;s.loop=true;f.type='bandpass';f.frequency.value=freq;f.Q.value=q||1;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(bus);s.start(t,Math.random()*0.5);s.stop(t+dur+0.02);
}

export {t,n} from './sfx/steps.js';
const play={tone,noise,env};

// Play a named sound. opts is read by the sounds that take parameters (a volume scale v or k, a pitch...); unknown names are ignored.
export function sfx(name,opts){
  const d=SOUNDS[name];
  if(!d)return;
  if(typeof d==='function'){d(play,opts||{});return}
  for(const s of d){if(s[0]==='t')tone(s[1],s[2],s[3],s[4],s[5],s[6],s[7]);else noise(s[1],s[2],s[3],s[4],s[5])}
}
export const hasSound=name=>!!SOUNDS[name];
