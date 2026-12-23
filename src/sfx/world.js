// Sound table: floors, wheels, rings, party and other world events. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const WORLD={
  knock:({tone})=>{const pan=Math.random()*2-1,n=2+((Math.random()*3)|0);for(let i=0;i<n;i++)tone(74,0.13,'sine',0.11,i*0.27,-22,pan)},
  door:[t(90,0.8,'sawtooth',0.14,0,-40),n(0.7,0.2,300,1)],
  scrape:[n(0.2,0.12,140,2)],
  fieldworkChord:({tone})=>{for(const [i,hz] of [330,495,660].entries())tone(hz,.25,'triangle',.14,i*.08)},
  emoteBeat:({tone},{note})=>{tone(60,0.18,'sine',0.12,0,-40);tone(note,0.22,'sawtooth',0.03,0,-10)},
  latchOpen:[t(196,0.22,'sine',0.07,0,262)],
  latchLit:[t(523,0.18,'triangle',0.06),t(784,0.22,'triangle',0.045,0.07)],
  latchTick:[t(1320,0.06,'sine',0.035)],
  latchWrong:[t(180,0.28,'square',0.04,0,-60)],
  latchSolved:[t(392,0.3,'triangle',0.07),t(494,0.3,'triangle',0.06,0.12),t(587,0.5,'triangle',0.06,0.24),n(0.5,0.03,2400,1.5,0.24)],
  patSpin:(p,{k})=>{p.tone(330,0.55,'sawtooth',0.14*k,0,520);p.tone(495,0.55,'square',0.05*k,0,780);p.tone(880,0.5,'sawtooth',0.12*k,0.6,-260);p.noise(0.9,0.05*k,1500,0.8)},
  sadTrombone:[
    t(392,0.32,'sawtooth',0.09,0.1,-12),
    t(370,0.32,'sawtooth',0.09,0.45,-12),
    t(349,0.32,'sawtooth',0.09,0.8,-12),
    t(330,1.1,'sawtooth',0.09,1.15,-40)
  ],
  revolverBang:[n(1.2,1,1400,0.5),n(0.6,0.9,250,0.7),t(60,0.9,'sawtooth',0.4,0,-30)],
  bombBlast:(p,{k})=>{p.noise(1.6,0.9*Math.max(0.25,k),110,0.5);p.noise(0.9,0.7*Math.max(0.2,k),700,0.6);p.tone(42,1.6,'sawtooth',0.45*Math.max(0.25,k),0,-22)},
  ringsWarn:[t(46,2.6,'sawtooth',0.07,0,-6),n(2.6,0.06,180,0.4)],
  ringsGrind:[n(0.5,0.25,300,0.6),t(60,0.8,'sawtooth',0.1,0,-20)],
  ringsSettle:[n(0.4,0.2,150,0.6),t(50,0.4,'sine',0.2)],
  rangerBurst:[n(0.48,0.26,460,0.85),t(100,0.3,'triangle',0.15,0,-58)],
  castleHatch:[n(.28,.20,290,.75),t(100,.22,'triangle',.11,0,-55)],
};
