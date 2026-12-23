// node tools/stillwood_cabin_test.mjs            the plan, the walkable space, the passages and the hunt, over 300 seeds
// node tools/stillwood_cabin_test.mjs --map 7    print one house
import assert from 'node:assert/strict';
import {cabinPlan,createCabinSpace,createCabinState,openLink,stepLinks,pickTrigger,route,roomOpenings,createHunt,stepHunt,huntPose,
  applyHuntPose,validHuntPose,huntHits,BODY,BEAST} from '../src/stillwood-cabin-plan.js';
import {CABIN} from '../src/assets/cabin.js';
import {CABIN_PROPS,TRAPDOOR,HATCH} from '../src/assets/cabin-rooms.js';
import {mulberry32} from '../src/lib/rng.js';
import {createRoomWalker,MOVE} from '../src/movement.js';

function map(seed){
  const plan=cabinPlan(seed),space=createCabinSpace(plan),C=.5;
  const x0=Math.min(...plan.rooms.map(r=>r.x0))-.5,x1=Math.max(...plan.rooms.map(r=>r.x1))+.5,z0=Math.min(...plan.rooms.map(r=>r.z0))-.5;
  const all={open:(1<<plan.links.length)-1},rows=[];
  for(let z=z0;z<.3;z+=C){
    let s='';
    for(let x=x0;x<x1;x+=C/2){
      const r=space.room(x,z),l=space.link(x,z,0);
      let c=r>=0?(space.open(x,z,0,all,0.01)?'.':'#'):l>=0?'='+'':' ';
      if(r>=0){
        const room=plan.rooms[r];
        if(Math.abs(x-(room.x0+room.x1)/2)<C/4&&Math.abs(z-(room.z0+room.z1)/2)<C/2)c=String(r);
      }
      for(const k of plan.links){if(Math.hypot(x-k.trigger.x,z-k.trigger.z)<.26)c=String.fromCharCode(65+k.id)}
      if(Math.hypot(x-plan.exit.trigger.x,z-plan.exit.trigger.z)<.26)c='X';
      s+=c;
    }
    rows.push(s);
  }
  console.log(`seed ${seed}: layout ${plan.layout}${plan.mirror?' mirrored':''} (front door at the bottom; letters are triggers, X the hatch, # furniture)`);
  console.log(rows.join('\n'));
  for(const r of plan.rooms)console.log(`  ${r.id} ${r.kind.padEnd(8)} ${(r.x1-r.x0).toFixed(1)}x${(r.z1-r.z0).toFixed(1)}  props ${r.props.map(p=>p.id).join(',')}  decoys ${r.decoys.map(d=>d.type).join(',')}`);
  for(const l of plan.links)console.log(`  ${String.fromCharCode(65+l.id)} ${l.type.padEnd(9)} ${l.a}->${l.b} ${l.side} len ${l.len}`);
}
if(process.argv[2]==='--map'){map(+process.argv[3]||1);process.exit(0)}

const SEEDS=300,plans=[],spaces=[];
const t0=performance.now();
for(let s=0;s<SEEDS;s++)plans.push(cabinPlan(s));
const genMs=(performance.now()-t0)/SEEDS;
for(const p of plans)spaces.push(createCabinSpace(p));

/* ---- invariants */
const rect=(x,z,w,d)=>[x-w/2,x+w/2,z-d/2,z+d/2];
const overlap=(a,b)=>a[0]<b[1]-1e-3&&a[1]>b[0]+1e-3&&a[2]<b[3]-1e-3&&a[3]>b[2]+1e-3;
const DEPTH={bookcase:[1.5,.3],clock:[1.54,.3],wardrobe:[1.64,.62],painting:[1.45,.18],fireplace:[2,.55],door:[1.55,.2]};
const against=(side,x,z,w,d)=>side==='n'?[x-w/2,x+w/2,z,z+d]:side==='s'?[x-w/2,x+w/2,z-d,z]:side==='w'?[x,x+d,z-w/2,z+w/2]:[x-d,x,z-w/2,z+w/2];
const layouts=new Set(),kinds=new Set(),types=new Set(),pathLengths={},counts={};
for(const [seed,plan] of plans.entries()){
  const why='seed '+seed,n=plan.rooms.length;
  layouts.add(plan.layout+'/'+plan.mirror);counts[n]=(counts[n]||0)+1;
  assert.ok(n===7||n===8,why);
  const p=plan.rooms[0];
  assert.deepEqual([p.kind,p.x0,p.x1,p.z0,p.z1,p.y,p.h],['parlor',-4.18,4.18,-7.28,-0.32,0,3],why);
  assert.equal(plan.rooms[n-1].kind,'cellar');assert.equal(plan.rooms[n-1].y,-3);
  assert.equal(new Set(plan.rooms.map(r=>r.kind)).size,n,why);
  for(const [i,r] of plan.rooms.entries()){
    kinds.add(r.kind);assert.equal(r.id,i);
    const w=r.x1-r.x0,d=r.z1-r.z0;
    if(i)assert.ok(w>=5.99&&w<=8.41&&d>=5.59&&d<=7.41,why+' size '+w+' '+d);
    assert.ok(r.z1<=-.32+1e-6,why+' in front of the front wall');
    for(const q of plan.rooms.slice(i+1))assert.ok(!overlap([r.x0-.14,r.x1+.14,r.z0-.14,r.z1+.14],[q.x0-.14,q.x1+.14,q.z0-.14,q.z1+.14]),why+' rooms touch');
    const degree=plan.links.filter(l=>l.a===i||l.b===i).length;
    if(i===0)assert.equal(degree,1,why);else if(i<n-1)assert.ok(degree>=2,why);else assert.equal(degree,1,why);
    if(i<n-1){
      assert.ok(r.decoys.length>=2,why+' decoys');
      assert.ok(r.decoys.some(k=>plan.links.some(l=>l.type===k.type)),why+' a decoy like a real one '+r.kind);
      assert.ok(r.props.some(q=>!CABIN_PROPS[q.id].wall),why+' nothing to circle in '+r.kind);
    }
    // nothing stands in anything else
    const boxes=r.props.filter(q=>q.h>0).map(q=>{const turn=Math.abs(Math.sin(q.ry))>.5;return rect(q.x,q.z,turn?q.d:q.w,turn?q.w:q.d)});
    for(const k of r.decoys)boxes.push(against(k.side,k.x,k.z,...DEPTH[k.type]));
    for(const l of plan.links){
      if(l.a===i)boxes.push(l.type==='trapdoor'?against(l.side,l.x,l.z,1.2,TRAPDOOR.front):against(l.side,l.x,l.z,...(DEPTH[l.type]||[1.34,.14])));
      if(l.b===i)boxes.push(against(l.far.side,l.far.x,l.far.z,1.2,.3));
    }
    if(plan.exit.room===i)boxes.push(against(plan.exit.side,plan.exit.x,plan.exit.z,HATCH.width+.4,HATCH.front));
    boxes.forEach((a,k)=>{
      assert.ok(a[0]>=r.x0-1e-3&&a[1]<=r.x1+1e-3&&a[2]>=r.z0-1e-3&&a[3]<=r.z1+1e-3,why+' through a wall in '+r.kind);
      for(const b of boxes.slice(k+1))assert.ok(!overlap(a,b),why+' overlap in '+r.kind);
    });
  }
  const last=n-1,short=route(plan.links,0,last);
  pathLengths[short.length]=(pathLengths[short.length]||0)+1;
  assert.ok(short.length===5||short.length===6,why+' path '+short.length);
  assert.ok(plan.links.length>=n,why+' no loop');
  assert.equal(new Set(short.map(i=>plan.links[i].type)).size,short.length,why+' a way used twice on the main path');
  for(const l of plan.links){
    types.add(l.type);
    assert.ok(l.len>=1&&l.len<=3,why+' len '+l.len);assert.equal(l.width,1.2);
    assert.equal(l.low,l.type==='fireplace');assert.equal(l.type==='trapdoor',l.b===last,why);
    if(l.type==='fireplace'&&l.a===0&&l.side==='w')assert.equal(l.z,-5.3);
    const cut=roomOpenings(plan,l.a);assert.ok(cut.length>=1);
  }
  const hearth=plan.links.some(l=>l.type==='fireplace'&&l.a===0&&l.side==='w')||p.decoys.some(d=>d.type==='fireplace'&&d.x===p.x0&&d.z===-5.3);
  assert.ok(hearth,why+' no hearth under the chimney');
  assert.equal(plan.exit.room,last);assert.equal(plan.exit.presses,3);
  assert.notEqual(plan.exit.side,plan.links.find(l=>l.b===last).far.side,why);
}
assert.ok(layouts.size>=8);assert.equal(kinds.size,9);assert.equal(types.size,7);
assert.deepEqual(cabinPlan(41),cabinPlan(41),'deterministic');
assert.notDeepEqual(cabinPlan(41).rooms,cabinPlan(42).rooms);

/* ---- walkable space: a fine flood fill from the front door */
function flood(plan,space,state){
  const C=.15,seen=new Set(),rects=space.rects([...state.open].reduce((m,i)=>m|1<<i,0));
  const has=(i,j)=>rects.some(r=>i*C>=r[0]-1e-6&&i*C<=r[1]+1e-6&&j*C>=r[2]-1e-6&&j*C<=r[3]+1e-6);
  const stack=[[Math.round(CABIN.doorX/C),Math.round(-1/C)]],reached=new Set();
  while(stack.length){
    const [i,j]=stack.pop(),k=i*4096+j;
    if(seen.has(k))continue;seen.add(k);
    if(!has(i,j))continue;
    const r=space.room(i*C,j*C);if(r>=0)reached.add(r);
    stack.push([i+1,j],[i-1,j],[i,j+1],[i,j-1]);
  }
  return reached;
}
for(let s=0;s<SEEDS;s++){
  const plan=plans[s],space=spaces[s],all=new Set(plan.links.map(l=>l.id));
  assert.equal(flood(plan,space,{open:all}).size,plan.rooms.length,'seed '+s+' every room reachable');
  assert.deepEqual([...flood(plan,space,{open:new Set()})],[0],'seed '+s+' shut passages hold');
  // open them one at a time along the short way: never a room further than the next
  const state={open:new Set()};let at=0;
  for(const id of route(plan.links,0,plan.rooms.length-1)){
    state.open.add(id);const l=plan.links[id];at=l.a===at?l.b:l.a;
    const got=flood(plan,space,state);
    const want=new Set([0,...[...state.open].flatMap(i=>[plan.links[i].a,plan.links[i].b])]);
    assert.deepEqual([...got].sort(),[...want].sort(),'seed '+s+' link '+id);
  }
}

/* ---- a way 1.1 m wide (the beast's) between every opening of every room, with every passage shut */
for(const [seed,plan] of plans.entries()){
  const space=spaces[seed],shut=createCabinState(),D={bookcase:.3,clock:.3,wardrobe:.62,painting:.18,fireplace:.55,panel:.14,trapdoor:TRAPDOOR.front};
  const out=(side,x,z,o)=>side==='n'?{x,z:z+o}:side==='s'?{x,z:z-o}:side==='w'?{x:x+o,z}:{x:x-o,z};
  for(const r of plan.rooms){
    const stands=[];
    for(const l of plan.links){
      if(l.a===r.id)stands.push(out(l.side,l.x,l.z,D[l.type]+.65));
      if(l.b===r.id)stands.push(out(l.far.side,l.far.x,l.far.z,.75));
    }
    if(plan.exit.room===r.id)stands.push(out(plan.exit.side,plan.exit.x,plan.exit.z,HATCH.front+.7));
    if(!r.id)stands.push({x:CABIN.doorX,z:-1.2});
    for(const to of stands.slice(1)){
      const way=space.path(stands[0],to,shut,BEAST),end=way?.[way.length-1];
      assert.ok(end&&Math.hypot(end.x-to.x,end.z-to.z)<.3,`seed ${seed}: no 1.1 m way across the ${r.kind}`);
    }
  }
}

/* ---- the bots walk with the game's own movement */
const EYE=1.6,DT=1/30;
function player(plan,space,state,speed=1){
  const W=createRoomWalker({eye:EYE,x:CABIN.doorX,z:-1.2,snap:.25,speedMul:()=>speed,
    collide:b=>space.push(b,state),groundAt:(x,z)=>space.ground(x,z,W.b.y,state),canStand:b=>space.canStand(b),
    ceilingAt:(x,z)=>space.ceiling(x,z,W.b.y)-1.8});
  return W;
}
const feet=b=>({id:'p',x:b.x,y:b.y,z:b.z});
function drive(W,to,{run=false,crouch=false}={}){
  const b=W.b,dx=to.x-b.x,dz=to.z-b.z,d=Math.hypot(dx,dz);
  const speed=(run?MOVE.sprint:MOVE.walk)*W.scale*(b.crouched?MOVE.crouchSpeed:1),push=Math.min(1,d/(speed*DT));
  W.step(DT,{mx:0,my:d>.02?-push:0,sprint:run,crouch},Math.atan2(dx,-dz));
}
const wall=(side,x,z,out)=>side==='n'?{x,z:z+out}:side==='s'?{x,z:z-out}:side==='w'?{x:x+out,z}:{x:x-out,z};
// a place to stand and press from, and a look that picks exactly this
function pressSpot(plan,space,state,l,from){
  const back=from===l.b,t=back?l.back:l.trigger,side=back?l.far.side:l.side,end=back?l.far:l;
  const stands=[];
  if(back){stands.push(wall(side,end.x,end.z,.5));for(let s=.2;s<l.len;s+=.3)stands.push(wall(side,end.x,end.z,-s))}
  else if(l.type==='trapdoor')stands.push(wall(side,end.x,end.z,TRAPDOOR.front+.5),wall(side,end.x,end.z,2));
  else for(const out of [1,1.3,.9,1.6])stands.push(wall(side,end.x,end.z,out));
  for(const p of stands){
    const y=space.ground(p.x,p.z,back&&l.type==='trapdoor'?-1:0,state),eye=[p.x,y+EYE,p.z],dir=[t.x-eye[0],t.y-eye[1],t.z-eye[2]];
    if(!space.open(p.x,p.z,y,state))continue;
    const hit=pickTrigger(plan,state,eye,dir,space.room(p.x,p.z));
    if(hit?.kind==='link'&&hit.id===l.id)return {...p,back};
  }
}
// delay: seconds spent in each room. stop: stand still after entering this many rooms.
function run(seed,{delay=7,stop=Infinity,until=240}={}){
  const plan=plans[seed],space=spaces[seed],state=createCabinState(),W=player(plan,space,state),hunt=createHunt(plan,seed);
  const way=route(plan.links,0,plan.rooms.length-1),out={hits:[],escaped:false,enter:[],closest:99,events:new Set(),open:0};
  let room=0,step=0,since=0,plan2=null,swung=false,presses=0,target=null;
  for(let t=0;t<until;t+=DT){
    const b=W.b,here=space.room(b.x,b.z),link=way[step];
    if(!plan2){
      if(link===undefined){
        const e=plan.exit;plan2=wall(e.side,e.x,e.z,HATCH.front+.1);
      }else{
        const l=plan.links[link],open=state.open.has(link)||state.broken.has(link);
        plan2=pressSpot(plan,space,state,l,room)||(open?wall(room===l.a?l.side:l.far.side,room===l.a?l.x:l.far.x,room===l.a?l.z:l.far.z,1.2):null);
        assert.ok(plan2,`seed ${seed}: nowhere to press link ${link} (${l.type}) from room ${room}`);
      }
      target=null;
    }
    const stopped=step>=stop;
    if(!stopped){
      const l=link===undefined?null:plan.links[link];
      const passing=l&&(state.open.has(link)||state.broken.has(link));
      let goal=plan2,crouch=false;
      if(passing){
        const next=room===l.a?l.b:l.a,end=next===l.b?l.far:l,side=next===l.b?l.far.side:l.side;
        goal=wall(side,end.x,end.z,l.type==='trapdoor'&&next===l.a?TRAPDOOR.front+.8:.9);
        crouch=l.low;
        if(here===next&&Math.hypot(goal.x-b.x,goal.z-b.z)<.3){
          out.enter.push(t);room=next;step++;plan2=null;since=t;target=null;
          continue;
        }
      }
      if(!target||!target.length||passing!==target.passing){
        // the mouth of a passage is lined up with before going through
        let via=[];
        if(passing){
          const inHere=room===l.a?l:l.far,side=room===l.a?l.side:l.far.side,next=room===l.a?l.b:l.a;
          const front=wall(side,inHere.x,inHere.z,l.type==='trapdoor'&&room===l.a?TRAPDOOR.front+.4:.9);
          const inLink=space.link(b.x,b.z,b.y)===link;
          via=inLink||here===next?[goal]:[...(space.path(b,front,state,BODY)||[front]),goal];
        }else via=[...(space.path(b,goal,state,BODY)||[]),goal];
        target=via;target.passing=passing;
      }
      if(target.length>1&&Math.hypot(target[0].x-b.x,target[0].z-b.z)<.12)target.shift();
      drive(W,target[0]||goal,{crouch:crouch&&Math.hypot(b.x-l.x,b.z-l.z)<l.len+2.2});
      if(!passing&&Math.hypot(plan2.x-b.x,plan2.z-b.z)<.15&&t-since>=delay){
        if(l){
          openLink(state,link);
        }else if(++presses>=plan.exit.presses){out.escaped=true;out.time=t;return out}
        else since=t-delay+.5;
      }
    }else drive(W,b);
    for(const id of stepLinks(plan,state,DT,[feet(b)],hunt))if(plan2&&way[step]===id)target=null;
    for(const e of stepHunt(hunt,DT,{players:[feet(b)],space,state})){
      out.events.add(e.k);
      if(e.k==='strike')swung=false;
      if(e.k==='breach')out.breachAt=t;
    }
    if(!swung&&huntHits(hunt,feet(b))){swung=true;out.hits.push(t);if(out.hits.length>=3)return out}
    if(hunt.mode!=='outside'&&hunt.mode!=='breach'&&Math.abs(hunt.y-b.y)<1.5){
      const d=Math.hypot(hunt.x-b.x,hunt.z-b.z);
      if(d<out.closest&&space.sight(hunt,b,state))out.closest=d;
    }
    if(hunt.mode!=='outside'&&hunt.mode!=='breach'&&hunt.mode!=='gone')
      assert.ok(space.room(hunt.x,hunt.z)>=0||space.link(hunt.x,hunt.z,hunt.y)>=0,`seed ${seed}: the beast left the house`);
  }
  return out;
}

const walkers=[];
for(let s=0;s<SEEDS;s++){
  const r=run(s,{delay:7});
  assert.ok(r.escaped,`seed ${s}: the 7 s walker did not get out (${JSON.stringify({...r,events:[...r.events]})})`);
  assert.equal(r.hits.length,0,`seed ${s}: the 7 s walker was struck at ${r.hits}`);
  walkers.push(r);
}
for(const k of ['slam','pound','breach','roar','step','smash','broke'])assert.ok(walkers.some(r=>r.events.has(k)),k);

const still=[[],[],[],[]];
for(let s=0;s<SEEDS;s++)for(const stop of [0,1,2,3]){
  const r=run(s,{delay:6,stop,until:80});
  assert.ok(r.hits.length>=2,`seed ${s} stop ${stop}: standing still should get you struck (${r.hits})`);
  for(let i=1;i<r.hits.length;i++)assert.ok(r.hits[i]-r.hits[i-1]>=4,`seed ${s}: struck twice in ${r.hits[i]-r.hits[i-1]}`);
  // the parlor is entered when the door slams, at 0
  still[stop].push(r.hits[0]-(stop?r.enter[stop-1]:0));
}
const stat=a=>({min:+Math.min(...a).toFixed(1),mean:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1),max:+Math.max(...a).toFixed(1)});
for(const [i,list] of still.entries())assert.ok(stat(list).max<=16,`standing still in room ${i}: ${JSON.stringify(stat(list))}`);

/* ---- random walks, slides and sprints never stick, escape the house or tunnel */
let wedged=0;
for(let s=0;s<SEEDS;s++){
  const plan=plans[s],space=spaces[s],R=mulberry32(s+1),state=createCabinState();
  for(const l of plan.links)if(R()<.75)openLink(state,l.id);
  const W=player(plan,space,state),b=W.b;
  let yaw=R()*6.3,input={},at={x:b.x,z:b.z},still2=0;
  for(let i=0;i<900;i++){
    if(i%20===0){yaw=R()*6.3;input={mx:R()<.3?(R()<.5?-1:1):0,my:-1,sprint:R()<.6,crouch:R()<.3,jump:R()<.05}}
    W.step(.04,input,yaw);
    assert.ok(space.room(b.x,b.z)>=0||space.link(b.x,b.z,b.y)>=0,`walk ${s}: out of the house at ${b.x},${b.z}`);
    const copy={x:b.x,z:b.z,crouched:b.crouched};
    assert.ok(!space.push(copy,state),`walk ${s}: not at rest where push left it`);
    // a step is at most 0.53 m, and being pushed out of a corner can move it that far again: never further
    assert.ok(Math.hypot(b.x-at.x,b.z-at.z)<=1.06,`walk ${s}: jumped ${Math.hypot(b.x-at.x,b.z-at.z)}`);
    at={x:b.x,z:b.z};
  }
  // wherever it ended, some direction still moves
  for(let k=0;k<8;k++){
    const x=b.x,z=b.z;
    for(let i=0;i<8;i++)W.step(.04,{my:-1,crouch:true},k*Math.PI/4);
    if(Math.hypot(b.x-x,b.z-z)>.25){still2=1;break}
  }
  if(!still2)wedged++;
}
assert.equal(wedged,0,'stuck bodies');

/* ---- nobody gets through a shut passage, however they run and jump at it; an open one lets the beast through either way */
for(let s=0;s<SEEDS;s++){
  const plan=plans[s],space=spaces[s],all={open:new Set(plan.links.map(l=>l.id))},shut=createCabinState();
  for(const l of plan.links){
    if(l.type!=='trapdoor'){
      const P=l.type==='wardrobe'?.62:l.type==='fireplace'?.55:.3;
      for(const lean of [-.5,0,.5])for(const jump of [false,true])for(const start of [1.2,1.45,1.7])for(const speed of [1,1.5]){   // 1.5: boots and a potion
        const W=player(plan,space,shut,speed),b=W.b,from=wall(l.side,l.x,l.z,P+start);
        b.x=from.x;b.z=from.z;
        const into=wall(l.side,l.x,l.z,-1),yaw=Math.atan2(into.x-l.x,l.z-into.z)+lean;
        for(let i=0;i<30;i++){
          W.step(.04,{my:-1,sprint:true,jump:jump&&i%8===0,crouch:l.low&&!jump},yaw);
          assert.equal(space.room(b.x,b.z),l.a,`seed ${s}: through the shut ${l.type} ${l.id}`);
        }
      }
    }
    const d={bookcase:.3,clock:.3,wardrobe:.62,painting:.18,fireplace:.55,panel:.14,trapdoor:TRAPDOOR.front}[l.type];
    const a=wall(l.side,l.x,l.z,d+.65),far=wall(l.far.side,l.far.x,l.far.z,.75);
    a.y=plan.rooms[l.a].y;far.y=plan.rooms[l.b].y;
    for(const [from,to] of [[a,far],[far,a]]){
      const way=space.path(from,to,all,BEAST),end=way?.[way.length-1];
      assert.ok(end&&Math.hypot(end.x-to.x,end.z-to.z)<.4,`seed ${s}: the beast cannot get through the open ${l.type} ${l.id}`);
    }
  }
}

/* ---- wherever somebody cowers, it reaches them */
for(let s=0;s<SEEDS;s++){
  const plan=plans[s],space=spaces[s],R=mulberry32(s+99),state=createCabinState(),hunt=createHunt(plan,s);
  const nook={2:[3,-3.39,-23.88],4:[7,-12.79,-32.05],5:[5,-6.39,-32.55]}[s];
  const room=plan.rooms[nook?nook[0]:R()*plan.rooms.length|0];
  for(const l of plan.links)state.broken.add(l.id);
  let p=nook?{id:'p',x:nook[1],y:room.y,z:nook[2]}:null;
  while(!p){
    // shoved into a wall or a piece of furniture, as close as a body gets
    const q={x:room.x0+R()*(room.x1-room.x0),z:room.z0+R()*(room.z1-room.z0),crouched:false};
    space.push(q,state);
    if(space.room(q.x,q.z)===room.id)p={id:'p',x:q.x,y:space.ground(q.x,q.z,room.y,state),z:q.z};
  }
  let hit=false;
  for(let t=0;t<60&&!hit;t+=DT){stepHunt(hunt,DT,{players:[p],space,state});hit=huntHits(hunt,p)}
  assert.ok(hit,`seed ${s}: never reached ${JSON.stringify(p)} in the ${room.kind} (beast ${hunt.mode} at ${hunt.x.toFixed(2)},${hunt.y.toFixed(2)},${hunt.z.toFixed(2)})`);
}

/* ---- two players: it goes for whoever is near, and leaves when they are all out */
for(let s=0;s<SEEDS;s++){
  const plan=plans[s],space=spaces[s],state=createCabinState(),hunt=createHunt(plan,s);
  const near={id:'a',x:0,y:0,z:-4.5},e=plan.exit,cellar=plan.rooms.length-1;
  space.push(near,state);   // out of whatever stands there
  const c=wall(e.side,e.x,e.z,HATCH.front+.5),away={id:'b',x:c.x,y:-3,z:c.z},struck={a:0,b:0};
  let was=false;
  for(let t=0;t<60;t+=DT){
    stepHunt(hunt,DT,{players:[away,near],space,state});
    const now=hunt.mode==='strike';
    for(const p of [near,away])if(huntHits(hunt,p)&&!was){struck[p.id]++;was=true}
    if(!now)was=false;
  }
  assert.ok(struck.a>=2&&!struck.b,`seed ${s}: ${JSON.stringify(struck)} with one in the parlor and one in room ${cellar}`);
  // the near one gets away: it comes for the other
  let got=false;
  for(let t=0;t<90&&!got;t+=DT){stepHunt(hunt,DT,{players:[away],space,state});got=huntHits(hunt,away)}
  assert.ok(got,`seed ${s}: never turned to the second player`);
  for(let t=0;t<6;t+=DT)stepHunt(hunt,DT,{players:[],space,state});
  assert.equal(hunt.mode,'gone');
}

/* ---- the stair, down and back up; the hearth, only on hands and knees */
for(const [seed,plan] of plans.entries()){
  const space=spaces[seed],state=createCabinState(),stair=plan.links.find(k=>k.type==='trapdoor'),W=player(plan,space,state),b=W.b;
  openLink(state,stair.id);
  const top=wall(stair.side,stair.x,stair.z,TRAPDOOR.front+.4),bottom=wall(stair.far.side,stair.far.x,stair.far.z,1);
  b.x=top.x;b.z=top.z;b.y=0;
  for(let i=0;i<150;i++)drive(W,bottom);
  assert.equal(space.room(b.x,b.z),stair.b,`seed ${seed}: down the stair`);assert.ok(Math.abs(b.y+3)<.05,`seed ${seed}: at the bottom ${b.y}`);
  for(let i=0;i<150;i++)drive(W,top);
  assert.equal(space.room(b.x,b.z),stair.a,`seed ${seed}: up the stair`);assert.ok(Math.abs(b.y)<.05&&Math.hypot(b.x-top.x,b.z-top.z)<.1,`seed ${seed}: at the top ${b.y}`);
  for(const l of plan.links.filter(k=>k.low)){
    openLink(state,l.id);
    const from=wall(l.side,l.x,l.z,1.3),to=wall(l.far.side,l.far.x,l.far.z,1);
    for(const crouch of [false,true]){
      b.x=from.x;b.z=from.z;b.y=0;b.crouched=false;
      for(let i=0;i<200;i++)drive(W,to,{crouch});
      assert.equal(space.room(b.x,b.z),crouch?l.b:l.a,`seed ${seed}: hearth ${crouch?'crouched':'standing'}`);
    }
  }
}

/* ---- low hearth, hole in the floor, triggers, shutting */
{
  const s=plans.findIndex(p=>p.links.some(l=>l.low)),plan=plans[s],space=spaces[s],l=plan.links.find(k=>k.low),state=createCabinState();
  openLink(state,l.id);
  const mid=wall(l.side,l.x,l.z,-l.len/2);
  assert.equal(space.canStand(mid),false);
  const up={...mid,crouched:false};assert.ok(space.push(up,state),'standing does not fit');
  const down={...mid,crouched:true};assert.ok(!space.push(down,state));
  const stair=plan.links.find(k=>k.type==='trapdoor'),over=wall(stair.side,stair.x,stair.z,1.2);
  assert.equal(space.ground(over.x,over.z,0,createCabinState()),0,'shut hatch is floor');
  openLink(state,stair.id);
  assert.ok(space.ground(over.x,over.z,0,state)<-.5,'open hatch is a stair');
  assert.equal(space.ground(stair.far.x,stair.far.z,-3,state),-3);
  for(let i=0;i<50;i++)stepLinks(plan,state,.1,[{x:stair.x,y:0,z:stair.z}]);
  assert.ok(state.open.has(stair.id)&&!state.open.has(l.id),'only the deserted one shut');
  for(let i=0;i<30;i++)stepLinks(plan,state,.1,[]);
  assert.equal(state.open.size,0);
  const k=plan.rooms[0].decoys[0],from=wall(k.side,k.x,k.z,1.2),eye=[from.x,EYE,from.z];
  const dir=[k.x-from.x,-.3,k.z-from.z];
  assert.equal(pickTrigger(plan,state,eye,dir,0)?.kind,'decoy');
  assert.equal(pickTrigger(plan,state,eye,[-dir[0],0,-dir[2]],0)?.id===0,false);
}

/* ---- every passage can be worked from either side, and never shuts on somebody (or something) in it */
for(const [seed,plan] of plans.entries()){
  const space=spaces[seed],shut=createCabinState();
  for(const l of plan.links){
    for(const from of [l.a,l.b])assert.ok(pressSpot(plan,space,shut,l,from),`seed ${seed}: ${l.type} ${l.id} cannot be pressed from room ${from}`);
    const stair=l.type==='trapdoor',state=createCabinState();openLink(state,l.id);
    for(let s=stair?-TRAPDOOR.front+.1:-.2;s<l.len+.2;s+=.2){
      const p=wall(l.side,l.x,l.z,-s),y=space.ground(p.x,p.z,stair?-1:0,state);
      for(let i=0;i<5;i++)stepLinks(plan,state,1,[{...p,y}]);
      assert.ok(state.open.has(l.id),`seed ${seed}: ${l.type} shut on a player at ${s.toFixed(1)}`);
      for(let i=0;i<5;i++)stepLinks(plan,state,1,[],{mode:'hunt',...p,y});
      assert.ok(state.open.has(l.id),`seed ${seed}: ${l.type} shut on the beast at ${s.toFixed(1)}`);
    }
    for(let i=0;i<5;i++)stepLinks(plan,state,1,[]);
    assert.ok(!state.open.has(l.id),'deserted, it shuts');
  }
}
{
  const hunt=createHunt(plans[0],0);applyHuntPose(hunt,[3,0,0,-4,0,0,1,-1]);
  stepHunt(hunt,1/30,{players:[{id:'p',x:0,y:0,z:-4}],space:spaces[0],state:createCabinState()});
  assert.equal(hunt.mode,'hunt','a smash with nothing to smash');
}

/* ---- the pose sent over the network */
{
  const plan=plans[3],space=spaces[3],state=createCabinState(),hunt=createHunt(plan,3),copy=createHunt(plan,3);
  for(let i=0;i<600;i++)stepHunt(hunt,1/30,{players:[{id:'p',x:0,y:0,z:-4}],space,state});
  const packet=huntPose(hunt);
  assert.ok(validHuntPose(packet));assert.ok(packet.every(Number.isFinite));
  applyHuntPose(copy,JSON.parse(JSON.stringify(packet)));
  assert.deepEqual(huntPose(copy),packet);
  for(const bad of [null,[],packet.slice(1),[9,...packet.slice(1)],[packet[0],NaN,...packet.slice(2)]])assert.ok(!validHuntPose(bad));
}

/* ---- how long may somebody take over each room before it gets to them? */
const sweep={};
for(const delay of [3,5,7,9,10,11,12,13]){
  let hurt=0,of=0;
  for(let s=0;s<SEEDS;s+=3){of++;if(run(s,{delay}).hits.length)hurt++}
  sweep[delay]=Math.round(100*hurt/of);
}
for(const d of [3,5,7,9])assert.equal(sweep[d],0,`struck at ${d} s a room`);
assert.ok(sweep[10]<=20&&sweep[11]>=50&&sweep[13]>=85,'the pace has moved: '+JSON.stringify(sweep));

assert.ok(genMs<5,'plan takes '+genMs);
console.log(`plan ${genMs.toFixed(2)} ms; rooms ${JSON.stringify(counts)}; shortest way ${JSON.stringify(pathLengths)}`);
console.log(`7 s walker: ${walkers.length} houses, all out unhurt in ${JSON.stringify(stat(walkers.map(r=>r.time)))} s; closest sight of it ${JSON.stringify(stat(walkers.map(r=>Math.min(99,r.closest))))} m`);
console.log(`stand still, first blow after entering room #0..3: ${still.map(a=>JSON.stringify(stat(a))).join(' ')}`);
console.log(`struck (% of houses) by seconds per room: ${JSON.stringify(sweep)}`);
console.log('stillwood cabin test ok');
