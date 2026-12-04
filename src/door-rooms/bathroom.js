import {bathroomRoom} from '../bathroom.js';

export default {
  id:'bathroom',name:'the bathroom',look:'bathroom',action:'USE',   // wipe until the paper comes back white; the door stays locked until then
  party:'turn',lockedExit:true,
  achievements:[
    {id:'bathroom',title:'Squeaky clean',desc:'Wiped until the paper came back white'},
    {id:'bathroomGentle',title:'A gentle touch',desc:'Got clean in the bathroom without a single red wipe'}],
  build:c=>bathroomRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
