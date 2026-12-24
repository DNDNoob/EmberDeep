// Which chunks of Aritor are near (built in full), what to build next and when to let go. Pure logic over callbacks, so node can test it.
// createStream(o) -> {update(x,z,vx,vz,now), ready(radius,x,z), flush(), dispose(), stats, alive, shown}
//   o.has(chunk)    is there anything to build there        o.build(chunk) -> generator returning the chunk's object (yields often)
//   o.show/o.hide(chunk,obj), o.dispose(obj,chunk), o.setLevel(chunk,level: 2 near, 0 not)
//   o.near          meters around the player built in full   o.cache: most objects alive at once   o.budgetMs: building time a frame
//   o.hysteresis    a shown chunk is kept this much farther  o.lead: seconds of travel looked ahead   o.clock() -> ms
import {CHUNK,CHUNKS,WORLD} from './config.js';

// meters from a point to a chunk's square
export function chunkDist(chunk,x,z){
  const x0=WORLD.x0+(chunk%CHUNKS)*CHUNK,z0=WORLD.z0+(chunk/CHUNKS|0)*CHUNK;
  return Math.hypot(Math.max(x0-x,0,x-x0-CHUNK),Math.max(z0-z,0,z-z0-CHUNK));
}
// One frame's building time, shared by everything that streams: begin() each frame; `spent` once something finished (its upload is this
// frame's one big one)
export const frameBudget=(ms,clock=()=>performance.now())=>({until:0,spent:false,begin(){this.until=clock()+ms;this.spent=false},left(){return this.until-clock()}});
export function createStream({has=()=>true,build,show=()=>{},hide=()=>{},dispose=()=>{},setLevel=()=>{},near=220,cache=70,budgetMs=2.5,hysteresis=48,lead=3,clock=()=>performance.now()}){
  const made=new Map(),shown=new Set();   // chunk -> {obj, used} in order of last use
  let job=null,tick=0,at={x:0,z:0,ax:0,az:0};
  const own=frameBudget(budgetMs,clock);
  const stats={built:0,disposed:0,dropped:0,maxAlive:0,shows:0,hides:0};
  // how soon a chunk matters: distance to the stretch from here to where the player is heading, then to the player
  const score=c=>{const d=chunkDist(c,at.x,at.z);let best=d;for(const t of [0.5,1])best=Math.min(best,chunkDist(c,at.x+(at.ax-at.x)*t,at.z+(at.az-at.z)*t));return [best,d]};
  const wanted=()=>{
    const out=[],R=near+CHUNK,cells=(x,z)=>{for(let j=Math.floor((z-R-WORLD.z0)/CHUNK);j<=(z+R-WORLD.z0)/CHUNK;j++)for(let i=Math.floor((x-R-WORLD.x0)/CHUNK);i<=(x+R-WORLD.x0)/CHUNK;i++)if(i>=0&&j>=0&&i<CHUNKS&&j<CHUNKS)seen.add(j*CHUNKS+i)};
    const seen=new Set();cells(at.x,at.z);cells(at.ax,at.az);
    for(const c of seen){if(!has(c))continue;const [s,d]=score(c);if(s<=near)out.push([s,d,c])}
    // nearest first, and never more than can be held
    out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(out.length>cache)out.length=cache;return out.map(e=>e[2]);
  };
  const reveal=c=>{if(shown.has(c))return;shown.add(c);show(c,made.get(c).obj);setLevel(c,2);stats.shows++};
  const conceal=c=>{if(!shown.delete(c))return;setLevel(c,0);hide(c,made.get(c).obj);stats.hides++};
  const drop=c=>{conceal(c);dispose(made.get(c).obj,c);made.delete(c);stats.disposed++};
  // make room for one more: the longest unwanted goes first
  const room=want=>{
    while(made.size>=cache){
      let worst=null,age=Infinity;for(const [c,e] of made)if(!want.has(c)&&e.used<age){age=e.used;worst=c}
      if(worst===null)return false;drop(worst);
    }
    return true;
  };
  const cancel=()=>{if(job){job.gen.return?.();job=null;stats.dropped++}};
  // returns the chunk it finished, if any
  const work=(list,want,frame)=>{
    if(job&&!want.has(job.chunk))cancel();
    if(frame?.spent)return null;
    // something right at hand does not wait behind something far off
    const first=list.find(c=>!made.has(c));
    if(job&&first!==undefined&&first!==job.chunk&&score(first)[1]<near*0.35&&score(job.chunk)[1]>near*0.7)cancel();
    if(!job){if(first===undefined||!room(want))return null;job={chunk:first,gen:build(first)}}
    for(;;){
      const r=job.gen.next();
      if(r.done){const c=job.chunk;made.set(c,{obj:r.value,used:tick});job=null;stats.built++;stats.maxAlive=Math.max(stats.maxAlive,made.size);reveal(c);if(frame)frame.spent=true;return c}
      if(frame&&frame.left()<=0)return null;
    }
  };
  const plan=(x,z,vx=0,vz=0)=>{
    tick++;at={x,z,ax:x+vx*lead,az:z+vz*lead};
    const list=wanted(),want=new Set(list);
    for(const c of list){const e=made.get(c);if(e){e.used=tick;reveal(c)}}
    for(const c of [...shown])if(!want.has(c)&&score(c)[0]>near+hysteresis)conceal(c);
    // shown chunks past the radius count against the cache too
    for(const c of shown){want.add(c);made.get(c).used=tick}
    // but never at the price of one that is needed
    const need=new Set(list);
    if(made.size>=cache&&list.some(c=>!made.has(c)))for(const c of [...shown].filter(c=>!need.has(c)).sort((a,b)=>score(b)[1]-score(a)[1])){conceal(c);want.delete(c);break}
    return {list,want};
  };
  return {
    stats,shown,
    get alive(){return made.size},
    get building(){return job?job.chunk:null},
    update(x,z,vx=0,vz=0,frame){const {list,want}=plan(x,z,vx,vz);if(!frame){frame=own;frame.begin()}return work(list,want,frame)},
    // is everything within radius of (x,z) standing?
    ready(radius=near,x=at.x,z=at.z){
      for(let j=Math.floor((z-radius-WORLD.z0)/CHUNK);j<=(z+radius-WORLD.z0)/CHUNK;j++)for(let i=Math.floor((x-radius-WORLD.x0)/CHUNK);i<=(x+radius-WORLD.x0)/CHUNK;i++){
        if(i<0||j<0||i>=CHUNKS||j>=CHUNKS)continue;const c=j*CHUNKS+i;if(has(c)&&chunkDist(c,x,z)<=radius&&!shown.has(c))return false}
      return true;
    },
    // build all that is wanted now, at once (tests, or behind a loading screen)
    flush(x=at.x,z=at.z){const {list,want}=plan(x,z,0,0);for(let n=0;n<=list.length+1&&list.some(c=>!made.has(c));n++)work(list,want,null)},
    dispose(){cancel();for(const c of [...made.keys()])drop(c)},
  };
}
