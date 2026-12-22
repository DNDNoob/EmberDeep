// Door room: a hall over a bottomless drop, crossed on carved stones. A riddle on the lectern names the carving the honest stones share;
// the rest crack and fall. The door on the far ledge lets you out beside this maze floor's exit. Scene and rules: src/riddle-floor.js.
import {riddleFloorRoom} from '../riddle-floor.js';

export default {
  id:'riddleFloor',name:'a door onto a floor of loose stones',look:'riddleFloor',
  fadeIn:0.8,
  mobs:[],
  achievements:[
    {id:'riddleFloor',title:'Honest stones',desc:'Crossed the floor of loose stones and took the door on the far side'},
    {id:'riddleFloorClean',title:'Not one stone fell',desc:'Crossed the floor of loose stones without cracking a single loose one'}],
  ended:(res,ctx)=>{
    if(res.k==='win'){
      if(!ctx.archiving()){ctx.achieve('riddleFloor');if(res.clean)ctx.achieve('riddleFloorClean')}
      ctx.toExit();ctx.say('The far door lets you out right beside the way down.',4);
    }else if(res.k==='dead')ctx.kill('THE FLOOR GIVES WAY','trusted the wrong stone','riddleFloor');
    else{ctx.say('You step back through. The stones stay where they are.',3);ctx.sfx('door')}
  },
  build:c=>riddleFloorRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
