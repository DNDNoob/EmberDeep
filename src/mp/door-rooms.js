// Strange-door rooms: the shared party, room state and the Neon Ride.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {clamp} from '../lib/math.js';
import {DOOR_KINDS} from '../rooms.js';
import {defineMessages} from './registry.js';

const sharedNrShot={from:'any',handle(m,from,ctx){
    const {NR,ROOMS}=ctx;
    if(NR.party&&m.room===ctx.doorVisit?.i&&m.train===NR.party.id&&ctx.state==='room'&&ROOMS.kind==='neonride'&&NR.party.seats.some(q=>q.id===from)){NR.events.push({k:m.k,id:m.id|0,to:Array.isArray(m.to)?m.to.slice(0,3).map(Number):null,by:from});if(NR.events.length>200)NR.events.shift()}
  }};

defineMessages('door-rooms',{
  sr:{from:'any',handle(m,from,ctx){
    const {inRun,here,R,MP,doorHostRecv,fromHost,doorClientRecv}=ctx;
    if(ctx.archiveDoorRecv(m,from))return;   // `av`: a Door Archive visit, whose record one of its visitors keeps
    if(!inRun||!here||m.seed!==R.seed||ctx.state==='trans')return;
    if(MP.host)doorHostRecv(m,from);else if(fromHost)doorClientRecv(m);
  }},
  nrSt:{from:'any',handle(m,from,ctx){
    const {NR}=ctx;
    if(NR.party&&m.room===ctx.doorVisit?.i&&m.train===NR.party.id&&NR.party.seats.some(q=>q.id===from))NR.peers.set(from,{y:clamp(+m.y||0,-4,4),p:clamp(+m.p||0,-2,2),sc:m.sc|0,e:m.e?1:0});
  }},
  nrShot:sharedNrShot,
  nrHit:sharedNrShot,
  rv:{from:'any',handle(m,from,ctx){
    const {p,ROOMS}=ctx;
    if(m.q&&typeof m.q==='object'&&typeof m.w==='string'&&Object.hasOwn(DOOR_KINDS,m.w)){p.rv={w:m.w,q:m.q,d:m.d,at:performance.now()};if(ctx.RW&&ctx.RW.id===from&&ctx.RW.w===m.w)ROOMS.sync(m.q)}
  }},
});
