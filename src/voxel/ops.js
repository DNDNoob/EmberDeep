// What players do to a voxel world (docs/voxel.md, "Playing together"): carving, voxels in flight, setting objects down, throwing them, scooping.
// Every change goes through here with WHO made it, so the same code serves a solo visit and the leader of a shared one (share.js). Pure data: no
// THREE, runs in Node. What happened that should be seen or heard is queued in `fx`; supplies a player is owed go through `give(who,name,handfuls)`.
import {MATERIALS,MAT,AIR} from './materials.js';
import {LOOSE,THROWN,SETTLED} from './grid.js';
import {matrixOf,rotate,isWood} from './bodies.js';
import {BLOCK,stats,layOut,cellAt} from './objects.js';
import {clamp} from '../lib/math.js';

export const SPARKS=260;
export const flagsFor=id=>THROWN|(MATERIALS[id].phase==='solid'?LOOSE:0);
const LANDED_FOR=20,LANDED_NEAR=2.5;   // how long, and how near, a thrown thing still counts as yours

// An object coming apart where it is: its blocks become loose voxels, and what is too little for a voxel goes back to the pouch.
// -> {left:{name:handfuls}, chips:[id], flings:[{from,v,name,n,flags,spread,parts}]}
export function scatterOf(cells,at,vs,handful,push=2){
  const {voxels,left}=layOut(cells,vs,handful),n={},flings=[],chips=[];
  for(const v of voxels)n[v.mat]=(n[v.mat]||0)+1;
  for(const name of new Set(cells.values())){
    chips.push(MAT[name]);
    if(n[name])flings.push({from:at,v:[0,push*0.4,0],name,n:n[name],flags:flagsFor(MAT[name]),spread:push,parts:Math.min(6,n[name])});
  }
  return{left,chips,flings};
}

export function createOps(G,{bodies,handful,rng,rnd=rng,solids=[],ground=3,people=()=>[],give=()=>{},me=()=>'me'}){
  const vs=G.vs;
  const O={flying:[],fx:[],landed:[],time:0,cutter:null,thrown:new Map(),soundT:0};
  const note=(...e)=>{if(O.fx.length<200)O.fx.push(e)};
  O.note=note;
  const owed=(who,id,n)=>{if(n>0)give(who,MATERIALS[id].name,n*vs**3/handful)};
  const chip=(p,id,n,push=1.6)=>{
    for(let i=0;i<n&&O.flying.length<SPARKS;i++)O.flying.push({p:p.slice(),v:[(rnd()-0.5)*push,rnd()*push,(rnd()-0.5)*push],life:0.35+rnd()*0.3,color:MATERIALS[id].color,place:null});
  };
  O.chip=chip;
  // nothing is set down inside anybody
  const inside=(x,y,z)=>{const w=G.center(x,y,z);return people().some(b=>Math.hypot(w[0]-b[0],w[2]-b[2])<0.3&&w[1]>b[1]&&w[1]<b[1]+1.7)};
  O.inside=inside;
  const place=(x,y,z,id,flags)=>{
    if(!G.inBounds(x,y,z)||G.get(x,y,z)!==AIR||inside(x,y,z))return false;
    G.set(x,y,z,id,flags,rng);return true;
  };

  O.carve=(who,p,radius,power,also,feet)=>{
    const got=G.carve(p[0],p[1],p[2],radius,power,also);
    // some stuff gives more than it takes up (clay, dug from the bank); what a player put down gives back just what it was
    for(const [id,n] of Object.entries(got.counts)){const m=MATERIALS[id],y=m.yields;if(y)give(who,y,(n+((m.gives||1)-1)*(n-(got.thrown[id]||0)))*vs**3/handful)}
    if(got.total&&feet){bodies.cutter=[feet[0],feet[2]];O.cutter={who,t:O.time+1.5}}   // a tree felled now falls away from here
    return got;
  };

  // a flying piece has landed in front of something: fill the nearest open voxels with what it carried
  const settleAt=(p,{id,n,flags,who})=>{
    const [cx,cy,cz]=G.cellOf(...p);
    for(let r=0;r<5&&n>0;r++)for(let dy=-Math.min(r,1);dy<=r&&n>0;dy++)for(let dz=-r;dz<=r&&n>0;dz++)for(let dx=-r;dx<=r&&n>0;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz),dy)===r&&place(cx+dx,cy+dy,cz+dz,id,flags))n--;
    }
    owed(who,id,n);
    O.landed.push({who,p:p.slice(),t:O.time});if(O.landed.length>60)O.landed.shift();
    if(O.soundT<=0){note('land',MATERIALS[id].name);O.soundT=0.09}
  };
  const send=f=>{if(O.flying.length<SPARKS)O.flying.push(f);else if(f.place)settleAt(f.p,f.place)};
  // voxels of one material on the wing, to fill whatever open space they land by
  O.fling=(who,from,v,id,n,flags,spread=0.9,parts=Math.min(14,n))=>{
    for(let i=0;i<parts;i++)send({p:from.slice(),v:v.map(q=>q+(rnd()-0.5)*spread),life:4,color:MATERIALS[id].color,place:{id,who,n:Math.floor(n/parts)+(i<n%parts?1:0),flags}});
  };
  const scatter=(who,cells,at,push)=>{
    const s=scatterOf(cells,at,vs,handful,push);
    for(const [name,h] of Object.entries(s.left))give(who,name,h);
    for(const id of s.chips)note('chip',at,MATERIALS[id].name,10,push+0.6);
    for(const f of s.flings)O.fling(who,f.from,f.v,MAT[f.name],f.n,f.flags,f.spread,f.parts);
  };
  const spill=(who,obj,at,v)=>{
    if(!obj.fill)return;
    const id=MAT[obj.fill.name];
    O.fling(who,at,v,id,Math.round(obj.fill.amount*handful/vs**3),THROWN);
    obj.fill=null;
  };

  // Set an object down (or land a thrown one) as voxels: lying along the way it points, resting on the cell `base`. Returns false if it is too
  // small to make a single voxel here.
  O.lay=(who,obj,base,yaw)=>{
    const {voxels,left}=layOut(obj.cells,vs,handful);
    if(!voxels.length)return false;
    const q=((Math.round(yaw/(Math.PI/2))%4)+4)%4,[fx,fz]=[[0,-1],[1,0],[0,1],[-1,0]][q],mid=voxels.reduce((n,v)=>Math.max(n,v.z),0)>>1;
    for(const [name,h] of Object.entries(left))give(who,name,h);
    for(const v of voxels){
      const along=v.z-mid,x=base[0]+fx*along-fz*v.x,z=base[2]+fz*along+fx*v.x,id=MAT[v.mat];
      let done=false;
      for(let up=0;up<8&&!done;up++)if((done=place(x,base[1]+v.y+up,z,id,THROWN|SETTLED)))G.loosened.push(G.idx(x,base[1]+v.y+up,z));   // the support pass decides what stays
      if(!done)owed(who,id,1);
    }
    return true;
  };
  O.setDown=(who,obj,base,yaw,at)=>{
    if(!O.lay(who,obj,base,yaw))return false;
    spill(who,obj,at,[0,0.6,0]);
    return true;
  };

  // a thrown thing has come to rest: it lies there whole, along the way it was pointing
  const land=(who,obj,st,b,yaw)=>{
    const m=matrixOf(b.q),p=b.pos;
    O.thrown.delete(who);
    spill(who,obj,p,[0,0.8,0]);
    const long=rotate(m,[0,1,0]),low=Math.min(...b.pts.map(q=>p[1]+rotate(m,q)[1]));
    const heading=Math.hypot(long[0],long[2])>0.4?Math.atan2(long[0],-long[2]):yaw;
    if(!O.lay(who,obj,G.cellOf(p[0],low+vs*0.5,p[2]),heading))scatter(who,obj.cells,p,1.2);
    note('land',st.head);
  };
  // it tumbles end over end, as a body of its own blocks
  O.throwObject=(who,obj,from,v,yaw)=>{
    if(O.thrown.has(who))return null;
    const s=stats(obj.cells),blocks=[...obj.cells].map(([k,name])=>{const [x,y,z]=cellAt(k);return{x,y,z,id:MAT[name]}});
    const spin=clamp(9-s.mass*0.2,3,9),half=yaw/2;
    const body=bodies.spawn(blocks,{size:BLOCK.size,pos:from,q:[0,-Math.sin(half),0,Math.cos(half)],v,w:[-Math.cos(yaw)*spin,0,-Math.sin(yaw)*spin],
      onImpact:(b,hard)=>{   // brittle things burst where they hit, and so does what holds no shape
        if(!(s.brittle||s.crumbles)||hard<2)return false;
        spill(who,obj,b.pos,[0,0.8,0]);scatter(who,obj.cells,b.pos,2.6);note('break',s.brittle?'voxelShatter':'',s.head);O.thrown.delete(who);
        return true;
      },
      onRest:b=>land(who,obj,s,b,yaw)});
    body.by=who;body.obj=obj;
    O.thrown.set(who,{obj,body});
    return body;
  };

  // skim up to `want` voxels of a liquid from around a point, from the top. Returns how many came.
  O.scoop=(point,id,want)=>{
    const found=[];
    G.ball(point[0],point[1],point[2],0.6,(x,y,z,d)=>{if(G.get(x,y,z)===id)found.push([d,x,y,z])});
    found.sort((a,b)=>b[2]-a[2]||a[0]-b[0]);
    let n=0;
    for(const [,x,y,z] of found){if(n>=want)break;G.set(x,y,z,AIR);n++}
    return n;
  };
  O.spark=c=>{if(G.inBounds(...c)&&G.get(...c)===AIR)G.set(...c,MAT.fire,0,rng)};

  // has a flying thing at q run into the ground, a fixture or the edge of the valley?
  const struck=q=>{
    const id=G.get(...G.cellOf(...q));
    return Math.abs(q[0])>11.9||Math.abs(q[2])>11.9||q[1]<0.1||solids.some(s=>Math.abs(q[0]-s.p.x)<s.hw-0.25&&Math.abs(q[2]-s.p.z)<s.hd-0.25&&q[1]<ground+s.h)
      ||id!==AIR&&MATERIALS[id].phase!=='gas';
  };
  O.struck=struck;
  // move a flying handful; true when it has arrived
  const soar=(f,dt,solid)=>{
    f.life-=dt;
    const steps=solid?Math.max(1,Math.ceil(Math.hypot(...f.v)*dt/(vs*0.6))):1,h=dt/steps;
    if(f.life<=0)return true;
    for(let s=0;s<steps;s++){
      f.v[1]-=9.8*h;
      const q=[f.p[0]+f.v[0]*h,f.p[1]+f.v[1]*h,f.p[2]+f.v[2]*h];
      if(solid&&struck(q))return true;
      f.p=q;
    }
    return false;
  };
  O.step=dt=>{
    O.time+=dt;O.soundT-=dt;
    // pieces may be added while this runs (a spill): walk only the ones that were here
    for(let i=O.flying.length-1;i>=0;i--){
      const f=O.flying[i];
      if(!soar(f,dt,f.place))continue;
      O.flying.splice(i,1);
      if(f.place)settleAt(f.p,f.place);
    }
  };
  // everything on the wing lands where it is (before the world is handed on)
  O.landAll=()=>{
    for(const f of O.flying.splice(0))if(f.place)settleAt(f.p,f.place);
  };

  // who threw something down near here lately? (`fallback` when nobody did)
  O.ownerNear=(p,fallback=me())=>{
    for(let i=O.landed.length-1;i>=0;i--){
      const l=O.landed[i];
      if(O.time-l.t>LANDED_FOR)break;
      if(Math.hypot(l.p[0]-p[0],l.p[1]-p[1],l.p[2]-p[2])<LANDED_NEAR)return l.who;
    }
    return fallback;
  };
  // whose doing a freshly loose piece is
  O.felledBy=()=>O.cutter&&O.time<O.cutter.t?O.cutter.who:null;
  O.isTimber=(body,mass)=>body.cut&&isWood(body)&&mass>150;
  return O;
}
