// The country of Setil beyond the city's square, worked out from the traced map (map.js here) and the city's own plan: the land's heights,
// woods, roads, fields, the estates, the farms and the village by the southwest cove. Pure, like plan.js, which calls it last of all: it
// only ever adds to the plan, after everything of the city's, so nobody and nothing in Aritor moves. See "The country" in docs/aritor.md.
//
// addCountry(P,{tick}) -> P with P.country={height,shore,cover (grids of LAND, config.js),line,parcel,roads,village,estates,farms,...}, and more
//   P.lots, P.stores, P.props, P.solids, P.decks, P.places, P.garden and P.lanterns
// countryQueries(P) makes P.heightAt, shoreAt, coverAt and roadAt answer over the whole island (planQueries calls it)
import {mulberry32,hash2,valueNoise2} from '../../lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from '../../lib/math.js';
import {WORLD,LAND,CHUNK,CITY_CHUNKS,ALL_CHUNKS,chunkAt,inCity} from '../config.js';
import {COAST,WOODS,SUMMITS,ROADS,VILLAGE} from './map.js';
import {layEstate,layFarm,layVillage} from './sites.js';
import {storePlan,storeTop,storeToWorld,layoutStores} from '../stores.js';
import {spareTavern} from '../signs.js';
import {hangStores} from '../street-signs.js';
import {FLAG,KIND_NAMES} from '../plan.js';

const {cell:C,nx:W,nz:H,x0:X0,z0:Z0}=LAND,EDGE=WORLD.x0,SOUTH=WORLD.z0+WORLD.size;
export const SEAM=64;   // the last meters of the city's square, where its ground goes over into the country's
export const toWorld=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
const at=(x,z)=>clamp((z-Z0)/C|0,0,H-1)*W+clamp((x-X0)/C|0,0,W-1);

/* ---------- the fields: a patchwork, the same arithmetic as in the ground's shader (ground.js here) ---------- */
export const FIELD={w:112,d:84,n:512,c:Math.cos(.31),s:Math.sin(.31)};
// where a spot lies in the patchwork: [column + how far across, row + how far down]
export function fieldAt(x,z,out=[0,0]){
  const a=x*FIELD.c-z*FIELD.s,b=x*FIELD.s+z*FIELD.c,v=b/FIELD.d+.42*Math.sin(a/430+1)+.2*Math.sin(a/171);
  const row=Math.floor(v);out[0]=a/FIELD.w+.45*Math.sin(b/390)+.18*Math.sin(b/150+2)+((row*.381966)%1+1)%1;out[1]=v;return out;
}
// and back again: a few steps toward it
export function fieldSpot(u,v,out=[0,0]){
  const row=Math.floor(v),sh=((row*.381966)%1+1)%1;let a=(u-sh)*FIELD.w,b=v*FIELD.d;
  for(let n=0;n<5;n++){const b2=(v-.42*Math.sin(a/430+1)-.2*Math.sin(a/171))*FIELD.d;a=(u-sh-.45*Math.sin(b2/390)-.18*Math.sin(b2/150+2))*FIELD.w;b=b2}
  out[0]=a*FIELD.c+b*FIELD.s;out[1]=-a*FIELD.s+b*FIELD.c;return out;
}
export const fieldKey=(i,j)=>((j+FIELD.n/2)%FIELD.n)*FIELD.n+(i+FIELD.n/2)%FIELD.n;
// what grows in one
export const CROP={none:0,wheat:1,barley:2,plowed:3,vines:4,gobum:5,pasture:6,apples:7,stubble:8,chedam:9,park:10};
// what stands along its near side and its upper side
export const BOUND={none:0,hedge:1,wall:2,fence:3,trees:4};

/* ---------- small geometry ---------- */
function curve(p,step=14){
  const n=p.length,q=i=>p[clamp(i,0,n-1)],out=[];
  for(let i=0;i<n-1;i++){const a=q(i-1),b=q(i),c=q(i+1),d=q(i+2),L=Math.hypot(c[0]-b[0],c[1]-b[1]),m=Math.max(1,Math.round(L/step)),k1=.5*L/(Math.hypot(c[0]-a[0],c[1]-a[1])||1),k2=.5*L/(Math.hypot(d[0]-b[0],d[1]-b[1])||1);
    for(let k=0;k<m;k++){const t=k/m,t2=t*t,t3=t2*t;out.push([0,1].map(j=>(2*t3-3*t2+1)*b[j]+(t3-2*t2+t)*(c[j]-a[j])*k1*1.7+(-2*t3+3*t2)*c[j]+(t3-t2)*(d[j]-b[j])*k2*1.7))}}
  out.push(p[n-1].slice());return out;
}
// f(cell, distance, how far along) for every cell within r of a stretch
function nearLine(ax,az,bx,bz,r,f){
  const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz||1;
  const i0=Math.max(0,Math.floor((Math.min(ax,bx)-r-X0)/C)),i1=Math.min(W-1,Math.floor((Math.max(ax,bx)+r-X0)/C)),j0=Math.max(0,Math.floor((Math.min(az,bz)-r-Z0)/C)),j1=Math.min(H-1,Math.floor((Math.max(az,bz)+r-Z0)/C));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const px=X0+(i+.5)*C-ax,pz=Z0+(j+.5)*C-az,t=clamp((px*dx+pz*dz)/L,0,1),d=Math.hypot(px-dx*t,pz-dz*t);if(d<=r)f(j*W+i,d,t)}
}
// f(cell, meters outside the bare rectangle) for every cell of a turned rectangle grown by pad
function nearBox(o,w,d,pad,f){
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw),R=Math.hypot(w,d)/2+pad;
  for(let j=Math.max(0,Math.floor((o.z-R-Z0)/C)),j1=Math.min(H-1,Math.floor((o.z+R-Z0)/C));j<=j1;j++)for(let i=Math.max(0,Math.floor((o.x-R-X0)/C)),i1=Math.min(W-1,Math.floor((o.x+R-X0)/C));i<=i1;i++){
    const dx=X0+(i+.5)*C-o.x,dz=Z0+(j+.5)*C-o.z,a=Math.max(0,Math.abs(dx*c-dz*s)-w/2),b=Math.max(0,Math.abs(dx*s+dz*c)-d/2),q=Math.hypot(a,b);if(q<=pad)f(j*W+i,q)}
}
function fill(poly,set){
  const cut=Array.from({length:H},()=>[]);
  for(let i=0,k=poly.length-1;i<poly.length;k=i++){const [ax,az]=poly[i],[bx,bz]=poly[k];
    for(let j=Math.max(0,Math.floor((Math.min(az,bz)-Z0)/C-1)),j1=Math.min(H-1,Math.ceil((Math.max(az,bz)-Z0)/C));j<=j1;j++){const z=Z0+(j+.5)*C;if((az>z)!==(bz>z))cut[j].push(ax+(z-az)/(bz-az)*(bx-ax))}}
  for(let j=0;j<H;j++){const xs=cut[j].sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let i=Math.max(0,Math.ceil((xs[k]-X0)/C-.5)),b=Math.min(W-1,Math.floor((xs[k+1]-X0)/C-.5));i<=b;i++)set(j*W+i)}
}
const bilinear=(a,x,z,stride=1,k=0)=>{
  let u=(x-X0)/C-.5,v=(z-Z0)/C-.5;u=u<0?0:u>W-1?W-1:u;v=v<0?0:v>H-1?H-1:v;
  const i=Math.min(W-2,u|0),j=Math.min(H-2,v|0),p=u-i,q=v-j,o=(j*W+i)*stride+k,r=o+W*stride,b=a[o],c=a[r],t=b+(a[o+stride]-b)*p;
  return t+(c+(a[r+stride]-c)*p-t)*q;
};

/* ---------- the land ---------- */
// how far to the water, land positive: exact near the coast, handed from cell to cell farther off
function shoreOf(){
  const land=new Uint8Array(W*H),near=new Int32Array(W*H).fill(-1),d=new Float32Array(W*H).fill(1e9),n=COAST.length;
  fill(COAST,k=>land[k]=1);
  const E=new Float64Array(n*5);COAST.forEach(([ax,az],s)=>{const [bx,bz]=COAST[(s+1)%n],dx=bx-ax,dz=bz-az;E.set([ax,az,dx,dz,1/(dx*dx+dz*dz||1)],s*5)});
  const seg=(s,x,z)=>{const o=s*5,u=x-E[o],v=z-E[o+1],dx=E[o+2],dz=E[o+3];let t=(u*dx+v*dz)*E[o+4];t=t<0?0:t>1?1:t;const p=u-dx*t,q=v-dz*t;return Math.sqrt(p*p+q*q)};
  for(let s=0;s<n;s++){const a=COAST[s],b=COAST[(s+1)%n];nearLine(a[0],a[1],b[0],b[1],40,(k,q)=>{if(q<d[k]){d[k]=q;near[k]=s}})}
  const offer=(k,i,j,o)=>{const s=near[o];if(s<0||s===near[k])return;const q=seg(s,X0+(i+.5)*C,Z0+(j+.5)*C);if(q<d[k]){d[k]=q;near[k]=s}};
  for(let pass=0;pass<2;pass++){
    for(let j=0;j<H;j++){for(let i=0,k=j*W;i<W;i++,k++){if(i)offer(k,i,j,k-1);if(j){offer(k,i,j,k-W);if(i)offer(k,i,j,k-W-1);if(i<W-1)offer(k,i,j,k-W+1)}}for(let i=W-2,k=j*W+i;i>=0;i--,k--)offer(k,i,j,k+1)}
    for(let j=H-1;j>=0;j--){for(let i=W-1,k=j*W+i;i>=0;i--,k--){if(i<W-1)offer(k,i,j,k+1);if(j<H-1){offer(k,i,j,k+W);if(i)offer(k,i,j,k+W-1);if(i<W-1)offer(k,i,j,k+W+1)}}for(let i=1,k=j*W+1;i<W;i++,k++)offer(k,i,j,k-1)}
  }
  for(let k=0;k<W*H;k++)if(!land[k])d[k]=-d[k];
  return d;
}
// smooth noise without the lattice showing in it (value noise makes squares of a hillside): slopes at the corners, not heights. 0 to 1
const DX=Float64Array.from({length:16},(_,i)=>Math.cos(i*TAU/16+.2)),DZ=Float64Array.from({length:16},(_,i)=>Math.sin(i*TAU/16+.2));
function smooth(u,v,s){
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,f=a*a*a*(a*(a*6-15)+10),g=b*b*b*(b*(b*6-15)+10);
  const k0=hash2(i,j,s)*16|0,k1=hash2(i,j+1,s)*16|0,k2=hash2(i+1,j,s)*16|0,k3=hash2(i+1,j+1,s)*16|0,x0=DX[k0]*a+DZ[k0]*b,x1=DX[k1]*a+DZ[k1]*(b-1);
  const p=x0+(DX[k2]*(a-1)+DZ[k2]*b-x0)*f,q=x1+(DX[k3]*(a-1)+DZ[k3]*(b-1)-x1)*f;
  return .5+(p+(q-p)*g)*.76;
}
const fbm=(x,z,s)=>smooth(x,z,s)*.58+smooth(x*1.7-z*1.2+7,x*1.2+z*1.7,s+1)*.27+smooth(x*3.1+z*2.9,z*3.1-x*2.9+3,s+2)*.15;
const ridge=(x,z,s)=>{const n=2*smooth(x,z,s)-1;return 1.06-Math.sqrt(n*n+.006)*1.35};
// a broad noise need not be worked out for every cell: every fourth, and between them a straight line. slow(f) -> the same f, read off that
function slow(f){
  const w=W/4+2,h=H/4+2,S=C*4,a=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)a[j*w+i]=f(X0+(i-.5)*S,Z0+(j-.5)*S);
  return (x,z)=>{let u=(x-X0)/S+.5,v=(z-Z0)/S+.5;u=u<0?0:u>w-1.01?w-1.01:u;v=v<0?0:v>h-1.01?h-1.01:v;const i=u|0,j=v|0,p=u-i,q=v-j,o=j*w+i,t=a[o]+(a[o+1]-a[o])*p;return t+(a[o+w]+(a[o+w+1]-a[o+w])*p-t)*q};
}
const broad=seed=>({cliff:slow((x,z)=>smooth(x/820,z/820,seed+31)),lie:slow((x,z)=>fbm(x/1150,z/1150,seed+11)),roll:slow((x,z)=>fbm(x/460,z/460,seed+23)),wx:slow((x,z)=>smooth(x/700,z/700,seed+51)),wz:slow((x,z)=>smooth(x/700,z/700,seed+52))});
// the ground of a spot s meters inland, before anything is built on it
function landform(x,z,s,seed,B){
  if(s<-420)return -30;
  // stretches of low cliff between the beaches
  const cliff=smoothstep(.54,.66,B.cliff(x,z));
  if(s<=0)return Math.max(-30,s*lerp(.055,.16,cliff));
  const inland=smoothstep(60,900,s);
  // (the north and the northeast lie low, so that from Aritor's beach the evening sun still goes down by the water: docs/aritor.md)
  const low=lerp(.3,1,smoothstep(-2300,-200,z+Math.max(0,-13000-x)*.8));
  let h=3.4+4*smoothstep(20,300,s)+inland*(6*low+Math.max(0,B.lie(x,z)-.36)*120*low+B.roll(x,z)**2*52*lerp(.5,1,low))+(smooth(x/120,z/120,seed+41)-.5)*4*inland;
  // the hills in the middle: each a summit with spurs, joined where they stand close
  const wx=x+(B.wx(x,z)-.5)*640,wz=z+(B.wz(x,z)-.5)*640;let sum=0;
  for(const [px,pz,top,R] of SUMMITS){const q=((wx-px)**2+(wz-pz)**2)/(R*R);if(q<4.4){const g=top*Math.exp(-q*1.5)*(1-smoothstep(3,4.4,q));sum+=g*g*g}}
  let m=Math.cbrt(sum);
  if(m>2){const rough=smoothstep(12,110,m);m*=1+rough*((ridge(wx/760+wz/2300,wz/760-wx/2300,seed+61)-.62)*.42+(ridge(wx/290,wz/290,seed+62)-.6)*.17);m+=rough*(ridge(x/104,z/104,seed+63)-.6)*6;h=Math.max(h,0)*(1-.5*smoothstep(20,120,m))+m}
  const beach=s<40?s*.05:2+(s-40)*.075,edge=lerp(beach,Math.min(13,s*.85),cliff);
  return Math.min(h,edge+Math.max(0,s-90)*.22);
}

export async function addCountry(P,{tick=async()=>{}}={}){
  const seed=P.seed??7,N=W*H,height=new Float32Array(N),cover=new Uint8Array(N*4),rand=mulberry32(seed+70707),ra=(a,b)=>a+(b-a)*rand();
  const K=P.country={};
  const cityH=(x,z)=>P.heightAt?P.heightAt(x,z):cityGrid(P.height,x,z),cityS=(x,z)=>cityGrid(P.shore,x,z);
  const shore=shoreOf(),wide=broad(seed);await tick(.1);
  /* --- heights: the city's own under its square, ours beyond, one going over into the other --- */
  for(let j=0;j<H;j++){const z=Z0+(j+.5)*C;
    for(let i=0;i<W;i++){const k=j*W+i,x=X0+(i+.5)*C;
      if(inCity(x,z)){height[k]=cityH(x,z);shore[k]=cityS(x,z);continue}
      let h=landform(x,z,shore[k],seed,wide);
      const d=EDGE-x;if(d<900&&d>0&&z>WORLD.z0&&z<SOUTH){const zz=clamp(z,WORLD.z0+3,SOUTH-3),t=smoothstep(0,900,d),s0=cityS(EDGE+3,zz);h=lerp(cityH(EDGE+3,zz),h,t);shore[k]=lerp(s0,shore[k],smoothstep(0,300,d));if(shore[k]>2&&h<.3)h=.3+shore[k]*.03}
      height[k]=h}
    if((j&63)===63)await tick(.1+.3*j/H)}
  const heightAt=(x,z)=>bilinear(height,x,z),shoreAt=(x,z)=>bilinear(shore,x,z);
  const slopeAt=(x,z,e=16)=>Math.hypot(heightAt(x+e,z)-heightAt(x-e,z),heightAt(x,z+e)-heightAt(x,z-e))/(2*e);

  /* --- the woods: the map's, with ragged edges, and copses here and there --- */
  const raw=new Uint8Array(N),wood=new Float32Array(N);for(const q of WOODS)fill(q,k=>raw[k]=1);
  const wa=slow((x,z)=>smooth(x/330,z/330,seed+71)),wb=slow((x,z)=>smooth(x/330,z/330,seed+73)),wc=slow((x,z)=>smooth(x/300,z/300,seed+75)),wd=slow((x,z)=>smooth(x/170,z/170,seed+77));
  for(let j=2;j<H-2;j++){const z=Z0+(j+.5)*C;
    for(let i=2;i<W-2;i++){const k=j*W+i,s=shore[k];if(s<22)continue;const x=X0+(i+.5)*C;if(inCity(x,z))continue;
      const sx=x+(wa(x,z)-.5)*420+(smooth(x/100,z/100,seed+72)-.5)*130,sz=z+(wb(x,z)-.5)*420+(smooth(x/100,z/100,seed+74)-.5)*130;
      let w=raw[at(sx,sz)]?1:0;
      if(!w){const c=wc(x,z)*.7;if(c>.41&&c+smooth(x/95,z/95,seed+76)*.3>.71)w=1}
      // glades, and bare tops
      if(w&&wd(x,z)<.22)w=0;
      const h=height[k];w*=1-smoothstep(150,215,h+(valueNoise2(x/120,z/120,seed+78)-.5)*70);
      wood[k]=w}
    if((j&127)===127)await tick(.4+.05*j/H)}
  const woodAt=(x,z)=>wood[at(x,z)];

  /* --- where things stand --- */
  const roads=K.roads=ROADS.map(r=>({id:r.id,w:r.w,kind:r.kind,pts:curve(r.pts)}));
  const boxes=r=>{if(!r.boxes){r.boxes=[];for(let i=1;i<r.pts.length;i+=12){const L=r.pts.slice(i-1,i+12),u=L.map(q=>q[0]),v=L.map(q=>q[1]);r.boxes.push(i,Math.min(...u),Math.max(...u),Math.min(...v),Math.max(...v))}}return r.boxes};
  const toRoad=(x,z,list=roads)=>{let best=1e9,on=null,px=0,pz=0;for(const r of list){const p=r.pts,B=boxes(r);for(let b=0;b<B.length;b+=5){const gx=Math.max(B[b+1]-x,0,x-B[b+2]),gz=Math.max(B[b+3]-z,0,z-B[b+4]);if(gx*gx+gz*gz>best*best)continue;
    for(let i=B[b],e=Math.min(p.length,i+12);i<e;i++){const ax=p[i-1][0],az=p[i-1][1],bx=p[i][0],bz=p[i][1];if(Math.min(Math.abs(ax-x),Math.abs(bx-x))>best+20||Math.min(Math.abs(az-z),Math.abs(bz-z))>best+20)continue;
    const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1),q=Math.hypot(x-ax-dx*t,z-az-dz*t);if(q<best){best=q;on=r;px=ax+dx*t;pz=az+dz*t}}}}return {d:best,road:on,x:px,z:pz}};
  const laid=roads.slice();   // the roads, and every lane as it is laid
  const pads=[],flat=(o,w,d,y,soft)=>pads.push({...o,w,d,y,soft});
  const sites=[],gateAt={x:-3104,z:-584};
  const fits=(x,z,r,most,o={})=>{
    if(x>EDGE-r-60&&z<SOUTH||shoreAt(x,z)<r+(o.shore??70))return false;
    let lo=1e9,hi=-1e9,w=0;for(let a=0;a<12;a++)for(const q of [.55,1]){const u=x+Math.cos(a*TAU/12)*r*q,v=z+Math.sin(a*TAU/12)*r*q,h=heightAt(u,v);lo=Math.min(lo,h);hi=Math.max(hi,h);w+=woodAt(u,v)}
    return hi-lo<=most&&w/24<=(o.wood??.34)&&hi<(o.high??95)&&!sites.some(s=>Math.hypot(s.x-x,s.z-z)<r+s.r+(o.apart??90))&&toRoad(x,z,laid).d>r+6;   // (no road runs through anybody's yard)
  };
  // a lane from a site's gate to the road, bending round what is steep; null where none will do
  const lane=(o,far=900)=>{
    const [gx,gz]=toWorld(o,0,-o.d/2-2),near=toRoad(gx,gz);if(near.d>far)return null;
    const pts=[[gx,gz],toWorld(o,0,-o.d/2-26)],end=[near.x,near.z],[mx,mz]=pts[1],L=Math.hypot(end[0]-mx,end[1]-mz);if(L<18)return {pts:[[gx,gz],end]};
    const bend=(hash2(gx|0,gz|0,seed+5)-.5)*L*.28,nx=-(end[1]-mz)/L,nz=(end[0]-mx)/L;
    pts.push([lerp(mx,end[0],.36)+nx*bend,lerp(mz,end[1],.36)+nz*bend],[lerp(mx,end[0],.72)+nx*bend*.7,lerp(mz,end[1],.72)+nz*bend*.7],end);
    const c=curve(pts);for(let i=2;i<c.length;i++){const q=c[i-1],p=c[i],s=Math.abs(heightAt(p[0],p[1])-heightAt(q[0],q[1]))/(Math.hypot(p[0]-q[0],p[1]-q[1])||1);if(s>.34||shoreAt(p[0],p[1])<30)return null;
      if(i<c.length-3&&sites.some(s=>s!==o&&Math.hypot(s.x-p[0],s.z-p[1])<s.r))return null}
    return {pts:c};
  };
  // the way a front should look: toward the road, but squarely down the slope where there is one
  const facing=(x,z,t)=>{const dx=t.x-x,dz=t.z-z;return Math.atan2(-dx,-dz)};

  const village=K.village={x:VILLAGE.x,z:VILLAGE.z,r:230,yaw:0,kind:'village'};sites.push(village);
  // estates: great houses a decent way apart, most of them in the east of the island, where the city's merchants and nobles buy land
  const estates=K.estates=[],farms=K.farms=[];
  {const all=[];for(let n=0;n<5200;n++){const r=roads[rand()*roads.length|0],p=r.pts[rand()*r.pts.length|0],a=rand()*TAU,q=ra(110,430);all.push([p[0]+Math.cos(a)*q,p[1]+Math.sin(a)*q])}
    const east=x=>smoothstep(-13500,-7000,x);
    // the best first: gentle, a little raised, in the open, eastward
    const score=(x,z)=>east(x)*1.1+clamp((heightAt(x,z)-12)/40,0,1)*.5-slopeAt(x,z,40)*4-woodAt(x,z)+hash2(x|0,z|0,seed+9)*.55;
    const ranked=all.filter(([x,z])=>Math.hypot(x-gateAt.x,z-gateAt.z)>2300).map(q=>[score(...q),...q]).sort((a,b)=>b[0]-a[0]);
    for(const [,x,z] of ranked){if(estates.length>=16)break;if(estates.some(e=>Math.hypot(e.x-x,e.z-z)<980)||!fits(x,z,98,15,{wood:.3}))continue;
      const o={x,z,w:128,d:150,r:98,kind:'estate'};o.yaw=facing(x,z,toRoad(x,z));const l=lane(o);if(!l)continue;o.lane={id:'drive',w:4.6,kind:1,pts:l.pts,drive:true};laid.push(o.lane);o.seed=ra(0,1);estates.push(o);sites.push(o)}
    await tick(.5);
    // farms: thick along the roads, thinner out in the open country, each with its lane
    for(let pass=0;pass<2;pass++)for(let n=0;n<7000&&farms.length<(pass?104:70);n++){
      let x,z;if(!pass){const r=roads[rand()*roads.length|0],p=r.pts[rand()*r.pts.length|0],a=rand()*TAU,q=ra(80,300);x=p[0]+Math.cos(a)*q;z=p[1]+Math.sin(a)*q}else{x=ra(-18200,-4700);z=ra(-4400,12800)}
      if(Math.hypot(x-gateAt.x,z-gateAt.z)<1950||!fits(x,z,48,9,{apart:pass?260:190,wood:.42,shore:50}))continue;
      const o={x,z,w:66,d:58,r:48,kind:'farm'};o.yaw=facing(x,z,toRoad(x,z,pass?[...roads,...farms.map(f=>f.lane)]:roads));const l=lane(o,pass?1100:420);if(!l)continue;o.lane={id:'lane',w:3.4,kind:1,pts:l.pts};laid.push(o.lane);o.seed=ra(0,1);farms.push(o);sites.push(o)}
  }
  await tick(.58);
  for(const o of [...estates,...farms]){let y=0,n=0;for(const a of [-.4,0,.4])for(const b of [-.4,0,.4]){const [x,z]=toWorld(o,a*o.w,b*o.d);y+=heightAt(x,z);n++}o.y=y/n;flat(o,o.w,o.d,o.y,o.kind==='estate'?46:30);roads.push(o.lane)}

  /* --- what is built: the village first, then the estates and the farms (sites.js) --- */
  const add={lots:[],stores:[],props:[],solids:[],decks:[],places:[],garden:[],lanterns:[],lanes:[],yards:[],trees:[],flats:[]};
  layVillage({P,o:village,add,rand:mulberry32(seed+811),heightAt,shoreAt,offRoad:(()=>{const L=K.roads.slice(0,ROADS.length).map(r=>{const p=r.pts,[a,b]=p.at(-2),[c,d]=p.at(-1),l=Math.hypot(c-a,d-b)||1;return {pts:[...p,[c+(c-a)/l*13,d+(d-b)/l*13]]}});return (x,z)=>toRoad(x,z,L).d-3.5})()});
  for(const l of add.lanes)roads.push(l);
  await tick(.6);

  /* --- the ground cut to them: level yards, then roads that climb gently --- */
  for(const p of pads)nearBox(p,p.w,p.d,p.soft,(k,q)=>{if(shore[k]>4)height[k]=lerp(p.y,height[k],smoothstep(0,p.soft,q))});
  {const best=new Float32Array(N).fill(1e9),to=new Float32Array(N);
    for(const r of roads){const p=r.pts,h=p.map(q=>heightAt(q[0],q[1])),on=sites.find(s=>s.lane===r);
      // eased along its length, its ends held
      const n=h.length;if(on)h[0]=on.y;const w=r.kind===2?3:6;for(let pass=0;pass<3;pass++){const g=h.slice();for(let i=1;i<n-1;i++){let s=0,c=0;for(let q=-w;q<=w;q++){const a=clamp(i+q,0,n-1);s+=g[a];c++}h[i]=lerp(g[i],s/c,Math.min(1,Math.min(i,n-1-i)/3))}}
      r.y=h;
      if(r.street)continue;
      const reach=r.w/2+34;for(let i=1;i<n;i++)nearLine(p[i-1][0],p[i-1][1],p[i][0],p[i][1],reach,(k,d,t)=>{const e=d-r.w/2;if(e<best[k]){best[k]=e;to[k]=lerp(h[i-1],h[i],t)}})}
    for(let k=0;k<N;k++)if(best[k]<34&&shore[k]>6){const x=X0+(k%W+.5)*C,z=Z0+((k/W|0)+.5)*C;if(inCity(x,z))continue;const pad=Math.min(1,Math.max(0,(EDGE-x)/120));height[k]=lerp(height[k],to[k],(1-smoothstep(9,34,best[k]))*pad)}
    // (a yard is level whatever road runs by it)
    for(const p of pads)nearBox(p,p.w-6,p.d-6,0,k=>{if(shore[k]>4)height[k]=p.y})}
  await tick(.68);
  for(const o of estates){layEstate({P,o,add,rand:mulberry32((o.seed*1e6|0)+3),heightAt});await tick(.7)}
  for(const o of farms){layFarm({P,o,add,rand:mulberry32((o.seed*1e6|0)+5),heightAt});await tick(.72)}

  /* --- the road map: for each cell the nearest road as a line, for the ground's shader and for whoever asks what is underfoot --- */
  const line=K.line=new Float32Array(N*4),lb=new Float32Array(N).fill(1e9);
  for(const r of roads){const p=r.pts,hw=r.w/2;for(let i=1;i<p.length;i++){const [ax,az]=p[i-1],[bx,bz]=p[i],L=Math.hypot(bx-ax,bz-az);if(L<.5)continue;const nx=-(bz-az)/L,nz=(bx-ax)/L;
    nearLine(ax,az,bx,bz,30,(k,d,t)=>{if(d-hw<lb[k]){const cx=X0+(k%W+.5)*C,cz=Z0+((k/W|0)+.5)*C,o=k*4;
      // (a road ends where it ends: the line of its last stretch is not carried on over the cells beyond)
      if(i===1&&t===0||i===p.length-1&&t===1){const q=(cx-ax)*nx+(cz-az)*nz;if(d*d-q*q>.01)return}lb[k]=d-hw;line[o]=nx;line[o+1]=nz;line[o+2]=(cx-ax)*nx+(cz-az)*nz;line[o+3]=hw+(r.kind===0?100:r.kind===2?200:0)}})}}
  await tick(.76);

  /* --- what covers the ground: r earth and yards, g grass, b woods, a bare rock --- */
  for(let j=1;j<H-1;j++){const z=Z0+(j+.5)*C;for(let i=1;i<W-1;i++){const k=j*W+i,s=shore[k];if(s<0)continue;const x=X0+(i+.5)*C,o=k*4;
      if(inCity(x,z)){const c=cityCell(P.cover,x,z);for(let q=0;q<4;q++)cover[o+q]=c[q];continue}
      const g=Math.hypot(height[k+1]-height[k-1],height[k+W]-height[k-W])/(2*C),h=height[k];
      let w=wood[k]*smoothstep(4,16,lb[k])*(1-smoothstep(.75,1.05,g));
      const rock=smoothstep(.62,.95,g+(valueNoise2(x/60,z/60,seed+81)-.5)*.3)*.9+smoothstep(170,290,h+(valueNoise2(x/140,z/140,seed+82)-.5)*90)*.5;
      cover[o+1]=255*clamp(smoothstep(24,60,s)*(1-.45*smoothstep(110,230,h))-w*.85-rock*.5,0,1);cover[o+2]=255*w;cover[o+3]=255*clamp(rock,0,1)}
    if((j&127)===127)await tick(.76+.05*j/H)}
  for(const y of add.yards)nearBox(y,y.w,y.d,y.soft??8,(k,q)=>{const f=1-smoothstep(0,y.soft??8,q),o=k*4;if(shore[k]<3)return;cover[o]=Math.max(cover[o],(y.pave??90)*f);cover[o+1]=lerp(cover[o+1],y.grass??90,f);cover[o+2]=cover[o+2]*(1-f)});
  for(const o of [...estates,...farms])nearBox(o,o.w,o.d,24,(k,q)=>{cover[k*4+2]*=smoothstep(4,24,q)});
  nearLine(village.x-190,village.z,village.x+200,village.z+20,150,(k,d)=>{cover[k*4+2]*=smoothstep(90,150,d)});

  /* --- the fields --- */
  const parcel=K.parcel=new Uint8Array(FIELD.n*FIELD.n*4),spot=[0,0],q4=[0,0];
  {const big_=(x,z)=>smooth(x/1500,z/1500,seed+95)>.5;
    // fields of one holding lie together: a square of four, or two side by side, may be one
    const lead=(i,j)=>{const a=i>>1,b=j>>1,r=hash2(a,b,seed+107);return r<.22?[a*2,b*2]:r<.46?[a*2,j]:r<.62?[i,b*2]:[i,j]};
    const kindOf=(x,z,r,s,h,royal)=>{
      if(royal)return r<.30?CROP.wheat:r<.5?CROP.barley:r<.62?CROP.plowed:r<.74?CROP.stubble:CROP.park;
      // vines on the lower slopes, the gobums near them, grain on the flats, beasts where it is rough
      const dry=smoothstep(.05,.16,s),big=valueNoise2(x/900,z/900,seed+91);
      if(s>.24||h>120)return CROP.none;
      if(dry>.35)return r<.5?CROP.vines:r<.68?CROP.gobum:CROP.pasture;
      if(big>.62)return r<.42?CROP.vines:r<.62?CROP.gobum:r<.74?CROP.apples:r<.86?CROP.pasture:CROP.wheat;
      return r<.30?CROP.wheat:r<.44?CROP.barley:r<.53?CROP.chedam:r<.62?CROP.plowed:r<.70?CROP.stubble:r<.86?CROP.pasture:r<.93?CROP.apples:CROP.vines};
    for(let j=-FIELD.n/2;j<FIELD.n/2;j++){for(let i=-FIELD.n/2;i<FIELD.n/2;i++){
        {const a=(i+.5)*FIELD.w,b=(j+.5)*FIELD.d,x=a*FIELD.c+b*FIELD.s,z=-a*FIELD.s+b*FIELD.c;if(x<X0-400||z<Z0-400||x>LAND.x1+400||z>LAND.z1+400)continue}   // (roughly, first)
        fieldSpot(i+.5,j+.5,spot);const [x,z]=spot;if(x<X0||z<Z0||x>LAND.x1||z>LAND.z1||inCity(x,z))continue;const s=shoreAt(x,z);if(s<55)continue;
        const [li,lj]=lead(i,j),r=hash2(li,lj,seed+101),r2=hash2(i,j,seed+102),h=heightAt(x,z),sl=slopeAt(x,z,34);
        let worst=0;for(const [a,b] of [[.2,.2],[.8,.2],[.2,.8],[.8,.8],[.5,.5]]){fieldSpot(i+a,j+b,q4);worst+=cover[at(q4[0],q4[1])*4+2]/255}
        // how far the nearest farm is, and the city's gate: the wild begins where nobody would walk to
        let near=1e9;for(const f of farms)near=Math.min(near,(f.x-x)**2+(f.z-z)**2);for(const f of estates)near=Math.min(near,((f.x-x)**2+(f.z-z)**2)*.7);near=Math.min(near,((village.x-x)**2+(village.z-z)**2)*.3);near=Math.sqrt(near);
        const royal=x>-5450&&z>-1500&&z<3400&&z>-1.2*(x+4350)-1400;
        let kind=worst>2.4?CROP.none:near>(big_(x,z)?760:470)+r2*320&&!royal?CROP.none:kindOf(x,z,r,sl,h,royal);
        if(near<62&&!royal)kind=CROP.pasture;
        const o=fieldKey(i,j)*4,b1=hash2(i,j,seed+103),b2=hash2(i,j,seed+104),edge=(b,di,dj)=>{const q=lead(i-di,j-dj);return q[0]===li&&q[1]===lj?0:royal?(b<.2?BOUND.trees:BOUND.none):b<.42?BOUND.hedge:b<.68?BOUND.wall:b<.80?BOUND.fence:b<.86?BOUND.trees:BOUND.none};
        parcel[o]=kind;parcel[o+1]=hash2(li,lj,seed+105)*255;parcel[o+2]=(edge(b1,1,0)|edge(b2,0,1)<<3)|(hash2(li,lj,seed+106)<.5?64:0);parcel[o+3]=255}
      if((j&31)===31)await tick(.82+.08*(j/FIELD.n+.5))}
    // (no lone field in the middle of a wood)
    {const lone=[];for(let j=-FIELD.n/2+1;j<FIELD.n/2-1;j++)for(let i=-FIELD.n/2+1;i<FIELD.n/2-1;i++){const o=fieldKey(i,j)*4;if(!parcel[o])continue;let c=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(parcel[fieldKey(i+a,j+b)*4])c++;if(c<5)lone.push(o)}for(const o of lone)parcel[o]=0}
    // a house and its yard lie in grass, and no hedge runs across them
    for(const o of [...estates,...farms]){const c=[0,0],m=o.kind==='estate'?9:5,own=new Set(),in_=(u,v)=>{fieldSpot(u,v,q4);const dx=q4[0]-o.x,dz=q4[1]-o.z,k=Math.cos(o.yaw),s=Math.sin(o.yaw);return Math.abs(dx*k-dz*s)<o.w/2+m&&Math.abs(dx*s+dz*k)<o.d/2+m};
      fieldAt(o.x,o.z,c);for(let j=Math.floor(c[1])-3;j<=c[1]+3;j++)for(let i=Math.floor(c[0])-4;i<=c[0]+4;i++){let on=false,left=false,up=false;for(let a=0;a<=8;a++){for(let b=0;b<=8&&!on;b++)on=in_(i+a/8,j+b/8);left||=in_(i,j+a/8);up||=in_(i+a/8,j)}
        const k=fieldKey(i,j)*4;if(on&&parcel[k]!==CROP.park)parcel[k]=CROP.pasture;if(left)parcel[k+2]&=~7;if(up)parcel[k+2]&=~56}}
    // an edge between two fields nobody works is no edge
    for(let j=-FIELD.n/2+1;j<FIELD.n/2;j++)for(let i=-FIELD.n/2+1;i<FIELD.n/2;i++){const o=fieldKey(i,j)*4,here=parcel[o];if(!parcel[o+3])continue;let b=parcel[o+2];
      if(!here&&!parcel[fieldKey(i-1,j)*4])b&=~7;if(!here)b&=~56;parcel[o+2]=b}}

  // (dry land is dry, whatever a road or the seam did to it)
  for(let k=0;k<N;k++)if(shore[k]>0&&height[k]<.05){const x=X0+(k%W+.5)*C,z=Z0+((k/W|0)+.5)*C;if(!inCity(x,z))height[k]=.05+shore[k]*.01}

  /* --- and all of it filed with the city's --- */
  const L=12,lots=add.lots,land=(x,z)=>bilinear(height,x,z);lots.sort((a,b)=>a[10]-b[10]||a[1]-b[1]||a[0]-b[0]);K.firstLot=P.lots.length/L;
  {const all=new Float32Array(P.lots.length+lots.length*L),foot=new Float32Array(P.foot.length+lots.length);all.set(P.lots);foot.set(P.foot);
    while(P.lotsOf.length<ALL_CHUNKS)P.lotsOf.push([0,0]);
    // (a floor lies at the highest corner of its ground, and its plinth goes down past the lowest)
    lots.forEach((l,i)=>{const n=K.firstLot+i,h=[];for(const a of [-1,0,1])for(const b of [-1,0,1])h.push(land(...toWorld({x:l[0],z:l[1],yaw:l[5]},a*l[3]/2,b*l[4]/2)));l[2]=Math.max(...h)+.02;all.set(l.slice(0,L),n*L);foot[n]=Math.min(...h)-.3;const o=P.lotsOf[l[10]];if(!o[1])o[0]=n;o[1]++});P.lots=all;P.foot=foot}
  // the village's tavern and shops are stores like the city's, after all of those, on the floors just laid
  if(add.stores.length){const made=add.stores.map(({lot:l,kind,trade})=>{
      const n=K.firstLot+lots.indexOf(l);P.lots[n*L+11]|=FLAG.store;l=P.lots.subarray(n*L,n*L+L);   // (its numbers as they are kept)
      const s={lot:n,kind,trade,x:l[0],z:l[1],y:l[2],yaw:l[5],w:l[3],d:l[4],floors:l[6],style:l[7],district:'village',look:KIND_NAMES[l[9]],seed:l[8],chunk:l[10],floorY:l[2]+.04,foot:P.foot[n],village:true};
      s.topY=storeTop(s);s.sign=kind==='tavern'?spareTavern(P.stores,'harbor'):'s.'+trade;return s});
    // nothing stands across a door, and nobody but the store's own people inside
    for(const s of made){const [x,z]=storeToWorld(s,storePlan(s).doorX,-s.d/2-1.4);add.props=add.props.filter(p=>p.kind==='spot'||Math.hypot(p.x-x,p.z-z)>2.4)}
    const I=layoutStores(made,{heightAt:land});add.solids.push(...I.solids);add.decks.push(...I.decks);add.props.push(...I.spots);hangStores(P,made,{LOT:L});P.stores.push(...made);K.stores=made}
  while(P.props.length<ALL_CHUNKS)P.props.push([]);
  for(const p of add.props){const c=chunkAt(p.x,p.z);if(c>=CITY_CHUNKS)P.props[c].push(p)}
  P.solids.push(...add.solids);P.decks.push(...add.decks);P.places.push(...add.places);(P.garden||=[]).push(...add.garden);
  {const l=new Float32Array(P.lanterns.length+add.lanterns.length);l.set(P.lanterns);l.set(add.lanterns,P.lanterns.length);P.lanterns=l}
  Object.assign(K,{height,shore,cover,trees:Float32Array.from(add.trees),seed,gate:add.gate});
  await tick(1);
  return P;
}
const cityGrid=(a,x,z)=>{const n=WORLD.size/4,u=clamp((x-WORLD.x0)/4-.5,0,n-1),v=clamp((z-WORLD.z0)/4-.5,0,n-1),i=Math.min(n-2,u|0),j=Math.min(n-2,v|0),p=u-i,q=v-j,o=j*n+i;return lerp(lerp(a[o],a[o+1],p),lerp(a[o+n],a[o+n+1],p),q)};
const cityCell=(a,x,z)=>{const n=WORLD.size/4,o=(((z-WORLD.z0)/4|0)*n+((x-WORLD.x0)/4|0))*4;return [a[o],a[o+1],a[o+2],a[o+3]]};

/* ---------- the questions, asked of the whole island ---------- */
export function countryQueries(P){
  const K=P.country;if(!K)return P;
  const inH=P.heightAt,inS=P.shoreAt,inC=P.coverAt,X1=WORLD.x0+WORLD.size,road=P.road;
  const where=(x,z)=>x>=EDGE&&z>=WORLD.z0&&x<X1&&z<SOUTH;   // in the city's square
  P.heightAt=(x,z)=>{if(where(x,z)){const h=inH(x,z);if(x>=EDGE+SEAM)return h;const t=(x-EDGE)/SEAM;return lerp(bilinear(K.height,x,z),h,t*t*(3-2*t))}
    return x<LAND.x1&&z<LAND.z1&&x>=X0&&z>=Z0?bilinear(K.height,x,z):-30};
  P.shoreAt=(x,z)=>where(x,z)?inS(x,z):x<LAND.x1&&z<LAND.z1&&x>=X0&&z>=Z0?bilinear(K.shore,x,z):-400;
  P.coverAt=(x,z,out=[0,0,0,0])=>{if(where(x,z))return inC(x,z,out);if(x<X0||z<Z0||x>=LAND.x1||z>=LAND.z1){out[0]=out[1]=out[2]=out[3]=0;return out}for(let k=0;k<4;k++)out[k]=bilinear(K.cover,x,z,4,k)/255;return out};
  // how far beyond the edge of the nearest road (negative on it, 99 where there is none)
  K.offRoad=(x,z)=>{if(x<X0||z<Z0||x>=LAND.x1||z>=LAND.z1)return 99;let best=99;const u=(x-X0)/C-.5,v=(z-Z0)/C-.5,i=Math.floor(u),j=Math.floor(v);
    for(let b=0;b<2;b++)for(let a=0;a<2;a++){const p=clamp(i+a,0,W-1),q=clamp(j+b,0,H-1),o=(q*W+p)*4,hw=K.line[o+3];if(!hw)continue;const d=Math.abs(K.line[o+2]+(x-X0-(p+.5)*C)*K.line[o]+(z-Z0-(q+.5)*C)*K.line[o+1])-hw%100;if(d<best)best=d}return best};
  // the city's road map, 0 to 255, and the country's told in the same way
  P.roadAt=(x,z)=>where(x,z)?road[2*(Math.floor((z-WORLD.z0)/4)*1920+Math.floor((x-EDGE)/4))]||0:255*(1-smoothstep(-.4,.5,K.offRoad(x,z)));
  // the field a spot is in: {kind, edge: meters to its nearest side, ...}
  const f=[0,0];
  P.fieldAt=(x,z)=>{if(where(x,z))return null;fieldAt(x,z,f);const i=Math.floor(f[0]),j=Math.floor(f[1]),o=fieldKey(i,j)*4,k=K.parcel[o];if(!K.parcel[o+3])return null;const u=f[0]-i,v=f[1]-j;
    return {i,j,kind:k,u,v,hue:K.parcel[o+1]/255,bits:K.parcel[o+2],edge:Math.min(u,1-u)*FIELD.w<Math.min(v,1-v)*FIELD.d?Math.min(u,1-u)*FIELD.w:Math.min(v,1-v)*FIELD.d}};
  // the crop that stands at a spot (CROP), where the ground is worked and nothing wild comes up; 0 elsewhere
  const cw=[0,0,0,0];
  P.sownAt=(x,z)=>{const F=P.fieldAt(x,z);if(!F||!F.kind||F.kind===CROP.pasture||F.kind===CROP.park||F.kind===CROP.gobum||F.kind===CROP.apples||F.edge<1.6)return 0;P.coverAt(x,z,cw);return cw[0]>.12||cw[2]>.3||cw[3]>.4||P.shoreAt(x,z)<34?0:F.kind};
  return P;
}
