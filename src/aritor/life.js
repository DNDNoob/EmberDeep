// The silent people and the animals of Aritor, only round the player: walkers on the main roads and in the streets, people at stalls and on
// benches, guards, bruskav drawing carts, padayipms on lamp posts and roofs, tidewalkers along the north beach's tide line. Every kind is one
// instanced draw of its rigid parts, posed in the vertex shader from a baked animation (material.js INST 3), so a frame only writes places.
// The common people (carters, porters, vendors, farmhands) are lifelike: crowd-person.js draws each as richly as their distance deserves. Until
// its models have loaded, or where they can't, they are the old figures; so are nobles, priests, scholars, guards and whoever sits, for now.
// createLife({P,materials,light,quality}) -> {group,shadowGroup,addTo(scene,shadowScene),warm(),update(dt,t,eye,W),seen(kind,eye,look),dispose(),stats}
import * as THREE from 'three';
import {citizenParts,lifeParts,poseParts,partMatrices} from '../assets/aritor-life.js';
import {createCrowd} from '../assets/crowd-person.js';
import {aritorLook} from '../assets/aritor-people.js';
import * as PROPS from '../assets/aritor-props.js';
import {QUALITY,CROWD_BY_HOUR,WORLD,CELL,N,chunkAt} from './config.js';
import {DISTRICT_SEEDS} from './map.js';
import {FLOOR,roofHeight} from './material.js';
import {LOT,toWorld} from './plan.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

/* ---------- the clips each kind is baked into: [name, frames, time of frame k, speed, state] ---------- */
const stride=info=>6.6*info.pace;
const CITIZEN=[['walk',24,(k,i)=>(k/24*TAU-i.phase+TAU*4)/stride(i),1,'walk'],['stand',40,k=>k*0.425,0,'idle'],['sit',8,k=>k*0.9,0,'sit']];
const BEAST={
  bruskav:[['walk',32,k=>k/32*TAU/5.2,1,'walk'],['stand',48,k=>k*0.35,0,'idle']],
  padayipm:[['sit',48,k=>k*0.3,0,'sit'],['glide',16,k=>k*TAU/7/16,1,'glide']],
  tidewalker:[['walk',16,k=>k/16*TAU/11,1,'walk'],['stand',32,k=>k*0.28,0,'idle']],
};
const layout=clips=>{const L={rows:0};for(const [name,n] of clips){L[name]=[L.rows,n];L.rows+=n}return L};
// the eight kinds of person: who is met where is chosen from these
const PEOPLE=[{role:'carter',sex:'m',seed:3},{role:'porter',sex:'m',seed:8},{role:'vendor',sex:'f',seed:5},{role:'farmhand',sex:'f',seed:12},{role:'noble',sex:'f',seed:2},{role:'priest',sex:'m',seed:7},{role:'scholar',sex:'f',seed:4},{role:'sercie',sex:'m',seed:9}];
const CARTER=0,PORTER=1,VENDOR=2,FARM=3,NOBLE=4,PRIEST=5,SCHOLAR=6,GUARD=7;
const MIX={common:[[CARTER,3],[PORTER,3],[VENDOR,3],[FARM,3],[PRIEST,.5],[SCHOLAR,.5],[GUARD,.4],[NOBLE,.3]],noble:[[NOBLE,6],[SCHOLAR,1],[PRIEST,1],[GUARD,1.5],[PORTER,1]],
  college:[[SCHOLAR,6],[PRIEST,2],[FARM,1],[PORTER,1],[CARTER,1]],poor:[[PORTER,3],[FARM,3],[CARTER,2],[VENDOR,1]]};

// who of them has a lifelike body, and on which
const LIFELIKE={[CARTER]:['town',['carter','carter','merchant']],[PORTER]:['slave',['carter','carter','merchant']],[VENDOR]:['merchant',['merchant','matron','weaver']],[FARM]:['town',['weaver','weaver','matron']]};
const folkOf=(who,seed)=>{const L=LIFELIKE[who];if(!L)return null;const n=Math.floor(seed*1e6);return {look:aritorLook(n,{role:L[0],body:L[1][n%L[1].length]}),x:0,y:0,z:0,yaw:0,walk:0,talk:0,on:true}};

// geometry of several part lists in one, each vertex knowing its part (and which list it came from)
function weld(lists){
  const names=['position','normal','uv','color','mt'],size=[3,3,2,3,4],out=names.map(()=>[]),rig=[],index=[];let base=0;
  lists.forEach((parts,v)=>parts.forEach((q,p)=>{const g=q.geometry,n=g.attributes.position.count;
    names.forEach((k,i)=>{const a=g.attributes[k].array;for(let j=0;j<a.length;j++)out[i].push(a[j])});for(let j=0;j<n;j++)rig.push(p,v);
    for(const j of g.index.array)index.push(base+j);base+=n}));
  const G=new THREE.InstancedBufferGeometry();names.forEach((k,i)=>G.setAttribute(k,new THREE.Float32BufferAttribute(out[i],size[i])));
  G.setAttribute('fc',new THREE.Float32BufferAttribute(new Float32Array(base*4),4));G.setAttribute('aRig',new THREE.Float32BufferAttribute(rig,2));G.setIndex(index);return G;
}
// every list's clips as matrix rows, one block of rows a list
function bake(lists,clips){
  const L=layout(clips),parts=Math.max(...lists.map(l=>l.length)),W=parts*3,data=new Float32Array(W*L.rows*lists.length*4),M=[];
  lists.forEach((list,v)=>{let row=v*L.rows;for(const [,n,time,speed,state] of clips)for(let k=0;k<n;k++,row++){
    partMatrices(list,poseParts(list,time(k,list.info),{speed,state}),M);
    for(let p=0;p<list.length;p++){const e=M[p].elements,o=(row*W+p*3)*4;for(let r=0;r<3;r++)for(let c=0;c<4;c++)data[o+r*4+c]=e[c*4+r]}}});
  const tex=new THREE.DataTexture(data,W,L.rows*lists.length,THREE.RGBAFormat,THREE.FloatType);tex.needsUpdate=true;return {tex,L};
}
// an unposed model (a cart) as one part that stays where it is
const still=g=>Object.assign([{geometry:g,pivot:[0,0,0],name:'all',parent:null}],{kind:'still',info:{}});

export function createLife({P,materials,light,quality='high',full}){
  const Q=QUALITY[quality]||QUALITY.high,R=quality==='low'?55:quality==='medium'?70:85,NEAR=quality==='low'?9:quality==='medium'?13:17,CROWD=Q.crowd;
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='life';
  const rand=mulberry32(0x11fe),ra=(a,b)=>a+(b-a)*rand(),own=[],stats={draws:0,people:0};

  /* ---------- the lifelike people ---------- */
  // full: how many are drawn in full at once. A guess for each setting until it is measured on real graphics cards (docs/npc-base.md, "Aritor's crowd")
  const crowd=createCrowd({island:{U:light.U,taps:{low:5,medium:8,high:11}[quality]||11},max:CROWD+24,front:-1,cap:full??Q.full,spare:quality==='low'?1:2,near:quality==='low'?5:8,mid:quality==='low'?14:22}),folk=[];
  group.add(crowd.group);shadowGroup.add(crowd.shadowGroup);const coming=crowd.load();

  /* ---------- batches ---------- */
  const batches={},jobs=[];
  function batch(name,cap,lists,clips,shadow){
    const G=weld(lists),{tex,L}=clips?bake(lists,clips):{tex:identity(),L:{rows:1}},pair=materials.rigged(tex,L.rows);
    const at=(n,k)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*k),k);a.setUsage(THREE.DynamicDrawUsage);G.setAttribute(n,a);return a};
    const B={L,cap,n:0,A:at('iA',4),B:at('iB',4),C:at('iC',1),meshes:[new THREE.Mesh(G,pair.mat)]};group.add(B.meshes[0]);
    if(shadow){B.meshes.push(new THREE.Mesh(G,pair.shadow));B.meshes[1].layers.set(3);shadowGroup.add(B.meshes[1])}
    for(const m of B.meshes){m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false}
    G.instanceCount=0;B.G=G;own.push(G,tex);batches[name]=B;return B;
  }
  const identity=()=>{const d=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0]),t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t};
  // one instance: clip name, how far through it in frames
  function put(B,x,y,z,yaw,clip,f,scale,tint,variant=0){
    if(!B||B.n>=B.cap)return;const i=B.n++,c=clip?B.L[clip]:null,base=variant*B.L.rows;let a=0,b=0,k=0;
    if(c){const n=c[1],w=((f%n)+n)%n,j=w|0;a=base+c[0]+j;b=base+c[0]+(j+1)%n;k=w-j}
    const A=B.A.array,V=B.B.array,o=i*4;A[o]=x;A[o+1]=y;A[o+2]=z;A[o+3]=yaw;V[o]=a;V[o+1]=b;V[o+2]=k;V[o+3]=scale;B.C.array[i]=tint;
  }
  PEOPLE.forEach((who,i)=>jobs.push(()=>batch('near'+i,quality==='low'?4:8,[citizenParts({...who,lod:0})],CITIZEN,true)));
  // one person a step (the sculpting is slow), then their batch
  const far=[];for(const who of PEOPLE)jobs.push(()=>far.push(citizenParts({...who,lod:1})));
  jobs.push(()=>batch('far',CROWD+24,far,CITIZEN,false));
  jobs.push(()=>batch('bruskav0',3,[lifeParts('bruskav',{seed:1,lod:0})],BEAST.bruskav,true),()=>batch('bruskav1',8,[lifeParts('bruskav',{seed:1,lod:1})],BEAST.bruskav,false));
  for(const k of ['cart','carriage'])if(PROPS[k])jobs.push(()=>batch(k,8,[still(PROPS[k]({seed:2,lod:0}))],null,true));
  jobs.push(()=>batch('pady0',4,[lifeParts('padayipm',{seed:2,lod:0})],BEAST.padayipm,true),()=>batch('pady1',12,[lifeParts('padayipm',{seed:2,lod:1})],BEAST.padayipm,false));
  jobs.push(()=>batch('tide0',12,[lifeParts('tidewalker',{seed:3,lod:0})],BEAST.tidewalker,false),()=>batch('tide1',32,[lifeParts('tidewalker',{seed:3,lod:1})],BEAST.tidewalker,false));
  const build=()=>{const j=jobs.shift();if(j)j();return !jobs.length};
  async function warm(pause=()=>new Promise(r=>setTimeout(r))){while(!build())await pause();if(await coming)await crowd.prime(pause)}

  /* ---------- where one may walk ---------- */
  // free of houses, walls, posts and the lake
  function free(x,z,r=0.35){
    const c=chunkAt(x,z);if(c<0)return false;
    if(P.shoreAt(x,z)<1.5&&P.deckAt(x,z)===null)return false;
    const L=P.solidsOf(c);
    for(let i=0;i<L.length;i++){const s=L[i],dx=x-s.x,dz=z-s.z;
      if(s.r!==undefined){if(dx*dx+dz*dz<(s.r+r)*(s.r+r))return false;continue}
      const lim=(s.w+s.d)*0.5+r;if(dx>lim||dx<-lim||dz>lim||dz<-lim)continue;
      const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2+r&&Math.abs(dx*si+dz*co)<s.d/2+r)return false}
    return true;
  }
  const ground=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  const paved=(x,z)=>{const i=(x-WORLD.x0)/CELL|0,j=(z-WORLD.z0)/CELL|0;return i<0||j<0||i>=N||j>=N?0:P.cover[(j*N+i)*4]};

  // the main roads as short stations, filed by 64 m square
  const roads=P.roads.map(r=>{const pts=r.pts,s=[0];for(let i=2;i<pts.length;i+=2)s.push(s[s.length-1]+Math.hypot(pts[i]-pts[i-2],pts[i+1]-pts[i-1]));return {id:r.id,w:r.w,pts,s,len:s[s.length-1],ring:r.id==='ring'}});
  const bins=new Map(),BIN=64,key=(i,j)=>i*4096+j;
  roads.forEach((r,n)=>{for(let d=4;d<r.len;d+=8){const o=along(r,d);const k=key(Math.floor(o[0]/BIN),Math.floor(o[1]/BIN));(bins.get(k)||bins.set(k,[]).get(k)).push([n,d,o[0],o[1]])}});
  function along(r,d,out=[0,0,0,0]){
    let lo=0,hi=r.s.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(r.s[m]<=d)lo=m;else hi=m}
    const a=lo*2,b=hi*2,l=r.s[hi]-r.s[lo]||1,k=clamp((d-r.s[lo])/l,0,1),p=r.pts;
    out[0]=lerp(p[a],p[b],k);out[1]=lerp(p[a+1],p[b+1],k);out[2]=(p[b]-p[a])/l;out[3]=(p[b+1]-p[a+1])/l;return out;
  }
  // road stations within reach of a point
  function stationsNear(x,z,reach,out){
    out.length=0;const i0=Math.floor((x-reach)/BIN),i1=Math.floor((x+reach)/BIN),j0=Math.floor((z-reach)/BIN),j1=Math.floor((z+reach)/BIN);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const L=bins.get(key(i,j));if(L)for(const s of L)if(Math.hypot(s[2]-x,s[3]-z)<reach)out.push(s)}
    return out;
  }
  const near=[],nearRing=[];

  const noble=[],kindAt=(x,z)=>{let best=1e18,kind='common';for(const s of DISTRICT_SEEDS){const d=(x-s.x)**2+(z-s.z)**2;if(d<best){best=d;kind=s.kind}}return kind};
  function whoAt(x,z){
    const k=kindAt(x,z),mix=MIX[k]||(k==='slum'||k==='south'||k==='harbor'||k==='shipyard'?MIX.poor:MIX.common);
    let sum=0;for(const m of mix)sum+=m[1];let q=rand()*sum;for(const m of mix)if((q-=m[1])<0)return m[0];return mix[0][0];
  }

  /* ---------- people ---------- */
  // walkers are a fixed pool, so a frame makes nothing new
  const walkers=Array.from({length:CROWD},()=>({on:false,x:0,y:0,z:0,yaw:0,speed:1.2,road:-1,d:0,dir:1,off:0,ox:0,oz:0,who:0,scale:1,tint:0,f:0,wait:0,look:0}));
  const at=[0,0,0,0];
  function spawnWalker(w,eye,first){
    const ang=rand()*TAU,d=first?ra(5,R):ra(R*0.6,R);
    w.who=0;w.speed=ra(0.85,1.35);w.scale=ra(0.95,1.05);w.tint=rand();w.ox=w.oz=0;w.f=rand()*24;w.wait=0;w.look=rand();
    stationsNear(eye.x,eye.z,R,near);
    if(near.length&&rand()<0.62){
      const s=near[rand()*near.length|0],r=roads[s[0]];if(!first&&Math.hypot(s[2]-eye.x,s[3]-eye.z)<R*0.5)return false;
      w.road=s[0];w.d=clamp(s[1]+ra(-4,4),0.5,r.len-0.5);w.dir=rand()<0.5?1:-1;
      const half=(r.ring?Math.min(r.w,14):r.w)/2;w.off=ra(-1,1)*Math.max(0.3,half-0.9);
      along(r,w.d,at);w.x=at[0]-at[3]*w.off;w.z=at[1]+at[2]*w.off;w.yaw=Math.atan2(-at[2]*w.dir,-at[3]*w.dir);
      if(!free(w.x,w.z))return false;
    }else{
      const x=eye.x+Math.sin(ang)*d,z=eye.z+Math.cos(ang)*d;if(paved(x,z)<200||!free(x,z,0.5))return false;
      w.road=-1;w.x=x;w.z=z;
      // set off the way the street runs: the longest clear reach of eight
      let best=0;for(let k=0;k<8;k++){const a=k*TAU/8+0.2;let n=0;while(n<8&&free(x-Math.sin(a)*(n+1)*3,z-Math.cos(a)*(n+1)*3)&&paved(x-Math.sin(a)*(n+1)*3,z-Math.cos(a)*(n+1)*3)>120)n++;const sc=n+rand();if(sc>best){best=sc;w.yaw=a}}
      if(best<2)return false;
    }
    w.who=whoAt(w.x,w.z);w.y=ground(w.x,w.z);w.folk=folkOf(w.who,w.tint);w.on=true;return true;
  }
  const TURNS=[0.45,-0.45,0.95,-0.95,1.6,-1.6,Math.PI];
  const ahead=(x,z,a,d)=>free(x-Math.sin(a)*d,z-Math.cos(a)*d,0.3)&&paved(x-Math.sin(a)*d,z-Math.cos(a)*d)>90;
  function walk(w,dt,eye){
    let v=w.speed;
    if(w.wait>0){w.wait-=dt;v=0}else if(rand()<dt*0.012)w.wait=ra(2,7);
    if(v&&w.road>=0){
      const r=roads[w.road];w.d+=v*dt*w.dir;
      if(r.ring)w.d=(w.d%r.len+r.len)%r.len;else if(w.d<0.5||w.d>r.len-0.5){w.dir*=-1;w.d=clamp(w.d,0.5,r.len-0.5)}
      along(r,w.d,at);w.x=at[0]-at[3]*w.off;w.z=at[1]+at[2]*w.off;const want=Math.atan2(-at[2]*w.dir,-at[3]*w.dir);w.yaw+=Math.atan2(Math.sin(want-w.yaw),Math.cos(want-w.yaw))*Math.min(1,dt*5);
    }else if(v){
      w.look-=dt;
      if(w.look<0){w.look=0.3;if(!ahead(w.x,w.z,w.yaw,1.6)){let turned=false;for(let k=0;k<TURNS.length&&!turned;k++)if(ahead(w.x,w.z,w.yaw+TURNS[k],2.4)){w.yaw+=TURNS[k];turned=true}if(!turned){w.wait=2;w.yaw+=Math.PI}}}
      const x=w.x-Math.sin(w.yaw)*v*dt,z=w.z-Math.cos(w.yaw)*v*dt;if(free(x,z,0.2)){w.x=x;w.z=z}else w.look=0;
    }
    // they step round the player: aside while near, back to their line after
    const dx=w.x+w.ox-eye.x,dz=w.z+w.oz-eye.z,q=Math.hypot(dx,dz);
    if(q<1.7&&q>1e-3){const push=(1.7-q)*Math.min(1,dt*5),sx=Math.cos(w.yaw),sz=-Math.sin(w.yaw),side=dx*sx+dz*sz<0?-1:1;w.ox+=sx*side*push*0.8+dx/q*push*0.6;w.oz+=sz*side*push*0.8+dz/q*push*0.6}
    else{const k=Math.exp(-dt*0.7);w.ox*=k;w.oz*=k}
    if(q<0.55&&q>1e-3){w.ox+=dx/q*(0.55-q);w.oz+=dz/q*(0.55-q)}
    w.y=ground(w.x+w.ox,w.z+w.oz);w.f+=v?v*dt*24/1.35:dt*2.35;w.moving=v>0;
  }

  /* ---------- people who stay put: at stalls, on benches, at the gates ---------- */
  const fixed=[];let fixedAt=[1e9,1e9];
  function gather(eye){
    fixed.length=0;fixedAt=[eye.x,eye.z];
    const add=(x,z,y,yaw,clip,who,seed)=>fixed.push({x,z,y,yaw,clip,who,seed,f:seed*40,scale:0.95+seed*0.1,tint:(seed*7.7)%1,rank:(seed*13.1)%1,folk:clip==='stand'?folkOf(who,(seed*5.3+(x*0.31+z*0.17)%1+1)%1):null,talk:0});
    const ci=Math.floor((eye.x-WORLD.x0)/128),cj=Math.floor((eye.z-WORLD.z0)/128);
    for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++)for(const p of P.props[j*60+i]||[]){
      if(Math.hypot(p.x-eye.x,p.z-eye.z)>R)continue;
      if(p.kind==='stall'){const [x,z]=toWorld(p,0,0.66);add(x,z,p.y,p.yaw,'stand',VENDOR,p.seed);
        if(p.seed<0.7){const [bx,bz]=toWorld(p,(p.seed-0.35)*2,-1.35);if(free(bx,bz,0.2)){fixed[fixed.length-1].talk=1;add(bx,bz,ground(bx,bz),p.yaw+Math.PI,'stand',whoAt(bx,bz),(p.seed*3.3)%1)}}}
      else if(p.kind==='bench'&&p.seed<0.65){const [x,z]=toWorld(p,p.seed-0.33,0);add(x,z,p.y,p.yaw,'sit',whoAt(x,z),p.seed)}
    }
    const post=(o,lx,lz,yaw)=>{const [x,z]=toWorld(o,lx,lz);if(Math.hypot(x-eye.x,z-eye.z)<R&&free(x,z,0.2))add(x,z,ground(x,z),o.yaw+yaw,'stand',GUARD,(lx*0.137+0.5)%1)};
    for(const o of P.places){
      if(o.id==='gate')for(const s of [-1,1])for(const f of [-1,1])post(o,s*(o.w/2+1),f*(o.d/2+1.5),f<0?0:Math.PI);
      else if(o.id==='palace')for(const x of [-26,-14,-6,6,14,26])for(const lz of [-o.d/2-3,-o.d/2-20])post(o,x,lz,0);
    }
    for(const s of fixed)if(s.who===GUARD)s.rank=0;
  }

  /* ---------- bruskav and their carts ---------- */
  const beasts=Array.from({length:quality==='low'?3:quality==='medium'?5:7},()=>({on:false,road:0,d:0,dir:1,off:0,x:0,y:0,z:0,yaw:0,cyaw:0,cx:0,cy:0,cz:0,carriage:false,f:0,tint:0,stop:0}));
  const BR=150;
  function spawnBeast(b,eye,first){
    stationsNear(eye.x,eye.z,BR,nearRing);if(!nearRing.length)return;
    // mostly on the ring
    let s=null;for(let k=0;k<6;k++){s=nearRing[rand()*nearRing.length|0];if(roads[s[0]].ring)break}
    const r=roads[s[0]];if(r.w<5)return;const d=Math.hypot(s[2]-eye.x,s[3]-eye.z);if(d<(first?14:BR*0.55))return;
    for(const o of beasts)if(o.on&&Math.hypot(o.x-s[2],o.z-s[3])<12)return;
    b.road=s[0];b.d=s[1];b.dir=rand()<0.5?1:-1;b.off=b.dir*ra(1.8,Math.max(2,Math.min(r.w/2-1.4,4)));b.carriage=rand()<0.28&&!!PROPS.carriage;b.on=true;b.f=rand()*32;b.tint=rand();b.stop=0;b.yaw=NaN;
    drive(b,0,eye);
  }
  function drive(b,dt,eye){
    const r=roads[b.road];
    // waits while someone stands in the way
    const fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw),ex=eye.x-b.x,ez=eye.z-b.z,front=ex*fx+ez*fz,side=Math.abs(ex*fz-ez*fx);
    const v=front>0&&front<4&&side<1.6?0:0.85;b.moving=v>0;
    b.d+=v*dt*b.dir;if(r.ring)b.d=(b.d%r.len+r.len)%r.len;else if(b.d<6||b.d>r.len-6){b.on=b.d>=0&&b.d<=r.len&&Math.hypot(ex,ez)<40;if(!b.on)return}
    along(r,b.d,at);b.x=at[0]-at[3]*b.off;b.z=at[1]+at[2]*b.off;b.yaw=Math.atan2(-at[2]*b.dir,-at[3]*b.dir);b.y=ground(b.x,b.z);
    // the cart follows on the road behind
    const back=b.carriage?3.0:2.6;let cd=b.d-back*b.dir;cd=r.ring?(cd%r.len+r.len)%r.len:clamp(cd,0,r.len);
    along(r,cd,at);b.cx=at[0]-at[3]*b.off;b.cz=at[1]+at[2]*b.off;b.cy=ground(b.cx,b.cz);b.cyaw=Math.atan2(b.cx-b.x,b.cz-b.z);
    b.f+=v?dt*32*5.2/TAU:dt*2.8;
  }

  /* ---------- padayipms: sitting on lamp posts and roof ridges, gliding between them ---------- */
  const padys=Array.from({length:10},()=>({on:false,x:0,y:0,z:0,yaw:0,glide:0,dur:1,a:[0,0,0],b:[0,0,0],wait:5,f:0}));
  const perches=[];let perchAt=[1e9,1e9];
  function findPerches(eye){
    perches.length=0;perchAt=[eye.x,eye.z];
    const L=P.lanterns;for(let i=0;i<L.length;i+=4)if(Math.abs(L[i]-eye.x)<60&&Math.abs(L[i+2]-eye.z)<60)perches.push([L[i],L[i+1]+2.98,L[i+2]]);
    const c=chunkAt(eye.x,eye.z);if(c<0)return;
    for(let dc of [0,-1,1,-60,60]){const [start,count]=P.lotsOf[c+dc]||[0,0];
      for(let i=start;i<start+count;i+=3){const o=i*LOT,q=P.lots;if(Math.abs(q[o]-eye.x)>60||Math.abs(q[o+1]-eye.z)>60)continue;
        const flat=q[o+11]&2;perches.push([q[o],q[o+2]+q[o+6]*FLOOR+(flat?0.1:roofHeight(q[o+3],q[o+4])),q[o+1]])}}
  }
  const perchNear=(x,z,lo,hi)=>{for(let k=0;k<14;k++){const p=perches[rand()*perches.length|0];if(!p)return null;const d=Math.hypot(p[0]-x,p[2]-z);if(d>lo&&d<hi)return p}return null};
  function spawnPady(p,eye,first){
    const at=perchNear(eye.x,eye.z,first?5:20,45);if(!at||padys.some(o=>o!==p&&o.on&&o.b[0]===at[0]&&o.b[2]===at[2]))return;
    p.on=true;p.x=at[0];p.y=at[1];p.z=at[2];p.b[0]=at[0];p.b[1]=at[1];p.b[2]=at[2];p.glide=0;p.yaw=rand()*TAU;p.wait=ra(4,16);p.f=rand()*48;
  }
  function hop(p,dt){
    if(p.glide>0){p.glide+=dt/p.dur;const k=Math.min(1,p.glide);p.x=lerp(p.a[0],p.b[0],k);p.z=lerp(p.a[2],p.b[2],k);
      p.y=lerp(p.a[1],p.b[1],k*k*0.4+k*0.6)-Math.sin(k*Math.PI)*0.6+Math.max(0,1-k*6)*k*4;p.f+=dt*18;if(k>=1){p.glide=0;p.wait=ra(6,20)}return}
    p.f+=dt*3.3;p.wait-=dt;
    if(p.wait<0){const to=perchNear(p.x,p.z,7,30);if(!to||to[1]>p.y+1.5){p.wait=2;return}
      p.a[0]=p.x;p.a[1]=p.y;p.a[2]=p.z;p.b[0]=to[0];p.b[1]=to[1];p.b[2]=to[2];p.dur=Math.hypot(to[0]-p.x,to[2]-p.z)/6.5;p.glide=1e-3;p.yaw=Math.atan2(p.x-to[0],p.z-to[2])}
  }

  /* ---------- tidewalkers: at the edge of the tide on the north shore ---------- */
  const door=P.place('door')||{x:0,z:0};
  const tides=Array.from({length:quality==='low'?12:28},()=>({on:false,x:0,y:0,z:0,yaw:0,f:0,wait:0,dir:1,scale:1}));
  const grad=[0,0];
  const downhill=(x,z)=>{const gx=P.shoreAt(x+3,z)-P.shoreAt(x-3,z),gz=P.shoreAt(x,z+3)-P.shoreAt(x,z-3),l=Math.hypot(gx,gz)||1;grad[0]=gx/l;grad[1]=gz/l;return grad};
  // toward the waterline: a few steps along the shore's slope
  function toTide(c,level,k){for(let i=0;i<k;i++){const d=clamp((level+0.14-P.heightAt(c.x,c.z))*6,-1.5,1.5);if(Math.abs(d)<0.02)break;const g=downhill(c.x,c.z);c.x+=g[0]*d*0.5;c.z+=g[1]*d*0.5}}
  function spawnTide(c,eye,level,first){
    c.x=eye.x+ra(-32,32);c.z=eye.z+ra(-32,32);if(c.z>door.z+90||Math.abs(P.shoreAt(c.x,c.z))>22)return;
    toTide(c,level,14);if(Math.abs(P.heightAt(c.x,c.z)-level-0.11)>0.25||(!first&&Math.hypot(c.x-eye.x,c.z-eye.z)<9))return;
    c.on=true;c.yaw=rand()*TAU;c.f=rand()*32;c.wait=ra(0,6);c.dir=rand()<0.5?1:-1;c.scale=ra(0.7,1.15);
  }
  function scuttle(c,dt,level,eye){
    c.wait-=dt;const dx=c.x-eye.x,dz=c.z-eye.z,shy=dx*dx+dz*dz<2.2,moving=shy||c.wait<0;
    if(c.wait<-ra(1,4)){c.wait=ra(2,9);c.dir=rand()<0.5?1:-1}
    if(moving){const g=downhill(c.x,c.z);let ax=-g[1]*c.dir,az=g[0]*c.dir;if(shy&&ax*dx+az*dz<0){c.dir*=-1;ax=-ax;az=-az}
      const v=shy?0.45:0.16;c.x+=ax*v*dt;c.z+=az*v*dt;
      // a crab goes sideways: its x axis lies along its way
      c.yaw=Math.atan2(-az*c.dir,ax*c.dir);c.f+=dt*16*11/TAU*(shy?1.4:0.8)}else c.f+=dt*3.5;
    toTide(c,level,1);c.y=P.heightAt(c.x,c.z)-0.005;c.moving=moving;
  }

  /* ---------- a frame ---------- */
  let first=true,hour=0;const prev=new THREE.Vector3(1e9,0,0);
  function update(dt,t,eye,W,look){
    if(jobs.length){build();if(jobs.length)return}
    if(W?.scene&&!group.parent)addTo(W.scene,W.shadowScene);
    dt=Math.min(dt||0,0.1);hour=W?.state?.hour??0;
    if(prev.distanceTo(eye)>30)first=true;prev.copy(eye);
    if(first){for(const L of [walkers,beasts,padys,tides])for(const o of L)o.on=false;gather(eye);findPerches(eye)}
    if(Math.hypot(eye.x-fixedAt[0],eye.z-fixedAt[1])>14)gather(eye);
    if(Math.hypot(eye.x-perchAt[0],eye.z-perchAt[1])>20)findPerches(eye);
    for(const k in batches)batches[k].n=0;
    folk.length=0;const lifelike=crowd.ready;
    const share=CROWD_BY_HOUR[hour]??1,level=W?.tide??0;
    // people: the near ones in full, the rest from the far batch
    let near0=0,people=0,tries=first?CROWD*8:3;
    const person=(o,x,y,z,yaw,clip)=>{
      if(lifelike&&o.folk){const f=o.folk;f.x=x;f.y=y;f.z=z;f.yaw=yaw;f.walk=clip==='walk'?o.speed:0;f.talk=o.talk||0;folk.push(f);people++;return}
      const d=(x-eye.x)**2+(z-eye.z)**2;let b=null,v=0;
      if(d<NEAR*NEAR){b=batches['near'+o.who];if(b&&b.n>=b.cap)b=null}
      if(!b){b=batches.far;v=o.who}else near0++;
      put(b,x,y,z,yaw,clip,o.f,o.scale,o.tint,v);people++};
    let want=Math.round(CROWD*share);
    for(let i=0;i<walkers.length;i++){const w=walkers[i];
      if(i>=want){w.on=false;continue}
      if(w.on&&Math.hypot(w.x-eye.x,w.z-eye.z)>R*1.15)w.on=false;
      if(!w.on){while(tries>0&&!w.on){tries--;spawnWalker(w,eye,first)}if(!w.on)continue}
      walk(w,dt,eye);person(w,w.x+w.ox,w.y,w.z+w.oz,w.yaw,w.moving?'walk':'stand')}
    for(let i=0;i<fixed.length;i++){const s=fixed[i];if(s.rank>share||people>=CROWD+20)continue;s.f+=dt*(s.clip==='sit'?1.1:2.35);person(s,s.x,s.y,s.z,s.yaw,s.clip)}
    if(lifelike){crowd.update(dt,folk,eye,look);near0+=crowd.stats.full+crowd.stats.mid}
    // bruskav
    for(let i=0;i<beasts.length;i++){const b=beasts[i];
      if(i>=Math.ceil(beasts.length*share)){b.on=false;continue}
      if(b.on&&Math.hypot(b.x-eye.x,b.z-eye.z)>BR*1.15)b.on=false;
      if(!b.on){spawnBeast(b,eye,first);if(!b.on)continue}else drive(b,dt,eye);
      if(!b.on)continue;const d=Math.hypot(b.x-eye.x,b.z-eye.z),lod=d<28&&batches.bruskav0.n<batches.bruskav0.cap?'bruskav0':'bruskav1';
      put(batches[lod],b.x,b.y,b.z,b.yaw,b.moving?'walk':'stand',b.f,1,b.tint);
      put(batches[b.carriage?'carriage':'cart'],b.cx,b.cy,b.cz,b.cyaw,null,0,1,b.tint)}
    // padayipms, out mostly after dark
    const out=[5,7,8,6,2,3][hour]??4;
    for(let i=0;i<padys.length;i++){const p=padys[i];
      if(i>=out){p.on=false;continue}
      if(p.on&&Math.hypot(p.x-eye.x,p.z-eye.z)>65)p.on=false;
      if(!p.on){if(perches.length)spawnPady(p,eye,first);if(!p.on)continue}
      hop(p,dt);const d=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z),lod=d<18&&batches.pady0.n<batches.pady0.cap?'pady0':'pady1';
      put(batches[lod],p.x,p.y,p.z,p.yaw,p.glide>0?'glide':'sit',p.f,1,0)}
    let tideTries=first?600:4;
    for(const c of tides){
      if(c.on&&(Math.hypot(c.x-eye.x,c.z-eye.z)>40||Math.abs(c.y-level-0.1)>0.5))c.on=false;
      if(!c.on){while(tideTries>0&&!c.on){tideTries--;spawnTide(c,eye,level,first)}if(!c.on)continue}
      scuttle(c,dt,level,eye);const d=Math.hypot(c.x-eye.x,c.z-eye.z),lod=d<7&&batches.tide0.n<batches.tide0.cap?'tide0':'tide1';
      put(batches[lod],c.x,c.y,c.z,c.yaw,c.moving?'walk':'stand',c.f,c.scale,0)}
    // only the filled part of each buffer goes to the card
    let draws=lifelike?crowd.stats.draws:0;
    for(const k in batches){const B=batches[k];B.G.instanceCount=B.n;for(const m of B.meshes)m.visible=B.n>0;if(!B.n)continue;draws+=B.meshes.length;
      for(const a of [B.A,B.B,B.C]){a.clearUpdateRanges();a.addUpdateRange(0,B.n*a.itemSize);a.needsUpdate=true}}
    stats.draws=draws;stats.people=people;stats.near=near0;first=false;
  }

  /* ---------- the Mob Archive: has the player really spotted one? ---------- */
  const SIGHT={tidewalker:[7,()=>tides,0.06],padayipm:[30,()=>padys,0.2],bruskav:[35,()=>beasts,1.2]},to=[0,0,0];
  const roofed=(x,y,z)=>{const c=chunkAt(x,z);if(c<0)return false;const L=P.solidsOf(c);
    for(let i=0;i<L.length;i++){const s=L[i],dx=x-s.x,dz=z-s.z;if(y>s.top)continue;
      if(s.r!==undefined){if(s.r>1&&dx*dx+dz*dz<s.r*s.r)return true;continue}
      const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2&&Math.abs(dx*si+dz*co)<s.d/2)return true}
    return y<P.heightAt(x,z)-0.05};
  function seen(kind,eye,look){
    const s=SIGHT[kind.replace(/^aritor-/,'')];if(!s)return false;const [reach,list,h]=s;
    for(const o of list()){if(!o.on)continue;
      to[0]=o.x-eye.x;to[1]=o.y+h-eye.y;to[2]=o.z-eye.z;const d=Math.hypot(to[0],to[1],to[2]);
      if(d>reach||(to[0]*look.x+to[1]*look.y+to[2]*look.z)/d<0.82)continue;
      let clear=true;for(let a=1.5;clear&&a<d-3;a+=1.5){const k=a/d;clear=!roofed(eye.x+to[0]*k,eye.y+to[1]*k,eye.z+to[2]*k)}
      if(clear)return true}
    return false;
  }
  const addTo=(scene,shadowScene)=>{scene.add(group);shadowScene?.add(shadowGroup)};
  function dispose(){crowd.dispose();group.removeFromParent();shadowGroup.removeFromParent();for(const o of own)o.dispose();for(const B of Object.values(batches))for(const m of B.meshes)m.material.dispose()}
  return {group,shadowGroup,addTo,warm,update,seen,dispose,stats,crowd,lists:{walkers,fixed,beasts,padys,tides}};
}
