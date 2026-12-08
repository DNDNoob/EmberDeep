// Sound table: the ship, the bunk room and the hangar. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const SHIP={
  shipWarning:[t(790,0.21,'triangle',0.25),t(612,0.28,'triangle',0.25,0.27)],
  shipLand:[n(0.66,0.28,118,0.95),t(55,0.58,'triangle',0.36,0,-25)],
  shipFall:[n(0.66,0.28,118,0.95),t(55,0.58,'triangle',0.36,0,-25),n(0.32,0.38,365,0.9,0.12)],
  washFace:[n(0.7,0.19,1750,0.71),n(0.17,0.13,2650,0.9,0.32)],
  jet:[n(0.16,0.11,160,0.7),t(120,0.14,'sawtooth',0.035,0,90)],
};
