import {stillwoodRoom,stillwoodWarm,STILL} from '../stillwood.js';
import {validRootwalkerPose} from '../stillwood-rootwalker.js';
import {cabinHostEvent} from '../stillwood-cabin.js';

export default {
  id:'stillwood',name:'a door into the still wood',look:'stillwood',touchUse:false,infinite:true,
  ownLeave:true,
  music:'stillwood',
  mobPose:true,   // a Mob Archive sighting here also stores the room's own pose
  hostEvent:(m,id,room,io)=>{
    const shared=room.shared??={};
    const valid=length=>Array.isArray(m.data)&&m.data.length===length&&m.data.every(Number.isFinite);
    if(m.kind==='pin'&&!shared.pin&&valid(3))shared.pin=m.data;
    else if(m.kind==='rw'&&id===io.leader(room)&&validRootwalkerPose(m.data))shared.rw=m.data;
    else if((m.kind==='po'&&valid(6))||(m.kind==='co'&&valid(5))){
      const list=shared[m.kind]??=[],index=m.kind==='po'?5:3;
      if(m.data[index]!==((list.at(-1)?.[index]??-1)+1))return;
      shared[m.kind]=[...list,m.data].slice(-(m.kind==='po'?STILL.pondMax:STILL.cottageMax));
    }else if(!cabinHostEvent(m,id,shared,io.leader(room)))return;
    io.publish('shared',{i:m.i,q:shared});
  },
  warm:stillwoodWarm,   // bakes the scenery in the background while the door is on the floor
  mobs:['red-squirrel','honeybee','red-fox','woodland-rabbit','pond-frog','pond-fish','rootwalker','honey-bear','stillwood-queen'],
  achievements:[{id:'stillwood',title:'Held in the water',desc:'Saw the door behind you in a still pond, and walked back out'},
    {id:'cabinEscape',title:'Nobody Home',desc:'Left a cabin in the still wood by a way that was not the front door'}],
  fieldwork:{name:'The Still Wood',photo:'Pond',recording:'Bird call',
    note:'Birds pass near the water. Their calls are brief.',
    objective:'Find your way back to the maze.',
    challenge:'A Quiet Survey',seed:7,reward:'Pond diorama added to the lobby.',
    rules:'Photograph a pond, record a bird, and find your way out in one visit. No timer.',
    sign:['Photograph a pond and record a bird','Return in the same visit. No timer.'],
    range:30,cue:'bird',evidenceTasks:true},
  build:c=>stillwoodRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
