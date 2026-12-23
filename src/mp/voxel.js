// A voxel world shared by the players in one strange-door room (src/voxel/share.js, docs/voxel.md "Playing together"): the leader of the visit runs
// the world, the others send what they do. These go straight between the two players concerned (no relay through the host), and a fallen player
// watching a friend gets them too. Wire format: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('voxel',{
  // {k:'vox',op,sd,...}: the room checks who may say what (it knows who leads the visit and who is in it); `sd` is the room's seed, so another
  // room's messages are dropped
  vox:{from:'any',
    validate:m=>typeof m.op==='string'&&m.op.length<=8&&Number.isSafeInteger(m.sd),
    handle(m,from,ctx){
      if(ctx.ROOMS.active||ctx.ROOMS.watching)ctx.ROOMS.state()?.voxNet?.(m,from);
    }},
});
