// Sound table: menus, pickups and prompts. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t} from './steps.js';

export const UI={
  gem:[t(1320,0.12,'triangle',0.12),t(1760,0.16,'triangle',0.1,0.06)],
  shard:({tone})=>{[660,880,1320,1760].forEach((f,i)=>tone(f,0.5,'sine',0.14,i*0.09))},
  pick:[t(740,0.12,'square',0.06),t(988,0.2,'square',0.06,0.08)],
  seal:[t(110,0.4,'square',0.08,0,-30)],
  ding:[t(1046,0.22,'sine',0.16),t(1568,0.32,'sine',0.11,0.07)],
  key:[t(1046,0.15,'triangle',0.12),t(1568,0.3,'triangle',0.12,0.1)],
  shardHum:({tone},{base,k,pan})=>{tone(base,0.35,'sine',0.02+0.2*k*k,0,0,pan);tone(base*1.5,0.3,'sine',0.01+0.1*k*k,0.07,0,pan)},
  breakBeep:[t(2350,0.08,'square',0.06)],
  fieldworkPing:[t(1750,.15,'sine',.07,0,360),t(2400,.11,'sine',.05,.2,-330)],
  breakDing:[t(880,0.5,'sine',0.12),t(660,0.8,'sine',0.1,0.28)],
};
