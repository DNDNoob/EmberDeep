import {monolithRoom} from '../monoliths.js';

export default {
  id:'monoliths',name:'the whispering monoliths',look:'monoliths',touchUse:false,
  achievements:[],
  hint:()=>'Follow the path and walk through the doorway',
  build:c=>monolithRoom({group:c.group,cam:c.cam,o:c.o,A:c.A,finish:c.finish,rand:c.rand(),seed:c.seed}),
};
