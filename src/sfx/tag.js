// Sound table: blocky tag games (the island room): the wooden sword, a hit, the count and the end of a round.
import {t,n} from './steps.js';

export const TAG={
  woodSwing:[n(0.18,0.14,850,0.7),t(300,0.1,'triangle',0.03,0.02,-160)],
  woodBonk:[t(190,0.16,'square',0.14,0,-90),t(520,0.08,'triangle',0.1,0,-260),n(0.07,0.22,900,2)],
  blockPuff:[n(0.3,0.2,500,0.6),n(0.18,0.1,1800,0.8,0.03)],
  countBell:[t(1180,0.5,'sine',0.07),t(1770,0.35,'sine',0.03,0.01)],
  countTick:[t(880,0.07,'square',0.045),n(0.03,0.08,2600,2)],
  huntHorn:[t(196,0.5,'sawtooth',0.09),t(294,0.5,'sawtooth',0.06,0.02),t(196,1.1,'sawtooth',0.1,0.55,-12),t(294,1.1,'sawtooth',0.06,0.57,-18)],
};
