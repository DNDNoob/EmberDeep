// Two-player latches on stone-maze floors. Planned from its own dice so the
// maze, items and doors stay where they always were for a seed. A lone delver
// is never blocked. With a friend on the floor, the way down also wants the latch.
import {mulberry32,hashStr} from './lib/rng.js';

const KINDS=['split','lantern','bells'];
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
  return {
    kind:KINDS[ri(KINDS.length)],
    a:[best.a%W,(best.a/W)|0],
    b:[best.b%W,(best.b/W)|0],
    gap:best.gap,
    aAt:null,bAt:null,aOn:false,bOn:false,
  };
}

const on=(b,plate)=>Math.abs(b.x-(plate[0]+0.5))<0.46&&Math.abs(b.z-(plate[1]+0.5))<0.46;

export function latchTick(latch,bodies,time){
  if(!latch)return;
  const a=bodies.some(b=>on(b,latch.a));
  const b=bodies.some(b=>on(b,latch.b));
  if(a&&!latch.aOn)latch.aAt=time;
  if(!a)latch.aAt=null;
  if(b&&!latch.bOn)latch.bAt=time;
  if(!b)latch.bAt=null;
  latch.aOn=a;latch.bOn=b;
}

export function latchHeld(latch,bodies){
  if(!latch)return true;
  const A=bodies.filter(b=>on(b,latch.a));
  const B=bodies.filter(b=>on(b,latch.b));
  const pair=A.some(p=>B.some(q=>q.id!==p.id));
  if(!pair)return false;
  if(latch.kind==='lantern')return A.some(p=>(p.fuel??0)>35&&B.some(q=>q.id!==p.id));
  if(latch.kind==='bells')return latch.aAt!=null&&latch.bAt!=null&&Math.abs(latch.aAt-latch.bAt)<=2.4;
  return true;
}

export function latchNeeded(latch,bodies){
  return !!(latch&&bodies.length>=2);
}

export function latchTouch(latch,body){
  return !!(latch&&body&&(on(body,latch.a)||on(body,latch.b)));
}

export function latchLine(latch,slot){
  const pack=LINES[latch?.kind]||LINES.split;
  return pack[slot]||pack.notice;
}
