// What grows in the country, tree by tree and vine by vine, worked out a square of 64 m at a time from the plan's grids and always the
// same: there are near a million trees out there, so nobody keeps them all. Pure: the drawing (trees.js, crops.js), the walker, the dragon
// and the tests all ask here.
//
// countryGrowth(P) -> {trees(i,j), rows(i,j), near(x,z,f), crowns(x,z), low(x,z)}   (P.growth: plan.js planQueries)
//   trees(i,j) -> Float32Array of [x,y,z,scale,kind,seed] (kind: TREE_KINDS of ../plan.js, 12 gobum, 13 apple)
//   rows(i,j)  -> {vine,hedge,wall,fence}: Float32Arrays of [x,y,z,yaw,seed], pieces of what stands in rows in the fields and along them
import {hash2,valueNoise2} from '../../lib/rng.js';
import {clamp,TAU} from '../../lib/math.js';
import {LAND,WORLD,inCity} from '../config.js';
import {FIELD,CROP,BOUND,fieldAt,fieldSpot,fieldKey} from './plan.js';

export const CELL=64,STEP={vine:2.6,hedge:1.5,wall:3,fence:3},ROW=2.6;
const GOBUM=12,APPLE=13,BROAD=0,PINE=1,CYPRESS=2,OLIVE=3,BUSH=4,OAK=7,UMBRELLA=8;
// crowns by kind for whoever flies: half width and top at scale 1
const CROWN={0:[3,8.4],1:[2.8,9.6],2:[.9,9.6],3:[2.2,4.4],5:[1.8,18],6:[1.2,17],7:[6,14],8:[4.4,14],12:[2,4.2],13:[2,4]};
const ROWS=[['wall',3.05,.5,1],['hedge',1.55,.7,1.2],['vine',2.5,.3,1.3],['fence',3,.16,1.1]];   // length, thickness, height
export const key=(i,j)=>(j+4096)*8192+i+4096;

export function countryGrowth(P){
  const K=P.country,seed=K.seed+900,cv=[0,0,0,0],f=[0,0],q=[0,0],placed=new Map();
  for(let i=0;i<K.trees.length;i+=6){const k=key(Math.floor(K.trees[i]/CELL),Math.floor(K.trees[i+2]/CELL));(placed.get(k)||placed.set(k,[]).get(k)).push(...K.trees.subarray(i,i+6))}
  // the yards, so that nothing comes up in one
  const yards=new Map();for(const s of [...K.estates,...K.farms])for(let i=Math.floor((s.x-s.r-8)/CELL);i<=(s.x+s.r+8)/CELL;i++)for(let j=Math.floor((s.z-s.r-8)/CELL);j<=(s.z+s.r+8)/CELL;j++){const k=key(i,j);(yards.get(k)||yards.set(k,[]).get(k)).push(s)}
  const inYard=(L,x,z,m=2)=>{if(L)for(const s of L){const c=Math.cos(s.yaw),n=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;if(Math.abs(dx*c-dz*n)<s.w/2+m&&Math.abs(dx*n+dz*c)<s.d/2+m)return true}const V=K.village;return Math.abs(x-V.x)<205&&Math.abs(z-V.z)<150&&P.coverAt(x,z,cv)[2]<.2&&Math.hypot((x-V.x)/205,(z-V.z)/140)<1};
  const dry=(x,z)=>P.shoreAt(x,z)>22&&P.heightAt(x,z)>1.6;
  const kept=(make,most)=>{const m=new Map();return (i,j)=>{const k=key(i,j);let v=m.get(k);if(v===undefined){if(m.size>=most){let n=most>>2;for(const o of m.keys()){m.delete(o);if(!--n)break}}m.set(k,v=make(i,j))}return v}};
  const beyond=(i,j)=>(i+1)*CELL<=LAND.x0||(j+1)*CELL<=LAND.z0||i*CELL>=LAND.x1||j*CELL>=LAND.z1||i*CELL>=WORLD.x0&&j*CELL>=WORLD.z0&&(j+1)*CELL<=WORLD.z0+WORLD.size;
  const NONE=new Float32Array(0),EMPTY={vine:NONE,hedge:NONE,wall:NONE,fence:NONE};
  // f(column, row, how far across, how far down) for every field that has any ground in the square
  const fields=(i,j,fn)=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let u=0;u<=2;u++)for(let v=0;v<=2;v++){fieldAt((i+u/2)*CELL,(j+v/2)*CELL,f);a=Math.min(a,f[0]);c=Math.max(c,f[0]);b=Math.min(b,f[1]);d=Math.max(d,f[1])}
    for(let m=Math.floor(b-.05);m<=d+.05;m++)for(let n=Math.floor(a-1);n<=c+1;n++)fn(n,m)};
  const within=(i,j,p)=>p[0]>=i*CELL&&p[1]>=j*CELL&&p[0]<(i+1)*CELL&&p[1]<(j+1)*CELL;

  const trees=kept((i,j)=>{
    if(beyond(i,j))return NONE;
    const x0=i*CELL,z0=j*CELL,out=(placed.get(key(i,j))||[]).slice(),Y=yards.get(key(i,j)),put=(x,z,s,k,r)=>{const y=P.heightAt(x,z);out.push(x,y,z,s,k,r)};
    const G=8,n=CELL/G;
    for(let v=0;v<n;v++)for(let u=0;u<n;u++){
      const a=i*n+u,b=j*n+v,x=x0+(u+.12+.76*hash2(a,b,seed+1))*G,z=z0+(v+.12+.76*hash2(a,b,seed+2))*G,r=hash2(a,b,seed+3);if(inCity(x,z))continue;
      const c=P.coverAt(x,z,cv),w=c[2];
      if(w<.3){
        // open country: a tree by itself now and then, bushes on what nobody plows, more of both up the slopes
        if(r>.03||c[0]>.04||!dry(x,z)||inYard(Y,x,z)||K.offRoad(x,z)<3)continue;const F=P.fieldAt(x,z),k=F?F.kind:0,wild=!k||k===CROP.pasture||k===CROP.park;
        if(!wild||r>(k===CROP.park?.02:k?.008:.03))continue;const t=r/.03;
        put(x,z,.75+.6*hash2(a,b,seed+4),!k&&t>.45?BUSH:k===CROP.park&&t<.2?OAK:t<.08?UMBRELLA:t<.16?OLIVE:t<.22?CYPRESS:t<.34?PINE:BROAD,hash2(a,b,seed+5));continue}
      if(r>w*.93||!dry(x,z)||K.offRoad(x,z)<2.6||inYard(Y,x,z,4))continue;
      // each wood has its own trees: broadleaves low down, pines on the hills and by the shore
      const m=valueNoise2(x/420,z/420,seed+11),h=P.heightAt(x,z),pine=clamp(.18+(m-.5)*1.5+(h-60)/160+(P.shoreAt(x,z)<160?.25:0),.04,.9),k=hash2(a,b,seed+6),edge=w<.75;
      const kind=edge&&k<.4?BUSH:k<.025?OAK:k<.025+pine*.94?(k<.12&&m>.55?UMBRELLA:PINE):k>.97?CYPRESS:k>.9?BUSH:BROAD;
      put(x,z,kind===BUSH?.9+.9*hash2(a,b,seed+4):kind===OAK||kind===UMBRELLA?.7+.35*hash2(a,b,seed+4):.82+.62*hash2(a,b,seed+4),kind,hash2(a,b,seed+5))}
    // the orchards, and the trees that stand along a field
    fields(i,j,(n,m)=>{const o=fieldKey(n,m)*4,k=K.parcel[o],bits=K.parcel[o+2];
      if(k===CROP.gobum||k===CROP.apples){const A=16,B=12;for(let a=0;a<A;a++)for(let b=0;b<B;b++){fieldSpot(n+(a+.5)/A,m+(b+.5)/B,q);if(!within(i,j,q))continue;const r=hash2(n*A+a,m*B+b,seed+21);if(r<.05)continue;
        const x=q[0],z=q[1],c=P.coverAt(x,z,cv);if(c[2]>.25||c[3]>.35||c[0]>.12||K.offRoad(x,z)<2.4||!dry(x,z)||inYard(Y,x,z)||inCity(x,z))continue;put(x,z,.85+.4*hash2(n*A+a,m*B+b,seed+22),k===CROP.gobum?GOBUM:APPLE,r)}}
      for(const [side,which] of [[0,bits&7],[1,bits>>3&7]])if(which===BOUND.trees){const L=side?13:10;for(let a=0;a<L;a++){const t=(a+.5)/L;fieldSpot(side?n+t:n+.004,side?m+.006:m+t,q);if(!within(i,j,q))continue;const r=hash2(n*31+a,m*17+side,seed+23);if(r<.12)continue;
        const x=q[0],z=q[1],c=P.coverAt(x,z,cv);if(c[2]>.3||c[3]>.35||c[0]>.12||K.offRoad(x,z)<2.4||!dry(x,z)||inYard(Y,x,z)||inCity(x,z))continue;const line=hash2(n,m,seed+24+side);put(x,z,line<.4?.85+.3*r:.7+.5*r,line<.4?CYPRESS:line<.62?5:BROAD,r)}}});
    return Float32Array.from(out);
  },1500);

  const rows=kept((i,j)=>{
    if(beyond(i,j))return EMPTY;
    const out={vine:[],hedge:[],wall:[],fence:[]},Y=yards.get(key(i,j)),a=[0,0],b=[0,0];
    const free=(x,z,w)=>{const c=P.coverAt(x,z,cv);return c[2]<w&&c[3]<.4&&c[0]<.1&&K.offRoad(x,z)>1.1&&dry(x,z)&&!inYard(Y,x,z,1)&&!inCity(x,z)};
    const line=(kind,u0,v0,u1,v1,salt)=>{fieldSpot(u0,v0,a);fieldSpot(u1,v1,b);const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/STEP[kind]));
      // (the sides of a field bend a little: each piece asks where it is)
      let t0=0,t1=1;for(const [p,d,lo] of [[a[0],b[0]-a[0],i*CELL-14],[a[1],b[1]-a[1],j*CELL-14]]){const hi=lo+CELL+28;if(Math.abs(d)<1e-6){if(p<lo||p>hi)return;continue}const u=(lo-p)/d,v=(hi-p)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v))}if(t0>=t1)return;
      for(let k=Math.max(0,Math.floor(t0*n-1)),e=Math.min(n,Math.ceil(t1*n+1));k<e;k++){const t=(k+.5)/n,r=hash2(salt+k,n+j*7,seed+31);if(kind==='hedge'?r<.05:kind==='wall'?r<.035:kind==='vine'&&r<.03)continue;fieldSpot(u0+(u1-u0)*t,v0+(v1-v0)*t,q);if(!within(i,j,q))continue;const x=q[0],z=q[1];if(!free(x,z,kind==='vine'?.25:.45))continue;
        fieldSpot(u0+(u1-u0)*(t+.02),v0+(v1-v0)*(t+.02),b);out[kind].push(x,P.heightAt(x,z),z,Math.atan2(-(b[1]-z),b[0]-x),r)}};
    fields(i,j,(n,m)=>{const o=fieldKey(n,m)*4;if(!K.parcel[o+3])return;const k=K.parcel[o],bits=K.parcel[o+2];
      for(const [side,which] of [[0,bits&7],[1,bits>>3&7]]){const kind=[null,'hedge','wall','fence',null][which];if(!kind)continue;
        // a gate is left somewhere along it
        const g=.2+.6*hash2(n,m,seed+41+side),w=(side?3.4/FIELD.w:3.4/FIELD.d)/2,s=n*1009+m*131+side*17;
        if(side){line(kind,n,m,n+g-w,m,s);line(kind,n+g+w,m,n+1,m,s+500)}else{line(kind,n,m,n,m+g-w,s);line(kind,n,m+g+w,n,m+1,s+500)}}
      if(k===CROP.vines){const turn=!!(bits&64),W=turn?FIELD.w:FIELD.d,R=Math.floor((W-5)/ROW);
        for(let r=0;r<R;r++){const t=(r+.5)*ROW/W+(W-R*ROW)/2/W;if(turn)line('vine',n+t,m+.03,n+t,m+.97,n*7919+m*271+r*613);else line('vine',n+.025,m+t,n+.975,m+t,n*7919+m*271+r*613)}}});
    return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,Float32Array.from(v)]));
  },420);

  // what of it is solid, or has a crown to fly into, filed by 8 m: {solid,crown} lists. Crowns: {x,z,r,top}
  const BIN=8,bins=kept((i,j)=>{
    const m=new Map(),file=(o,r,what)=>{for(let a=Math.floor((o.x-r)/BIN);a<=(o.x+r)/BIN;a++)for(let b=Math.floor((o.z-r)/BIN);b<=(o.z+r)/BIN;b++){const k=key(a,b);let e=m.get(k);if(!e)m.set(k,e={solid:[],crown:[]});e[what].push(o)}};
    const T=trees(i,j);for(let k=0;k<T.length;k+=6){const kind=T[k+4],s=T[k+3],q=CROWN[kind];if(kind!==BUSH)file({x:T[k],z:T[k+2],r:(kind===OAK?.75:.32)*s,top:T[k+1]+4*s},1.6,'solid');if(q)file({x:T[k],z:T[k+2],r:q[0]*s,top:T[k+1]+q[1]*s},q[0]*s,'crown')}
    const R=rows(i,j);for(const [kind,w,d,h] of ROWS){const L=R[kind];for(let k=0;k<L.length;k+=5)file({x:L[k],z:L[k+2],yaw:L[k+3],w,d,top:L[k+1]+h},w/2+1,'solid')}
    return m;
  },90);
  // (a tree at the edge of its square reaches into the next one)
  const each=(x,z,what,fn)=>{const k=key(Math.floor(x/BIN),Math.floor(z/BIN)),i=Math.floor(x/CELL),j=Math.floor(z/CELL),u=x-i*CELL,v=z-j*CELL,R=9;
    for(let a=u<R?-1:0;a<=(u>CELL-R?1:0);a++)for(let b=v<R?-1:0;b<=(v>CELL-R?1:0);b++){const e=bins(i+a,j+b).get(k);if(e)for(const o of e[what])fn(o)}};
  const wild=(x,z)=>!inCity(x,z)||x<WORLD.x0+10||z<WORLD.z0+10||z>WORLD.z0+WORLD.size-10;
  // every solid thing near a spot, as walk.js takes them
  const near=(x,z,fn)=>{if(wild(x,z))each(x,z,'solid',fn)};
  // the top of the tallest crown over a spot, and of the hedge, wall or trunk that stands on it, or -Infinity
  const crowns=(x,z)=>{let top=-Infinity;if(wild(x,z))each(x,z,'crown',c=>{if(c.top>top&&(c.x-x)**2+(c.z-z)**2<c.r*c.r)top=c.top});return top};
  const low=(x,z)=>{let top=-Infinity;if(wild(x,z))each(x,z,'solid',s=>{if(s.top<=top)return;const dx=x-s.x,dz=z-s.z;if(s.r!==undefined?dx*dx+dz*dz<s.r*s.r:Math.abs(dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw))<s.w/2&&Math.abs(dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw))<s.d/2)top=s.top});return top};
  return {trees,rows,near,crowns,low};
}
