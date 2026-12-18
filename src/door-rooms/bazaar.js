// Door room: a dusty street in a busy desert market. The scene and its stations are in src/bazaar.js; the rules in src/bazaar-rules.js.
// A plain shared visit, so the first one in gets the usual invite for everyone on the floor; each visitor keeps their own crawler.
import {bazaarRoom,validSay} from '../bazaar.js';

const ACH=[
  {id:'bazaar',title:'Side quest complete',desc:'Get paid for a job in the desert market'},
  {id:'bazaarPit',title:'Blood in the sand',desc:'Win a bout in the desert market\'s pit'},
  {id:'bazaarGold',title:'Big spender',desc:'Open a Gold Box in the desert market'},
];
const OWN=new Set(ACH.map(a=>a.id));

export default {
  id:'bazaar',name:'a dusty desert market',look:'bazaar',
  ownLeave:true,
  // market talk carries: a line one visitor hears from a merchant (or says to one) goes to everyone else in the street,
  // who each see and hear it by their own languages if they stand close enough (src/bazaar.js, S.partyInput)
  hostEvent:(m,id,room,io)=>{
    if(m.kind!=='say'||!validSay(m.data))return;
    for(const to of room.members.keys())if(to!==id)io.publish('input',{i:m.i,id,kind:m.kind,data:m.data,all:true},to);
  },
  mobs:[],
  achievements:ACH,
  // the visit can end any time from the door; what was earned inside comes along in res.achieve
  ended:(res,ctx)=>{
    if(ctx.archiving())return;
    for(const id of Array.isArray(res.achieve)?res.achieve:[])if(OWN.has(id))ctx.achieve(id);
  },
  build:c=>bazaarRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
