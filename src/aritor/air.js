// Aritor as something flown over: how high everything stands, where a dragon can set down, and walking about on a roof. Pure (the plan and the
// landmark builders, no DOM), so node can fly it. This is the `air` that src/flight.js asks (floor, clear, spot, push).
//
// The city is a height field here: under a bridge, an arch or a colonnade is not somewhere to fly. Houses are worked out from their lots with
// the very roof that is drawn (roofOf, houses.js); the great buildings, whose shapes are nobody's box, are read off their own middle models.
import {CHUNK,WORLD,LAND,chunkAt,chunkIJ} from './config.js';
import {LOT,FLAG,TREE,toWorld} from './plan.js';
import {leadsOut} from './fly.js';
import {prepareIsle} from './isles.js';
import {FLOOR,roofHeight} from './material.js';
import {LANDMARKS} from '../assets/aritor-landmarks.js';
import * as PROPS from '../assets/aritor-props.js';
import {clamp,lerp,smoothstep} from '../lib/math.js';

const CX=WORLD.x0,CZ=WORLD.z0;
// the island and the water round it: as far as anyone flies
const X0=LAND.x0,Z0=LAND.z0,X1=WORLD.x0+WORLD.size,Z1=LAND.z1;
export const EDGE=300;   // how far past that the lake wind lets a dragon go
const EAVE=0.42;
// crowns by tree kind (trees.js SHAPE): half width and top, a little inside what is drawn, so that leaves may be brushed
const CROWN=[[3.0,8.4],[2.8,9.6],[0.9,9.6],[2.2,4.4],[0.9,1.3]];
const LANTERN=3.2;

// The top of a model as a grid of heights in the place's own frame, -Infinity where there is nothing
export function heightGrid(g,cell){
  g.computeBoundingBox();const {min,max}=g.boundingBox,nx=Math.max(1,Math.ceil((max.x-min.x)/cell)),nz=Math.max(1,Math.ceil((max.z-min.z)/cell));
  const H=new Float32Array(nx*nz).fill(-Infinity),p=g.attributes.position.array,I=g.index.array;
  const put=(x,y,z)=>{const i=clamp((x-min.x)/cell|0,0,nx-1),j=clamp((z-min.z)/cell|0,0,nz-1),k=j*nx+i;if(y>H[k])H[k]=y};
  for(let t=0;t<I.length;t+=3){
    const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,V=[[p[a],p[a+1],p[a+2]],[p[b],p[b+1],p[b+2]],[p[c],p[c+1],p[c+2]]];
    // its edges, so that walls and thin things count, then the cells inside it
    for(let e=0;e<3;e++){const u=V[e],v=V[(e+1)%3],n=Math.ceil(Math.hypot(v[0]-u[0],v[2]-u[2])/(cell*0.7))||1;for(let i=0;i<=n;i++){const k=i/n;put(lerp(u[0],v[0],k),lerp(u[1],v[1],k),lerp(u[2],v[2],k))}}
    const [A,B,C]=V,det=(B[0]-A[0])*(C[2]-A[2])-(C[0]-A[0])*(B[2]-A[2]);if(Math.abs(det)<cell*cell*0.2)continue;
    const i0=Math.max(0,Math.floor((Math.min(A[0],B[0],C[0])-min.x)/cell)),i1=Math.min(nx-1,Math.floor((Math.max(A[0],B[0],C[0])-min.x)/cell));
    const j0=Math.max(0,Math.floor((Math.min(A[2],B[2],C[2])-min.z)/cell)),j1=Math.min(nz-1,Math.floor((Math.max(A[2],B[2],C[2])-min.z)/cell));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=min.x+(i+0.5)*cell-A[0],z=min.z+(j+0.5)*cell-A[2],u=(x*(C[2]-A[2])-(C[0]-A[0])*z)/det,v=((B[0]-A[0])*z-x*(B[2]-A[2]))/det;
      if(u<0||v<0||u+v>1)continue;const y=A[1]+(B[1]-A[1])*u+(C[1]-A[1])*v,k=j*nx+i;if(y>H[k])H[k]=y}
  }
  return {H,nx,nz,cell,x0:min.x,z0:min.z,x1:max.x,z1:max.z,top:max.y};
}

export function createAir(P,walk){
  const A={tide:0,boats:null,ready:false};
  const lots=new Map(),crowns=new Map(),posts=new Map(),great=[];
  const file=(map,x,z,r,o)=>{for(let i=Math.floor((x-r-CX)/CHUNK);i<=(x+r-CX)/CHUNK;i++)for(let j=Math.floor((z-r-CZ)/CHUNK);j<=(z+r-CZ)/CHUNK;j++){
    const k=chunkIJ(i,j);if(k<0)continue;(map.get(k)||map.set(k,[]).get(k)).push(o)}};
  const fract=v=>v-Math.floor(v);
  // everything filed by chunk; the great buildings a model at a time. Step it in idle time; until it is done they are plain boxes.
  A.prepare=function*(){
    for(let i=0;i<P.lots.length;i+=LOT){
      const L=P.lots,w=L[i+3],d=L[i+4],style=L[i+7],flat=!!(L[i+11]&FLAG.flat)||style===6,hip=!flat&&(style===2||style===5||fract(L[i+8]*11.3)<0.28);
      const wall=L[i+2]+L[i+6]*FLOOR;
      file(lots,L[i],L[i+1],Math.hypot(w,d)/2+EAVE,{x:L[i],z:L[i+1],co:Math.cos(L[i+5]),si:Math.sin(L[i+5]),hw:w/2,hd:d/2,wall,flat,hip,turn:d>w,rise:roofHeight(w,d)});
      if(i%(LOT*4000)===0)yield}
    const T=P.trees;for(let i=0;i<T.length;i+=TREE){const s=T[i+3],[r,h]=CROWN[T[i+4]]||CROWN[0];file(crowns,T[i],T[i+2],r*s,{x:T[i],z:T[i+2],r:r*s,top:T[i+1]+h*s});if(i%(TREE*8000)===0)yield}
    for(let i=0;i<P.lanterns.length;i+=4)file(posts,P.lanterns[i],P.lanterns[i+2],0.4,{x:P.lanterns[i],z:P.lanterns[i+2],r:0.4,top:P.lanterns[i+1]+LANTERN});
    for(const s of P.solids)file(posts,s.x,s.z,s.r??Math.hypot(s.w,s.d)/2,s);
    yield;
    // the farm islands: their trees, their woven branches (low at the foot, high in the middle) and their roofs
    for(const I of P.isles||[]){const L=yield*prepareIsle(I),crown=(x,z,r,top)=>file(crowns,I.x+x,I.z+z,r,{x:I.x+x,z:I.z+z,r,top});
      for(const t of L.trees)crown(t.x,t.z,2.7*t.s,t.y+7.4*t.s);
      for(const d of L.domes)for(const [q,h] of [[1,0.42],[0.86,0.75],[0.6,1]])crown(d.x,d.z,d.r*q,d.y+d.h*h+0.6);
      for(const h of L.huts)crown(h.x,h.z,Math.hypot(h.w,h.d)/2+0.4,h.y+4.4);yield}
    const same=new Map();
    for(const p of P.places){
      const mark=p.id==='townmark',build=mark?()=>p.mark==='guardhouse'?PROPS.guardhouse({seed:3}):PROPS.townmark({mark:p.mark,seed:1,trees:false})
        :p.id==='square'?()=>PROPS.square({seed:3,lod:1,trees:false}):LANDMARKS[p.id]&&p.id!=='quad'?()=>LANDMARKS[p.id].build({...p,seed:p.seed??1,lod:1}):null;
      if(!build)continue;
      const key=mark?'mark '+p.mark:p.id==='belltower'?p.id:null;let G=key&&same.get(key);
      if(!G){const g=build();G=heightGrid(g,Math.max(p.w||0,p.d||0,(p.r||0)*2)>150?1.5:0.8);g.dispose();if(key)same.set(key,G)}
      const r=Math.hypot(Math.max(-G.x0,G.x1),Math.max(-G.z0,G.z1));
      great.push({p,G,r,co:Math.cos(p.yaw||0),si:Math.sin(p.yaw||0)});yield}
    A.ready=true;
  };

  // one roof of a street, or -Infinity off it
  const roofAt=(q,x,z)=>{
    const dx=x-q.x,dz=z-q.z;let lx=Math.abs(dx*q.co-dz*q.si),lz=Math.abs(dx*q.si+dz*q.co);if(lx>q.hw+EAVE||lz>q.hd+EAVE)return -Infinity;
    if(q.flat)return q.wall+(lx>q.hw-0.3||lz>q.hd-0.3?0.95:0.06);
    // along the ridge and across it
    const [a,b,la,lb]=q.turn?[lz,lx,q.hd,q.hw]:[lx,lz,q.hw,q.hd],ins=q.hip?Math.min(lb,la*0.9):0;
    let k=1-b/lb;if(ins)k=Math.min(k,(la-a)/ins);
    return q.wall+q.rise*Math.min(1,k)+0.1;
  };
  const sample=(e,x,z)=>{
    const {p,G}=e,dx=x-p.x,dz=z-p.z;if(dx*dx+dz*dz>e.r*e.r)return -Infinity;
    const lx=(dx*e.co-dz*e.si-G.x0)/G.cell,lz=(dx*e.si+dz*e.co-G.z0)/G.cell;if(lx<0||lz<0||lx>=G.nx||lz>=G.nz)return -Infinity;
    // smooth between cells that belong together, stepped between those that do not
    const at=G.H[(lz|0)*G.nx+(lx|0)],fx=lx-0.5,fz=lz-0.5,i=Math.floor(fx),j=Math.floor(fz);if(at===-Infinity)return at;
    if(i<0||j<0||i>=G.nx-1||j>=G.nz-1)return at+p.y;
    const a=G.H[j*G.nx+i],b=G.H[j*G.nx+i+1],c=G.H[(j+1)*G.nx+i],d=G.H[(j+1)*G.nx+i+1],lo=Math.min(a,b,c,d),hi=Math.max(a,b,c,d);
    return p.y+(hi-lo<1.6*G.cell?lerp(lerp(a,b,fx-i),lerp(c,d,fx-i),fz-j):at);
  };
  const inside=(s,x,z,m=0)=>{const dx=x-s.x,dz=z-s.z;if(s.r!==undefined)return dx*dx+dz*dz<(s.r+m)**2;const co=Math.cos(s.yaw),si=Math.sin(s.yaw);return Math.abs(dx*co-dz*si)<s.w/2+m&&Math.abs(dx*si+dz*co)<s.d/2+m};
  // the roofs over (x,z): houses and great buildings, or -Infinity
  const roof=A.roof=(x,z)=>{
    let top=-Infinity;const k=chunkAt(x,z);
    for(const q of lots.get(k)||[]){const h=roofAt(q,x,z);if(h>top)top=h}
    for(const e of great){const h=sample(e,x,z);if(h>top)top=h}
    return top;
  };
  const land=(x,z)=>walk.ground(clamp(x,X0+3,X1-3),clamp(z,Z0+3,Z1-3));
  const small=(x,z)=>{let top=-Infinity;const k=chunkAt(x,z);for(const s of posts.get(k)||[])if(s.top>top&&inside(s,x,z))top=s.top;return Math.max(top,P.growth?P.growth.low(x,z):-Infinity)};
  const leaves=(x,z)=>{let top=-Infinity;const k=chunkAt(x,z);for(const c of crowns.get(k)||[])if(c.top>top&&inside(c,x,z))top=c.top;return Math.max(top,P.growth?P.growth.crowns(x,z):-Infinity)};
  const masts=(x,z)=>{let top=-Infinity;for(const b of A.boats?.()||[])if((x-b.x)**2+(z-b.z)**2<b.r*b.r)top=Math.max(top,b.top);return top};
  A.floor=(x,z)=>Math.max(A.tide,land(x,z),roof(x,z),small(x,z),leaves(x,z),masts(x,z));
  // the same without the leaves, which a camera may brush through
  A.hard=(x,z)=>Math.max(A.tide,land(x,z),roof(x,z),small(x,z));
  // a thousand feet, and as much again over the hills in the middle of the island (country/map.js SUMMITS)
  A.ceiling=(x,z)=>304.8+(P.country?230*smoothstep(4600,2000,Math.hypot(x+11200,z-4500)):0);
  A.water=(x,z)=>land(x,z)<A.tide-0.05;
  A.clear=(x,z)=>A.water(x,z)?1.9:1.3;
  // the lake wind: past the edge of the island's waters it leans harder and harder on whatever is going out
  A.push=b=>{
    const out=[[X0-b.x,-1,0],[b.x-X1,1,0],[Z0-b.z,0,-1],[b.z-Z1,0,1]];let held=0;
    for(const [d,x,z] of out){if(d<=0)continue;const k=clamp(d/EDGE,0,1),v=x?b.vx*x:b.vz*z;held=Math.max(held,k);const lim=60*(1-k)**1.5;if(v>lim){if(x)b.vx=x*lim;else b.vz=z*lim}if(d>EDGE){if(x)b.vx=-x*4;else b.vz=-z*4}}
    return held;
  };

  /* ---------- setting down ---------- */
  const FEET=[[1.7,1.1],[1.7,-1.1],[-1.9,1.1],[-1.9,-1.1]];
  // how the four feet stand at (x,z): the middle height, and how far that tips it (nose up, right side down)
  A.tilt=(x,z,yaw)=>{
    const s=Math.sin(yaw),c=Math.cos(yaw),h=FEET.map(([f,r])=>A.floor(x+s*f+c*r,z-c*f+s*r)),[a,b,d,e]=h,L=3.6,W=2.2;   // front right, front left, back right, back left
    const nose=(a+b-d-e)/2/L,side=(b+e-a-d)/2/W,y=(a+b+d+e)/4;
    return {y,nose,side,pitch:Math.atan(nose),roll:Math.atan(side),off:Math.max(...h.map((v,i)=>Math.abs(v-y-nose*(FEET[i][0]+0.1)+side*FEET[i][1])))};
  };
  // a place for the four feet: how high they stand and how it leans there, or null
  A.perch=(x,z,yaw)=>{
    const top=A.floor(x,z),ground=land(x,z);if(top<=A.tide+0.25)return null;
    const s=Math.sin(yaw),c=Math.cos(yaw),at=(f,r)=>A.floor(x+s*f+c*r,z-c*f+s*r);
    const onRoof=roof(x,z)>=top-0.05&&top>ground+1.5;
    if(!onRoof&&(top>ground+0.3||!walk.inside(x,z)||!walk.land(x,z)))return null;
    const t=A.tilt(x,z,yaw);if(t.off>0.35||Math.abs(t.nose)>0.42||Math.abs(t.side)>0.5||t.y<=A.tide+0.25)return null;
    if(!onRoof){if(Math.abs(t.nose)>0.25||Math.abs(t.side)>0.3)return null;for(const [f,r] of FEET)if(!walk.land(x+s*f+c*r,z-c*f+s*r))return null}
    // nothing standing where the belly, the neck and the tail go
    for(const [f,r,up] of [[0,0,0.75],[1,0,0.8],[-1,0,0.8],[1.8,0,0.8],[-1.9,0,0.8],[2.6,0,0.9],[-2.8,0,0.9],[0,1.9,0.9],[0,-1.9,0.9],[1.6,1.9,0.9],[1.6,-1.9,0.9],[-1.8,1.9,0.9],[-1.8,-1.9,0.9],[4.6,0,1.9],[-5,0,1.0],[5.6,0,2.4],[-6.6,0,0.9]])if(at(f,r)>t.y+f*t.nose-r*t.side+up)return null;
    return {x,y:t.y,z,yaw,roof:onRoof,pitch:t.pitch,roll:t.roll};
  };
  // where the rider can stand beside it
  A.beside=q=>{
    const s=Math.sin(q.yaw),c=Math.cos(q.yaw);
    for(const [f,r] of [[0.4,-1.9],[0.4,1.9],[1.6,-1.9],[1.6,1.9],[-1.2,-2],[-1.2,2],[0.4,-2.6],[0.4,2.6],[3.4,-1.6],[3.4,1.6]]){
      const x=q.x+s*f+c*r,z=q.z-c*f+s*r;
      if(q.roof){const h=A.stand(x,z);if(h!==null&&Math.abs(h-q.y)<2.4)return {x,z,y:h,roof:true}}
      else if(walk.allowed(x,z,x,z)&&!walk.blocked(x,z)&&Math.abs(walk.ground(x,z)-q.y)<1.3)return {x,z,y:walk.ground(x,z),roof:false};
    }
    return null;
  };
  const YAWS=[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2];
  A.good=(x,z,yaw)=>{const q=A.perch(x,z,yaw);if(!q)return null;const by=A.beside(q);if(!by)return null;return q.roof||leadsOut(walk,by.x,by.z,10)?q:null};
  // the nearest good place, nearer `y` first when it is a toss-up; far: how wide to look
  A.spot=(x,z,yaw,y=1e9,far=48)=>{
    let best=null,cost=Infinity;
    for(let r=0;r<=far&&r*1<cost;r+=r<12?1.5:2.5){const n=r?Math.ceil(Math.PI*2*r/2.5):1;
      for(let i=0;i<n;i++){const a=yaw+i/n*Math.PI*2,px=x+Math.sin(a)*r,pz=z-Math.cos(a)*r;
        if(px<X0+12||px>X1-12||pz<Z0+12||pz>Z1-12)continue;const top=A.floor(px,pz);if(top<=A.tide+0.25)continue;
        // a roof well above is not down
        const c=r+Math.max(0,top-y)*4;if(c>=cost)continue;
        for(const t of YAWS){const q=A.good(px,pz,yaw+t);if(q){best=q;cost=c;break}}}}
    return best;
  };

  /* ---------- on a roof ---------- */
  // what one stands on up there, or null where there is no roof
  A.stand=(x,z)=>{const h=roof(x,z);return h>land(x,z)+1.2?h:null};
  // a step across a roof: only onto more of the same roof, so nobody walks off the edge
  A.collide=(b,from)=>{
    const a=A.stand(from.x,from.z),ok=(x,z)=>{const h=A.stand(x,z),d=Math.hypot(x-from.x,z-from.z);return h!==null&&a!==null&&Math.abs(h-a)<=0.3+d*1.5&&small(x,z)<h+0.4&&leaves(x,z)<h+1.2};
    if(!ok(b.x,b.z)){if(ok(b.x,from.z))b.z=from.z;else if(ok(from.x,b.z))b.x=from.x;else{b.x=from.x;b.z=from.z}}
    from.x=b.x;from.z=b.z;
  };
  return A;
}
