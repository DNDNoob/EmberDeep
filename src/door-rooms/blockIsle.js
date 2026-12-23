// Door room: a small blocky island in an endless sea, and a game of tag with a wooden sword. The scene is src/block-isle.js,
// its terrain src/block-isle-world.js, and the round's rules src/block-isle-rules.js.
// A plain shared visit: the host keeps the round on room.shared and sends it to everyone, so a late joiner gets it on the way in.
import {blockIsleRoom} from '../block-isle.js';
import {ruleEvent} from '../block-isle-rules.js';

export default {
  id:'blockIsle',name:'a door that opens onto a blocky island',look:'blocks',
  clearOnEmpty:true,
  hostEvent:(m,id,room,io)=>{
    const {q,changed}=ruleEvent(room.shared,room.members,id,m.kind,m.data,who=>io.pose(room,who));
    room.shared=q;
    if(changed)io.publish('shared',{i:m.i,q});
  },
  mobs:['islander'],
  achievements:[
    {id:'blockIsle',title:'I\'m the Law Around Here',desc:'Tag every hider on the blocky island'},
    {id:'blockIsleHide',title:'Never found',desc:'Stay hidden on the blocky island until time runs out'}],
  // achievements are awarded the moment a round ends (o.achieve), so there is nothing to settle on the way out.
  // The hook still has to exist: without it, walking out falls through to the other rooms' outcomes in roomEnd.
  ended:()=>{},
  build:c=>blockIsleRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
