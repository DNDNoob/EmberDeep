// The Librarian (creature type 7): a robed keeper of the Forgotten Archive that walks its aisles and gives chase when it sees you. Its look is
// drawLibrarian in src/forgotten-archive.js (the archive floor owns its props and palette); this descriptor stands it on the archive's ground
// and hands it the draw primitives. Its brain is the ordinary maze-mob brain in the update loop of src/game.js (with archive-aware targets
// and distances, shared with the shade and the stalker), so there is no tick.
//   draw(s,t,ex,ez,ctx,{exhibit})   exhibit: true for the Mob Archive and the hall trial, which stand it on y=0 whatever floor you are on.
import {archiveGround,drawLibrarian} from '../forgotten-archive.js';

function draw(s,t,ex,ez,ctx,{exhibit=false}={}){
  const {F,rYaw,slab,seg,ball,rZ}=ctx;
  const y=exhibit||!F?.archive?0:archiveGround(F.archive,s.x,s.z,0);
  drawLibrarian({p:[s.x,y,s.z],R:rYaw(s.face??Math.PI)},s,t,{slab,seg,ball,rZ});
}

export default {type:7,id:'librarian',hp:6,gems:2,elsewhere:false,draw};
