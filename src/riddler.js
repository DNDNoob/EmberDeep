// A hooded figure that stands in one hall of a stone maze. The host asks the local
// listener (the same one the mimic uses) for a new riddle, and sends what you answer
// back to that model. Three wrong answers and the hall stays shut. No listener: a
// smaller built-in question, so the floor is never a dead end you cannot even hear.
import {mulberry32,hashStr} from './lib/rng.js';
import {RIDDLER_TYPE} from './mob-research.js';

const FALLBACK=[
  {riddle:'I start at your feet when the torch does, and I die when you turn. What am I?',answer:'a shadow'},
  {riddle:'I have a spine and many mouths, and I lead you down without taking a step. What am I?',answer:'a stair'},
  {riddle:'Cut me and I do not bleed. Stack me and I become a hall. What am I?',answer:'stone'},
  {riddle:'I am written once and read by feet. What am I?',answer:'a path'},
  {riddle:'I arrive only after you speak, and I leave when you stop. What am I?',answer:'an echo'},
  {riddle:'I am spent without coins, and when I am gone the dark comes closer. What am I?',answer:'light'},
  {riddle:'I have no tongue, but the floor repeats me if you are late. What am I?',answer:'a footstep'},
  {riddle:'Two of me make a doorway, and none of me make a wall. What am I?',answer:'an opening'},
];

function openCount(g,W,H,x,y){
  let n=0;
  if(x>0&&g[y*W+x-1]===0)n++;
  if(x+1<W&&g[y*W+x+1]===0)n++;
  if(y>0&&g[(y-1)*W+x]===0)n++;
  if(y+1<H&&g[(y+1)*W+x]===0)n++;
  return n;
}

function connected(g,W,H,sx,sy,ex,ey,bx,by){
  if(sx===bx&&sy===by)return false;
  const d=new Uint8Array(W*H),q=new Int32Array(W*H);
  let h=0,t=0;
  const s=sy*W+sx;
  d[s]=1;q[t++]=s;
  while(h<t){
    const c=q[h++],x=c%W,y=(c/W)|0;
    if(x===ex&&y===ey)return true;
    const nbs=[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
    for(let k=0;k<4;k++){
      const nx=nbs[k][0],ny=nbs[k][1];
      if(nx<0||ny<0||nx>=W||ny>=H||nx===bx&&ny===by)continue;
      const i=ny*W+nx;
      if(g[i]===0&&!d[i]){d[i]=1;q[t++]=i}
    }
  }
  return false;
}

export function planRiddler(floor,seed,depth){
  if(!floor||floor.kind!=='maze'||floor.boss)return null;
  const {g,W,H,start,exit}=floor;
  if(!g||!start||!exit)return null;
  const rng=mulberry32(hashStr(String(seed)+'#riddler'+depth));
  if(rng()>=0.34)return null;
  const blocked=new Uint8Array(W*H);
  const L=floor.latch;
  if(L){
    blocked[L.a[1]*W+L.a[0]]=1;
    blocked[L.b[1]*W+L.b[0]]=1;
    for(const p of L.plates||[])blocked[p[1]*W+p[0]]=1;
  }
  for(const tr of floor.traps||[])if(tr)blocked[tr.ty*W+tr.tx]=1;
  for(const it of floor.items||[])if(it&&it.tx!=null)blocked[it.ty*W+it.tx]=1;
  blocked[start.ty*W+start.tx]=1;
  blocked[exit.ty*W+exit.tx]=1;
  const spots=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x;
    if(g[i]!==0||blocked[i])continue;
    if(openCount(g,W,H,x,y)!==2)continue;
    const dist=floor.dist?floor.dist[i]:99;
    if(dist>=0&&dist<8)continue;
    if(!connected(g,W,H,start.tx,start.ty,exit.tx,exit.ty,x,y))continue;
    spots.push(i);
  }
  if(!spots.length)return null;
  const i=spots[(rng()*spots.length)|0];
  return {tx:i%W,ty:(i/W)|0};
}

export function riddlerShade(plan){
  return {type:RIDDLER_TYPE,x:plan.tx+0.5,z:plan.ty+0.5,gx:plan.tx,gy:plan.ty,px:-1,py:-1,
    state:0,stun:0,think:0,vis:false,frozen:false,ph:0,d:99,snd:0,gate:1,tries:0,riddle:'',answer:'',dead:false,hp:8,hpMax:8,rad:0.3};
}

export function fallbackRiddle(salt){
  const rng=mulberry32(hashStr(String(salt)+'#riddle'));
  return FALLBACK[(rng()*FALLBACK.length)|0];
}

export function riddleMatch(guess,answer){
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim().replace(/^(a|an|the) /,'');
  const g=norm(guess),a=norm(answer);
  if(!g||!a)return false;
  if(g===a)return true;
  return g.split(' ').includes(a)||a.split(' ').length>1&&g.includes(a);
}
