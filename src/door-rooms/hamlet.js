import {hamletRoom} from '../hamlet.js';

export default {
  id:'hamlet',name:'a door into a little village',look:'hamlet',
  shareFrames:true,reportFrame:true,ownLeave:true,
  hostEvent:(m,id,room,io)=>{
    const lead=io.leader(room);
    if(m.kind==='cut'&&lead&&!room.shared?.dead)io.publish('input',{i:m.i,id,kind:m.kind},lead);
    else if(m.kind==='credit'&&id===lead&&room.members.has(m.data)){
      room.contributors.add(m.data);
      io.publish('credit',{i:m.i},m.data);
    }
  },
  mobs:['nightthing'],
  achievements:[{id:'hamlet',title:'Limb from limb',desc:'Cut the night thing apart with an obsidian-glass sword'}],
  build:c=>hamletRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
