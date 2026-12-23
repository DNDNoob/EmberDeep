// Door room: a half-timbered hamlet as the sun goes down. The scene is src/hamlet.js, its rules src/hamlet-rules.js.
// The party lead keeps the night (snapshots go out as the shared frames); the others ask it to light, ring or cut.
import {hamletRoom} from '../hamlet.js';
import {hamletWarm} from '../hamlet-scenery.js';

export default {
  id:'hamlet',name:'a door into a little village',look:'hamlet',
  shareFrames:true,reportFrame:true,ownLeave:true,
  warm:()=>hamletWarm(),
  hostEvent:(m,id,room,io)=>{
    const lead=io.leader(room);
    if(['cut','lamp','bell'].includes(m.kind)){
      if(!lead||id===lead||room.shared?.dead)return;
      if(m.kind==='lamp'&&!(Number.isInteger(m.data?.i)&&m.data.i>=0&&m.data.i<6))return;
      io.publish('input',{i:m.i,id,kind:m.kind,data:m.data},lead);
    }else if(m.kind==='credit'&&id===lead&&room.members.has(m.data)){
      room.contributors.add(m.data);
      io.publish('credit',{i:m.i},m.data);
    }
  },
  mobs:['nightthing'],
  achievements:[
    {id:'hamlet',title:'Limb from limb',desc:'Cut the night thing apart with an obsidian-glass sword'},
    {id:'hamletAll',title:'Every bed filled',desc:'See the whole hamlet through the night'}],
  build:c=>hamletRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
