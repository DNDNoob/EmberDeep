// Droid chatter: beeps, whistles, warbles and trills, a little like a certain astromech, made right here from the line's text
// (no voice service). Ported from Andrew's DnD app (src/lib/npcSpeech/droid.ts), where Base64 lines are read this way.
// The same line always makes the same sounds. Pure: no Web Audio, so it runs in node; src/npc-voice.js plays it (droidSay).
import {mulberry32,hashStr} from './rng.js';

export const DROID_RATE=22050;

/** Mono samples (-1..1) at 22,050 Hz: about one sound per syllable, at most 4 seconds. */
export function droidChatter(text){
  const RATE=DROID_RATE,rand=mulberry32(hashStr(String(text??'')));
  const between=(lo,hi)=>lo+rand()*(hi-lo);
  const syllables=Math.round((String(text??'').match(/[aeiouy]+/gi)?.length??String(text??'').length/3)*0.7);
  const count=Math.max(3,Math.min(18,syllables));
  const parts=[];let total=0;
  for(let i=0;i<count&&total<RATE*4;i++){
    const r=rand();
    const kind=r<0.4?'beep':r<0.7?'whistle':r<0.88?'warble':'trill';
    const seconds=kind==='beep'?between(0.05,0.12):kind==='trill'?between(0.2,0.35):between(0.12,0.3);
    const n=Math.floor(seconds*RATE),out=new Float32Array(n);
    const f0=between(900,3200);
    // whistles glide up or down; the last sound often rises, like a question
    const f1=kind==='whistle'?(i===count-1&&rand()<0.6?f0*between(1.4,1.9):between(800,3400)):f0*between(0.9,1.1);
    const wobble=kind==='warble'?between(18,32):kind==='trill'?between(35,55):0;
    const depth=kind==='warble'?between(150,400):kind==='trill'?between(300,700):0;
    let phase=0;
    for(let s=0;s<n;s++){
      const t=s/n,f=f0+(f1-f0)*t+depth*Math.sin(2*Math.PI*wobble*(s/RATE));
      phase+=(2*Math.PI*f)/RATE;
      // a touch of the third harmonic gives it the electronic edge
      const tone=Math.sin(phase)+0.25*Math.sin(3*phase);
      const env=Math.min(1,s/(0.004*RATE),(n-s)/(0.008*RATE));
      out[s]=0.42*tone*env;
    }
    parts.push(out);total+=n;
    const gap=Math.floor(between(0.02,0.09)*RATE);
    parts.push(new Float32Array(gap));total+=gap;
  }
  const samples=new Float32Array(total);
  let at=0;for(const p of parts){samples.set(p,at);at+=p.length}
  return {samples,rate:RATE};
}
