// One two-player latch per stone-maze floor. The kind is drawn from this floor's
// own dice, so both players get the same puzzle and the rest of the maze never moves.
// A lone delver is never blocked. With a friend on the floor, the way down also wants the latch.
import {mulberry32,hashStr} from './lib/rng.js';

const KINDS=['split','lantern','bells','gaze','still','trade','away','rope','tally','twins','chord'];
const SIMPLE=['split','lantern','bells','gaze','still','trade','away','rope'];
const LINES={
  split:{
    notice:'Two pale rings in the dust. The floor is counting.',
    step:'One weight. The stone does not answer.',
    seal:'The seal is listening for more than one step.',
  },
  lantern:{
    notice:'A warm ring, and a colder one.',
    step:'The chord is short a voice.',
    seal:'The shards are in hand. The dark still wants another flame.',
  },
  bells:{
    notice:'The rings hum, a little off your footsteps.',
    step:'You arrived. Something else has not.',
    seal:'The way down remembers who came late.',
  },
  gaze:{
    notice:'Two rings, and a mark like a glance.',
    step:'It is looking past you.',
    seal:'The seal will not meet your eyes.',
  },
  still:{
    notice:'These rings sit heavier than the rest of the floor.',
    step:'The dust has not settled.',
    seal:'The way down is waiting for the floor to forget your steps.',
  },
  trade:{
    notice:'Each ring is wearing the other color.',
    step:'This ring already knows that foot.',
    seal:'The seal wants the rings worn differently.',
  },
  tally:{
    notice:'Four rings, and a little count hanging in the air.',
    step:'One ring answers. The count is not finished.',
    seal:'The scratches and the grooves are still arguing.',
  },
  away:{
    notice:'The marks on the rings face outward.',
    step:'You are still turned inward.',
    seal:'The seal is looking the other way.',
  },
  twins:{
    notice:'Four rings. Two of them are the same.',
    step:'This one does not have a partner.',
    seal:'The seal is waiting on the pair.',
  },
  rope:{
    notice:'A coil of rope, and a bare hitch.',
    step:'The rope is still in the coil.',
    seal:'The seal is waiting on the rope.',
  },
  chord:{
    notice:'Four colors, and a small tune in the stone.',
    step:'The stone answers with one voice.',
    seal:'The two voices are not the ones in the stone.',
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

function tallyNumbers(rng){
  const ri=n=>(rng()*n)|0;
  for(let attempt=0;attempt<40;attempt++){
    const v=[1+ri(4),1+ri(4),1+ri(4),1+ri(4)];
    const liar=ri(4);
    const shown=v.map((n,i)=>i===liar?n+1:n);
    const pairs=[];
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)pairs.push([i,j,v[i]+v[j]]);
    const counts=new Map();
    for(const p of pairs)counts.set(p[2],(counts.get(p[2])||0)+1);
    const unique=[...counts.keys()].filter(s=>counts.get(s)===1);
    if(!unique.length)continue;
    const target=unique[ri(unique.length)];
    const ans=pairs.find(p=>p[2]===target);
    const shownHit=[];
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(shown[i]+shown[j]===target)shownHit.push(i+','+j);
    if(shownHit.length===1&&shownHit[0]===ans[0]+','+ans[1])continue;
    return {v,liar,target,ia:ans[0],ib:ans[1]};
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
    aAt:null,bAt:null,aOn:false,bOn:false,
  };
  if(kind==='tally'||kind==='twins'||kind==='chord'){
    const cells=tallyCluster(open,W);
    const nums=cells&&(kind==='tally'?tallyNumbers(rng):kind==='twins'?twinNumbers(rng):chordNotes(rng));
    if(!cells||!nums)kind=SIMPLE[ri(SIMPLE.length)];
    else{
      const plates=cells.map((c,i)=>[c%W,(c/W)|0,nums.v[i],kind==='tally'&&i===nums.liar?1:0]);
      const mx=plates.reduce((s,p)=>s+p[0],0)/4,mz=plates.reduce((s,p)=>s+p[1],0)/4;
      return {...base,kind,plates,sum:nums.target||0,notes:nums.notes||null,mark:[mx,mz],
        a:[plates[nums.ia][0],plates[nums.ia][1]],
        b:[plates[nums.ib][0],plates[nums.ib][1]]};
    }
  }
  return {...base,kind};
}

const on=(b,plate)=>Math.abs(b.x-(plate[0]+0.5))<0.46&&Math.abs(b.z-(plate[1]+0.5))<0.46;

function facing(body,plate){
  if(typeof body.yaw!=='number')return false;
  const dx=(plate[0]+0.5)-body.x,dz=(plate[1]+0.5)-body.z,len=Math.hypot(dx,dz);
  if(len<0.05)return false;
  return (Math.cos(body.yaw)*dx+Math.sin(body.yaw)*dz)/len>0.5;
}
function facingAway(body,plate){
  if(typeof body.yaw!=='number')return false;
  const dx=(plate[0]+0.5)-body.x,dz=(plate[1]+0.5)-body.z,len=Math.hypot(dx,dz);
  if(len<0.2)return false;
  return (Math.cos(body.yaw)*dx+Math.sin(body.yaw)*dz)/len<-0.45;
}

export function latchTick(latch,bodies,time){
  if(!latch)return;
  latch.t=time;
  const a=bodies.some(b=>on(b,latch.a));
  const b=bodies.some(b=>on(b,latch.b));
  if(a&&!latch.aOn)latch.aAt=time;
  if(!a)latch.aAt=null;
  if(b&&!latch.bOn)latch.bAt=time;
  if(!b)latch.bAt=null;
  latch.aOn=a;latch.bOn=b;
  if(latch.kind==='still'){
    const q=latch.quiet||(latch.quiet={}),live=new Set();
    for(const body of bodies){
      if(!on(body,latch.a)&&!on(body,latch.b))continue;
      live.add(body.id);
      const p=q[body.id];
      if(!p||Math.hypot(body.x-p.x,body.z-p.z)>0.07)q[body.id]={x:body.x,z:body.z,t:time};
    }
    for(const id of Object.keys(q))if(!live.has(id))delete q[id];
  }
  if(latch.kind==='trade'){
    const seen=latch.seen||(latch.seen={});
    for(const body of bodies){
      const s=seen[body.id]||(seen[body.id]={a:false,b:false});
      if(on(body,latch.a))s.a=true;
      if(on(body,latch.b))s.b=true;
    }
  }
  if(latch.kind==='rope'){
    const R=latch.rope||(latch.rope={holder:null,walker:null,reach:0,tied:false});
    const ax=latch.a[0]+0.5,az=latch.a[1]+0.5,bx=latch.b[0]+0.5,bz=latch.b[1]+0.5;
    const span=Math.max(0.5,Math.hypot(bx-ax,bz-az));
    const holders=bodies.filter(b=>on(b,latch.a));
    const holder=holders.find(b=>b.id===R.holder)||holders[0];
    if(!holder){R.holder=null;R.walker=null;R.reach=0;R.tied=false}
    else{
      R.holder=holder.id;
      if(R.tied){
        if(!bodies.some(b=>b.id!==holder.id&&on(b,latch.b))){R.tied=false;R.reach=0;R.walker=null}
        else R.reach=1;
      }else{
        let walker=R.walker&&bodies.find(b=>b.id===R.walker&&b.id!==holder.id);
        if(!walker){
          walker=bodies.find(b=>b.id!==holder.id&&Math.hypot(b.x-ax,b.z-az)<1.25);
          R.walker=walker?walker.id:null;
          R.reach=0;
        }
        if(walker){
          R.reach=Math.min(1,Math.hypot(walker.x-ax,walker.z-az)/span);
          if(on(walker,latch.b)){R.tied=true;R.reach=1}
        }
      }
    }
    latch.reach=R.reach;latch.tied=R.tied;
  }
}

export function latchHeld(latch,bodies){
  if(!latch)return true;
  const A=bodies.filter(b=>on(b,latch.a));
  const B=bodies.filter(b=>on(b,latch.b));
  const pair=A.some(p=>B.some(q=>q.id!==p.id));
  if(!pair)return false;
  if(latch.kind==='lantern')return A.some(p=>(p.fuel??0)>35&&B.some(q=>q.id!==p.id));
  if(latch.kind==='bells')return latch.aAt!=null&&latch.bAt!=null&&Math.abs(latch.aAt-latch.bAt)<=2.4;
  if(latch.kind==='gaze')return A.some(p=>facing(p,latch.b)&&B.some(q=>q.id!==p.id&&facing(q,latch.a)));
  if(latch.kind==='away')return A.some(p=>facingAway(p,latch.b)&&B.some(q=>q.id!==p.id&&facingAway(q,latch.a)));
  if(latch.kind==='still'){
    const q=latch.quiet||{},now=latch.t??0;
    return A.some(p=>q[p.id]&&now-q[p.id].t>=1.6&&B.some(b=>b.id!==p.id&&q[b.id]&&now-q[b.id].t>=1.6));
  }
  if(latch.kind==='trade'){
    const seen=latch.seen||{};
    return A.some(p=>seen[p.id]?.b&&B.some(q=>q.id!==p.id&&seen[q.id]?.a));
  }
  if(latch.kind==='rope')return !!latch.tied;
  return true;
}

export function latchNeeded(latch,bodies){
  return !!(latch&&bodies.length>=2);
}

export function latchTouch(latch,body){
  if(!latch||!body)return false;
  if(latch.plates)return latch.plates.some(p=>on(body,p));
  return on(body,latch.a)||on(body,latch.b);
}

export function latchLine(latch,slot){
  const pack=LINES[latch?.kind]||LINES.split;
  return pack[slot]||pack.notice;
}
