// Door room: Keep Siege, a walk-around tower defense with a defending and an attacking side. The scene is src/keep-siege.js and the rules
// src/keep-siege-rules.js. A plain shared visit: the party leader's copy is the match; guests' actions are relayed to the leader.
import {keepSiegeRoom} from '../keep-siege.js';
import {validIntent} from '../keep-siege-rules.js';

const ACH=[
  {id:'keepSiegeHold',title:'Held the line',desc:'Defend the keep until the last horn'},
  {id:'keepSiegeBreach',title:'The walls came down',desc:'Bring the keep down as the attacker'},
];
const OWN=new Set(ACH.map(a=>a.id));

export default {
  id:'keepSiege',name:'a door with a war horn carved on it',look:'keepSiege',
  shareFrames:true,reportFrame:true,ownLeave:true,
  hostEvent:(m,id,room,io)=>{
    const lead=io.leader(room);
    if(lead&&id!==lead&&validIntent(m.kind,m.data))io.publish('input',{i:m.i,id,kind:m.kind,data:m.data},lead);
  },
  mobs:['siegeGrunt','siegeRunner','siegeBrute','siegeGuard'],
  achievements:ACH,
  // the visit ends at the door; a match won inside comes along in res.achieve
  ended:(res,ctx)=>{
    if(ctx.archiving())return;
    for(const id of Array.isArray(res.achieve)?res.achieve:[])if(OWN.has(id))ctx.achieve(id);
  },
  build:c=>keepSiegeRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
