// Sound table: the fake glitches. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const GLITCHES={
  fallCoo1:[t(392,0.5,'sine',0.05,0,+90,-0.2),t(588,0.5,'sine',0.02,0,+130,-0.2)],
  fallCoo3:[t(330,0.9,'sine',0.07,0,+330),t(660,0.9,'sine',0.025,0.02,+500)],
  fallGulp:[t(95,0.3,'sine',0.28,0,-45),n(0.2,0.2,300,1.4),t(70,0.4,'sine',0.2,0.32,-30)],
  fallLand:[t(48,0.4,'sine',0.3),n(0.2,0.2,200,1)],
};
