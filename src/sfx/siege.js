// Sound table: Keep Siege, the two-sided tower defense room (docs/sound.md).
import {t,n} from './steps.js';

export const SIEGE={
  siegeHorn:[t(147,1.4,'sawtooth',0.16,0,8),t(220,1.5,'sawtooth',0.11,0.06,6),t(294,1.1,'triangle',0.08,0.5),n(1.2,0.08,420,1.2)],
  siegeArrow:({tone,noise},{v=1})=>{noise(0.07,0.14*v,3200,2);tone(720,0.08,'triangle',0.05*v,0,-420)},
  siegeBoom:({tone,noise},{v=1})=>{noise(0.45,0.5*v,170,0.8);tone(84,0.4,'sawtooth',0.18*v,0,-46)},
  siegeCrumble:({tone,noise},{v=1})=>{noise(0.6,0.32*v,320,0.7);noise(0.5,0.18*v,900,0.9,0.12);tone(70,0.45,'square',0.08*v,0.05,-30)},
  siegeBuild:[n(0.08,0.2,900,2),t(196,0.1,'square',0.07),n(0.08,0.2,900,2,0.14),t(262,0.14,'square',0.07,0.14)],
  // the other towers and traps ({v}: 0..1 from the distance). A mine going off is siegeBoom; a new Siege Rank is levelUp (items.js).
  siegeFrost:({tone,noise},{v=1})=>{tone(1760,0.3,'sine',0.07*v,0,-500);tone(2637,0.22,'sine',0.04*v,0.05,-700);noise(0.25,0.06*v,6000,2)},
  siegeFlame:({noise,tone},{v=1})=>{noise(0.4,0.16*v,650,0.6);noise(0.3,0.08*v,1800,0.8,0.05);tone(95,0.3,'sawtooth',0.04*v,0,-30)},
  siegeStorm:({tone,noise},{v=1})=>{noise(0.12,0.24*v,4200,1.2);tone(150,0.25,'sawtooth',0.1*v,0,700);noise(0.2,0.14*v,2200,1,0.07);tone(95,0.3,'square',0.05*v,0.05,-40)},
  siegeBallista:({tone,noise},{v=1})=>{tone(130,0.28,'triangle',0.2*v,0,-70);noise(0.12,0.2*v,700,1.4);noise(0.25,0.08*v,2600,1.6,0.04)},
  siegeSnare:({tone,noise},{v=1})=>{noise(0.09,0.2*v,1500,2);tone(260,0.16,'square',0.07*v,0.02,240);noise(0.22,0.11*v,800,1.2,0.08)},
  siegeTar:({tone,noise},{v=1})=>{noise(0.35,0.14*v,320,1.2);tone(120,0.18,'sine',0.11*v,0,70);tone(95,0.2,'sine',0.08*v,0.16,80)},
  // the units
  siegeHeal:({tone},{v=1})=>{[392,523,659].forEach((f,i)=>tone(f,0.35,'sine',0.06*v,i*0.07,40))},
  siegeSapper:({tone,noise},{v=1})=>{noise(0.18,0.14*v,5200,1.5);noise(0.55,0.5*v,240,0.7,0.16);tone(110,0.5,'sawtooth',0.2*v,0.16,-70);noise(0.3,0.16*v,1400,0.9,0.2)},
  siegeBat:({tone},{v=1})=>{tone(2900,0.07,'triangle',0.07*v,0,-900);tone(3300,0.08,'triangle',0.06*v,0.09,-1200)},
  siegeWarlord:[t(73,1.6,'sawtooth',0.3,0,-8),t(110,1.4,'square',0.1,0.08,-12),n(0.35,0.5,140,0.8),n(0.35,0.42,140,0.8,0.55),n(0.9,0.16,650,0.6,0.6),t(196,0.8,'sawtooth',0.1,0.7,-60)],
  // a tower level or a Warband rank bought
  siegeUpgrade:[n(0.08,0.2,900,2),t(330,0.12,'square',0.07,0.06),t(440,0.12,'square',0.07,0.16),t(660,0.28,'triangle',0.12,0.26)],
};
