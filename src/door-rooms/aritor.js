// Door room: the city of Aritor on Koran Lake, streamed round the player. Its renderer, plan and models live in src/aritor/ (see docs/aritor.md).
// A shared visit: the Tryst dial's count is the hour for everyone there, the first one's market salt and day set the prices, and everybody sees
// the others as the people they made of themselves.
import {aritorRoom,warmCity,validStep} from '../aritor/room.js';
import {validDragon} from '../aritor/dragon-ride.js';

export default {
  id:'aritor',name:'a marble door carved with rings',look:'aritor',fadeIn:1.6,
  loads:true,preload:false,   // too big to build ahead on a floor; the plan alone is worked out early
  warm:()=>warmCity(),
  ownLeave:true,clearOnEmpty:true,
  hostEvent:(m,id,room,io)=>{
    const d=m.data,now=room.shared?.step||0;
    if(m.kind==='hour'){if(!validStep(d)||d<=now||d>now+6)return;room.shared={...room.shared,step:d}}
    // the street events (src/aritor/events/): the first start of each number wins, and only the current one can be acted on
    else if(m.kind==='ev'){
      const ev=room.shared?.ev;if(!d||!Number.isInteger(d.n)||JSON.stringify(d).length>3000)return;
      if(d.op==='start'){if(d.n<=(ev?.n||0))return;room.shared={step:now,...room.shared,ev:{n:d.n,id:d.id,place:d.place,seed:d.seed,s:null}}}
      else if(!ev||d.n!==ev.n||(d.op!=='do'&&d.op!=='sync'))return;
      else if(d.s)room.shared={...room.shared,ev:{...ev,s:d.s}};
    }
    // the metal dragon (src/aritor/dragon-ride.js): one rider at a time, and the first to ask has it
    else if(m.kind==='dragon'){
      const q=room.shared?.dragon||{by:null,at:null},taken=q.by!==null&&q.by!==id&&room.members.has(q.by);
      if(d?.op==='on'){if(taken){io.publish('input',{i:m.i,id,kind:'dragon',data:{op:'no',...q},all:true},id);return}room.shared={step:now,...room.shared,dragon:{by:id,at:q.at}}}
      else if((d?.op==='at'||d?.op==='off')&&q.by===id&&validDragon(d.at))room.shared={step:now,...room.shared,dragon:{by:d.op==='at'?id:null,at:d.at}};
      else return;
    }
    // the market (src/aritor/trade/): the first salt and day win; a later one is told which those were (an older client sends no day)
    else if(m.kind==='market'){
      if(!d||!Number.isInteger(d.salt)||d.salt<0||d.salt>1e6)return;const kept=room.shared?.market,on=room.shared?.marketDay;
      const day=Number.isInteger(d.day)&&d.day>=0&&d.day<=1e7?d.day:undefined;
      if(kept!==undefined){if(kept!==d.salt||on!==undefined&&on!==day)io.publish('input',{i:m.i,id,kind:'market',data:on===undefined?{salt:kept}:{salt:kept,day:on},all:true},id);return}
      room.shared={step:now,...room.shared,market:d.salt,...(day===undefined?{}:{marketDay:day})};
    }
    // how each of them made themselves (src/aritor/self/bodies.js), for as long as they are here
    else if(m.kind==='self'){
      if(!d||typeof d!=='object'||JSON.stringify(d).length>600)return;
      const selves={...room.shared?.selves,[id]:{people:d.people,look:d.look}};for(const k of Object.keys(selves))if(!room.members.has(k))delete selves[k];
      room.shared={step:now,...room.shared,selves};
    }else return;
    // (handed to whoever walks in later)
    for(const to of room.members.keys())if(to!==id)io.publish('input',{i:m.i,id,kind:m.kind,data:d,all:true},to);
  },
  mobs:['aritor-tidewalker','aritor-padayipm','aritor-basodor','aritor-bruskav'],
  achievements:[{id:'aritorRing',title:"Gado's Thoroughfare",desc:'Walk the whole ring road around Aritor in one visit'}],
  build:c=>aritorRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear}),
};
