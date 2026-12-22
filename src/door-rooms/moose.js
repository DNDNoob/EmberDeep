import {mooseDefenseRoom,MOOSE_ACH} from '../moose-defense.js';

export default {
  id:'moose',name:'Mosquito Outpost',look:'moose',css:'mooseroom',   // walkable arcade with a tabletop camera
  party:'turn',shareFrames:true,lockedExit:true,ownLeave:true,relockPointer:true,
  preload:false,   // its build puts the outpost panel on the page, so it is built when the player walks in
  mobs:['moose','goose','mother'],
  achievements:Object.entries(MOOSE_ACH).map(([id,a])=>({id,title:a.title,desc:a.desc})),
  build:c=>mooseDefenseRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear}),
};
