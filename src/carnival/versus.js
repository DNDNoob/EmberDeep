// Playing a friend, on this screen: who is in, the count, how the others stand, and what they look like doing it. The rules of it are src/carnival/match.js.
// You are always in the middle of your own picture; friends are drawn where the computer's rivals would be, or at your elbow.
import * as THREE from 'three';
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {glow} from '../lib/materials.js';
import {ropeLadderModel} from '../assets/carnival-booths.js';
import {wireWalkModel} from '../assets/carnival-yard.js';
import {BOOTHS,toWorld} from './layout.js';
import {LADDER,SACK} from './rules.js';
import {ROPE} from './rules-yard.js';
import {EAT} from './rules-row.js';
import {reticle} from './stage-aim.js';
import {DUELS,SACK_LANES,TELL,BONUS,bendStart,bend,bendAfter,round,winners} from './match.js';

export const COLORS=[0x4ac0ff,0xff6a5a,0x7fe06a,0xd58aff];   // you are not one of these; friends take them in order
const SIDE=[-1,1,-2],still=o=>({turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0,0],bare:true,L:[0.1,0.1,-0.14],R:[0.1,0.1,0.14],...o});
// arms and backs, in the body's own units (x ahead, y up, z right; the shoulders are at 0.225)
const ACT={
  aim:(t,k)=>still({turn:0.12,bend:0.05+0.1*k,L:[0.14,0.12,-0.1],R:[lerp(0.02,0.3,k),lerp(0.4,0.2,k),0.12],legs:[0.1,-0.1]}),
  gun:()=>still({turn:-0.25,L:[0.27,0.2,-0.02],R:[0.15,0.18,0.08],legs:[0.08,-0.08]}),
  slam:(t,k,v)=>{const u=0.5+0.5*Math.sin(t*(4+v*2.6));return still({bend:0.1+0.3*u,L:[0.2,lerp(0.46,0.02,u),-0.05],R:[0.2,lerp(0.5,0.04,u),0.05],legs:[0.1,-0.1]})},
  hang:(t,k,v)=>still({lift:0,L:[0.02,0.5,-0.13],R:[0.02,0.5,0.13],lean:0.08*Math.sin(t*1.5),legs:[0.16*Math.sin(t*2.1),-0.16*Math.sin(t*2.1+0.6)]}),
  climb:(t,k)=>{const u=Math.sin(t*7);return still({bend:0.06,L:[0.17,0.36+0.1*u,-0.11],R:[0.17,0.36-0.1*u,0.11],legs:[0.25+0.18*u,0.25-0.18*u],crouch:0.2})},
  crawl:t=>{const u=Math.sin(t*6);return still({bend:1.15,crouch:0.3,L:[0.22+0.07*u,0.3,-0.12],R:[0.22-0.07*u,0.3,0.12],legs:[-0.2+0.12*u,-0.2-0.12*u]})},
  pole:(t,k,v)=>still({lean:-v*0.5,L:[0.05,0.16,-0.34],R:[0.05,0.16,0.34],legs:[0.12*Math.sin(t*3),-0.12*Math.sin(t*3)]}),
  haul:(t,k)=>still({bend:-0.28-0.16*k,crouch:0.25,L:[0.24-0.1*k,0.12,-0.03],R:[0.2-0.1*k,0.12,0.03],legs:[0.3,0.12]}),
  dig:()=>still({bend:-0.55,crouch:0.5,L:[0.26,0.14,-0.03],R:[0.22,0.14,0.03],legs:[0.45,0.3]}),
  hop:t=>still({bend:0.1,L:[0.13,0.02,-0.13],R:[0.13,0.02,0.13],crouch:0.12}),
  munch:t=>still({bend:0.72+0.1*Math.sin(t*15),crouch:0.1,L:[0.12,-0.02,-0.18],R:[0.12,-0.02,0.18]}),
  drive:(t,k,v)=>still({crouch:0.75,turn:0,bend:0.05,L:[0.24,0.14,-0.08+0.05*v],R:[0.24,0.14,0.08+0.05*v]}),
  rodeo:t=>still({crouch:0.55,bend:0.12,L:[0.2,0.02,0],R:[-0.02,0.5,0.24+0.05*Math.sin(t*9)]}),
  steps:t=>{const u=Math.sin(t*14);return still({crouch:0.12,lean:0.12*Math.sin(t*3),L:[0.03,0.22,-0.32],R:[0.03,0.22,0.32],legs:[0.2*u,-0.2*u]})},
  flail:t=>still({lean:0.5*Math.sin(t*8),L:[0.1*Math.sin(t*17),0.42,-0.3],R:[-0.1*Math.sin(t*15),0.42,0.3],legs:[0.35,-0.35]}),
  whoop:t=>still({lift:0.05*Math.abs(Math.sin(t*6)),L:[0.02,0.5,-0.2],R:[0.02,0.5,0.2]}),
  fly:()=>still({L:[0.02,0.52,-0.1],R:[0.02,0.52,0.1]}),
};
/** The k-th rival at stand `id` (from 0), from the numbers s they sent: booth-local {x,y,z,face,act,hide}. face 0 looks at the stand. v: their hand's jerk, 0..1. */
export function spot(id,k,s,t,stages,jerk=0){
  const side=SIDE[k]||0,b=BOOTHS[id],z=b.stand-0.35;
  switch(id){
    case 'skee':return {x:[-1.3,1.3,-2.3][k],y:0,z:0.5,act:ACT.aim(t,jerk)};
    case 'striker':return {x:side*1.35,y:0,z:0.75,face:-side*0.5,act:ACT.slam(t,0,s[0]>0&&!s[3]?1:0.1)};
    case 'range':return {x:side*0.98,y:0,z:z-0.1,face:clamp((s[1]||0)*0.35,-0.5,0.5)-side*0.1,act:ACT.gun()};
    case 'hang':return {x:side*0.74,y:s[2]?0.2:0.86,z:0.06,face:Math.PI,act:s[2]?ACT.flail(t):ACT.hang(t)};
    case 'bull':return s[3]?{x:1.6,y:0.12,z:-1.6,face:2.4,act:ACT.flail(t*0.4)}:{bull:true,act:ACT.rodeo(t),lean:s[1]||0,back:s[2]||0};
    case 'log':{const {z:zz,top}=stages.log.at;return s[2]?{x:1.25,y:0.1,z:zz+0.9,face:-Math.PI/2,act:ACT.flail(t)}:{x:1.25,y:top,z:zz+(s[1]||0)*0.3,face:-Math.PI/2,act:ACT.steps(t)}}
    case 'cannon':return s[4]===1?{x:s[1],y:s[2]-0.8,z:s[3],act:ACT.fly(),prone:0.6}:s[4]===2?{x:s[1],y:0.4,z:s[3],face:Math.PI,act:ACT.whoop(t)}:{x:side*1.5,y:0,z:0.9,act:ACT.aim(t,0)};
    case 'tug':{const z0=stages.tug.z0,p=-(s[0]||0);return {x:0,y:0.03,z:z0-2.75+p*1.7,face:Math.PI,act:p>=0.99?ACT.flail(t):s[2]?ACT.dig():ACT.haul(t,jerk)}}
    case 'sack':{const x=stages.sack.lane[SACK_LANES[k]],hop=Math.abs(Math.sin((s[0]||0)*2.1))*0.2*Math.min(1,s[1]||0);return {x,y:hop+0.04,z:0.4-Math.min(SACK.length+(s[2]?1.4:0),s[0]||0),face:s[2]?Math.PI:0,act:s[2]?ACT.whoop(t):ACT.hop(t)}}
    case 'eat':{const x=stages.eat.seats[k],done=(s[0]||0)>=EAT.pies*EAT.bites;return {x,y:0.02,z:stages.eat.z-0.72,face:Math.PI,act:done?ACT.whoop(t):s[1]||s[2]>0?still({bend:0.05}):ACT.munch(t)}}
    case 'ladder':{const q=stages.ladder.at(clamp(s[0]||0,0,1));return {x:side*2.35,y:s[2]?0.35:Math.max(0.1,q.y-0.32),z:q.z+(s[2]?0:0.62),act:s[2]?ACT.flail(t):ACT.crawl(t),roll:-(s[1]||0)*0.8}}
    case 'rope':return {x:-2.3,y:s[2]?2:stages.rope.h,z:-ROPE.length*(s[0]||0),act:s[2]?ACT.flail(t):ACT.pole(t,0,s[1]||0),roll:-(s[1]||0)*0.45};
    case 'pole':{const a=[1.95,-1.95][k]||Math.PI;return {x:Math.sin(a)*0.34,y:s[0]||0,z:Math.cos(a)*0.34,face:a,act:s[2]?still({L:[0.2,0.24,-0.02],R:[0.2,0.24,0.02],crouch:0.35}):ACT.climb(t)}}
    case 'wall':return {x:s[1]||0,y:s[0]||0,z:0.5,act:s[2]?ACT.flail(t):ACT.climb(t*0.6),shy:side};
    case 'hall':return {hide:true};
    case 'bumper':return {x:s[1]||0,y:-0.14,z:s[2]||0,face:s[5]||0,act:s[6]>0.3?ACT.flail(t):ACT.drive(t,0,s[7]||0),car:k+1};
    case 'knives':case 'cups':case 'mole':return {x:side*0.98,y:0,z,face:-side*0.12,act:ACT.aim(t,jerk)};
    default:return {x:side*0.98,y:0,z,face:clamp((s[1]||0)*0.3,-0.45,0.45),act:ACT.aim(t,jerk)};
  }
}
// how the camera makes room for them: back, up, and wider
const STEP_BACK={skee:[0.9,0.12,14],darts:[1.35,0.22,0],bottles:[1.35,0.22,0],rings:[1.5,0.25,0],ducks:[1.3,0.2,0],cups:[1.3,0.2,0],mole:[1.25,0.2,8],range:[1.15,0.2,10],knives:[1.3,0.2,6],dunk:[1.3,0.2,6],striker:[0.7,0.1,0],log:[0,0,0]};

export function createVersus({group,stages,snd,tell,me,name}){
  const open=new Map(),V=new THREE.Vector3(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),out={tilt:null},marks=[],tags=[],twins={};
  let M=null,told=0,again=0;   // M: the match you are in {g, n, who, rivals, wait, over, rank}
  const tag=k=>tags[k]??=(()=>{const m=new THREE.Mesh(new THREE.ConeGeometry(0.075,0.16,4).rotateX(Math.PI),glow({color:COLORS[k],toneMapped:false,fog:false}));m.userData.noAO=true;m.visible=false;group.add(m);return m})();
  const mark=(k,flat)=>{const i=k*2+(flat?1:0);return marks[i]??=(()=>{const m=reticle(0.06,flat);m.traverse(o=>{if(o.isMesh)o.material.color.setHex(COLORS[k])});m.userData.noAO=true;group.add(m);return m})()};
  const hideAll=()=>{for(const m of marks)if(m)m.visible=false;for(const m of tags)if(m)m.visible=false;for(const k in twins)twins[k].forEach(m=>{m.visible=false})};
  const fresh=r=>r&&!r.gone;
  const Me={
    open,now:()=>M,
    /** The first of the others you are up against, or ''. */
    rival:()=>M?.who?.find(id=>id!==me())||'',in:g=>!!M&&(!g||M.g===g),
    /** Who is waiting at a stand: ids, or []. */
    waiting:g=>{const m=open.get(g);return m&&!m.on?m.who:[]},
    join(g){tell({a:'join',g})},
    quit(){for(const [g,m] of open)if(m.who.includes(me()))tell({a:'quit',g});if(M&&!M.over)tell({a:'quit',g:M.g});M=null;hideAll()},
    go(g){tell({a:'go',g})},
    /** Something from the host. Returns {start:{g,seed}} when a match you are in begins, {asked:{g,by}} when a friend wants one, {done:{...}} at the end. */
    hear(id,d){
      if(d.a==='room'){
        const had=open.get(d.g);if(d.who.length)open.set(d.g,{n:d.n,who:d.who,on:d.on});else open.delete(d.g);
        if(M&&M.n===d.n)for(const r of M.rivals)if(!d.who.includes(r.id)&&!r.over)r.gone=true;
        const by=d.who.at(-1);if(!d.on&&d.who.length&&by!==me()&&(!had||!had.who.includes(by)))return {asked:{g:d.g,by,mine:d.who.includes(me())}};
      }else if(d.a==='go'){
        open.set(d.g,{n:d.n,who:d.who,on:true});if(!d.who.includes(me()))return null;
        const ids=d.who.filter(q=>q!==me());M={g:d.g,n:d.n,who:d.who,mine:d.who.indexOf(me()),rivals:ids.map((q,k)=>({id:q,k,s:[],age:0,over:false,gone:false,jerk:0,v:0})),t:0,wait:3,over:false,rank:null};told=9;again=0;return {start:{g:d.g,seed:d.seed}};
      }else if(d.a==='st'||d.a==='end'){
        if(!M||M.n!==d.n)return null;const r=M.rivals.find(q=>q.id===id);if(!r)return null;
        if(d.a==='end'){r.over=true;r.final=d.v}else{if(r.s.length&&(d.s[0]>r.s[0]||(d.s[3]??0)<(r.s[3]??0)&&['skee','darts','bottles','rings','ducks','dunk','range','knives'].includes(M.g)||M.g==='tug'&&d.s[3]!==r.s[3]))r.jerk=1;if(d.s[0]>(r.s[0]||0)&&r.s.length)r.up=0.7;r.s=d.s;r.age=0}
      }else if(d.a==='done'){
        open.delete(d.g);if(!M||M.n!==d.n)return null;M.rank=d.rank;const w=winners(d.rank);return {done:{g:d.g,won:w.ids.includes(me()),tie:w.ids.length>1,bonus:w.ids.includes(me())?w.beat*BONUS:0,by:w.ids.filter(q=>q!==me())}};
      }
      return null;
    },
    /** Right after your copy of the game starts. */
    begin(G){bendStart(M.g,G,M.mine,M.who.length);M.wait=G.wait>0?0:3;if(G.wait>0)G.wait=Math.max(G.wait,3)},
    /** Before the rules step; false while the count is on. */
    before(G,dt){
      if(!M)return true;M.t+=dt;for(const r of M.rivals){r.age+=dt;r.jerk=Math.max(0,r.jerk-dt*3.5);r.up=Math.max(0,(r.up||0)-dt)}
      if(M.wait>0){const was=Math.ceil(M.wait);M.wait-=dt;if(Math.ceil(M.wait)!==was)snd(M.wait>0?'carnCount':'carnGo')}
      if((told+=dt)>=TELL){told=0;tell({a:'st',g:M.g,n:M.n,s:DUELS[M.g].tell(G).map(round)})}
      if(M.wait>0)return false;bend(M.g,G,M.rivals,dt);return true;
    },
    after(G){if(M)bendAfter(M.g,G,M.rivals)},
    /** Your copy is over (or, called each frame while you wait, still over: the host may have missed it). */
    finish(G,dt=0){if(!M||M.rank)return;if(!M.over){M.over=true;M.final=round(DUELS[M.g].final(G));again=0}else if((again-=dt)>0)return;again=2;tell({a:'end',g:M.g,n:M.n,v:M.final})},
    leave(){if(M&&!M.over)tell({a:'quit',g:M.g});M=null;hideAll()},
    /** Move the camera so that they fit in the picture. c: what the stage asked for. */
    frame(c){const q=M&&STEP_BACK[M.g];if(!q)return;const u=smoothstep(0,0.8,M.t),dx=c.p.x-c.look.x,dz=c.p.z-c.look.z,l=Math.hypot(dx,dz)||1;c.p.x+=dx/l*q[0]*u;c.p.z+=dz/l*q[0]*u;c.p.y+=q[1]*u;c.fov=Math.min(80,c.fov+q[2]*u)},
    /** Your own place, for the others who are only looking on: beside your friends, not on top of them. */
    aside(p){if(!M||!STEP_BACK[M.g]||M.g==='log')return p;const x=[0,-1.02,1.02,-2.04][M.mine]*(M.g==='skee'?1.27:1);return {...p,x:p.x+x}},
    /** Where to draw friend id, for S.peerPlace, or null. */
    place(id,t,G){
      if(!M||!G)return null;const r=M.rivals.find(q=>q.id===id);if(!r||r.gone||!r.s.length)return null;const b=BOOTHS[M.g],q=spot(M.g,r.k,r.s,t,stages,r.jerk);out.hide=!!q.hide;out.tilt=null;out.act=q.act||null;out.crouch=q.act?.crouch||0;out.pitch=0;out.vx=out.vz=0;out.step=0;
      if(q.hide){out.x=b.x;out.y=0;out.z=b.z;r.head=null;return out}
      let {x=0,y=0,z=0,face=0}=q;
      if(q.car&&G.cars){const c=G.cars[q.car];x=c.x-Math.sin(c.a)*0.1;z=c.z+Math.cos(c.a)*0.1;face=c.a}
      if(q.bull){const w=stages.bull.behind(q.lean,q.back,V,Q);out.x=w.x;out.y=w.y;out.z=w.z;out.yaw=0;out.tilt=Q}
      else{
        if(q.shy&&Math.abs(x-G.x)<0.5&&Math.abs(y-G.y)<1.2)x+=q.shy*(0.62-Math.abs(x-G.x)*0.6);
        // smooth over the gaps between messages
        const k=r.at&&Math.hypot(x-r.at.x,y-r.at.y,z-r.at.z)<4?0.22:1;r.at={x:lerp(r.at?.x??x,x,k),y:lerp(r.at?.y??y,y,k),z:lerp(r.at?.z??z,z,k)};
        const w=toWorld(b,r.at.x,r.at.z);out.x=w.x;out.y=r.at.y;out.z=w.z;out.yaw=face-b.ry;
        if(q.roll||q.prone){Q.setFromAxisAngle(V.set(Math.sin(out.yaw),0,-Math.cos(out.yaw)),q.roll||0);if(q.prone)Q.multiply(Q2.setFromAxisAngle(V.set(Math.cos(out.yaw),0,Math.sin(out.yaw)),-q.prone));out.tilt=Q}
      }
      r.head=(r.head||new THREE.Vector3()).set(out.x,out.y,out.z).add(V.set(0,1.98,0).applyQuaternion(out.tilt||Q2.identity()));return out;
    },
    /** The sights, the arrows over their heads, and a second rope where one is not enough. */
    draw(t,G){
      if(!M||!G){return}const b=BOOTHS[M.g],st=stages[M.g];
      M.rivals.forEach((r,k)=>{
        const m=tag(k);m.visible=fresh(r)&&!!r.head;if(m.visible){m.position.copy(r.head);m.position.y+=0.06+Math.sin(t*4+k)*0.03;m.rotation.y=t*2;m.scale.setScalar(1+(r.up||0))}
        for(const f of [0,1])if(marks[k*2+f])marks[k*2+f].visible=false;
        if(st.mark&&fresh(r)&&!r.over&&r.s.length>2){
          const p=st.mark(r.s[1],r.s[2]),flat=p[3]===1,a=mark(k,flat);r.aim??=[...p];for(let i=0;i<3;i++)r.aim[i]+=(p[i]-r.aim[i])*0.3;const w=toWorld(b,r.aim[0],r.aim[2]);a.visible=true;a.position.set(w.x,r.aim[1]+0.01*(k+1),w.z);a.rotation.set(flat?-Math.PI/2:0,flat?0:b.ry,flat?b.ry:0,'YXZ');a.scale.setScalar(1+0.8*(r.jerk||0));
        }
      });
      if(M.g==='ladder'||M.g==='rope'){
        const T=twins[M.g]??=[];M.rivals.forEach((r,k)=>{if(!T[k]){const m=M.g==='ladder'?ropeLadderModel({len:LADDER.length}):wireWalkModel({len:ROPE.length}),w=toWorld(b,M.g==='ladder'?SIDE[k]*2.35:-2.3,0);m.position.set(w.x,0,w.z);m.rotation.y=b.ry;m.userData.noAO=true;group.add(m);T[k]=m}T[k].visible=true;if(M.g==='ladder')T[k].userData.pose(t,r.s[1]||0,0)});
      }
    },
    hide:hideAll,
    /** Everyone's standing for the scoreboard, best first: [{name, color, text, over, up, me}]. */
    board(G){
      if(!M)return [];const D=DUELS[M.g],mine=M.over?M.final:D.final(G),rows=[{name:'You',me:true,v:mine,over:M.over},...M.rivals.map((r,k)=>({name:name(r.id),color:COLORS[k],v:r.over?r.final:r.s[0]||0,over:r.over,gone:r.gone,up:r.up>0}))];
      return rows.map(q=>({...q,text:q.gone?'left':D.say(q.v)})).sort((a,b)=>(a.gone?1:0)-(b.gone?1:0)||b.v-a.v);
    }};
  return Me;
}
