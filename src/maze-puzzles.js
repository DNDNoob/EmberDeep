// One ring seal per stone-maze floor. The kind is drawn from this floor's own dice,
// so every player gets the same puzzle and the rest of the maze never moves.
// Every seal says plainly what it wants (goal), lights each ring the moment its rule is met,
// and keeps a lit ring lit for a few seconds, so one delver can solve it alone.
// Once both rings are lit together the seal opens for the rest of the floor.
// Alone it is an optional puzzle with a gem reward; with a friend on the floor, the way down wants it open.
import {mulberry32,hashStr} from './lib/rng.js';

const KINDS=['split','lantern','bells','gaze','still','away','rope','tally','twins','chord'];
const SIMPLE=['split','lantern','bells','gaze','still','away','rope'];
const FOUR=new Set(['tally','twins','chord']);
const PICK=0.5;   // seconds you stand on a plate before it counts
// notice: a short flavor line. goal: exactly what to do, shown with the notice and as the prompt near the rings.
// hint: said after a ring goes dark or a wrong plate, once or twice. ok/bad: per-ring feedback.
const LINES={
  split:{
    notice:'Two pale rings in the dust: a ring seal.',
    goal:'Light both rings: stand on each one.',
    hint:'A ring stays lit for a few seconds after you leave it. Get to the other one in time.',
  },
  lantern:{
    notice:'A warm ring and a cold ring: a ring seal.',
    goal:'Light both rings. The warm ring only lights for a lantern over a third full.',
    hint:'The warm ring wants more flame. Top up your lantern, then stand on it again.',
    bad:'Your lantern is too low to light the warm ring.',
  },
  bells:{
    notice:'Two rings that ring like bells: a race seal.',
    goal:'Step on one ring to start its bell, then reach the other ring before the bell stops.',
    hint:'Sprint from one ring to the other. Either ring can go first.',
  },
  gaze:{
    notice:'Two rings with arrows: a ring seal.',
    goal:'Light both rings: stand on each one facing the way its arrow points.',
    hint:'Each arrow points at the other ring. Stand on the ring and look along the arrow.',
    bad:'Face the way the arrow points.',
  },
  still:{
    notice:'Two heavy rings in the stone: a ring seal.',
    goal:'Light both rings: stand perfectly still on each one for two seconds.',
    hint:'Do not move at all while you stand on a ring, not even a step.',
  },
  away:{
    notice:'Two rings with arrows: a ring seal.',
    goal:'Light both rings: stand on each one facing the way its arrow points.',
    hint:'These arrows point away from each other. Stand on the ring and look along the arrow.',
    bad:'Face the way the arrow points.',
  },
  rope:{
    notice:'A coil of rope and a bare post: a rope seal.',
    goal:'Pick up the rope at the coil and carry it to the post.',
    hint:'Step on the coil to pick up the rope end, then walk it all the way to the post.',
  },
  tally:{
    notice:'Four numbered plates and a floating count: a sum seal.',
    goal:'Light the two plates whose dots add up to the floating count.',
    hint:'Count the dots on each plate. Only one pair adds up to the floating lights.',
    bad:'Those two do not add up. The plates go dark.',
  },
  twins:{
    notice:'Four numbered plates: a pair seal.',
    goal:'Light the two plates that show the same number of dots.',
    hint:'Count the dots on each plate. Exactly two of them match.',
    bad:'That plate is not one of the matching pair. The plates go dark.',
  },
  chord:{
    notice:'Four colored rings and a hum in the stone: a tune seal.',
    goal:'The stone hums two notes. Each ring plays a note when you step on it. Light the two rings that play the hum.',
    hint:'Stand still and listen to the hum, then step on the rings one at a time and compare.',
    bad:'That note is not in the hum. The rings go dark.',
  },
};

function walk(g,W,H,sx,sy){
  const d=new Int16Array(W*H).fill(-1),q=new Int32Array(W*H);
  let h=0,t=0;
  const s=sy*W+sx;
  if(s<0||s>=W*H||g[s]!==0)return d;
  d[s]=0;q[t++]=s;
  while(h<t){
    const c=q[h++],cx=c%W,cy=(c/W)|0,nd=d[c]+1;
    const nbs=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
    for(let k=0;k<4;k++){
      const nx=nbs[k][0],ny=nbs[k][1];
      if(nx<0||ny<0||nx>=W||ny>=H)continue;
      const n=ny*W+nx;
      if(g[n]===0&&d[n]<0){d[n]=nd;q[t++]=n}
    }
  }
  return d;
}

function chordNotes(rng){
  const ri=n=>(rng()*n)|0;
  const pairs=[[0,2],[0,3],[2,3],[1,2],[1,3]];
  const pair=pairs[ri(pairs.length)];
  const v=[0,1,2,3];
  for(let i=3;i>0;i--){const j=ri(i+1),t=v[i];v[i]=v[j];v[j]=t}
  return {v,ia:v.indexOf(pair[0]),ib:v.indexOf(pair[1]),notes:pair};
}

export const CHORD_NOTES=Object.freeze([
  {hex:'#e7a04a',color:0xe7a04a,freq:392},
  {hex:'#3aa89a',color:0x3aa89a,freq:415},
  {hex:'#8d6cc8',color:0x8d6cc8,freq:494},
  {hex:'#d46a8a',color:0xd46a8a,freq:587},
]);

function twinNumbers(rng){
  const ri=n=>(rng()*n)|0;
  const twin=1+ri(4);
  const pool=[1,2,3,4].filter(n=>n!==twin);
  const o1=pool[ri(pool.length)];
  const rest=pool.filter(n=>n!==o1);
  const v=[twin,twin,o1,rest[ri(rest.length)]];
  for(let i=3;i>0;i--){const j=ri(i+1),t=v[i];v[i]=v[j];v[j]=t}
  return {v,ia:v.indexOf(twin),ib:v.lastIndexOf(twin)};
}

// four plates of 1 to 4 dots and a target that exactly one pair adds up to
function tallyNumbers(rng){
  const ri=n=>(rng()*n)|0;
  for(let attempt=0;attempt<60;attempt++){
    const v=[1+ri(4),1+ri(4),1+ri(4),1+ri(4)];
    const pairs=[];
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)pairs.push([i,j,v[i]+v[j]]);
    const counts=new Map();
    for(const p of pairs)counts.set(p[2],(counts.get(p[2])||0)+1);
    const unique=[...counts.keys()].filter(t=>counts.get(t)===1);
    if(!unique.length)continue;
    const target=unique[ri(unique.length)];
    const ans=pairs.find(p=>p[2]===target);
    return {v,target,ia:ans[0],ib:ans[1]};
  }
  return null;
}

function tallyCluster(open,W){
  const man=(a,b)=>Math.abs(a%W-b%W)+Math.abs((a/W|0)-(b/W|0));
  for(let n=0;n<Math.min(24,open.length);n++){
    const anchor=open[n],pick=[anchor];
    for(const c of open){
      if(c===anchor)continue;
      if(pick.every(p=>{const d=man(c,p);return d>=2&&d<=6}))pick.push(c);
      if(pick.length===4)return pick;
    }
  }
  return null;
}

export function planMazeLatch(floor,seed,depth){
  if(!floor||floor.kind!=='maze'||floor.boss)return null;
  const {g,W,H,start,exit}=floor;
  if(!g||!W||!H||!start||!exit)return null;
  const rng=mulberry32(hashStr(String(seed)+'#latch'+depth));
  const ri=n=>(rng()*n)|0;
  const blocked=new Uint8Array(W*H);
  if(floor.safeMask)for(let i=0;i<blocked.length;i++)if(floor.safeMask[i])blocked[i]=1;
  for(const tr of floor.traps||[])if(tr)blocked[tr.ty*W+tr.tx]=1;
  for(const it of floor.items||[])if(it&&it.tx!=null)blocked[it.ty*W+it.tx]=1;
  if(floor.door)blocked[floor.door.ty*W+floor.door.tx]=1;
  blocked[start.ty*W+start.tx]=1;
  blocked[exit.ty*W+exit.tx]=1;
  const open=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x;
    if(g[i]===0&&!blocked[i])open.push(i);
  }
  if(open.length<2)return null;
  for(let i=open.length-1;i>0;i--){const j=ri(i+1),t=open[i];open[i]=open[j];open[j]=t}
  let best=null;
  const tries=Math.min(10,open.length);
  for(let n=0;n<tries;n++){
    const a=open[n],ax=a%W,ay=(a/W)|0,dist=walk(g,W,H,ax,ay);
    let pick=-1,score=-1,gap=0;
    for(const c of open){
      if(c===a)continue;
      const dd=dist[c];
      if(dd<6)continue;
      const s=dd<=24?1000-Math.abs(dd-14):dd;
      if(s>score){score=s;pick=c;gap=dd}
    }
    if(pick>=0&&(!best||score>best.score))best={a,b:pick,score,gap};
  }
  if(!best)return null;
  let kind=KINDS[ri(KINDS.length)];
  const base={
    a:[best.a%W,(best.a/W)|0],
    b:[best.b%W,(best.b/W)|0],
    gap:best.gap,
    open:false,lit:[null,null],
  };
  if(FOUR.has(kind)){
    const cells=tallyCluster(open,W);
    const nums=cells&&(kind==='tally'?tallyNumbers(rng):kind==='twins'?twinNumbers(rng):chordNotes(rng));
    if(!cells||!nums)kind=SIMPLE[ri(SIMPLE.length)];
    else{
      const plates=cells.map((c,i)=>[c%W,(c/W)|0,nums.v[i],0]);
      const mx=plates.reduce((s,p)=>s+p[0],0)/4,mz=plates.reduce((s,p)=>s+p[1],0)/4;
      const L={...base,kind,plates,ia:nums.ia,ib:nums.ib,sum:nums.target||0,notes:nums.notes||null,mark:[mx,mz],
        a:[plates[nums.ia][0],plates[nums.ia][1]],
        b:[plates[nums.ib][0],plates[nums.ib][1]]};
      L.window=latchWindow(L);
      return L;
    }
  }
  const L={...base,kind};
  L.window=latchWindow(L);
  return L;
}

// How long a lit ring stays lit: enough to walk the hall between the rings, with room to turn around.
// The race seal is tighter: a sprint with a little slack.
export function latchWindow(L){
  if(FOUR.has(L.kind))return 10;
  const g=Math.max(4,L.gap||8);
  if(L.kind==='bells')return Math.round((2+g/4.3*1.35)*10)/10;
  return Math.round((6+g/2.7*1.5)*10)/10;
}

const on=(b,plate)=>Math.abs(b.x-(plate[0]+0.5))<0.46&&Math.abs(b.z-(plate[1]+0.5))<0.46;

// the arrow painted on a ring: toward the other ring (gaze) or away from it (away)
export function arrowAngle(L,which){
  const from=which?L.b:L.a,to=which?L.a:L.b;
  const ang=Math.atan2(to[1]-from[1],to[0]-from[0]);
  return L.kind==='away'?ang+Math.PI:ang;
}
function alongArrow(body,ang){
  if(typeof body.yaw!=='number')return false;
  return Math.cos(body.yaw)*Math.cos(ang)+Math.sin(body.yaw)*Math.sin(ang)>0.6;
}

// The plates a seal shows: [a,b] for a two-ring seal, all four for a plate seal.
export function latchPlates(L){return L.plates?L.plates:[L.a,L.b]}
// Which ring a plate index is: 0 (a), 1 (b) or -1 (a wrong plate).
function ringOf(L,i){
  if(!L.plates)return i;
  return i===L.ia?0:i===L.ib?1:-1;
}

// Does this body meet this ring's rule right now? 'wait' while a still ring is still counting.
function ringRule(L,which,body,time){
  if(L.kind==='lantern'&&which===0)return (body.fuel??0)>35?'ok':'bad';
  if(L.kind==='gaze'||L.kind==='away')return alongArrow(body,arrowAngle(L,which))?'ok':'bad';
  if(L.kind==='still'){
    const q=L.quiet&&L.quiet[body.id];
    return q&&time-q.t>=2?'ok':'wait';
  }
  return 'ok';
}

// One step of the seal. Returns a list of events for the game to voice:
// {e:'lit',which,left}, {e:'bad',which}, {e:'wrong'}, {e:'dark'}, {e:'open'}, {e:'carry'}.
export function latchTick(latch,bodies,time){
  const ev=[];
  if(!latch)return ev;
  latch.t=time;
  if(latch.open)return ev;
  if(!latch.lit)latch.lit=[null,null];
  if(latch.kind==='still'){
    const q=latch.quiet||(latch.quiet={}),live=new Set();
    for(const body of bodies){
      if(!latchPlates(latch).some(p=>on(body,p)))continue;
      live.add(body.id);
      const p=q[body.id];
      if(!p||Math.hypot(body.x-p.x,body.z-p.z)>0.07)q[body.id]={x:body.x,z:body.z,t:time};
    }
    for(const id of Object.keys(q))if(!live.has(id))delete q[id];
  }
  if(latch.kind==='rope'){
    const R=latch.rope||(latch.rope={carrier:null});
    let carrier=R.carrier&&bodies.find(b=>b.id===R.carrier);
    if(R.carrier&&!carrier){R.carrier=null;latch.end=null;ev.push({e:'dark'})}
    if(!carrier){
      carrier=bodies.find(b=>on(b,latch.a));
      if(carrier){R.carrier=carrier.id;ev.push({e:'carry'})}
    }
    if(carrier){
      latch.end={x:carrier.x,z:carrier.z};
      if(on(carrier,latch.b)){latch.open=true;latch.end={x:latch.b[0]+0.5,z:latch.b[1]+0.5};ev.push({e:'open'})}
    }
    return ev;
  }
  const plates=latchPlates(latch);
  const feet=latch.feet||(latch.feet=new Map()),now=new Map();
  for(let i=0;i<plates.length;i++){
    const here=bodies.filter(b=>on(b,plates[i]));
    if(!here.length)continue;
    const since=feet.has(i)?feet.get(i):time;
    now.set(i,since);
    // a plate seal only counts a plate you stop on for a moment, so walking across one on the way is free
    if(latch.plates&&time-since<PICK)continue;
    const picked=latch.plates&&latch.picked&&latch.picked.has(i);
    const which=ringOf(latch,i);
    if(which<0){
      // a wrong plate puts every plate out, once per stop on it
      if(!picked){
        const was=latch.lit[0]!=null||latch.lit[1]!=null;
        latch.lit=[null,null];latch.misses=(latch.misses|0)+1;
        ev.push({e:'wrong',was});
      }
      continue;
    }
    const verdicts=here.map(b=>ringRule(latch,which,b,time));
    if(verdicts.includes('ok')){
      const fresh=latch.lit[which]==null||latch.lit[which]<time;
      latch.lit[which]=time+latch.window;
      if(fresh)ev.push({e:'lit',which,left:latch.window});
    }else if(verdicts.includes('bad')&&!feet.has(i)){
      ev.push({e:'bad',which});
    }
  }
  if(latch.plates){
    const picked=latch.picked||(latch.picked=new Set());
    for(const i of [...picked])if(!now.has(i))picked.delete(i);
    for(const [i,since] of now)if(time-since>=PICK)picked.add(i);
  }
  latch.feet=now;
  for(let w=0;w<2;w++)if(latch.lit[w]!=null&&latch.lit[w]<time){
    latch.lit[w]=null;
    if(latch.lit[1-w]==null)ev.push({e:'dark'});
  }
  if(latch.lit[0]!=null&&latch.lit[1]!=null){latch.open=true;ev.push({e:'open'})}
  return ev;
}

// The seal is open (solved). It stays open for the rest of the floor.
export function latchHeld(latch){
  return !latch||!!latch.open;
}

// With two or more delvers on the floor the way down wants the seal open. Alone it is optional.
export function latchNeeded(latch,bodies){
  return !!(latch&&!latch.open&&bodies.length>=2);
}

export function latchTouch(latch,body){
  if(!latch||!body)return false;
  return latchPlates(latch).some(p=>on(body,p));
}

// 0..1 of a ring's lit time left, for the glow; 1 when open
export function ringGlow(latch,which){
  if(!latch)return 0;
  if(latch.open)return 1;
  const until=latch.lit&&latch.lit[which];
  if(until==null)return 0;
  return Math.max(0,Math.min(1,(until-(latch.t??0))/latch.window));
}

export function latchLine(latch,slot){
  const pack=LINES[latch?.kind]||LINES.split;
  return pack[slot]||pack.goal;
}

// Gems for opening a seal: a little more the deeper you are.
export function latchReward(depth){return 3+Math.floor((depth|0)/2)}
