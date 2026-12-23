// Sound table: the little village (src/hamlet.js). Loudness that depends on how far away something is comes in as {v} 0..1.
import {t,n} from './steps.js';

const bell=(tone,when,k)=>{tone(196,3.2,'sine',0.22*k,when);tone(392,2.4,'sine',0.11*k,when);tone(468,1.8,'sine',0.07*k,when);tone(588,1.2,'sine',0.05*k,when);tone(98,3.4,'sine',0.14*k,when)};
export const HAMLET={
  hamletBell:({tone,noise},{v=1})=>{bell(tone,0,v);bell(tone,1.15,v*0.8);bell(tone,2.3,v*0.65);noise(0.06,0.16*v,2600,2)},
  hamletStrikeMatch:[n(0.18,0.14,4200,1.2),n(0.3,0.06,1400,0.8,0.12)],
  hamletLamp:({tone,noise},{v=1})=>{noise(0.5,0.14*v,500,0.6);tone(330,0.5,'sine',0.06*v,0,220);tone(495,0.6,'sine',0.04*v,0.08,180)},
  hamletGutter:({tone,noise},{v=1})=>{noise(0.45,0.3*v,1800,0.7);noise(0.8,0.16*v,320,0.8,0.1);tone(420,0.6,'sine',0.07*v,0,-300)},
  hamletScream:({tone,noise},{v=1,pan=0})=>{tone(720,1.1,'sawtooth',0.13*v,0,520,pan);tone(733,1.2,'sawtooth',0.11*v,0.03,460,pan);tone(180,0.9,'square',0.08*v,0,-60,pan);noise(1.1,0.3*v,2400,1.4)},
  hamletShriek:[t(1100,0.7,'sawtooth',0.16,0,-700),t(1163,0.8,'sawtooth',0.12,0.04,-820),n(0.6,0.35,3000,1.2),t(90,0.5,'sawtooth',0.18,0,-40)],
  hamletHowl:({tone,noise},{v=1})=>{tone(150,2.6,'sawtooth',0.06*v,0,130);tone(157,2.6,'triangle',0.09*v,0.1,120);tone(76,2.8,'sine',0.14*v);noise(2.2,0.08*v,420,2)},
  hamletHiss:({noise,tone},{v=1})=>{noise(0.5,0.22*v,3800,1.6);tone(96,0.45,'sawtooth',0.1*v,0,-30)},
  hamletPound:({noise,tone},{v=1,pan=0})=>{for(const w of [0,0.34]){noise(0.22,0.55*v,170,0.8,w);tone(58,0.26,'sine',0.34*v,w,-20,pan);tone(165,0.16,'triangle',0.22*v,w,-60,pan);noise(0.05,0.2*v,1500,1.5,w)}},
  hamletCut:[n(0.09,0.5,5200,1.4),n(0.25,0.45,700,0.9,0.02),t(70,0.3,'square',0.24,0.01,-30),t(2300,0.2,'triangle',0.08,0,-1500)],
  hamletParry:[t(1850,0.22,'triangle',0.11,0,-300),t(2790,0.16,'sine',0.06),n(0.05,0.2,4000,2)],
  hamletSwing:[n(0.16,0.14,1100,1.1),n(0.1,0.09,2600,1.4,0.05)],
  hamletDraw:[t(1400,0.7,'sine',0.07,0,900),t(2100,0.9,'sine',0.04,0.05,700),n(0.25,0.14,5200,2)],
  hamletStruck:[n(0.25,0.45,380,0.8),t(110,0.25,'sawtooth',0.2,0,-50)],
  hamletStep:({noise,tone},{v=1})=>{noise(0.09,0.26*v,150,1);tone(44,0.14,'sine',0.2*v,0,-10);noise(0.05,0.06*v,2600,1.5,0.02)},
  hamletLatch:({noise,tone},{v=1})=>{noise(0.04,0.2*v,2200,2.5);noise(0.1,0.2*v,240,0.9,0.09);tone(130,0.09,'square',0.05*v,0.09)},
  hamletTaken:({tone,noise},{v=1,pan=0})=>{noise(0.9,0.28*v,900,0.6);noise(0.7,0.14*v,2600,0.8,0.25);tone(240,0.9,'triangle',0.08*v,0,-160,pan)},
  hamletCrumble:[n(1.6,0.4,1600,0.5),n(1.9,0.2,600,0.6,0.2),t(130,1.8,'sawtooth',0.14,0,-90),t(520,2.4,'sine',0.05,0.5,260)],
  hamletCricket:({tone},{v=1,pan=0})=>{for(let i=0;i<3;i++)tone(4300+v*200,0.035,'sine',0.014*v,i*0.075,0,pan)},
  hamletWind:({noise},{v=1})=>{noise(2.8,0.035*v,260,0.6);noise(2.2,0.02*v,620,1.2,0.5)},
  hamletBird:({tone},{v=1,pan=0,k=0})=>{const f=2300+(k%5)*260;tone(f,0.09,'sine',0.035*v,0,700,pan);tone(f*1.2,0.12,'sine',0.03*v,0.13,-500,pan);if(k%2)tone(f*0.9,0.08,'sine',0.025*v,0.3,400,pan)},
  hamletCheer:({tone,noise},{v=1})=>{for(let i=0;i<7;i++)tone(330+((i*137)%290),0.5,'triangle',0.04*v,(i%4)*0.09,190);noise(1.2,0.08*v,1800,0.8,0.1)},
};
