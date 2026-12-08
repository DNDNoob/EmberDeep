// Sound table: weapons and their hits. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const COMBAT={
  spike:[n(0.07,0.22,3200,3)],
  parry:[t(1800,0.2,'triangle',0.12),t(1200,0.3,'triangle',0.08,0.05)],
  clang:(p,{k})=>{p.tone(1650,0.35,'triangle',0.09*k);p.tone(2470,0.25,'sine',0.05*k);p.noise(0.08,0.12*k,5000,3)},
  swingSteel:[n(0.16,0.13,1400,0.8)],
  hitSteel:[t(140,0.12,'square',0.12,0,-40)],
  crossbow:[t(220,0.12,'triangle',0.12,0,-120),n(0.12,0.12,2400,2)],
  swingHammer:[n(0.16,0.13,500,0.8)],
  hitHammer:[t(70,0.12,'square',0.12,0,-40)],
};
