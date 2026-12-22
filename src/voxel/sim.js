// The cellular automaton (docs/voxel.md): only the grid's active set is visited, bottom-up, at a fixed tick with a cap on cells per tick, so the cost
// follows what is moving, not the size of the world. Powders fall and slide, liquids fall and level, gases rise, neighbors react, short-lived voxels expire.
import {MATERIALS,MAT,AIR,PAIRS} from './materials.js';
import {LOOSE,THROWN} from './grid.js';
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

const RESTLESS=120;   // sideways steps a settling liquid may still take

export function createSim(grid,{seed=1,budget=9000}={}){
  const {sx,sy,sz,vs,ids,flags,timer,mark}=grid,{x:X,y:Y,z:Z}=grid.step;
  const rnd=mulberry32(seed>>>0||1);
  const hz=clamp(3.2/vs,12,32),tick=1/hz,every=Math.max(1,Math.round(hz/10)),reach=Math.max(3,Math.round(1.2/vs));
  const spreadScale=clamp(0.2/vs,0.8,2.5);
  const S={hz,budget,events:[],ticks:0,processed:0,acc:0,settleAt:0,burning:0};
  let burning=0;
  const DX=[1,-1,0,0],DZ=[0,0,1,-1];
  let cur=[];   // cells left over from a tick that ran out of budget

  const passable=(j,density)=>{const id=ids[j];if(id===AIR)return true;const m=MATERIALS[id];return(m.phase==='liquid'||m.phase==='gas')&&m.density<density};
  const swap=(i,x,y,z,j,nx,ny,nz)=>{
    const a=ids[i],fa=flags[i],ta=timer[i],b=ids[j],fb=flags[j],tb=timer[j];
    grid.write(nx,ny,nz,a,fa,ta);grid.write(x,y,z,b,fb,tb);
    grid.wake(x,y,z);grid.wake(nx,ny,nz);
  };
  const become=(x,y,z,name,keep)=>{
    const id=MAT[name],i=x+sx*(z+sz*y),was=ids[i];
    if(id===was){grid.wake(x,y,z);return}
    grid.set(x,y,z,id,keep,rnd);
    // something that was holding other things up is gone: the support pass needs to look
    if(MATERIALS[was].phase==='solid'&&MATERIALS[id].phase!=='solid')grid.loosened.push(i);
  };
  const wet=i=>{const [x,y,z]=grid.xyz(i),w=MAT.water;return x>0&&ids[i-X]===w||x<sx-1&&ids[i+X]===w||z>0&&ids[i-Z]===w||z<sz-1&&ids[i+Z]===w||y>0&&ids[i-Y]===w||y<sy-1&&ids[i+Y]===w};
  // returns true if the cell changed; sets `waiting` when a rule could still fire later
  let waiting=false;
  const react=(i,x,y,z,id)=>{
    for(let d=0;d<6;d++){
      const nx=d===0?x+1:d===1?x-1:x,ny=d===2?y+1:d===3?y-1:y,nz=d===4?z+1:d===5?z-1:z;
      if(nx<0||ny<0||nz<0||nx>=sx||ny>=sy||nz>=sz)continue;
      const j=nx+sx*(nz+sz*ny),other=ids[j],p=PAIRS[id*32+other];
      if(!p)continue;
      const r=p.r;
      waiting=true;
      if(rnd()>=1-Math.exp(-r.rate*(r.spread?spreadScale:1)*tick))continue;
      const ai=p.flip?j:i,bi=p.flip?i:j;
      if(r.spread&&wet(bi))continue;   // water against it keeps it from catching
      S.events.push({rule:r.id,aFlags:flags[ai],bFlags:flags[bi],i:bi});
      const [ax,ay,az]=p.flip?[nx,ny,nz]:[x,y,z],[bx,by,bz]=p.flip?[x,y,z]:[nx,ny,nz];
      become(bx,by,bz,r.to[1],flags[bi]&LOOSE);
      become(ax,ay,az,r.to[0],flags[ai]&LOOSE);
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
  const visit=i=>{
    const id=ids[i];
    if(id===AIR)return;
    const m=MATERIALS[id],y=i/Y|0,rest=i-y*Y,z=rest/sx|0,x=rest-z*sx;
    waiting=false;
    if(react(i,x,y,z,id))return;
    if(m.life){
      waiting=true;if(m.glow)burning++;
      if(S.ticks%every===0){
        if(timer[i]<=1){
          let to='air',roll=rnd();
          for(const [name,chance] of m.expire||[]){if(roll<chance){to=name;break}roll-=chance}
          become(x,y,z,to,flags[i]&THROWN);return;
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
    S.settleAt-=dt;
    if(S.settleAt<=0&&grid.loosened.length){grid.settle();S.settleAt=0.3}
    S.processed=done;
    return done;
  };
  S.pending=()=>grid.active.length+(cur.length?cur.length-cur.at:0);
  return S;
}
