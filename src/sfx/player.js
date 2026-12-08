// Sound table: what the player does and suffers: steps, jumps, damage, light, potions drunk. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const PLAYER={
  step:({noise,env})=>{if(env.back())noise(0.12,0.1,110+Math.random()*50,0.8);else noise(0.09,0.12,260+Math.random()*120,1.2)},
  powerdown:[t(120,1.5,'sawtooth',0.1,0,-98),n(0.12,0.2,2600,2)],
  powerup:[n(0.1,0.25,3000,2),t(45,0.5,'sawtooth',0.1,0,80)],
  noclip:[t(520,0.6,'sine',0.08,0,-320),t(780,0.6,'sine',0.05,0.05,-480),n(0.45,0.08,5200,4)],
  oil:[t(330,0.25,'triangle',0.15,0,220),n(0.3,0.08,900,2)],
  flash:[n(0.6,0.4,2400,0.6),t(1800,0.5,'sine',0.15,0,-1500)],
  hurt:[t(160,0.35,'sawtooth',0.25,0,-100),n(0.25,0.3,400,1)],
  die:[t(220,1.6,'sawtooth',0.2,0,-180)],
  jump:[t(190,0.13,'sine',0.07,0,140)],
  drain:[t(900,0.6,'sine',0.16,0,-720)],
  beat:[t(58,0.14,'sine',0.35),t(52,0.16,'sine',0.25,0.17)],
  cough:[n(0.22,0.3,650,1.3),t(190,0.16,'sawtooth',0.1,0,-80),t(170,0.16,'sawtooth',0.09,0.26,-70)],
  potionSip:[t(300,0.12,'sine',0.1,0,-80),t(260,0.12,'sine',0.1,0.15,-80),t(220,0.16,'sine',0.1,0.3,-60)],
  sneeze:[n(0.3,0.25,1700,1.3),t(500,0.2,'sawtooth',0.08,0,-200)],
  webDissolve:[n(0.6,0.15,5000,1.2),t(900,0.3,'sine',0.05,0,-500)],
  koRecover:[t(440,0.2,'triangle',0.1),t(660,0.3,'triangle',0.1,0.15)],
  wallClip:[t(52,0.9,'sine',0.2,0,-18),n(0.75,0.22,110,0.4),t(140,0.16,'sine',0.05,0.28,-30)],
};
