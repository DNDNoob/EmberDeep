// Sound table: Keep Siege, the two-sided tower defense room (docs/sound.md).
import {t,n} from './steps.js';

export const SIEGE={
  siegeHorn:[t(147,1.4,'sawtooth',0.16,0,8),t(220,1.5,'sawtooth',0.11,0.06,6),t(294,1.1,'triangle',0.08,0.5),n(1.2,0.08,420,1.2)],
  siegeArrow:({tone,noise},{v=1})=>{noise(0.07,0.14*v,3200,2);tone(720,0.08,'triangle',0.05*v,0,-420)},
  siegeBoom:({tone,noise},{v=1})=>{noise(0.45,0.5*v,170,0.8);tone(84,0.4,'sawtooth',0.18*v,0,-46)},
  siegeCrumble:({tone,noise},{v=1})=>{noise(0.6,0.32*v,320,0.7);noise(0.5,0.18*v,900,0.9,0.12);tone(70,0.45,'square',0.08*v,0.05,-30)},
  siegeBuild:[n(0.08,0.2,900,2),t(196,0.1,'square',0.07),n(0.08,0.2,900,2,0.14),t(262,0.14,'square',0.07,0.14)],
};
