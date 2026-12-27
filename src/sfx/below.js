// Sound table: under the hall at the bottom of the way down: the lab, the stairs and what is on them. v (0..1) is how close; far (0..1) how muffled.
import {t,n} from './steps.js';

const cry=(p,far,f=1)=>{const k=1-0.75*far;p.tone(620*f,0.5,'sawtooth',0.05*k,0,-300);p.tone(655*f,0.42,'triangle',0.09*k,0.02,-330);p.noise(0.4,0.1*k,900,1.2,0.05);p.tone(210*f,0.5,'sine',0.06*k,0.3,-90)};
export const BELOW={
  belowDoors:[n(1.3,0.16,420,0.7),t(66,1.2,'sawtooth',0.03,0,16),n(0.09,0.3,300,0.9,1.25)],
  belowSlide:[n(0.42,0.13,1500,0.5),t(320,0.3,'sine',0.03,0,140)],
  belowServo:(p,{v=1}={})=>{if(v>0.04){p.tone(290,0.4,'triangle',0.02*v,0,24);p.tone(583,0.4,'sine',0.011*v,0,40)}},
  belowProbe:(p,{v=1}={})=>{if(v<0.04)return;for(let i=0;i<4;i++)p.noise(0.03,0.1*v,4600,4,i*0.045);p.tone(1900+Math.random()*700,0.12,'sine',0.02*v)},
  belowGlass:(p,{v=1}={})=>{p.noise(0.5,0.09*v,1700,0.6);p.tone(380,0.4,'sine',0.02*v,0,160);p.noise(0.7,0.07*v,3600,0.5,0.25)},
  belowScan:(p,{v=1}={})=>{p.noise(0.12,0.3*v,300,0.7);p.tone(55,9,'sawtooth',0.035*v,0.1,6);p.tone(110,9,'triangle',0.045*v,0.1,14);p.tone(220,1.8,'sine',0.04*v,0.05,260);p.noise(8.6,0.03*v,2600,1.4,0.3)},
  belowPower:(p,{v=1}={})=>{p.tone(420,1.3,'sine',0.045*v,0,-330);p.noise(0.5,0.08*v,700,0.7)},
  belowCry:(p,{far=0.3}={})=>cry(p,far,0.92+Math.random()*0.2),
  belowSnuff:[n(0.28,0.14,2400,0.8),n(0.5,0.05,600,0.6,0.1)],
  belowDrop:[n(0.05,0.2,700,1.4),t(240,0.09,'triangle',0.07),n(0.04,0.12,900,1.6,0.16)],
  belowDrag:[n(0.7,0.09,340,0.7),n(0.6,0.08,300,0.7,0.95),n(0.5,0.06,280,0.7,1.8)],
  belowHum:[t(100,0.34,'sawtooth',0.05),n(0.06,0.25,1500,2),t(100,0.6,'sawtooth',0.025,0.4)],
  belowTwitch:[n(0.04,0.2,1300,3),n(0.04,0.16,1100,3,0.21),n(0.05,0.2,900,3,0.52),n(0.04,0.18,1200,3,0.8)],
  belowRise:[t(74,1.6,'sawtooth',0.05,0,60),t(111,1.5,'sine',0.09,0.1,70),n(1.4,0.09,500,0.7)],
  belowBreath:[n(0.55,0.12,560,0.9),n(0.7,0.09,380,0.9,0.62)],
  belowSteps:(p,{far=0.3}={})=>{const k=1-0.8*far;for(let i=0;i<3;i++)p.noise(0.05,0.22*k,260+i*90,1,i*0.055+Math.random()*0.03);p.tone(62,0.12,'sine',0.16*k,0,-14)},
  belowWake:(p)=>{for(let i=0;i<6;i++)p.noise(0.05,0.3-0.03*i,1100-i*120,2,i*0.16);p.tone(52,2.2,'sawtooth',0.07,0.3,-14);cry(p,0.55,0.8);cry(p,0.5,1.06);cry(p,0.6,0.67)},
  belowCaught:(p)=>{for(const f of [0.6,0.8,1,1.19,1.4])cry(p,0,f);p.noise(1.1,0.35,420,0.6);p.tone(44,1.4,'sine',0.3,0.1,-16)},
  belowSlam:[n(0.16,0.6,210,0.6),t(58,0.7,'sine',0.4,0,-20),n(0.5,0.12,1900,2,0.05)],
  belowBang:[n(0.12,0.5,260,0.7),t(70,0.35,'sine',0.3,0,-24),n(0.3,0.1,2300,3,0.03)],
  belowRattle:p=>{for(let i=0;i<9;i++)p.noise(0.03,0.16,1500+Math.random()*1400,3,i*0.05);p.tone(160,0.14,'square',0.03)},
};
