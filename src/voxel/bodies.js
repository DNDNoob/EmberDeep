// Rigid pieces (docs/voxel.md, "Falling in one piece"): what the support pass finds unsupported leaves the grid as ONE body if it is strong enough to hold
// together, falls with mass, rotation and contacts, and becomes voxels again when it comes to rest. Made things thrown by the player use the same bodies.
// Pure data: no THREE, runs in Node (tools/voxel_test.mjs). Deterministic: the same grid, inputs and step sizes give the same result (seeded random only).
//
// Entry points (where sharing with other players would hook in):
//   claim(indices, seeds)  what the grid calls (G.onLoose) with freshly unsupported voxels
//   spawn(voxels, opts)    put a body in the air (a thrown object)
//   step(dt)               move every body; lands, shatters and re-voxelizes them
//   events                 'fall' | 'impact' | 'shatter' | 'rest', in order, for the caller to drain
import {MATERIALS,MAT,AIR} from './materials.js';
import {LOOSE,THROWN,SETTLED} from './grid.js';
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

const G_ACC=9.8;
const MIN_VOXELS=4,MIN_VOLUME=0.02;   // anything smaller (voxels, m3) just crumbles
const POINTS=500;                      // contact points kept per body
const CONTACTS=48;                     // deepest contacts solved per sub-step
const SUBSTEPS=24;                     // at most this many per step; speed is held to what they can follow
const MAX_AGE=9;                       // seconds: then it is set down wherever it is
const BRITTLE=new Set(['fused','crystal']);
const SIDES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

// does this material hold together as one piece when it falls? Soil, sand and mud do not.
export const rigid=id=>{const m=MATERIALS[id];return id!==AIR&&m.phase==='solid'&&!m.fixture&&m.grip!=='packed'};

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const len=a=>Math.hypot(a[0],a[1],a[2]);
// row-major 3x3 from a unit quaternion [x,y,z,w]
export const matrixOf=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)];
export const rotate=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
const unrotate=(m,v)=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qaxis=(axis,angle)=>{const s=Math.sin(angle/2);return[axis[0]*s,axis[1]*s,axis[2]*s,Math.cos(angle/2)]};
const qnorm=q=>{const l=Math.hypot(...q)||1;return q.map(v=>v/l)};
const inverse3=m=>{
  const [a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=a*A+b*B+c*C||1e-9;
  return[A,c*h-b*i,b*f-c*e,B,a*i-c*g,c*d-a*f,C,b*g-a*h,a*e-b*d].map(v=>v/det);
};
// the quaternion of a rotation matrix whose columns are unit axes
const quatOf=m=>{
  const t=m[0]+m[4]+m[8];let q;
  if(t>0){const s=Math.sqrt(t+1)*2;q=[(m[7]-m[5])/s,(m[2]-m[6])/s,(m[3]-m[1])/s,s/4]}
  else if(m[0]>m[4]&&m[0]>m[8]){const s=Math.sqrt(1+m[0]-m[4]-m[8])*2;q=[s/4,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s]}
  else if(m[4]>m[8]){const s=Math.sqrt(1+m[4]-m[0]-m[8])*2;q=[(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[2]-m[6])/s]}
  else{const s=Math.sqrt(1+m[8]-m[0]-m[4])*2;q=[(m[2]+m[6])/s,(m[5]+m[7])/s,s/4,(m[3]-m[1])/s]}
  return qnorm(q);
};
// the nearest of the 24 square-on orientations, if within `max` radians; else null
export function squared(q,max=0.2){
  const m=matrixOf(q),out=[0,0,0,0,0,0,0,0,0],used=new Set();
  for(let col=0;col<3;col++){
    let best=-1,v=-1;
    for(let row=0;row<3;row++)if(!used.has(row)&&Math.abs(m[row*3+col])>v){v=Math.abs(m[row*3+col]);best=row}
    used.add(best);out[best*3+col]=Math.sign(m[best*3+col])||1;
  }
  let trace=0;for(let k=0;k<9;k++)trace+=m[k]*out[k];
  return Math.acos(clamp((trace-1)/2,-1,1))<=max?quatOf(out):null;
}

export function createBodies(G,{seed=1,max=10,maxVoxels=40000,extra=null}={}){
  const {sx,sy,sz,vs,ox,oy,oz,ids}=G,X=1,Z=sx,Y=sx*sz;
  const rng=mulberry32((seed>>>0||1)^0x6b0d);
  const B={list:[],events:[],cutter:null,avoid:null,nextId:1,time:0};
  const stands=id=>id!==AIR&&(MATERIALS[id].phase==='solid'||MATERIALS[id].phase==='powder');
  // what a body runs into: solid and loose voxels, the floor and walls of the world, and whatever the scene adds
  const hard=(x,y,z)=>y<0||x<0||z<0||x>=sx||z>=sz||(y<sy&&stands(ids[x+sx*(z+sz*y)]));
  const hardAt=(x,y,z)=>hard(Math.floor((x-ox)/vs),Math.floor((y-oy)/vs),Math.floor((z-oz)/vs))||!!extra?.(x,y,z);

  /* ---------- making a body ---------- */
  // voxels: [{x,y,z,id,flags,temp,timer}] on a lattice of edge `size` whose cell (0,0,0) starts at `origin` (world)
  const build=(voxels,{size=vs,origin=[ox,oy,oz]}={})=>{
    let mass=0;const c=[0,0,0],min=[Infinity,Infinity,Infinity],maxi=[-Infinity,-Infinity,-Infinity];
    const volume=size**3*1000;   // liters
    for(const v of voxels){
      const m=MATERIALS[v.id].density*volume;mass+=m;
      for(let a=0;a<3;a++){const q=[v.x,v.y,v.z][a];c[a]+=m*(q+0.5)*size;min[a]=Math.min(min[a],q);maxi[a]=Math.max(maxi[a],q)}
    }
    mass=Math.max(mass,1e-3);
    const local=c.map(v=>v/mass),com=local.map((v,a)=>origin[a]+v);
    const I=[0,0,0,0,0,0,0,0,0],dims=[0,1,2].map(a=>maxi[a]-min[a]+1),occ=new Map();
    const key=(x,y,z)=>(x-min[0])+dims[0]*((z-min[2])+dims[2]*(y-min[1]));
    let R=size;
    voxels.forEach((v,k)=>{
      occ.set(key(v.x,v.y,v.z),k);
      const m=MATERIALS[v.id].density*volume,r=[(v.x+0.5)*size-local[0],(v.y+0.5)*size-local[1],(v.z+0.5)*size-local[2]];
      const rr=dot(r,r),own=m*size*size/6;
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)I[i*3+j]+=m*((i===j?rr:0)-r[i]*r[j])+(i===j?own:0);
      R=Math.max(R,Math.sqrt(rr)+size);
    });
    const has=(x,y,z)=>x>=min[0]&&y>=min[1]&&z>=min[2]&&x<=maxi[0]&&y<=maxi[1]&&z<=maxi[2]&&occ.has(key(x,y,z));
    // contact points: the outer corners, drawn a little inward so a face lying against something does not count, thinned to a budget
    let pts=[];
    for(const v of voxels){
      const open=[[!has(v.x-1,v.y,v.z),!has(v.x+1,v.y,v.z)],[!has(v.x,v.y-1,v.z),!has(v.x,v.y+1,v.z)],[!has(v.x,v.y,v.z-1),!has(v.x,v.y,v.z+1)]];
      for(let i=0;i<2;i++)if(open[0][i])for(let j=0;j<2;j++)if(open[1][j])for(let k=0;k<2;k++)if(open[2][k])
        pts.push([(v.x+(i?0.92:0.08))*size-local[0],(v.y+(j?0.92:0.08))*size-local[1],(v.z+(k?0.92:0.08))*size-local[2]]);
    }
    const all=pts;
    for(let cell=size*Math.max(1.5,Math.sqrt(all.length/POINTS));pts.length>POINTS;cell*=1.3){
      const bucket=new Map();
      for(const p of all){
        const k=Math.floor(p[0]/cell)+1024*(Math.floor(p[1]/cell)+1024*Math.floor(p[2]/cell)),have=bucket.get(k);
        if(!have||dot(p,p)>dot(have,have))bucket.set(k,p);
      }
      pts=[...bucket.values()];
    }
    return{id:B.nextId++,voxels,size,origin,mass,local,com,I,invI:inverse3(I),occ,key,has,min,max:maxi,R,pts,
      leafy:voxels.filter(v=>MATERIALS[v.id].grip==='foliage').length>voxels.length*0.3,
      pos:com.slice(),q:[0,0,0,1],v:[0,0,0],w:[0,0,0],age:0,still:0,touch:0,fallSpeed:0,hitAt:null,hinge:null,kind:'piece',cut:false,quiet:0,onRest:null,onImpact:null};
  };

  // a body of arbitrary blocks, already moving: what a throw uses. opts: size, origin, pos, q, v, w, onImpact(body,speed,point) -> true removes it,
  // onRest(body) (instead of turning back into voxels).
  B.spawn=(voxels,{size,origin=[0,0,0],pos=null,q=null,v=[0,0,0],w=[0,0,0],onImpact=null,onRest=null,kind='object'}={})=>{
    const b=build(voxels,{size,origin});
    if(pos)b.pos=pos.slice();
    if(q)b.q=q.slice();
    Object.assign(b,{v:v.slice(),w:w.slice(),onImpact,onRest,kind});
    B.list.push(b);
    return b;
  };

  // a body somebody else is moving (a shared visit): drawn and pushed out of like any other, never stepped here
  B.ghost=(voxels,opts={})=>{
    const b=build(voxels,opts);
    b.remote=true;b.kind=opts.kind||'piece';
    B.list.push(b);
    return b;
  };

  /* ---------- from the grid ---------- */
  // the freshly unsupported voxels, in face-joined groups of material that holds together
  const groups=indices=>{
    const left=new Set(indices.filter(i=>rigid(ids[i]))),out=[];
    for(const start of [...left].sort((a,b)=>a-b)){
      if(!left.delete(start))continue;
      const g=[start];
      for(let h=0;h<g.length;h++){
        const [x,y,z]=G.xyz(g[h]),i=g[h];
        for(const j of [x>0?i-X:-1,x<sx-1?i+X:-1,z>0?i-Z:-1,z<sz-1?i+Z:-1,y>0?i-Y:-1,y<sy-1?i+Y:-1])if(j>=0&&left.delete(j))g.push(j);
      }
      out.push(g);
    }
    return out;
  };
  // Which way it starts to go. A tall piece tips over at its foot, away from whoever cut it (or toward its overhang); a ledge dips at its free end;
  // a slab cut free all round just drops.
  const launch=(b,cells,seeds)=>{
    const low=b.min[1],foot=b.voxels.filter(v=>(v.y-low)*vs<0.35&&MATERIALS[v.id].grip!=='foliage');
    const base=[0,0],span=[Infinity,-Infinity,Infinity,-Infinity];
    for(const v of foot){
      base[0]+=(v.x+0.5)*vs+ox;base[1]+=(v.z+0.5)*vs+oz;
      span[0]=Math.min(span[0],v.x);span[1]=Math.max(span[1],v.x);span[2]=Math.min(span[2],v.z);span[3]=Math.max(span[3],v.z);
    }
    const height=(b.max[1]-low+1)*vs;
    const width=foot.length?(Math.max(span[1]-span[0],span[3]-span[2])+1)*vs:Infinity;
    if(foot.length){base[0]/=foot.length;base[1]/=foot.length}
    if(height>1.2&&height>width*1.8){
      let dx=b.pos[0]-base[0],dz=b.pos[2]-base[1];
      if(B.cutter&&Math.hypot(base[0]-B.cutter[0],base[1]-B.cutter[1])<6){dx=base[0]-B.cutter[0];dz=base[1]-B.cutter[1];b.cut=true}
      let l=Math.hypot(dx,dz);
      if(l<0.02){const a=rng()*Math.PI*2;dx=Math.cos(a);dz=Math.sin(a);l=1}
      const dir=[dx/l,0,dz/l],out=Math.max(0,...foot.map(v=>((v.x+0.5)*vs+ox-base[0])*dir[0]+((v.z+0.5)*vs+oz-base[1])*dir[2]))+vs*0.5;
      const pivot=[base[0]+dir[0]*out,oy+low*vs,base[1]+dir[2]*out];
      b.hinge={pivot,axis:cross([0,1,0],dir),angle:0,speed:0.4,r:sub(b.pos,pivot)};
      return;
    }
    // where it was joined: the broken cells touching it
    const mine=new Set(cells),root=[0,0,0];let n=0;
    for(const i of seeds){
      if(!SIDES.some(([a,c,d])=>{const [x,y,z]=G.xyz(i);return G.inBounds(x+a,y+c,z+d)&&mine.has(i+a*X+c*Y+d*Z)}))continue;
      const p=G.center(...G.xyz(i));for(let a=0;a<3;a++)root[a]+=p[a];n++;
    }
    if(!n)return;
    const over=[b.pos[0]-root[0]/n,0,b.pos[2]-root[2]/n],l=len(over);
    if(l<0.25)return;
    const axis=cross([0,1,0],over.map(v=>v/l));
    b.w=axis.map(v=>v*clamp(l*0.7,0.2,0.9));
  };
  // Lift unsupported voxels out of the grid as bodies. What is too small, too big, too many or too weak is left to crumble. Returns the new bodies.
  B.claim=(indices,seeds=[])=>{
    const made=[];
    for(const cells of groups(indices).sort((a,b)=>b.length-a.length)){
      const n=cells.length;
      if(B.list.length>=max||n<MIN_VOXELS||n*vs**3<MIN_VOLUME||n>maxVoxels)continue;
      if(cells.every(i=>MATERIALS[ids[i]].grip==='foliage'))continue;
      const voxels=cells.map(i=>{const [x,y,z]=G.xyz(i);return{x,y,z,id:ids[i],flags:G.flags[i]&THROWN,temp:G.temp[i],timer:G.timer[i]}});
      const b=build(voxels);
      for(const v of voxels)G.set(v.x,v.y,v.z,AIR);
      launch(b,cells,seeds);
      B.list.push(b);made.push(b);
      B.events.push({type:'fall',body:b,mass:b.mass,point:b.pos.slice(),material:main(b)});
    }
    return made;
  };
  G.onLoose=B.claim;
  // the material that makes up most of a body, foliage aside
  const main=b=>{
    const n=new Map();
    for(const v of b.voxels)if(MATERIALS[v.id].grip!=='foliage')n.set(v.id,(n.get(v.id)||0)+1);
    let best=b.voxels[0].id,m=0;
    for(const [id,c] of n)if(c>m){m=c;best=id}
    return MATERIALS[best];
  };
  B.materialOf=main;

  /* ---------- motion ---------- */
  const worldPoint=(b,m,p,pos=b.pos)=>add(pos,rotate(m,p));
  const invInertia=(b,m,v)=>rotate(m,rotate(b.invI,unrotate(m,v)));
  const impulse=(b,m,r,j)=>{b.v=add(b.v,j,1/b.mass);b.w=add(b.w,invInertia(b,m,cross(r,j)))};
  const give=(b,m,r,d)=>1/b.mass+dot(cross(invInertia(b,m,cross(r,d)),r),d);   // how far a unit impulse along d changes the speed there
  // the face a point came in through: from the cell it was in to the cell it is in, the first open one, upward first
  const faceOf=(p,was)=>{
    const c=[Math.floor((p[0]-ox)/vs),Math.floor((p[1]-oy)/vs),Math.floor((p[2]-oz)/vs)],o=[ox,oy,oz];
    for(const a of [1,0,2]){
      const before=Math.floor((was[a]-o[a])/vs);
      if(before===c[a])continue;
      const step=Math.sign(before-c[a]),q=c.slice();q[a]+=step;
      if(hard(...q))continue;
      const n=[0,0,0];n[a]=step;
      const face=o[a]+(c[a]+(step>0?1:0))*vs;
      return{n,depth:clamp((face-p[a])*step,0,vs)};
    }
    // it started the step inside: up, gently
    return{n:[0,1,0],depth:Math.min(vs*0.25,(oy+(c[1]+1)*vs)-p[1])};
  };
  const wetAt=p=>{const c=G.cellOf(...p),id=G.get(...c);return id!==AIR&&MATERIALS[id].phase==='liquid'};

  // one sub-step of a body that tips at its foot. Returns false once it has let go.
  const hingeStep=(b,h)=>{
    const g=b.hinge,a=g.axis;
    const spin=qaxis(a,g.angle),r=rotate(matrixOf(spin),g.r);
    const torque=dot(cross(r,[0,-b.mass*G_ACC,0]),a),m=matrixOf(spin),Ia=dot(a,rotate(m,rotate(b.I,unrotate(m,a))));
    const d=sub(r,a.map(v=>v*dot(r,a))),acc=torque/(Ia+b.mass*dot(d,d));
    g.speed+=Math.max(acc,0.25)*h;
    g.angle+=g.speed*h;
    const q=qaxis(a,g.angle),m2=matrixOf(q),pos=add(g.pivot,rotate(m2,g.r));
    b.q=q;b.pos=pos;
    let touched=false;
    for(const p of b.pts){
      const w=worldPoint(b,m2,p);
      if(len(sub(w,g.pivot))>0.8&&hardAt(...w)){touched=true;break}
    }
    if(touched||g.angle>1.5){
      b.w=a.map(v=>v*g.speed);b.v=cross(b.w,sub(b.pos,g.pivot));b.hinge=null;
    }
    return true;
  };
  const freeStep=(b,h)=>{
    b.v[1]-=G_ACC*h;
    if(wetAt(b.pos)){const k=Math.exp(-h*2.5);b.v=b.v.map(v=>v*k);b.w=b.w.map(v=>v*k)}
    const prev=b.pos.slice(),m0=matrixOf(b.q);
    b.pos=add(b.pos,b.v,h);
    const turn=len(b.w);
    if(turn>1e-6)b.q=qnorm(qmul(qaxis(b.w.map(v=>v/turn),turn*h),b.q));
    const m=matrixOf(b.q),hits=[];
    for(const p of b.pts){
      const w=worldPoint(b,m,p);
      if(!hardAt(...w))continue;
      const {n,depth}=faceOf(w,worldPoint(b,m0,p,prev));
      hits.push({r:sub(w,b.pos),n,depth,w});
    }
    if(!hits.length)return;
    b.touch=0.15;
    hits.sort((p,q)=>q.depth-p.depth);
    if(hits.length>CONTACTS){const step=hits.length/CONTACTS,some=Array.from({length:CONTACTS},(_,i)=>hits[Math.floor(i*step)]);hits.length=0;hits.push(...some)}
    let hardest=0,where=null;
    for(const c of hits){
      const s=-dot(add(b.v,cross(b.w,c.r)),c.n);
      if(s>hardest){hardest=s;where=c.w}
    }
    for(let it=0;it<4;it++)for(const c of hits){
      const vp=add(b.v,cross(b.w,c.r)),vn=dot(vp,c.n);
      if(vn>=0)continue;
      const j=-vn/give(b,m,c.r,c.n);
      impulse(b,m,c.r,c.n.map(v=>v*j));
      const v2=add(b.v,cross(b.w,c.r)),t=add(v2,c.n,-dot(v2,c.n)),sp=len(t);
      if(sp<1e-4)continue;
      const d=t.map(v=>-v/sp),jt=Math.min(sp/give(b,m,c.r,d),j*0.7);
      impulse(b,m,c.r,d.map(v=>v*jt));
    }
    // out of what it sank into
    const push=[0,0,0],back=[0,0,0];
    for(const c of hits)for(let a=0;a<3;a++){const d=c.n[a]*c.depth;if(d>push[a])push[a]=d;if(d<back[a])back[a]=d}
    b.pos=b.pos.map((v,a)=>v+(push[a]+back[a])*0.6);
    // a crown of leaves drags and catches, so a tree does not roll about on it
    const damp=Math.exp(-h*(b.leafy?5:hits.length>3?2.5:0.8));
    b.v=b.v.map(v=>v*damp);b.w=b.w.map(v=>v*damp);
    if(hardest>1.2&&b.quiet<=0){
      b.quiet=0.25;
      if(hardest>b.fallSpeed){b.fallSpeed=hardest;b.hitAt=where}
      B.events.push({type:'impact',body:b,mass:b.mass,speed:hardest,point:where,material:main(b)});
      if(b.onImpact?.(b,hardest,where))b.dead=true;
      else if(b.kind==='piece'&&hardest>2.5&&BRITTLE.has(main(b).grip))shatter(b,where);
    }
  };

  /* ---------- back into the grid ---------- */
  const occupied=(x,y,z,taken)=>hard(x,y,z)||y>=sy||taken.has(x+sx*(z+sz*y))||!!B.avoid?.(x,y,z)||!!extra?.(ox+(x+0.5)*vs,oy+(y+0.5)*vs,oz+(z+0.5)*vs);
  // Where the body's voxels go: the cells whose centers fall inside it, with exactly as many voxels of each material as it had. Cells that are taken
  // are made up from the nearest open ones, lowest first. -> Map(cell index -> source voxel)
  const lay=b=>{
    let q=b.q,pos=b.pos;
    const flat=squared(q);
    if(flat){
      q=flat;
      // line its voxel centers up with the grid's
      const v=b.voxels[0],at=add(pos,rotate(matrixOf(q),[(v.x+0.5)*b.size-b.local[0],(v.y+0.5)*b.size-b.local[1],(v.z+0.5)*b.size-b.local[2]]));
      const snap=at.map((w,a)=>{const o=[ox,oy,oz][a];return o+(Math.floor((w-o)/vs)+0.5)*vs-w});
      pos=add(pos,snap);
    }
    const m=matrixOf(q),want=new Map();
    for(const v of b.voxels){let l=want.get(v.id);if(!l)want.set(v.id,l=[]);l.push(v)}
    const used=new Map(),out=new Map();
    const lo=[0,1,2].map(a=>Math.floor((pos[a]-b.R-[ox,oy,oz][a])/vs)),hi=[0,1,2].map(a=>Math.floor((pos[a]+b.R-[ox,oy,oz][a])/vs));
    const inside=[];   // cells the shape covers, taken or not
    const k0=1/b.size,[l0,l1,l2]=b.local,min=b.min,mx=b.max;
    for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)for(let x=lo[0];x<=hi[0];x++){
      // (written out: a big piece asks this of a hundred thousand cells in one frame)
      const px=ox+(x+0.5)*vs-pos[0],py=oy+(y+0.5)*vs-pos[1],pz=oz+(z+0.5)*vs-pos[2];
      const a=Math.floor((m[0]*px+m[3]*py+m[6]*pz+l0)*k0+1e-6);if(a<min[0]||a>mx[0])continue;
      const c=Math.floor((m[1]*px+m[4]*py+m[7]*pz+l1)*k0+1e-6);if(c<min[1]||c>mx[1])continue;
      const d=Math.floor((m[2]*px+m[5]*py+m[8]*pz+l2)*k0+1e-6);if(d<min[2]||d>mx[2])continue;
      const n0=b.occ.get(b.key(a,c,d));
      if(n0===undefined)continue;
      const src=b.voxels[n0];
      inside.push([x,y,z]);
      if(occupied(x,y,z,out))continue;
      const n=used.get(src.id)||0,list=want.get(src.id);
      if(n<list.length){out.set(x+sx*(z+sz*y),list[n]);used.set(src.id,n+1)}
    }
    const rest=[];
    for(const [id,list] of want)rest.push(...list.slice(used.get(id)||0));
    if(!rest.length)return out;
    // grow outward from the shape until everything has a place
    const seen=new Set();let front=[];
    const see=(x,y,z,next)=>{
      if(x<0||y<0||z<0||x>=sx||y>=sy||z>=sz)return;
      const i=x+sx*(z+sz*y);
      if(!seen.has(i)){seen.add(i);next.push([x,y,z,i])}
    };
    if(inside.length)for(const [x,y,z] of inside)see(x,y,z,front);
    else see(...G.cellOf(...pos).map((v,a)=>clamp(v,0,[sx,sy,sz][a]-1)),front);
    let k=0;
    for(let ring=0;ring<40&&front.length&&k<rest.length;ring++){
      front.sort((p,q2)=>p[3]-q2[3]);
      const next=[];
      for(const [x,y,z,i] of front){
        if(k<rest.length&&!occupied(x,y,z,out))out.set(i,rest[k++]);
        for(const [a,c,d] of SIDES)see(x+a,y+c,z+d,next);
      }
      front=next;
    }
    return out;
  };
  // every face-joined part drops until something is under it, so nothing is left hanging
  const ground=cells=>{
    const left=new Set(cells.keys()),parts=[];
    for(const start of [...cells.keys()].sort((a,b)=>a-b)){
      if(!left.delete(start))continue;
      const part=[start];
      for(let h=0;h<part.length;h++){
        const i=part[h],[x,y,z]=G.xyz(i);
        for(const j of [x>0?i-X:-1,x<sx-1?i+X:-1,z>0?i-Z:-1,z<sz-1?i+Z:-1,i-Y,i+Y])if(j>=0&&left.delete(j))part.push(j);
      }
      parts.push(part);
    }
    const out=new Map(cells);
    for(const part of parts){   // already sorted bottom-up by their lowest cell
      for(const i of part)out.delete(i);
      let drop=0;
      while(part.every(i=>{const j=i-(drop+1)*Y;if(j<0)return false;const [x,y,z]=G.xyz(j);return!occupied(x,y,z,out)}))drop++;
      for(const i of part)out.set(i-drop*Y,cells.get(i));
    }
    return out;
  };
  // write voxels, moving any liquid in the way up and out
  const write=(cells,flagsOf)=>{
    const wet=[];
    for(const [i,v] of cells){
      const [x,y,z]=G.xyz(i),was=ids[i];
      if(was&&MATERIALS[was].phase==='liquid')wet.push({i,id:was,temp:G.temp[i]});
      const flags=flagsOf(v,i);
      G.set(x,y,z,v.id,flags,rng);
      G.temp[i]=v.temp;G.timer[i]=v.timer||G.timer[i];
      if(!(flags&LOOSE))G.loosened.push(i);
    }
    for(const w of wet){
      const [x,y,z]=G.xyz(w.i);
      let done=false;
      for(let r=0;r<12&&!done;r++)for(let dy=0;dy<=r&&!done;dy++)for(let dz=-r;dz<=r&&!done;dz++)for(let dx=-r;dx<=r&&!done;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dz),dy)!==r||!G.inBounds(x+dx,y+dy,z+dz)||ids[G.idx(x+dx,y+dy,z+dz)]!==AIR)continue;
        G.set(x+dx,y+dy,z+dz,w.id,0,rng);G.temp[G.idx(x+dx,y+dy,z+dz)]=w.temp;G.timer[G.idx(x+dx,y+dy,z+dz)]=120;done=true;
      }
    }
  };
  // brittle pieces burst into loose voxels flung a little way from where they struck
  const shatter=(b,at)=>{
    const cells=lay(b),out=new Map(),c=G.cellOf(...at);
    for(const [i,v] of cells){
      const [x,y,z]=G.xyz(i),dx=x-c[0],dz=z-c[2],l=Math.hypot(dx,dz)||1,far=Math.floor(rng()*0.7/vs);
      const nx=Math.round(x+dx/l*far),nz=Math.round(z+dz/l*far);
      const j=G.inBounds(nx,y,nz)&&!occupied(nx,y,nz,out)&&!cells.has(G.idx(nx,y,nz))?G.idx(nx,y,nz):i;
      out.set(j,v);
    }
    write(out,v=>v.flags|LOOSE);
    b.dead=true;
    B.events.push({type:'shatter',body:b,mass:b.mass,point:at,material:main(b),count:out.size});
  };
  // at rest: voxels again. Hard landings break something off, according to what it is.
  const rest=b=>{
    b.dead=true;
    if(b.onRest){b.onRest(b);B.events.push({type:'rest',body:b,mass:b.mass,point:b.pos.slice(),material:main(b)});return}
    const laid=lay(b),broken=new Map(),grip=main(b).grip,at=b.hitAt,speed=b.fallSpeed;
    if(at&&speed>3){
      const near=(i,r)=>{const p=G.center(...G.xyz(i));return len(sub(p,at))<r};
      for(const [i,v] of laid){
        const m=MATERIALS[v.id];
        // leaves come off a tree; the far end of a branch may snap; hard rock chips where it struck
        if(m.grip==='foliage'){if(rng()<(near(i,0.9)?0.35:0.06))broken.set(i,v)}
        else if(m.grip==='fiber'){if(speed>4&&near(i,0.3))broken.set(i,v)}
        else if(grip==='interlocked'&&speed>4.5&&near(i,clamp(speed*0.05,0.2,0.55)))broken.set(i,v);
      }
    }
    // what stays joined settles first; what broke off lies on it or beside it and falls by itself
    for(const i of broken.keys())laid.delete(i);
    const cells=ground(laid);
    for(let [i,v] of broken){   // (only read here: adding to it while walking it would set the same voxel down again and again)
      while(i+Y<G.n&&(cells.has(i)||occupied(...G.xyz(i),cells)))i+=Y;
      cells.set(i,v);
    }
    const loose=new Set([...broken.values()]);
    write(cells,v=>v.flags|(loose.has(v)?LOOSE:SETTLED));
    B.events.push({type:'rest',body:b,mass:b.mass,point:b.pos.slice(),material:main(b),count:cells.size,broken:broken.size});
  };

  // move every body by dt seconds
  B.step=dt=>{
    dt=Math.min(dt,1/20);B.time+=dt;
    for(const b of B.list){
      if(b.dead||b.remote)continue;
      // while someone is listening (share.js), a piece that ends keeps the cells it left behind in b.laid
      const laid=G.record=G.changed?new Set():null;
      advance(b,dt);
      G.record=null;
      if(b.dead)b.laid=laid;
    }
    if(B.list.some(b=>b.dead))B.list=B.list.filter(b=>!b.dead);
  };
  const advance=(b,dt)=>{
    b.age+=dt;b.quiet-=dt;
    const reach=Math.min(vs,b.size*2)*0.7,fastest=()=>(b.hinge?b.hinge.speed*(b.R+len(b.hinge.r))+1:len(b.v)+len(b.w)*b.R+G_ACC*dt);
    const n=clamp(Math.ceil(fastest()*dt/reach),1,SUBSTEPS),h=dt/n;
    // never faster than the sub-steps can follow, so nothing passes through
    const limit=SUBSTEPS*reach/dt,sp=len(b.v);
    if(sp>limit)b.v=b.v.map(v=>v*limit/sp);
    const turn=len(b.w),most=Math.min(14,limit/b.R);
    if(turn>most)b.w=b.w.map(v=>v*most/turn);
    for(let k=0;k<n&&!b.dead;k++){if(b.hinge)hingeStep(b,h);else freeStep(b,h)}
    if(b.dead)return;
    b.touch-=dt;
    b.still=!b.hinge&&b.touch>0&&len(b.v)<0.25&&len(b.w)<0.3?b.still+dt:0;
    // ...or rocking in place: hardly moved or turned for half a second
    let parked=false;
    if(b.hinge||b.touch<=0||!b.anchor||len(sub(b.pos,b.anchor.pos))>vs*0.5||Math.abs(b.q.reduce((t,v,a)=>t+v*b.anchor.q[a],0))<0.999)b.anchor={pos:b.pos.slice(),q:b.q.slice(),at:b.age};
    else parked=b.age-b.anchor.at>0.5;
    if(b.still>0.3||parked||b.age>MAX_AGE||b.pos[1]<oy-1)rest(b);
  };

  // is the world point inside a body?
  B.inside=(b,p,m=matrixOf(b.q))=>{
    const l=unrotate(m,sub(p,b.pos));
    return b.has(...l.map((v,a)=>Math.floor((v+b.local[a])/b.size)));
  };
  // how far to move a standing person (feet at x,y,z) this frame so that no falling piece is in them: [dx,dz], gentle
  B.pushOut=(x,y,z,radius=0.28,height=1.7,speed=0.06)=>{
    let dx=0,dz=0;
    for(const b of B.list){
      if(b.kind!=='piece'||Math.hypot(b.pos[0]-x,b.pos[2]-z)>b.R+radius||b.pos[1]-b.R>y+height||b.pos[1]+b.R<y)continue;
      const m=matrixOf(b.q);
      for(let q=0.25;q<height;q+=0.35)for(let k=0;k<9;k++){
        const a=k*Math.PI/4,r=k<8?radius:0,ex=Math.cos(a)*r,ez=Math.sin(a)*r;
        if(!B.inside(b,[x+ex,y+q,z+ez],m))continue;
        if(r){dx-=ex/r;dz-=ez/r}
        else{const l=Math.hypot(x-b.pos[0],z-b.pos[2])||1;dx+=(x-b.pos[0])/l;dz+=(z-b.pos[2])/l}
      }
    }
    const l=Math.hypot(dx,dz);
    return l>0?[dx/l*speed,dz/l*speed]:[0,0];
  };
  return B;
}
export const isWood=b=>b.voxels.some(v=>v.id===MAT.wood)&&b.voxels.some(v=>v.id===MAT.leaf);
