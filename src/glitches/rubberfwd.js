// Fast Forward: the second rubber band, which snaps you forward to somewhere you have not been. Shares its logic with rubber.js.
import {rubberStart,rubberRecord} from './rubber.js';
import {corridor,drift28} from './art.js';

export default {
  id:'rubberfwd',
  name:'Fast Forward',
  start:c=>rubberStart(c,true),
  record:rubberRecord,
  archive:{
    clip:'src/art/glitches/rubberfwd.webm',
    animation(f){corridor(f,{drift:drift28(f.tick,3),figure:'walker'})},
  },
};
