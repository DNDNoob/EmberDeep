// Sound table: potions, ingredients and pickaxe. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const ITEMS={
  brewChime:({tone},{tier})=>{[523,659,784].forEach((f,i)=>tone(f*(1+tier*0.12),0.3,'triangle',0.1,i*0.1))},
  levelUp:({tone})=>{[659,880,1175].forEach((f,i)=>tone(f,0.25,'triangle',0.1,i*0.09))},
  potionBurst:(p,{})=>{p.noise(0.35,0.16,2600,1.2);p.tone(1900+Math.random()*300,0.18,'triangle',0.05,0,-600)},
  pickBlow:(p,{v})=>{p.noise(0.3,0.45*v,500,0.8);p.tone(90,0.25,'sawtooth',0.18*v,0,-50)},
  pickBreak:[
    n(0.5,0.7,380,0.7),
    n(0.25,0.5,1800,1),
    t(70,0.4,'sawtooth',0.3,0,-40),
    t(180,0.08,'square',0.25,0.03,-100),
    t(1400,0.12,'triangle',0.12,0.01,-800)
  ],
  ingredient:[t(1046,0.1,'triangle',0.08),t(1318,0.14,'triangle',0.07,0.07)],
  potionEcho:[t(1400,0.4,'sine',0.08),t(1400,0.4,'sine',0.04,0.4)],
  potionThunder:[t(60,0.9,'sawtooth',0.3,0,-30),n(0.8,0.5,200,0.6)],
  potionStorm:[t(120,0.5,'sawtooth',0.2,0,800),n(0.5,0.4,4000,1)],
  potionZero:[t(2400,1.2,'sine',0.12,0,-2000)],
  potionMoonfall:[t(80,1,'sine',0.3,0,-40)],
  potionApocalypse:[t(40,3,'sawtooth',0.4,0,-15),n(2.5,0.6,150,0.5)],
  potionTimeStop:[t(900,1.5,'sine',0.12,0,-850)],
  potionOblivion:[t(50,1.5,'sine',0.25,0,-20)],
  potionDoom:[t(70,1.2,'sawtooth',0.2,0,-30)],
};
