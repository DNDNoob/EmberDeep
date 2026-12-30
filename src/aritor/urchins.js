// The street children of Aritor: small ragged packs that keep to a market, the square or the quays (street-life.js lays out where), run about in
// a loose gang, stand and look at a stall, duck behind barrels when the watch comes by, crouch in a ring over a game, and now and then come up
// to the player with their hands out. They are life.js actors with ids 'urchin<pack>.<n>', so they are drawn, met and gone round like anybody.
//   createUrchins({P,actor,streets,free,ground,ra,rand,R,inView,goals,watch,cap}) ->
//     {update(dt,eye,{dark,halt,leapt,first}),asks(id),attend(id,x,z,s,act),glad(id),hire(id),release(id),list,reset(),dispose()}
//   hire(id) -> the child's actor, taken out of its pack for somebody else to move about (people/guide.js), or null; release(id): it is gone
//   goals: life.js's places to walk to (a stall's front has clip 'browse'); watch(): the guards on their beats; cap: children out at once
import {TAU,clamp} from '../lib/math.js';
import {hash2} from '../lib/rng.js';
import {chunkAt} from './config.js';

const RUN=2.5,WALK=1.05,NEAR=3.6,GUARD=7;
const turn=(k,want,q)=>{k.yaw+=Math.atan2(Math.sin(want-k.yaw),Math.cos(want-k.yaw))*Math.min(1,q)};

export function createUrchins({P,actor,streets,free,ground,ra,rand,R,inView,goals,watch,cap}){
  const packs=new Map(),list=[],hired=new Set();
  // a clear way for a child from a to b
  const open=(ax,az,bx,bz)=>{const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/0.9);for(let i=1;i<=n;i++)if(!free(ax+(bx-ax)*i/n,az+(bz-az)*i/n,0.3))return false;return true};
  function step(k,dt){
    const dx=k.tx-k.a.x,dz=k.tz-k.a.z,d=Math.hypot(dx,dz);if(d<0.12){k.v=0;return true}
    const v=Math.min(k.want,d/0.35+0.3);k.v+=clamp(v-k.v,-9*dt,5*dt);const to=Math.atan2(-dx,-dz),len=Math.min(d,k.v*dt*clamp(Math.cos(to-k.a.yaw)*1.2,0.1,1));
    for(const o of [0,0.5,-0.5,1.1,-1.1,1.7,-1.7]){const a=to+o,x=k.a.x-Math.sin(a)*len,z=k.a.z-Math.cos(a)*len;if(!free(x,z,0.22))continue;if(Math.abs(ground(x,z)-ground(k.a.x,k.a.z))>0.35)continue;
      k.a.x=x;k.a.z=z;turn(k.a,a,dt*8);k.stuck=Math.abs(o)>1?k.stuck+dt:Math.max(0,k.stuck-dt);if(k.stuck>1.2){k.stuck=0;k.v=0;return true}return false}
    k.v=0;return true;
  }
  const run=(k,x,z,v)=>{k.tx=x;k.tz=z;k.want=v;k.going=true;k.do=null};
  const head=(k,x,z,v,spread=1.1)=>{for(let i=0;i<6;i++){const a=rand()*TAU,q=spread*Math.sqrt(rand()),px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;if(free(px,pz,0.3)){run(k,px,pz,v*ra(0.86,1.1));return}}run(k,x,z,v)};
  // somewhere behind a barrel, a crate or a stall, out of the guard's eye
  function cover(o,g){
    const c=chunkAt(o.x,o.z);let best=null,b=1e9;
    for(const p of P.props[c]||[]){if(!/^(barrel|crate|goods|stall|cart|planter)$/.test(p.kind))continue;const d=Math.hypot(p.x-o.x,p.z-o.z);if(d>11||d>b)continue;
      const l=Math.hypot(p.x-g.x,p.z-g.z)||1,q=p.kind==='stall'||p.kind==='cart'?1.5:0.75,x=p.x+(p.x-g.x)/l*q,z=p.z+(p.z-g.z)/l*q;if(free(x,z,0.24)&&open(o.x,o.z,x,z)){best=[x,z];b=d}}
    return best;
  }
  function plan(q,eye){   // what the pack does next
    const roll=rand(),lead=q.kids[0].a;q.mode='run';q.left=ra(4,9);
    if(roll<0.24){const s=goals.filter(g=>g.clip==='browse'&&Math.hypot(g.x-q.x,g.z-q.z)<q.r&&Math.hypot(g.x-lead.x,g.z-lead.z)>3);const g=s[rand()*s.length|0];
      if(g){q.mode='stall';q.left=ra(7,14);q.at=g;q.kids.forEach((k,i)=>{const s=(i-(q.kids.length-1)/2)*0.62,x=g.x+Math.cos(g.yaw)*s,z=g.z-Math.sin(g.yaw)*s;free(x,z,0.24)?run(k,x,z,RUN*0.8):head(k,g.x,g.z,RUN*0.8,0.9)});return}}
    if(roll<0.42){q.mode='game';q.left=ra(9,18);const x=lead.x,z=lead.z;q.at={x,z};q.kids.forEach((k,i)=>{const a=i/q.kids.length*TAU+q.seed*6,px=x+Math.sin(a)*0.75,pz=z+Math.cos(a)*0.75;run(k,free(px,pz,0.22)?px:x,free(px,pz,0.22)?pz:z,WALK)});return}
    if(roll<0.56&&Math.hypot(lead.x-eye.x,lead.z-eye.z)<22&&q.asked<=0&&open(lead.x,lead.z,eye.x,eye.z)){q.mode='ask';q.left=16;q.asked=50;return}
    for(let i=0;i<12;i++){const a=rand()*TAU,d=ra(5,13),x=lead.x+Math.sin(a)*d,z=lead.z+Math.cos(a)*d;if(Math.hypot(x-q.x,z-q.z)>q.r||!open(lead.x,lead.z,x,z))continue;q.kids.forEach((k,j)=>{k.lag=j*0.22+rand()*0.2;k.next=[x,z]});return}
  }
  function spawn(q,p,n,first){
    let x=p.x,z=p.z;for(let i=0;i<10;i++){const a=rand()*TAU,d=Math.sqrt(rand())*p.r*0.7,px=p.x+Math.sin(a)*d,pz=p.z+Math.cos(a)*d;if(free(px,pz,0.6)&&(first||!inView(px,pz))){x=px;z=pz;break}}
    if(!first&&inView(x,z))return false;
    for(let i=0;i<n;i++){const a=i/n*TAU,px=x+Math.sin(a)*0.8,pz=z+Math.cos(a)*0.8,ok=free(px,pz,0.22),id=`urchin${q.n}.${i}`;if(hired.has(id))continue;const b=actor({id,kind:'urchin',seed:hash2(q.n*13+i,7,91),x:ok?px:x,z:ok?pz:z,yaw:a});
      const k={a:b,id,tx:b.x,tz:b.z,v:0,want:0,going:false,do:null,lag:0,next:null,stuck:0,hold:0,face:null,seed:hash2(i,q.n,17)};q.kids.push(k);list.push(k)}
    q.mode='game';q.left=ra(1,5);q.at={x,z};return q.kids.length>0;
  }
  const drop=q=>{for(const k of q.kids){k.a.remove();const i=list.indexOf(k);if(i>=0)list.splice(i,1)}q.kids.length=0;packs.delete(q.n)};
  const at=(k,x,z)=>Math.atan2(k.a.x-x,k.a.z-z);

  function mind(q,dt,eye){
    q.asked-=dt;q.left-=dt;const lead=q.kids[0].a;
    // the watch: down behind something until it has gone by
    let g=null;for(const w of watch())if(w.on){for(const k of q.kids)if(Math.hypot(w.x-k.a.x,w.z-k.a.z)<GUARD){g=w;break}if(g)break}
    if(g&&q.mode!=='hide'&&q.calm<=0){q.mode='hide';q.left=ra(4,7);q.calm=25;for(const k of q.kids){const c=cover(k.a,g);if(c)run(k,c[0],c[1],RUN*1.15);else{const l=Math.hypot(k.a.x-g.x,k.a.z-g.z)||1;head(k,k.a.x+(k.a.x-g.x)/l*6,k.a.z+(k.a.z-g.z)/l*6,RUN*1.1,1.5)}}}
    q.calm-=dt;
    if(q.left<=0&&!q.kids.some(k=>k.hold>0))plan(q,eye);
    if(q.mode==='ask'){   // one or two come up with their hands out, the others hang back and look on
      const far=Math.hypot(lead.x-eye.x,lead.z-eye.z);if(far>NEAR+20){q.left=0}
      q.kids.forEach((k,i)=>{const d=Math.hypot(k.a.x-eye.x,k.a.z-eye.z),reach=i<2?1.45+i*0.25:3.1+i*0.4,a=Math.atan2(k.a.x-eye.x,k.a.z-eye.z)+(i<2?(i?0.35:-0.35)*(d<4?1:0):0);
        if(d>reach+(k.going?0.1:0.8)){const x=eye.x+Math.sin(a)*reach,z=eye.z+Math.cos(a)*reach;run(k,x,z,d>4?RUN:WALK*1.2)}else{k.going=false;k.v=0;k.do=i<2?'plead':'stand';k.face=[eye.x,eye.z]}})}
    for(const k of q.kids){const a=k.a;
      if(k.hold>0){k.hold-=dt;k.v=0;turn(a,at(k,k.face[0],k.face[1]),dt*6);a.clip=k.do||'plead';a.gaze=at(k,k.face[0],k.face[1]);a.speed=0;continue}
      if(k.next&&(k.lag-=dt)<=0){head(k,k.next[0],k.next[1],k.seed<0.3?RUN*0.9:RUN,1.4);k.skip=k.seed<0.3&&q.mode==='run';k.next=null}
      if(k.going){if(step(k,dt))k.going=false;a.speed=k.v;a.clip=k.v<0.1?'stand':k.v>1.6?(k.skip?'skip':'run'):'walk';a.gaze=null;if(k.going)continue}
      k.v=0;a.speed=0;
      if(q.mode==='stall'){turn(a,q.at.yaw,dt*5);a.clip=k.seed<0.35?'point':k.seed<0.6?'lean':'stand';a.gaze=q.at.yaw+Math.sin(q.left*0.7+k.seed*9)*0.5}
      else if(q.mode==='game'){turn(a,at(k,q.at.x,q.at.z),dt*5);a.clip=k.seed<0.75?'crouch':'stand';a.gaze=null}
      else if(q.mode==='hide'){a.clip='crouch';if(g){a.gaze=at(k,g.x,g.z)}}
      else if(q.mode==='ask'){turn(a,at(k,k.face?.[0]??eye.x,k.face?.[1]??eye.z),dt*6);a.clip=k.do||'stand';a.gaze=at(k,eye.x,eye.z)}
      else a.clip='stand';
    }
    // elbows
    for(const k of q.kids)for(const o of q.kids)if(o!==k){const dx=k.a.x-o.a.x,dz=k.a.z-o.a.z,d=Math.hypot(dx,dz);if(d<0.42&&d>1e-3){const x=k.a.x+dx/d*(0.42-d)*0.3,z=k.a.z+dz/d*(0.42-d)*0.3;if(free(x,z,0.2)){k.a.x=x;k.a.z=z}}}
  }

  const of=id=>list.find(k=>k.id===id);
  return {
    list,packs,
    update(dt,eye,{dark=false,halt=false,leapt=false,first=false}={}){
      if(halt){for(const k of list){k.a.clip='stand';k.a.speed=0}return}
      let out=list.length;
      for(let i=0;i<streets.packs.length;i++){const p=streets.packs[i],d=Math.hypot(p.x-eye.x,p.z-eye.z);let q=packs.get(i);
        // home to wherever they sleep when it is dark, out of sight
        if(q){if((d>R*1.1+p.r||dark)&&(leapt||!q.kids.some(k=>inView(k.a.x,k.a.z))))drop(q);continue}
        if(dark||d>R*0.95||out+2>cap)continue;
        q={n:i,x:p.x,z:p.z,r:p.r,seed:p.seed,kids:[],mode:'game',left:3,asked:ra(0,12),calm:0};if(spawn(q,p,Math.min(p.n,cap-out),first||leapt)){packs.set(i,q);out+=q.kids.length}}
      for(const q of packs.values())mind(q,dt,eye);
    },
    // is this one holding out a hand just now?
    asks:id=>{const k=of(id);return !!k&&k.a.clip==='plead'},
    // spoken to: they stop and look up
    attend(id,x,z,s=4,act=''){const k=of(id);if(!k)return false;k.hold=s;k.face=[x,z];k.do=act||(k.a.clip==='plead'?'plead':'stand');k.going=false;return true},
    glad(id){const k=of(id);if(!k)return;const q=[...packs.values()].find(q=>q.kids.includes(k));for(const o of q.kids)o.hold=0;q.asked=120;q.mode='run';q.left=6;
      for(let i=0;i<16;i++){const a=rand()*TAU,d=ra(7,13),x=k.a.x+Math.sin(a)*d,z=k.a.z+Math.cos(a)*d;if(open(k.a.x,k.a.z,x,z)){for(const o of q.kids){o.next=[x,z];o.lag=o===k?0.5:rand()*0.4;o.going=false;o.do=null}k.hold=0.9;k.do='cheer';k.face=[k.a.x-Math.sin(k.a.yaw),k.a.z-Math.cos(k.a.yaw)];break}}},
    hire(id){const k=of(id);if(!k)return null;const q=[...packs.values()].find(q=>q.kids.includes(k));q.kids.splice(q.kids.indexOf(k),1);list.splice(list.indexOf(k),1);hired.add(id);if(!q.kids.length)drop(q);return k.a},
    release(id){hired.delete(id)},
    reset(){for(const q of [...packs.values()])drop(q)},
    dispose(){for(const q of [...packs.values()])drop(q)},
  };
}
