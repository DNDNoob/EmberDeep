// Sound table: the carnival's prizes at work in the maze (src/prizes/). v (0..1) scales with distance.
import {t,n} from './steps.js';

export const PRIZE_SFX={
  prizeHonk:(p,{v=1}={})=>{p.tone(311,0.09,'sawtooth',0.1*v,0,-40);p.tone(392,0.09,'square',0.05*v,0,-40);p.tone(233,0.16,'sawtooth',0.1*v,0.12,-30);p.tone(294,0.16,'square',0.05*v,0.12,-30)},
  prizeToot:(p,{v=1}={})=>{for(let i=0;i<11;i++){const f=150-i*5+Math.random()*26;p.tone(f,0.085,'sawtooth',(0.17-i*0.007)*v,i*0.066,-26);p.noise(0.07,0.1*v,320+Math.random()*160,1.4,i*0.066)}p.tone(74,0.34,'sawtooth',0.12*v,0.74,-30)},
  prizeZap:p=>{for(let i=0;i<9;i++){p.tone(1400+Math.random()*1800,0.035,'square',0.07,i*0.034,-900);p.noise(0.03,0.2,3800+Math.random()*2600,2,i*0.034)}p.tone(96,0.34,'sawtooth',0.12,0,-10)},
  prizeHeave:[t(118,0.26,'sawtooth',0.07,0,64),n(0.24,0.12,420,1),t(236,0.18,'triangle',0.05,0.1,90)],
  prizeHurl:[n(0.42,0.24,760,0.6),t(230,0.34,'sawtooth',0.07,0,-150),t(620,0.4,'sine',0.04,0.05,-380)],
  prizeStrike:p=>{p.noise(0.1,0.4,900,0.8,0.32);for(let i=0;i<9;i++)p.tone(760+Math.random()*900,0.12,'triangle',0.075,0.32+i*0.035+Math.random()*0.02,-140);p.tone(1568,0.8,'sine',0.08,0.5);p.tone(2093,0.8,'sine',0.05,0.6)},
  prizeGolden:p=>{p.noise(0.2,0.2,3000,1.2);[784,988,1175,1568,1976].forEach((f,i)=>p.tone(f,0.5,'triangle',0.055,0.14+i*0.075))},
  prizeMoon:[t(330,1.1,'sine',0.07,0,110),t(495,1.3,'sine',0.05,0.1,60),t(660,1.6,'sine',0.035,0.2,30)],
  prizeSqueeze:[t(720,0.11,'triangle',0.09,0,420),t(980,0.12,'triangle',0.07,0.12,-420)],
};
