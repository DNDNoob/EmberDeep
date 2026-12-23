// Sound table: the still wood log cabin and the thing that follows you into it (docs/sound.md). {v} 0..1 is how near it is.
import {t,n} from './steps.js';

export const CABIN_SFX={
  cabinSlam:[n(0.5,0.5,240,0.8),t(64,0.45,'sine',0.4,0,-24),n(0.12,0.3,1400,1.2)],
  cabinBar:[n(0.14,0.32,420,2),t(120,0.2,'triangle',0.22,0,-50),n(0.2,0.22,180,1,0.09)],
  cabinShutters:[n(0.1,0.34,700,1.4),n(0.12,0.34,520,1.4,0.09),n(0.1,0.28,800,1.4,0.17),t(90,0.25,'sine',0.2,0.09,-30)],
  cabinPound:({tone,noise},{v=1})=>{tone(52,0.34,'sine',0.5*v,0,-20);noise(0.22,0.32*v,210,0.8);noise(0.09,0.12*v,900,1.5,0.03)},
  cabinBreach:[n(0.9,0.75,520,0.5),n(0.5,0.5,1800,0.8,0.05),t(44,1,'sawtooth',0.3,0,-18),n(0.3,0.3,900,1,0.28)],
  cabinRoar:({tone,noise},{v=1})=>{tone(78,1.1,'sawtooth',0.22*v,0,-30);tone(117,0.9,'sawtooth',0.1*v,0.04,-48);tone(55,1.3,'square',0.09*v,0,-12);noise(1.1,0.26*v,420,0.7)},
  cabinStep:({tone,noise},{v=1})=>{tone(46,0.16,'sine',0.3*v,0,-12);noise(0.09,0.14*v,260,1);noise(0.14,0.05*v,1100,3,0.05)},
  cabinSwipe:({tone,noise},{v=1})=>{noise(0.3,0.3*v,760,0.7);tone(96,0.3,'sawtooth',0.14*v,0,-44)},
  cabinSmash:({tone,noise},{v=1})=>{tone(58,0.3,'sine',0.45*v,0,-20);noise(0.3,0.4*v,480,0.7);noise(0.16,0.2*v,2100,1.4,0.03)},
  cabinSplinter:({tone,noise},{v=1})=>{noise(0.7,0.55*v,900,0.6);noise(0.35,0.3*v,2600,1.6,0.06);tone(70,0.5,'sawtooth',0.2*v,0,-30);noise(0.25,0.18*v,1500,2,0.3)},
  cabinLatch:[n(0.05,0.2,2200,4),t(260,0.07,'square',0.05,0.04,-60),n(0.06,0.14,900,3,0.11)],
  cabinCreak:({tone},{v=1})=>{tone(176,0.5,'sawtooth',0.035*v,0,74);tone(233,0.34,'triangle',0.04*v,0.14,-55)},
  cabinGrind:({tone,noise},{v=1})=>{noise(0.7,0.2*v,170,1.4);tone(73,0.6,'sawtooth',0.08*v,0,16);noise(0.1,0.14*v,800,2,0.55)},
  cabinChime:[t(523,1.1,'sine',0.14),t(1046,0.6,'sine',0.04),t(415,1.1,'sine',0.13,0.55),t(392,1.5,'sine',0.14,1.1)],
  cabinRattle:[n(0.05,0.18,1300,3),n(0.05,0.16,1100,3,0.08),n(0.05,0.14,1500,3,0.15),t(140,0.12,'triangle',0.08,0,-30)],
  cabinThud:[t(98,0.22,'sine',0.2,0,-35),n(0.14,0.2,320,1.2),n(0.04,0.08,1800,4,0.06)],
  cabinHatchBar:[n(0.3,0.26,360,2),t(150,0.32,'sawtooth',0.07,0,-40),n(0.07,0.2,900,3,0.22)],
  cabinHatch:[n(0.9,0.3,300,0.7),t(160,0.8,'sawtooth',0.06,0,60),n(0.3,0.34,200,1,0.45),t(523,1.4,'sine',0.05,0.5),t(784,1.4,'sine',0.035,0.6)],
};
