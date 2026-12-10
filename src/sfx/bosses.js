// Sound table: boss fights and cues. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const BOSSES={
  bossWin:({tone})=>{[523,659,784,1046].forEach((f,i)=>{tone(f,0.5,'triangle',0.12,i*0.14);tone(f/2,0.6,'sine',0.08,i*0.14)})},
  bossDown:({tone,noise},{main})=>{tone(main?70:160,0.5,'sawtooth',0.12,0,-60);noise(0.4,0.15,700,0.8)},
  bossGate:({tone,noise},{v})=>{for(let i=0;i<4;i++)noise(0.08,0.16*v,1800,2,i*0.07);tone(110,0.5,'square',0.08*v,0.2,-30)},
  cuckooCall:({tone},{i})=>{tone(880,0.18,'square',0.12,0.35+i*0.55);tone(698,0.3,'square',0.12,0.55+i*0.55)},
  bossIntro:[t(55,1.6,'sawtooth',0.18,0,-20),t(82,1.6,'sawtooth',0.12,0.05,-25),n(1.2,0.12,300,0.5)],
  bossBlow:[t(90,0.5,'sawtooth',0.18,0,-50),n(0.4,0.2,600,0.6)],
  bossBait:(p,{v})=>{p.tone(660,0.1,'triangle',0.06*v);p.tone(880,0.1,'triangle',0.05*v,0.08)},
  bossSnuff:(p,{v})=>{p.noise(0.35,0.12*v,1500,1);p.tone(240,0.3,'sine',0.03*v,0,-120)},
  bossLight:(p,{v})=>{p.noise(0.2,0.1*v,3000,2);p.tone(520,0.25,'triangle',0.05*v,0,200)},
  bossBoing:(p,{v})=>{p.tone(330,0.25,'square',0.09*v,0,500);p.tone(660,0.2,'triangle',0.06*v,0.03,300)},
  bossRoar:(p,{v})=>{p.noise(1.2,0.35*v,700,0.5);p.tone(70,0.8,'sawtooth',0.2*v,0,-30)},
  bossLever:(p,{v})=>{p.tone(160,0.2,'square',0.1*v);p.noise(0.3,0.12*v,900,1,0.1)},
  bossTrap:(p,{v})=>{p.noise(0.25,0.2*v,500,0.8);p.tone(80,0.3,'sine',0.15*v)},
  gloopBurst:(p,{k})=>{p.tone(50,0.6,'sine',0.35*k);p.noise(0.5,0.3*k,180,0.5)},
  gloopLand:(p,{k})=>{p.tone(220,0.18,'square',0.1*k,0,-120);p.noise(0.12,0.15*k,1500,1.5)},
  heartJudge:[t(70,0.25,'sine',0.25),n(0.15,0.2,900,0.6)],
  heartBeat:(p,{w,bp})=>{p.tone(48,0.26,'sine',0.32,w,-8);p.noise(0.06,0.08,400,1,w);p.tone(41,0.2,'sine',0.12,w+0.2*60/bp)},
  mimicClack:(p,{k})=>{p.tone(120,0.12,'square',0.12*k);p.tone(90,0.12,'square',0.12*k,0.13)},
  ratScreech:(p,{k})=>{p.tone(2000,0.6,'sawtooth',0.1*k,0,-900);p.noise(0.4,0.2*k,1200,0.8)},
  tallowSigh:(p,{k})=>{p.noise(0.9,0.08*k,600,1);p.tone(300,0.9,'sine',0.04*k,0,-150)},
  vacWhine:(p,{k})=>{p.tone(620,3.2,'sawtooth',0.05*k,0,60);p.noise(3.2,0.09*k,2200,0.7)},
  vacRev:[t(300,0.15,'square',0.12,0,-200),t(160,0.6,'sawtooth',0.1,0.15,-90)],
  vacBlast:[n(0.8,0.35,400,0.5),t(50,0.8,'sine',0.3)],
};
