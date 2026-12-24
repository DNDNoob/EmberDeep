// Door room: the city of Aritor on Koran Lake, streamed round the player. Its renderer, plan and models live in src/aritor/ (see docs/aritor.md).
// A shared visit: the Tryst dial's count is the hour for everyone there.
import {aritorRoom,warmCity,validStep} from '../aritor/room.js';

export default {
  id:'aritor',name:'a marble door carved with rings',look:'aritor',fadeIn:1.6,
  loads:true,preload:false,   // too big to build ahead on a floor; the plan alone is worked out early
  warm:()=>warmCity(),
  ownLeave:true,clearOnEmpty:true,
  hostEvent:(m,id,room,io)=>{
    const now=room.shared?.step||0;
    if(m.kind!=='hour'||!validStep(m.data)||m.data<=now||m.data>now+6)return;
    room.shared={step:m.data};   // handed to whoever walks in later
    for(const to of room.members.keys())if(to!==id)io.publish('input',{i:m.i,id,kind:m.kind,data:m.data,all:true},to);
  },
  mobs:['aritor-tidewalker','aritor-padayipm','aritor-basodor','aritor-bruskav'],
  achievements:[{id:'aritorRing',title:"Gado's Thoroughfare",desc:'Walk the whole ring road around Aritor in one visit'}],
  build:c=>aritorRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear}),
};
