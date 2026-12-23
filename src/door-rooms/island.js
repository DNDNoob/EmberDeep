// Door room: a warm island at the end of a beach. Its renderer, landform and props live in src/island/ (see docs/island.md).
// A plain shared visit; the hour someone sets on the dial is the hour for everyone there.
import {islandRoom,warmIsland,HOURS} from '../island/room.js';

export default {
  id:'island',name:'a door on a warm beach',look:'island',fadeIn:1.6,
  loads:true,   // builds in steps, quietly while the door is on the floor, or behind the loading screen if someone is quicker than that
  warm:()=>warmIsland(),
  ownLeave:true,
  hostEvent:(m,id,room,io)=>{
    if(m.kind!=='hour'||!Number.isInteger(m.data)||m.data<0||m.data>=HOURS.length)return;
    for(const to of room.members.keys())if(to!==id)io.publish('input',{i:m.i,id,kind:m.kind,data:m.data,all:true},to);
  },
  mobs:['island-tern','island-turtle','island-fish','island-butterfly','island-whale','island-dolphin','island-ray','island-macaw','island-crab','island-fowl','island-bat'],
  achievements:[{id:'island',title:'Out of office',desc:'Spend a whole day on the island, from one morning to the next'},
    {id:'islandglide',title:'The short way down',desc:'Leave the island\'s highest point without retracing a step'}],
  ended:(res,ctx)=>{if(!ctx.archiving()&&Array.isArray(res.achieve))for(const id of ['island','islandglide'])if(res.achieve.includes(id))ctx.achieve(id)},
  build:c=>islandRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear}),
};
