// Sound table: maze creatures and their attacks. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const MOBS={
  scare:[t(70,1.4,'sawtooth',0.55,0,-30),t(466,1.1,'square',0.22,0,-260),t(493,1.1,'sawtooth',0.22,0.02,-300),t(1250,0.6,'sawtooth',0.18,0.05,-900),n(1.3,0.7,1600,0.6),n(0.5,0.6,300,0.8)],
  watch:[t(196,1.8,'sine',0.05),t(207.6,1.8,'sine',0.05)],
  gone:[n(0.4,0.07,1700,0.7),t(240,0.5,'sine',0.04,0,-120)],
  growl:[t(70,0.8,'sawtooth',0.14,0,40)],
  moose:[t(104,.95,'triangle',.34,0,-43),t(185,.68,'sawtooth',.10,.09,-103),t(244,.48,'triangle',.09,.18,-128),n(.54,.09,500,1)],
  scout:[t(780,.09,'sine',.027),t(1040,.12,'sine',.022,.09)],
  fizz:[n(.35,.24,3100,.7),t(920,.24,'sine',.07,0,-470)],
  squelch:[n(.45,.17,480,.65),t(180,.3,'sine',.08,0,-70)],
  thump:[n(.17,.21,200,.85),t(72,.23,'sine',.13,0,-25)],
  babyCry:({tone})=>{for(let i=0;i<3;i++){tone(520-i*30,0.35,'sawtooth',0.035,i*0.42,-160);tone(1040-i*60,0.3,'triangle',0.02,i*0.42,-300)}},
  fizzRattle:({tone,noise})=>{for(let i=0;i<8;i++)noise(0.05,0.12,1200+i*120,3);tone(140,0.7,'square',0.04,0,60)},
  shadeDeath:[t(110,0.5,'sawtooth',0.12,0,-80),n(0.4,0.15,700,0.8)],
  grannyHug:[t(220,0.6,'sine',0.12,0,-60),n(0.5,0.2,400,0.7)],
  hugBreak:[t(660,0.15,'triangle',0.1),t(880,0.2,'triangle',0.1,0.1)],
  grannyPerfume:[n(0.6,0.15,6000,0.7),t(600,0.8,'sine',0.06,0,-250)],
  grannyKiss:[n(0.12,0.3,2500,4),t(900,0.12,'sine',0.1,0.05,-500)],
  spiderWrap:[n(1.2,0.25,1800,0.8),t(140,1.6,'sawtooth',0.12,0,-90)],
  slugOn:[n(0.5,0.18,500,0.6),t(180,0.4,'sine',0.06,0,-60)],
  slugOff:[n(0.18,0.3,900,1.5),t(320,0.12,'sine',0.08,0,-200)],
  stomp:(p,{v})=>{p.noise(0.35,0.5*v,260,0.7);p.tone(55,0.45,'sine',0.35*v,0,-25)},
  trollRoar:(p,{v})=>{p.tone(85,0.7,'sawtooth',0.14*v,0,-20);p.tone(62,0.8,'sawtooth',0.12*v,0.05,-15);p.noise(0.6,0.12*v,700,0.6)},
  trollStep:(p,{v})=>{p.tone(48,0.18,'sine',0.22*v,0,-10);p.noise(0.08,0.08*v,150,1)},
};
