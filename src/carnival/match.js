// Friends playing one stand against each other. Everybody plays their own copy of the game from the same seed, so the balloons, the moles and the bucks are
// the same for all; ten times a second each tells the others how it stands (a short list of numbers), and the host keeps the list of who is in and who won.
// Pure (no THREE, no page).
//   DUELS       the games you can play this way: how many at once, what is told, what counts      createDesk   the host's side
//   bendStart, bend   put the friends into the rules where the computer's rivals were
import {SACK} from './rules.js';
import {BUMP} from './rules-yard.js';
import {EAT} from './rules-row.js';
import {WALL} from './climb.js';

export const BONUS=5;        // tickets for every friend you beat
export const MAX_IN=4,TELL=0.1;
const pts=G=>G.score||0,aim=G=>[pts(G),G.x||0,G.y||0,G.left||0],all=EAT.pies*EAT.bites,first=(done,G,v)=>done?1000-G.t:v,down=G=>G.phase==='fall'||G.phase==='done'?1:0;
const metres=v=>Math.floor(v)+' m',secs=v=>v.toFixed(1)+' s',share=v=>Math.round(v*100)+'%',timed=f=>v=>v>500?'done in '+(1000-v).toFixed(1)+' s':f(v);
/** max: how many can play. tell(G): the numbers sent, the running score first. final(G): what counts, more is better. say(v): either, in words. */
export const DUELS={
  skee:{tell:aim},darts:{tell:aim},bottles:{tell:aim},rings:{tell:aim},ducks:{tell:aim},range:{tell:aim},dunk:{tell:aim},knives:{tell:aim},
  cups:{tell:G=>[pts(G),G.pick-1,0,G.round]},mole:{tell:G=>[pts(G),G.hole,0,G.swing>=0?1:0]},
  striker:{max:3,tell:G=>[G.n,0,0,G.h],final:G=>G.n,say:v=>v+' hits'},
  hang:{max:3,tell:G=>[G.t,G.slip,down(G)&&G.tickets<1?1:0],final:G=>G.t,say:secs},
  bull:{max:2,tell:G=>[G.t,G.x,G.z,down(G)],final:G=>G.t,say:secs},
  log:{max:2,tell:G=>[G.t,G.a,G.phase==='fall'||G.phase==='done'&&!G.outlasted&&G.tickets<10?1:0],final:G=>G.t+(G.phase==='win'||G.outlasted?100:0),say:v=>secs(v>=100?v-100:v)},
  cannon:{tell:G=>[pts(G),G.b?.x||0,G.b?.y||0,G.b?.z||0,G.phase==='fly'?1:G.b?2:0]},
  tug:{max:2,tell:G=>[G.p,G.sum||0,G.dig?1:0,G.pulled||0],final:G=>G.p,say:v=>v>0?'pulling ahead':v<0?'being dragged':'level'},
  sack:{tell:G=>[G.x,G.v,G.x>=SACK.length?G.t:0],final:G=>first(G.x>=SACK.length,G,G.x),say:timed(metres)},
  eat:{tell:G=>[G.eaten,G.up?1:0,G.cough,G.t],final:G=>first(G.eaten>=all,G,G.eaten),say:timed(v=>(v/EAT.bites).toFixed(1)+' pies')},
  ladder:{max:3,tell:G=>[G.p,G.tilt,down(G)&&G.p<1?1:0],final:G=>first(G.p>=1,G,G.best),say:timed(share)},
  rope:{max:2,tell:G=>[G.p,G.tilt,down(G)&&G.p<1?1:0],final:G=>first(G.p>=1,G,G.best),say:timed(share)},
  pole:{max:3,tell:G=>[G.h,G.side,G.hug?1:0],final:G=>first(G.phase==='done'&&G.tickets===10,G,G.best),say:timed(v=>v.toFixed(1)+' m')},
  wall:{tell:G=>[G.y,G.x,G.phase==='fall'?1:0],final:G=>G.best>=WALL.height-0.01?2000-G.t:G.best,say:v=>v>900?'up in '+Math.round(2000-v)+' s':metres(v)},
  hall:{max:2,tell:G=>[0,G.x,G.y,G.walk],final:G=>G.tickets>0?1000-G.t:0,say:v=>v>500?'out in '+(1000-v).toFixed(1)+' s':'still in there'},
  kart:{},   // the go-karts keep their own numbers (src/kart/); the desk only holds the grid
  bumper:{tell:G=>{const c=G.cars[0];return [pts(G),c.x,c.z,c.vx,c.vz,c.a,c.dizzy,c.steer||0]}},
};
for(const d of Object.values(DUELS)){d.tell??=()=>[0];d.max??=MAX_IN;d.final??=pts;d.say??=v=>String(Math.round(v))}
export const round=v=>Math.round((Number(v)||0)*1000)/1000;

/** Just after GAMES[id].start: my place among the players (0 first) and how many. */
export function bendStart(id,G,mine,n){
  G.duel=n;
  if(id==='bumper'){G.cars[0].x=[-1.3,1.3,-3.6,3.6][mine]??0;G.cars[0].z=-1.4}
  if(id==='sack')for(let k=0;k<n-1;k++)Object.assign(G.kids[SACK_LANES[k]],{friend:true,T:99,p:0});
  if(id==='eat')for(let k=0;k<n-1;k++)Object.assign(G.rivals[k],{friend:true,p:0});
}
/** Which of the sack race's five other lanes the friends hop in, nearest first. */
export const SACK_LANES=[3,2,4];
/** Every frame before the rules step. rivals: [{s: their last numbers, age: seconds since, over}] in the same order for the whole match. */
export function bend(id,G,rivals,dt){
  if(id==='tug'){const r=rivals[0];if(r){G.foe=r.s[1]||0;G.foeDig=!!r.s[2];if(r.over&&G.phase==='pull'&&!G.gone){G.gone=true;G.p=r.s[0]<=-0.99?1:r.s[0]>=0.99?-1:G.p}}}
  else if(id==='log'){const r=rivals[0];if(r&&G.phase==='roll'){G.foe=r.s[1]||0;if(r.s[2]||r.over)G.outlast=true}}
  else if(id==='hall'){const r=rivals[0];if(r)Object.assign(G.him,{x:r.s[1],y:r.s[2],step:r.s[3],on:!r.over})}
  else if(id==='bumper')rivals.forEach((r,k)=>{const c=G.cars[k+1];if(!c)return;const [,x,z,vx,vz,a,dizzy,steer]=r.s,u=r.over?0:Math.min(0.25,r.age);if(x===undefined)return;
    const tx=Math.max(-BUMP.hw,Math.min(BUMP.hw,x+vx*u)),tz=Math.max(-BUMP.back,Math.min(0,z+vz*u)),q=Math.min(1,dt*14),far=Math.hypot(tx-c.x,tz-c.z)>2.5?1:q;c.friend=true;c.whirl??=0;c.x+=(tx-c.x)*far;c.z+=(tz-c.z)*far;c.vx=vx;c.vz=vz;const d=((a-c.a+Math.PI)%6.28319+6.28319)%6.28319-Math.PI;c.a+=d*far;c.dizzy=dizzy;c.steer=steer});
}
/** And after it. */
export function bendAfter(id,G,rivals){
  if(id==='sack')rivals.forEach((r,k)=>{const q=G.kids[SACK_LANES[k]],T=r.s[2]||0;q.p=Math.min(1.1,(r.s[0]||0)/SACK.length+(T?0.08:0));q.T=T||99});
  if(id==='eat')rivals.forEach((r,k)=>{G.rivals[k].p=Math.min(1,(r.s[0]||0)/all)});
}

/** The host's list for one room. on(id,d,members,now,roll): a player's message; returns what everyone should hear. members(id): still in the visit? */
export function createDesk(){
  const open=new Map();let count=0;
  const room=(g,m)=>({a:'room',g,n:m.n,who:[...m.who],on:m.on}),finish=(g,m)=>{open.delete(g);return {a:'done',g,n:m.n,rank:m.all.map(id=>[id,m.end.get(id)??null]).sort((a,b)=>(b[1]??-1e9)-(a[1]??-1e9))}};
  function tidy(members,out){for(const [g,m] of open){const was=m.who.length;m.who=m.who.filter(members);if(m.who.length!==was)out.push(room(g,m));if(!m.who.length){open.delete(g);continue}if(m.on&&m.who.every(id=>m.end.has(id)))out.push(finish(g,m))}}
  function quit(id,out,but=''){for(const [g,m] of open){if(g===but||!m.who.includes(id))continue;m.who=m.who.filter(q=>q!==id);if(m.who.length)out.push(room(g,m));else{open.delete(g);if(!m.on)out.push(room(g,m))}}}
  return {open,on(id,d,members,seed){
    const out=[];tidy(members,out);if(!d||typeof d!=='object'||typeof d.g!=='string'||!Object.hasOwn(DUELS,d.g))return out;const g=d.g,m=open.get(g);
    if(d.a==='join'){
      if(m&&(m.on||m.who.includes(id)||m.who.length>=DUELS[g].max)){out.push(room(g,m));return out}
      quit(id,out,g);const q=m||{n:++count,who:[],all:[],on:false,end:new Map()};q.who.push(id);open.set(g,q);out.push(room(g,q));
    }else if(d.a==='quit'){quit(id,out);tidy(members,out)}
    else if(d.a==='go'){if(m&&!m.on&&m.who.includes(id)&&m.who.length>1){m.on=true;m.all=[...m.who];out.push({a:'go',g,n:m.n,who:[...m.who],seed})}}
    else if(d.a==='st'){if(m?.on&&d.n===m.n&&m.who.includes(id)&&!m.end.has(id)&&Array.isArray(d.s)&&d.s.length<=8&&d.s.every(Number.isFinite))out.push({a:'st',g,n:m.n,s:d.s})}
    else if(d.a==='end'){if(m?.on&&d.n===m.n&&m.who.includes(id)&&Number.isFinite(d.v)){if(!m.end.has(id)){m.end.set(id,d.v);out.push({a:'end',g,n:m.n,v:d.v})}tidy(members,out)}}
    return out;
  }};
}
/** Who won: ids that share the best score, and how many each of them beat. rank as the desk sent it. */
export function winners(rank){const best=rank[0]?.[1];if(best===null||best===undefined)return {ids:[],beat:0};const ids=rank.filter(r=>r[1]!==null&&Math.abs(r[1]-best)<1e-6).map(r=>r[0]);return {ids,beat:rank.length-ids.length}}
