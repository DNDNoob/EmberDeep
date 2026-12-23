// The cellular automaton (docs/voxel.md): only the grid's active set is visited, bottom-up, at a fixed tick with a cap on cells per tick, so the cost
// follows what is moving, not the size of the world. Powders fall and slide, liquids fall and level, gases rise, neighbors react, short-lived voxels expire.
// Heat moves only between visited cells and the ones they push: a cell far enough from room temperature stays active until it is back.
import {MATERIALS,MAT,AIR,AMBIENT,PAIRS,REACTIVE} from './materials.js';
import {LOOSE,THROWN} from './grid.js';
import {chemOf,rulePair,thermalOf,tarnishOf} from './chem/rules.js';
import {porosity,soaks,SEEP_MIN} from './water.js';
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

const RESTLESS=120;   // sideways steps a settling liquid may still take
const NEAR=8;         // degrees from room temperature that count as settled
const FLOW=24;        // smaller differences than this do not wake a neighbor
const CONDUCT=1.1;    // share of a difference that crosses to a neighbor each second
const AIR_LOSS=0.012,SELF_LOSS=0.06;   // per second: through each open face, and soaked away into the world
const HEAT_EVERY=3;   // each cell does its heat sums every few ticks, taking them in turns
const WICK=4;         // how far through mud standing water looks for dry soil
const DULL_CAP=2000;  // bare metal voxels watched for tarnish
const DAMP_CAP=3000,SEEP_CAP=1500;   // wet voxels watched for drying, and water watched for seeping
const DRY_RATE=0.035;   // chance a second for an open wet voxel at noon
const POOL_DEPTH=0.25,POOL_CAP=600;   // water no deeper than this (or 2 voxels) is a puddle; a sheet bigger than POOL_CAP counts as a pond
const SEEP_RATE=1.4,SEEP_WALL=0.3;    // per second per unit of porosity, one voxel thick; the thickest wall (meters) water finds its way through
const DRIES={mud:'dirt',wetSand:'sand'};

export function createSim(grid,{seed=1,budget=9000}={}){
  const {sx,sy,sz,vs,ids,flags,timer,temp,mark}=grid,{x:X,y:Y,z:Z}=grid.step;
  const rnd=mulberry32(seed>>>0||1);
  const hz=clamp(3.2/vs,12,32),tick=1/hz,every=Math.max(1,Math.round(hz/10)),reach=Math.max(3,Math.round(1.2/vs));
  const spreadScale=clamp(0.2/vs,0.8,2.5),beat=tick*HEAT_EVERY;
  const S={hz,budget,events:[],ticks:0,processed:0,acc:0,settleAt:0,burning:0,sun:0};   // sun: 0..1, how hard it dries (the room sets it)
  let burning=0;
  const DX=[1,-1,0,0],DZ=[0,0,1,-1];
  let cur=[];   // cells left over from a tick that ran out of budget

  const passable=(j,density)=>{const id=ids[j];if(id===AIR)return true;const m=MATERIALS[id];return(m.phase==='liquid'||m.phase==='gas')&&m.density<density};
  const swap=(i,x,y,z,j,nx,ny,nz)=>{
    const a=ids[i],fa=flags[i],ta=timer[i],b=ids[j],fb=flags[j],tb=timer[j],heat=temp[i];
    temp[i]=temp[j];temp[j]=heat;
    grid.write(nx,ny,nz,a,fa,ta);grid.write(x,y,z,b,fb,tb);
    grid.wake(x,y,z);grid.wake(nx,ny,nz);
  };
  const become=(x,y,z,name,keep,heat=null)=>{
    const id=MAT[name],i=x+sx*(z+sz*y),was=ids[i];
    if(id===was){grid.wake(x,y,z);return}
    grid.set(x,y,z,id,keep,rnd);
    if(heat!=null)temp[i]=heat;
    if(MATERIALS[id].phase==='liquid')timer[i]=RESTLESS;
    // something that was holding other things up is gone: the support pass needs to look
    if(MATERIALS[was].phase==='solid'&&MATERIALS[id].phase!=='solid')grid.loosened.push(i);
  };
  // let a gas out into the open air against a cell, upward first
  const vent=(i,x,y,z,name)=>{
    for(const j of [y<sy-1?i+Y:-1,x<sx-1?i+X:-1,x>0?i-X:-1,z<sz-1?i+Z:-1,z>0?i-Z:-1])if(j>=0&&!ids[j]){const [a,b,c]=grid.xyz(j);grid.set(a,b,c,MAT[name],0,rnd);return}
  };
  const wet=i=>{const [x,y,z]=grid.xyz(i),w=MAT.water;return x>0&&ids[i-X]===w||x<sx-1&&ids[i+X]===w||z>0&&ids[i-Z]===w||z<sz-1&&ids[i+Z]===w||y>0&&ids[i-Y]===w||y<sy-1&&ids[i+Y]===w};
  const near=new Int32Array(6);
  const neighbors=(i,x,y,z)=>{
    near[0]=x<sx-1?i+X:-1;near[1]=x>0?i-X:-1;near[2]=y<sy-1?i+Y:-1;near[3]=y>0?i-Y:-1;near[4]=z<sz-1?i+Z:-1;near[5]=z>0?i-Z:-1;
    return near;
  };
  // a heat source drives the cells against it toward its own temperature. Returns true while there is anything there to heat.
  const radiate=(i,x,y,z,m)=>{
    let busy=false;
    for(const j of neighbors(i,x,y,z)){
      if(j<0||!ids[j])continue;
      const o=MATERIALS[ids[j]];
      if(o.fixture||o.heat!=null)continue;
      busy=true;
      if(temp[j]<m.heat-1){temp[j]+=(m.heat-temp[j])*Math.min(0.5,m.heatRate*beat*(o.faint?0.2:1)/o.cap);grid.push(j)}
    }
    return busy;
  };
  // share this cell's heat with what touches it and lose some to the air. Returns true while it is still warmer or colder than the room.
  const conduct=(i,x,y,z,m)=>{
    const T=temp[i];
    let now=T,open=0;
    const k=Math.min(0.15,CONDUCT*beat*(m.bondType==='metallic'?2:1));
    for(const j of neighbors(i,x,y,z)){
      if(j<0)continue;
      if(!ids[j]){open++;continue}
      const o=MATERIALS[ids[j]];
      if(o.fixture||o.heat!=null)continue;
      const d=T-temp[j];
      if(d<FLOW&&d>-FLOW)continue;
      const f=d*(o.faint||m.faint?k*0.2:k);
      temp[j]+=f/o.cap;now-=f/m.cap;grid.push(j);
    }
    now+=(AMBIENT-now)*Math.min(1,((m.phase==='gas'?0:open*AIR_LOSS)+SELF_LOSS)*beat);
    if(now<AMBIENT+NEAR&&now>AMBIENT-NEAR)now=AMBIENT;
    temp[i]=now;
    return now!==AMBIENT;
  };
  // melt, freeze, boil, condense, break down or catch fire. Returns true if the cell changed.
  const change=(i,x,y,z,m)=>{
    const T=temp[i],keep=flags[i]&THROWN;
    let to=null,loose=keep;
    if(m.ignite!=null&&T>=m.ignite&&!wet(i)){
      const smoke=chemOf(ids[i])?.burns;
      become(x,y,z,m.burnsTo,keep|(flags[i]&LOOSE));S.events.push({rule:'ignite',from:ids[i],bFlags:keep,i});
      if(smoke)vent(i,x,y,z,smoke);
      return true;
    }
    const up=thermalOf(ids[i])||m.up;
    let gas=null;
    if(up&&T>=up.at){to=up.to;gas=up.vent;if(gas)loose=keep|LOOSE}   // what is left of a liquid or a breakdown settles
    else if(m.down&&T<=m.down.at){to=m.down.to;loose=keep|LOOSE}   // what sets hard in mid air drops
    if(to===null)return false;
    S.events.push({rule:'phase',from:ids[i],to:MAT[to],bFlags:flags[i],i});
    become(x,y,z,to,loose,T);
    if(gas)vent(i,x,y,z,gas);
    return true;
  };
  // water standing on mud: find dry soil a little way through it
  const wick=(start,wanted)=>{
    let front=[start];
    const seen=new Set(front),through=ids[start];
    for(let step=0;step<WICK&&front.length;step++){
      const next=[];
      for(const c of front){
        const [x,y,z]=grid.xyz(c);
        for(const j of neighbors(c,x,y,z)){
          if(j<0||seen.has(j))continue;seen.add(j);
          if(wanted.includes(ids[j]))return j;
          if(ids[j]===through)next.push(j);
        }
      }
      front=next;
    }
    return -1;
  };
  // returns true if the cell changed; sets `waiting` when a rule could still fire later
  let waiting=false;
  const react=(i,x,y,z,id)=>{
    if(!REACTIVE[id]&&!chemOf(id))return false;
    for(let d=0;d<6;d++){
      const nx=d===0?x+1:d===1?x-1:x,ny=d===2?y+1:d===3?y-1:y,nz=d===4?z+1:d===5?z-1:z;
      if(nx<0||ny<0||nz<0||nx>=sx||ny>=sy||nz>=sz)continue;
      const j=nx+sx*(nz+sz*ny),other=ids[j];
      if(!other)continue;
      let p=REACTIVE[id]&&REACTIVE[other]?PAIRS.get(id*65536+other):null;
      if(!p&&chemOf(id)&&chemOf(other))p=rulePair(id,other);
      if(!p)continue;
      const r=p.r;
      if(r.minT&&temp[i]<r.minT&&temp[j]<r.minT)continue;
      waiting=true;
      if(rnd()>=1-Math.exp(-r.rate*(r.spread?spreadScale:1)*tick))continue;
      const ai=p.flip?j:i,bi=p.flip?i:j;
      if(r.spread&&wet(bi))continue;   // water against it keeps it from catching
      const [ax,ay,az]=p.flip?[nx,ny,nz]:[x,y,z],[bx,by,bz]=p.flip?[x,y,z]:[nx,ny,nz];
      if(r.wick){
        const dry=wick(bi,r.wick.map(n=>MAT[n]));
        if(dry>=0){const [dx,dy,dz]=grid.xyz(dry);become(dx,dy,dz,'mud',0);become(ax,ay,az,'air',0);return true}
        if(rnd()>0.25)continue;   // soaked through: what is left creeps away slowly
      }
      S.events.push({rule:r.id,aFlags:flags[ai],bFlags:flags[bi],i:bi});
      // what a rule sets solid out of a liquid or a gas drops instead of hanging there
      const keep=(c,to)=>(flags[c]&LOOSE)|(r.auto&&MATERIALS[MAT[to]].phase==='solid'&&MATERIALS[ids[c]].phase!=='solid'?LOOSE:0);
      const ka=keep(ai,r.to[0]),kb=keep(bi,r.to[1]),hot=r.auto?Math.max(temp[ai],temp[bi]):null;
      become(bx,by,bz,r.to[1],kb,r.heat??(hot>AMBIENT+NEAR?hot:null));
      become(ax,ay,az,r.to[0],ka,r.heat??(hot>AMBIENT+NEAR?hot:null));
      return true;
    }
    return false;
  };
  const fall=(i,x,y,z,m)=>{
    if(y===0)return false;
    if(passable(i-Y,m.density)){swap(i,x,y,z,i-Y,x,y-1,z);return true}
    if(m.slide<=0||rnd()>=m.slide)return false;
    const s=rnd()*4|0;
    for(let k=0;k<4;k++){
      const d=(s+k)&3,nx=x+DX[d],nz=z+DZ[d];
      if(nx<0||nz<0||nx>=sx||nz>=sz)continue;
      const side=nx+sx*(nz+sz*y);
      if(passable(side,m.density)&&passable(side-Y,m.density)){swap(i,x,y,z,side-Y,nx,y-1,nz);return true}
    }
    return false;
  };
  const flow=(i,x,y,z,m)=>{
    if(y>0&&passable(i-Y,m.density)){swap(i,x,y,z,i-Y,x,y-1,z);timer[i-Y]=RESTLESS;return true}
    // head for the nearest drop within reach; under pressure, simply spread
    const s=rnd()*4|0,pressed=y<sy-1&&ids[i+Y]===ids[i];
    let best=-1,dist=Infinity,open=-1;
    for(let k=0;k<4;k++){
      const d=(s+k)&3;
      for(let q=1;q<=reach&&q<dist;q++){
        const nx=x+DX[d]*q,nz=z+DZ[d]*q;
        if(nx<0||nz<0||nx>=sx||nz>=sz)break;
        const j=nx+sx*(nz+sz*y);
        if(!passable(j,m.density))break;
        if(q===1&&open<0)open=d;
        if(y>0&&passable(j-Y,m.density)){best=d;dist=q;break}
      }
    }
    if(best<0&&pressed)best=open;
    // lying on more of itself with room beside it: wander a while, looking for a dent to fill (the count runs out, so it comes to rest)
    let wander=false;
    if(best<0&&open>=0&&timer[i]&&y>0&&ids[i-Y]===ids[i]){best=open;wander=true}
    if(best<0)return false;
    const nx=x+DX[best],nz=z+DZ[best],j=nx+sx*(nz+sz*y);
    swap(i,x,y,z,j,nx,y,nz);if(wander)timer[j]--;
    return true;
  };
  const rise=(i,x,y,z,id)=>{
    if(y<sy-1&&ids[i+Y]===AIR&&(id!==MAT.fire||rnd()<0.3)){swap(i,x,y,z,i+Y,x,y+1,z);return true}
    if(rnd()<0.3){
      const d=rnd()*4|0,nx=x+DX[d],nz=z+DZ[d];
      if(nx>=0&&nz>=0&&nx<sx&&nz<sz){const j=nx+sx*(nz+sz*y);if(ids[j]===AIR){swap(i,x,y,z,j,nx,y,nz);return true}}
    }
    return false;
  };
  // bare metal tarnishes too slowly to stay in the active set: it is remembered here and looked at once a second
  const dull=new Set();
  const bare=(i,x,y,z)=>neighbors(i,x,y,z).some(j=>j>=0&&!ids[j]);
  const tarnish=()=>{
    for(const i of dull){
      const t=ids[i]&&tarnishOf(ids[i]),[x,y,z]=grid.xyz(i);
      if(!t||!bare(i,x,y,z)){dull.delete(i);continue}
      if(rnd()>=1-Math.exp(-t.rate))continue;
      become(x,y,z,t.to,flags[i]);dull.delete(i);
    }
  };
  /* ---------- drying in the sun, and seeping through what is porous: like tarnish, too slow for the active set ---------- */
  const damp=new Set(),seeps=new Set();
  S.damp=damp;S.seeps=seeps;
  const depthMost=Math.max(2,Math.round(POOL_DEPTH/vs)),wall=Math.max(1,Math.round(SEEP_WALL/vs));
  const wettable=id=>{const m=MATERIALS[id];return m.phase==='liquid'?soaks(id):DRIES[m.name]!==undefined};
  const leaky=i=>{const id=ids[i];return id!==AIR&&porosity(id)>=SEEP_MIN&&MATERIALS[id].phase!=='liquid'};
  // water against something porous: the open cell it would come out at, straight through (down first, then to the sides)
  const through=i=>{
    const [x,y,z]=grid.xyz(i);
    for(const [dx,dy,dz] of [[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
      let p=1;
      for(let k=1;k<=wall+1;k++){
        const a=x+dx*k,b=y+dy*k,c=z+dz*k;
        if(!grid.inBounds(a,b,c))break;
        const j=a+sx*(c+sz*b);
        if(ids[j]===AIR){if(k>1)return{j,p:p/(k-1),at:[a,b,c]};break}
        if(k>wall||!leaky(j))break;
        p=Math.min(p,porosity(ids[j]));
      }
    }
    return null;
  };
  const seep=()=>{
    for(const i of seeps){
      const id=ids[i];
      if(!id||!soaks(id)){seeps.delete(i);continue}
      const [x,y,z]=grid.xyz(i);
      if(!neighbors(i,x,y,z).some((j,d)=>d!==2&&j>=0&&leaky(j))){seeps.delete(i);continue}
      const out=through(i);
      if(!out||rnd()>=1-Math.exp(-SEEP_RATE*out.p))continue;
      const keep=flags[i],[a,b,c]=out.at;
      grid.set(a,b,c,id,keep,rnd);timer[out.j]=RESTLESS;temp[out.j]=temp[i];
      grid.set(x,y,z,AIR,0,rnd);seeps.delete(i);
    }
  };
  // nothing but open air (or gas) all the way up
  const sky=i=>{
    for(let j=i+Y;j<grid.n;j+=Y){const id=ids[j];if(id&&MATERIALS[id].phase!=='gas')return false}
    return true;
  };
  const deep=i=>{let n=0;for(let j=i;j>=0&&ids[j]&&MATERIALS[ids[j]].phase==='liquid';j-=Y)if(++n>depthMost)return true;return false};
  // Is this water fed, as a pond is? Somewhere in the same sheet of it, it is deeper than a puddle. Answers are kept for one pass.
  const fed=(start,known)=>{
    if(known.has(start))return known.get(start);
    const sheet=[start],seen=new Set(sheet);
    let answer=false;
    for(let h=0;h<sheet.length&&!answer;h++){
      const c=sheet[h];
      if(deep(c)||sheet.length>POOL_CAP){answer=true;break}
      const [x,y,z]=grid.xyz(c);
      for(const j of neighbors(c,x,y,z)){
        if(j<0||j>=c+Y||j<=c-Y||seen.has(j)||!ids[j]||MATERIALS[ids[j]].phase!=='liquid')continue;
        seen.add(j);sheet.push(j);
      }
    }
    for(const c of sheet)known.set(c,answer);
    return answer;
  };
  // is there something burning (or the forge) within a step of it?
  const nearFire=i=>{
    const [x,y,z]=grid.xyz(i),r=Math.max(1,Math.round(0.5/vs));
    for(let dy=-1;dy<=r;dy++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
      const id=grid.get(x+dx,y+dy,z+dz);
      if(id&&MATERIALS[id].heat!=null)return true;
    }
    return false;
  };
  const dry=()=>{
    if(!(S.sun>0))return;
    const known=new Map(),gone=[];
    for(const i of damp){
      const id=ids[i];
      if(!id||!wettable(id)){damp.delete(i);continue}
      const [x,y,z]=grid.xyz(i),m=MATERIALS[id];
      // only what has open air over it, under the open sky
      if(y<sy-1&&ids[i+Y]!==AIR&&MATERIALS[ids[i+Y]].phase!=='gas')continue;
      if(!sky(i))continue;
      if(m.phase==='liquid'&&fed(i,known)){damp.delete(i);continue}
      const p=DRY_RATE*(0.15+0.85*S.sun*S.sun);
      if(rnd()>=1-Math.exp(-p*3))continue;
      if(!nearFire(i)&&rnd()>0.34)continue;   // (a fire close by dries it three times as fast)
      gone.push(i);
    }
    // judged first, then taken, so a pool does not turn into a puddle halfway through
    for(const i of gone){
      const id=ids[i],m=MATERIALS[id],[x,y,z]=grid.xyz(i);
      damp.delete(i);
      if(m.phase!=='liquid'){become(x,y,z,DRIES[m.name],flags[i]);grid.loosened.push(i);continue}
      // a solution leaves what was in it
      const left=m.solute,solid=left&&MATERIALS[MAT[left]];
      if(solid&&solid.phase!=='liquid'&&solid.phase!=='gas'){
        grid.set(x,y,z,MAT[left],(flags[i]&THROWN)|(solid.phase==='solid'?LOOSE:0),rnd);
      }else grid.set(x,y,z,AIR,0,rnd);
      // whatever lies beside it gets restless, so the pool levels again
      for(const j of neighbors(i,x,y,z))if(j>=0&&ids[j]&&MATERIALS[ids[j]].phase==='liquid'){timer[j]=Math.max(timer[j],20);grid.push(j)}
    }
  };
  let dullAt=1,dryAt=1;
  const visit=i=>{
    const id=ids[i];
    if(id===AIR)return;
    const m=MATERIALS[id],y=i/Y|0,rest=i-y*Y,z=rest/sx|0,x=rest-z*sx;
    waiting=false;
    if(dull.size<DULL_CAP&&tarnishOf(id)&&bare(i,x,y,z))dull.add(i);
    if(damp.size<DAMP_CAP&&wettable(id))damp.add(i);
    if(m.phase==='liquid'&&seeps.size<SEEP_CAP&&soaks(id)&&neighbors(i,x,y,z).some((j,d)=>d!==2&&j>=0&&leaky(j)))seeps.add(i);
    let hot=false;
    if(m.heat==null&&temp[i]!==AMBIENT&&change(i,x,y,z,m))return;
    if(react(i,x,y,z,id))return;
    if(m.heat!=null||temp[i]!==AMBIENT){
      if((i+S.ticks)%HEAT_EVERY)hot=true;
      else hot=m.heat!=null?radiate(i,x,y,z,m):conduct(i,x,y,z,m);
    }
    if(hot)waiting=true;
    if(m.life){
      waiting=true;if(m.glow)burning++;
      if(S.ticks%every===0){
        if(timer[i]<=1){
          let to='air',roll=rnd();
          for(const [name,chance] of m.expire||[]){if(roll<chance){to=name;break}roll-=chance}
          become(x,y,z,to,flags[i]&THROWN,temp[i]===m.temp?null:temp[i]);return;
        }
        timer[i]--;
      }
      // an ember throws flames into the open air around it
      if(id===MAT.ember&&y<sy-1&&rnd()<tick*3){
        const d=rnd()*5|0,nx=d<4?x+DX[d]:x,ny=d<4?y:y+1,nz=d<4?z+DZ[d]:z;
        if(grid.inBounds(nx,ny,nz)&&ids[nx+sx*(nz+sz*ny)]===AIR)grid.set(nx,ny,nz,MAT.fire,0,rnd);
      }
    }
    let moved=false;
    if(m.phase==='powder'||(m.phase==='solid'&&(flags[i]&LOOSE)))moved=fall(i,x,y,z,m);
    else if(m.phase==='liquid')moved=flow(i,x,y,z,m);
    else if(m.phase==='gas')moved=rise(i,x,y,z,id);
    if(!moved&&waiting)grid.push(i);
  };

  // one tick: at most `budget` cells; what is left waits for the next one
  S.tickOnce=()=>{
    S.ticks++;
    if(!cur.length){
      if(!grid.active.length){S.burning=0;return 0}
      const a=Int32Array.from(grid.active);a.sort();
      for(const i of grid.active)mark[i]=0;
      grid.active.length=0;cur={a,at:0,length:a.length};
    }
    const end=Math.min(cur.length,cur.at+S.budget),n=end-cur.at;
    for(let k=cur.at;k<end;k++)visit(cur.a[k]);
    cur.at=end;if(cur.at>=cur.length){cur=[];S.burning=burning;burning=0}
    return n;
  };
  // advance by dt seconds of game time (never more than two ticks a frame), then let unsupported pieces come loose
  S.update=dt=>{
    S.acc=Math.min(S.acc+dt,tick*2);
    let done=0;
    while(S.acc>=tick-1e-9){S.acc-=tick;done+=S.tickOnce()}
    dullAt-=dt;
    if(dullAt<=0){tarnish();dullAt=1}
    dryAt-=dt;
    if(dryAt<=0){seep();dry();dryAt=1}
    S.settleAt-=dt;
    if(S.settleAt<=0&&grid.loosened.length){grid.settle();S.settleAt=0.3}
    S.processed=done;
    return done;
  };
  S.pending=()=>grid.active.length+(cur.length?cur.length-cur.at:0);
  return S;
}
