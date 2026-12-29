// Players inside a room that the lobby opened (the Room Builder door): where each one stands, so the others in the same room can see them.
// A player in such a room is not in the lobby any more, so the lobby stops drawing their frozen avatar; they come back with their next lobby presence.
// A Door Archive visit says so in `v`; the lobby then knows whom to ask to come in (archiveFriend in game.js).
// Generic: the room is named by a key ('<kind>:<seed>'); any lobby room can use it. Wire format and rules: docs/multiplayer.md.
// Everything from game.js arrives through ctx (MP_CTX in game.js).
import {normalizeAppearance} from '../player-appearance.js';
import {cleanWear} from '../prizes/index.js';
import {defineMessages} from './registry.js';

const LIMIT=200;
defineMessages('lobby-room',{
  // {k:'lrp',room:key,a:[x,y,z,yaw,pitch,eye]} about ten times a second while inside (a is missing while the room loads); {k:'lrp',room:key,out:1} when leaving
  lrp:{from:'any',
    validate:m=>typeof m.room==='string'&&m.room.length>0&&m.room.length<=40,
    handle(m,from,ctx){
      const {p,state,lobbyRoom}=ctx;
      const here=state==='room'&&lobbyRoom&&lobbyRoom.key===m.room;
      if(m.out){lobbyRoom?.poses.delete(from);p.visit=null;return}
      p.hub=null;   // inside a room: not standing in the lobby, so nothing frozen is left there
      if(m.look!==p.look)p.look=normalizeAppearance(m.look);p.wear=cleanWear(m.wear);
      const v=m.v,id=v&&m.room.startsWith('archive:')?m.room.slice(8):'',was=p.visit;
      p.visit=id&&typeof v.key==='string'&&v.key.length<=40?{id,key:v.key,keep:v.keep===true,in:v.in===true,done:v.done===true}:null;
      if(p.visit?.in&&!(was?.in&&was.id===id))ctx.archiveNews(p);
      if(!here||!Array.isArray(m.a)||m.a.length!==6||!m.a.every(v=>Number.isFinite(v)&&Math.abs(v)<LIMIT))return;
      lobbyRoom.poses.set(from,{pose:m.a.map(Number),peer:p,at:performance.now()});
    }},
});
