// Door room: a night-shift lamp factory that still runs with nobody on the floor, patrolled by the Floodwarden, a walking floodlight.
// Sneak along the walkways behind the presses and crates to the shipping door; caught in its beam too long, you burn.
// Scene and rules: src/lamp-works.js. The Floodwarden's model is a catalog asset (src/assets/creatures.js) and a Mob Archive exhibit.
import {lampWorksRoom} from '../lamp-works.js';

export default {
  id:'lampWorks',name:'a door into a lamp factory on the night shift',look:'lampWorks',
  fadeIn:0.8,
  mobs:['floodwarden'],
  achievements:[{id:'lampWorks',title:'Lights out',desc:'Slipped past the Floodwarden and out the shipping door'}],
  ended:(res,ctx)=>{
    if(res.k==='win'){
      const gems=3+ctx.depth();
      if(!ctx.archiving()){ctx.achieve('lampWorks');ctx.reward(gems,50*ctx.depth())}
      ctx.say('You slip out with a pocket of spare bulbs. +'+gems+' gems.',4);ctx.sfx('shard');
    }else if(res.k==='dead')ctx.kill('BURNED BY THE FLOODWARDEN','was caught in the Floodwarden\'s light','lampWorks');
    else{ctx.say('You slip back out before anything notices you.',3);ctx.sfx('door')}
  },
  build:c=>lampWorksRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
