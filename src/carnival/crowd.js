// Everyone at the carnival who is not a player: strollers, onlookers at the stands, a barker behind every game, the ticket seller and the
// clowns. They are the same for every visitor (seeded), and they get out of the way. Hit one with a pie and they are cross with you for a while (a
// clown gets even); shoot down the moon and all of them are, for good.
import * as THREE from 'three';
import {TAU,clamp} from '../lib/math.js';
import {turnToward} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {carnivalPersonModel} from '../assets/carnival-people.js';
import {BOOTHS,PADDOCK,STROLLS,KIOSKS,toWorld} from './layout.js';

// where each barker works: local to the booth, and which way they turn (0 faces the player)
export const BARKERS={skee:[1.75,-0.5,-0.7],darts:[1.75,-0.75,-0.3],bottles:[1.75,-0.75,-0.3],rings:[1.8,-0.65,-0.35],claw:[1.75,-0.3,-0.6],ducks:[0,-2.25,0],pusher:[1.75,-0.3,-0.6],pies:[0.8,-1.15,-0.15],striker:[1.6,0.4,-0.6],hang:[1.9,0.6,-0.6],ladder:[1.5,1.5,-0.5],pigs:[4.6,0.75,-0.3],wall:[2.6,1.1,-0.4],sack:[3.9,0.7,-0.4],
  mole:[1.7,-0.4,-0.6],range:[1.75,-0.75,-0.3],knives:[1.75,-0.85,-0.3],dunk:[1.75,-0.75,-0.3],bull:[2.3,1.0,-0.5],pole:[1.25,1.0,-0.5],hall:[1.6,0.9,-0.4],bumper:[4.0,0.95,-0.3],tug:[1.5,0.9,-0.4],rope:[-1.4,1.3,0.4],cannon:[2.0,0.9,-0.4],log:[2.6,0.8,-0.4]};
const FAR=46;   // past this nobody is drawn or animated
const WATCH=['skee','darts','bottles','rings','cups','claw','ducks','striker','hang','ladder','pigs','pigs','wall','sack','pusher','mole','bull','dunk','bumper','cannon','log','knives','eat'];
const GRUMBLES=['"My kid said goodnight to that moon."','"Boo!"','"There goes the werewolf act."','"I hope the tickets were worth it."','"The tides, man. Think of the tides."','"Some of us liked it up there."','"Shame on you."','"I proposed under that moon."','"Who raised you?"','"It was right there. For everybody."'];
const CREAMED=['"Hey!"','"What was that for?!"','"This is my good shirt!"','"Oh, very funny."','"Coconut? I hate coconut!"','"I will remember your face!"'];

export function createCrowd({group,low,seed=7}){
  const r=mulberry32(seed^0x51c3),people=[],who=(o,x,z,ry)=>{const m=carnivalPersonModel(o);m.position.set(x,0,z);m.rotation.y=ry;m.userData.noAO=true;group.add(m);const p={m,x,z,ry,home:ry,o,speed:0,state:'',ph:r()*50,attack:0,anger:0,cream:0,cross:false,tall:o.role==='kid'?1.28:1.8};people.push(p);return p};
  const len=STROLLS.map(l=>{const at=[0];l.forEach((p,i)=>{const q=l[(i+1)%l.length];at.push(at[i]+Math.hypot(q[0]-p[0],q[1]-p[1]))});return at});
  const HOLDS=[null,'balloon','candy','popcorn',null,null];
  // ---- strollers, some with a child in tow
  const n=low?18:38;
  for(let i=0;i<n;i++){
    const lane=i%STROLLS.length,dir=r()<0.5?-1:1,s=r()*len[lane].at(-1),side=(r()-0.5)*1.1,v=0.85+r()*0.5;
    const p=who({role:i===7?'clown':'goer',seed:i===7?3:i%13,hold:i===7?'balloon':HOLDS[Math.floor(r()*HOLDS.length)]},0,0,0);Object.assign(p,{lane,dir,s,side,v,wait:0,next:8+r()*30});
    if(i%4===1&&i!==7){const k=who({role:'kid',seed:i%7,hold:r()<0.6?['balloon','candy'][i%2]:null},0,0,0);Object.assign(k,{lane,dir,s:s-0.35*dir,side:side+0.62,v,wait:0,next:1e9,parent:p})}
  }
  // ---- onlookers
  (low?WATCH.filter((_,i)=>i%2===0):WATCH).forEach((id,i)=>{
    const b=BOOTHS[id],s=i%2?1:-1,q=toWorld(b,s*(id==='pigs'||id==='bumper'?3+i%3*0.6:1.75+r()*0.4),b.stand+0.35+r()*0.4),p=who({role:i%5===4?'kid':'goer',seed:(i*5+2)%13,hold:HOLDS[(i*3+1)%6]},q.x,q.z,b.ry+Math.PI);
    p.watch=id;
  });
  // ---- the staff, and the clowns
  const barkers={};
  for(const [id,[x,z,a]] of Object.entries(BARKERS)){const q=toWorld(BOOTHS[id],x,z);barkers[id]=who({role:'worker',seed:BOOTHS[id].c+GAMESEED(id)},q.x,q.z,BOOTHS[id].ry+a);barkers[id].staff=id}
  const [seller]=KIOSKS.map((q,i)=>{const p=who({role:'worker',seed:11+i*4},q.x,q.z+0.75,0);p.staff='tickets';return p});
  // the paddock: somebody behind the counter, and two who like karts
  {const q=toWorld(PADDOCK,...PADDOCK.staff),p=who({role:'worker',seed:23},q.x,q.z,PADDOCK.ry);p.staff='kart';for(const [x,z,s] of [[1.1,-0.9,4],[4.7,0.0,9]]){const w=toWorld(PADDOCK,x,z),k=toWorld(PADDOCK,...PADDOCK.spot);who({role:s===9?'kid':'goer',seed:s,hold:s===9?'candy':null},w.x,w.z,Math.atan2(k.x-w.x,k.z-w.z)).watch='kart'}}
  const clowns=[[-2.7,27.2,0.35,0,'wave'],[-3.6,12.2,0.8,1,'juggle'],[3.4,-11.6,-0.5,2,'juggle'],[-9,-13.6,0.2,3,'cheer'],[-2.9,80.6,0.3,3,'wave'],[3.7,48.4,-0.7,0,'juggle'],[-8.6,77.6,0.5,2,'cheer']].map(([x,z,ry,s,state])=>{const p=who({role:'clown',seed:s},x,z,ry);p.state=state;p.clown=true;return p});
  people[7].clown=true;clowns.push(people[7]);
  // soft patches of shade under everyone, in one draw
  const shade=new THREE.InstancedMesh(new THREE.CircleGeometry(0.34,14).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x1a0f18,transparent:true,opacity:0.34,depthWrite:false}),people.length);shade.frustumCulled=false;shade.renderOrder=1;group.add(shade);
  const m4=new THREE.Matrix4();
  function stroll(p,dt,player,stop){
    const L=len[p.lane],total=L.at(-1),pts=STROLLS[p.lane];
    if((p.next-=dt)<=0){p.wait=2+r()*4;p.next=14+r()*30;p.look=r()*TAU}
    let v=p.v;
    if(p.parent){p.wait=p.parent.wait;const gap=((p.parent.s-0.35*p.dir-p.s)*p.dir%total+total*1.5)%total-total/2;v=clamp(p.v+gap*1.5,0,2.2)}
    // give the player room: wait for them rather than walk through them
    const dx=player.x-p.x,dz=player.z-p.z;if(player.y<2&&Math.hypot(dx,dz)<1.05&&dx*Math.sin(p.ry)+dz*Math.cos(p.ry)>0)v=0;
    if(p.wait>0){p.wait-=dt;v=0}
    if(stop){p.speed*=1-Math.min(1,dt*6);p.ry=turnToward(p.ry,Math.atan2(dx,dz),dt*6);return}
    p.speed+=(Math.min(1,v)-p.speed)*Math.min(1,dt*6);
    p.s=((p.s+v*p.dir*dt)%total+total)%total;
    let i=0;while(L[i+1]<p.s)i++;
    const a=pts[i],b=pts[(i+1)%pts.length],u=(p.s-L[i])/(L[i+1]-L[i]),hx=(b[0]-a[0])/(L[i+1]-L[i]),hz=(b[1]-a[1])/(L[i+1]-L[i]);
    const tx=a[0]+(b[0]-a[0])*u-hz*p.side,tz=a[1]+(b[1]-a[1])*u+hx*p.side,k=p.x||p.z?Math.min(1,dt*3):1;
    const mx=(tx-p.x)*k,mz=(tz-p.z)*k,far=Math.hypot(mx,mz),cap=k<1&&far>dt*2.2?dt*2.2/far:1;p.x+=mx*cap;p.z+=mz*cap;
    p.ry=turnToward(p.ry,p.wait>0&&!p.parent?p.look:Math.atan2(hx*p.dir,hz*p.dir),dt*4);
  }
  let mood=false,stare=0,pick=0;
  const C={people,clowns,barkers,seller,
    /** Everyone is furious with the player, for good. */
    setMood(on){mood=!!on},mood:()=>mood,
    /** All of them stop and look at the player for a while. */
    stareAt(secs){stare=secs},
    /** Bring the nearest strollers round in front of the player, for the look they are about to get. */
    gather(x,z,yaw,n=9){
      const near=people.filter(p=>p.lane!==undefined).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,n);
      near.forEach((p,i)=>{const a=yaw+(i-(near.length-1)/2)*0.21,d=3.1+(i%3)*0.8;p.x=x+Math.sin(a)*d;p.z=z-Math.cos(a)*d;p.ry=Math.atan2(x-p.x,z-p.z);p.speed=0});
    },
    /** The person a flying pie at (x,y,z) has hit, or null. */
    at:(x,y,z)=>people.find(p=>y>0.15&&y<p.tall&&Math.hypot(p.x-x,p.z-z)<0.36)||null,
    /** Cream one. Returns what they have to say about it. */
    pie(p){p.cream=9;p.anger=26;p.cheer=0;p.hits=(p.hits||0)+1;p.sore=true;if(p.clown)p.revenge=1.5;return CREAMED[pick++%CREAMED.length]},
    /** What somebody within reach mutters, or ''. */
    grumble(x,z){if(!mood)return '';const p=people.find(p=>!p.staff&&Math.hypot(p.x-x,p.z-z)<3.4);return p?GRUMBLES[pick++%GRUMBLES.length]:''},
    onRevenge:null,onBow:null,
    /** Something came down at (x,z): the close ones go flying, everyone in earshot throws their hands up. */
    blast(x,z,r){for(const p of people){const d=Math.hypot(p.x-x,p.z-z);if(d<r*1.5&&!p.fixed){p.knock=3.2;p.away=Math.atan2(p.x-x,p.z-z)}else if(d<r*1.5+9)p.fright=1.6+(d%1)}},
    /** cheer: a booth id whose onlookers go wild for a moment. */
    cheer(id,secs=3){for(const p of people)if(p.watch===id||p.staff===id)p.cheer=secs},
    /** coat: the player is wearing the ringmaster's. */
    update(t,dt,player,coat=false){
      stare=Math.max(0,stare-dt);
      people.forEach((p,i)=>{
        const gap=Math.hypot(player.x-p.x,player.z-p.z),low=player.y<2,far=gap>FAR&&!p.fixed;
        p.m.visible=!far;if(p.fright>0)p.fright-=dt;
        if(p.knock>0){   // flat on their back, then up again
          p.knock-=dt;const u=3.2-p.knock,up=u<0.5?Math.sin(u/0.5*Math.PI)*0.9:0,flat=Math.min(1,u/0.35)*(1-Math.max(0,Math.min(1,(u-2.4)/0.7)));if(u<0.5){p.x+=Math.sin(p.away)*dt*3;p.z+=Math.cos(p.away)*dt*3}
          p.m.position.set(p.x,up+0.12*flat,p.z);p.m.rotation.set(-1.45*flat,p.away+Math.PI,0,'YXZ');p.m.userData.pose(t+p.ph,{state:u<0.6||u>2.4?'cheer':''});if(p.knock<=0)p.m.rotation.set(0,p.ry,0,'XYZ');shade.setMatrixAt(i,m4.makeTranslation(p.x,0.035,p.z));return;
        }
        if(p.anger>0)p.anger-=dt;if(p.cream>0&&(p.cream-=dt)<=0)p.m.userData.pied(false);
        const cross=mood||p.anger>0;if(cross!==p.cross||p.sore){p.cross=cross;p.m.userData.mad(cross);if(p.cream>0)p.m.userData.pied(true);p.sore=false}
        const boss=coat&&!cross&&low&&!p.fixed&&(p.clown||p.staff)&&gap<8.5;if(boss&&!p.boss&&p.clown)C.onBow?.(p);p.boss=boss;
        const glare=low&&!p.fixed&&(stare>0||cross&&gap<(p.anger>0?11:5.5));
        if(p.revenge>0&&(p.revenge-=dt)<=0)C.onRevenge?.(p);
        if(p.lane!==undefined)stroll(p,dt,player,glare||boss);
        else{
          const dx=player.x-p.x,dz=player.z-p.z,near=glare||boss||low&&gap<(p.staff?4.2:0);
          p.ry=turnToward(p.ry,near&&!p.fixed?Math.atan2(dx,dz):p.home,dt*3);
        }
        if(p.cheer>0)p.cheer-=dt;
        const huff=p.fright>0?'cheer':p.revenge>0?'throw':p.fixed||!glare?p.fixed||!cross?'':p.clown||p.staff?'arms':'':(i*7+Math.floor(t*0.21+i))%3?(i%2?'fume':'arms'):'point';
        const idle=p.staff&&!p.fixed&&Math.sin(t*0.33+p.ph)>0.72?'wave':p.staff&&Math.sin(t*0.27+p.ph*2)>0.85?'point':'';
        p.m.position.set(p.x,0,p.z);p.m.rotation.y=p.ry;
        if(!far)p.m.userData.pose(t+p.ph,{speed:p.speed,state:boss?'bow':huff||(cross&&!p.pose?'':p.cheer>0?'cheer':p.pose||p.state||idle),attack:p.attack});
        shade.setMatrixAt(i,m4.makeTranslation(p.x,0.035,p.z));
      });
      shade.instanceMatrix.needsUpdate=true;
    }};
  C.update(0,0.016,{x:0,z:60,y:0});
  return C;
}
function GAMESEED(id){let n=0;for(const c of id)n+=c.charCodeAt(0);return n%9}
