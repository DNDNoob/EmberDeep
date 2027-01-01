// The townspeople and the animals of Aritor, only round the player: walkers with somewhere to go (a stall, a bench, into a shop or tavern),
// some in company, people at work on the plan's 'spot' props, guards on their beats and at their posts, bruskav drawing carts, padayipms on lamp posts and roofs, tidewalkers along the north beach's tide line. Every kind is one
// instanced draw of its rigid parts, posed in the vertex shader from a baked animation (material.js INST 3), so a frame only writes places.
// The plain townspeople are lifelike (LIFELIKE): crowd-person.js draws each as richly as their distance deserves, whatever they are doing. Until
// its models have loaded, or where they can't, they are the old figures; so are the kinds with no lifelike body yet.
// createLife({P,materials,light,quality}) -> {group,shadowGroup,addTo(scene,shadowScene),warm(),update(dt,t,eye,W),seen(kind,eye,look),
//   guests,actor({id,kind,seed,x,z,yaw,scale,person}),near(x,z,r),own(id),borrow(id),attend(id,x,z,seconds),show(id,x,z,seconds),personOf,dispose(),stats}
// personOf(id) -> who of people/book.js that is (set by people/society.js); near() then says so.
// Guards, keepers and children keep an id from the plan (the spot or beat they belong to); passers-by are 'walk<n>' while they are about.
import * as THREE from 'three';
import {citizenPartsJob,CITIZEN_ROLES,OLD_FIGURE,lifeParts,lifePartsJob,poseParts,partMatrices} from '../assets/aritor-life.js';
import {createCrowd} from '../assets/crowd-person.js';
import {createHerd,herdJobs} from './herd.js';
import {createPadayipm,PADY_CLIPS} from './padayipm.js';
import {createUrchins} from './urchins.js';
import {createFauna} from './fauna/index.js';
import {layStreetLife,noStreetLife} from './street-life.js';
import {aritorLook,ARITOR_BODIES} from '../assets/aritor-people.js';
import * as PROPS from '../assets/aritor-props.js';
import {EVENT_MODELS} from '../assets/aritor-events.js';
import {QUALITY,CROWD_BY_HOUR,WORLD,CELL,N,chunkAt,chunkIJ} from './config.js';
import {DISTRICT_SEEDS} from './map.js';
import {FLOOR,roofHeight,ROOM_GLSL} from './material.js';
import {LOT,toWorld} from './plan.js';
import {CART_ROADS} from './village-cart.js';
import {storePlan,storeToWorld} from './stores.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {mulberry32,hashStr} from '../lib/rng.js';

/* ---------- the clips each kind is baked into: [name, frames, time of frame k, speed, state] ---------- */
const stride=info=>6.6*info.pace;
// [name, frames, seconds a turn, speed, state]; the walking ones are timed by their stride instead
const ACTS=[['stand',24,17,0,'idle'],['sit',4,3.6,0,'sit'],['talk',32,3.7,0,'talk'],['turn',13,0,0,'turn'],['run',12,0,1,'run'],['hammer',24,1.6,0,'hammer'],['sweep',16,2.62,0,'sweep'],
  ['draw',16,3.31,0,'draw'],['drink',32,7,0,'drink'],['perform',16,1.57,0,'perform'],['watch',32,8,0,'watch'],['load',20,4.19,0,'load'],['mend',12,1.96,0,'mend'],['read',12,15.7,0,'read'],
  ['lean',12,9,0,'lean'],['pray',16,11.4,0,'pray'],['keep',24,7.85,0,'keep'],['browse',24,10.5,0,'browse'],['guard',32,18,0,'guard']];
const HOME_ACTS=new Set(['lie','floor','knit','gossip','pick','beg','begsit','begwrap']);   // only the lifelike people have these
const BEGGING=['begsit','beg','begwrap','crutch'],KEEPS_DOWN=new Set(['sit','gossip','drink',...BEGGING]);   // how somebody asks; who stays as they are when spoken to
const FIXED_DOWN=new Set(['sit','gossip','lie','run']);      // who stays as they are when the dark comes
const PERIOD=Object.fromEntries(ACTS.map(a=>[a[0],a[2]])),FRAMES=Object.fromEntries(ACTS.map(a=>[a[0],a[1]]));
const walkClip=(name,n,state)=>[name,n,(k,i)=>(k/n*TAU-i.phase+TAU*4)/stride(i),1,state];
const CITIZEN=[walkClip('walk',20,'walk'),walkClip('lookL',16,'lookL'),walkClip('lookR',16,'lookR'),
  ...ACTS.map(([name,n,T,v,state])=>[name,n,name==='turn'?k=>(k/(n-1)-0.5)*2.4:name==='run'?(k,i)=>(k/n*TAU-i.phase+TAU*4)/stride(i):k=>k/n*T,v,state])];
const BEAST={
  padayipm:PADY_CLIPS,
  tidewalker:[['walk',16,k=>k/16*TAU/11,1,'walk'],['stand',32,k=>k*0.28,0,'idle'],['dead',2,()=>0,0,'dead']],
};
const layout=clips=>{const L={rows:0};for(const [name,n] of clips){L[name]=[L.rows,n];L.rows+=n}return L};
// every kind of person; who is met where is chosen by district and hour
const KIND=Object.fromEntries(CITIZEN_ROLES.map((r,i)=>[r,i]));
const OLD=CITIZEN_ROLES.map(r=>KIND[OLD_FIGURE[r]||r]);
const PEOPLE=CITIZEN_ROLES.filter(r=>!OLD_FIGURE[r]).map((role,i)=>({role,seed:3+i*5+(role==='guard'?1:0),sex:{noble:'f',priest:'m',scholar:'f',sercie:'m',vendor:'f',farmhand:'f',carter:'m',porter:'m',sailor:'m',bard:'m',servant:'f',elder:'m',pauper:'m',keeper:'m'}[role]}));
const GROUP=9;   // how many kinds one far batch holds
const mixOf=o=>{const L=Object.entries(o).map(([k,w])=>[KIND[k],w]);L.sum=L.reduce((a,b)=>a+b[1],0);return L};
const ANY={townsman:3,townswoman:3,carter:1,porter:1,waterbearer:1,farmhand:1,elder:1,servant:1,priest:.3,scholar:.3,sercie:.05};
const MIX=Object.fromEntries(Object.entries({
  common:ANY,old:{...ANY,elder:2},
  gate:{townsman:3,townswoman:3,carter:3,porter:2,farmhand:2,vendor:1,elder:1},
  market:{townswoman:4,townsman:3,vendor:2,farmhand:2,porter:2,servant:2,elder:1,waterbearer:1,noble:.4,priest:.3},
  harbor:{sailor:6,porter:4,vendor:1,townswoman:1,pauper:1,carter:1},shipyard:{sailor:4,porter:3,smith:1,carter:1,townsman:1},
  college:{scholar:8,priest:1,townsman:1,servant:1,noble:.3},noble:{noble:5,servant:3,scholar:1,priest:1,townsman:1},
  palace:{priest:6,noble:2,servant:2,scholar:1,townswoman:1},
  slum:{pauper:5,townswoman:2,porter:2,waterbearer:2,elder:1,carter:1},south:{pauper:3,townswoman:2,porter:2,farmhand:2,elder:1,carter:1},
  smith:{smith:5,porter:2,carter:2,townsman:2,townswoman:1},villa:{noble:2,servant:3,farmhand:2,townswoman:2,elder:1},
  arena:{townsman:3,townswoman:2,sailor:1,porter:2,vendor:1,bard:.3},
  village:{sailor:4,townswoman:3,townsman:2,farmhand:2,elder:1,porter:1},   // (Setil's, by its cove)
}).map(([k,v])=>[k,mixOf(v)]));
// Who has a lifelike body, one line a kind: a kind named here is drawn by crowd-person.js, a kind left out as its old figure. bodies: which of
// aritor-people.js's (listed twice, met twice as often); look: aritorLook's role (town unless said); carry: how many have which load; old: gray
// with years; dull: washed-out clothes; gait: how they walk (person-gait.js), when not by their load or their pace
export const LIFELIKE={
  carter:{bodies:['carter','carter','merchant'],carry:{goad:0.25}},
  vendor:{bodies:['merchant','matron','weaver'],look:'merchant',carry:{tray:0.5,basket:0.25}},
  porter:{bodies:['carter','carter','merchant'],carry:{sack:0.45,crate:0.45}},
  sailor:{bodies:['carter','carter','merchant','weaver'],carry:{sack:0.25}},
  farmhand:{bodies:['weaver','carter','matron'],carry:{basket:0.45,sack:0.2}},
  smith:{bodies:['carter']},
  townsman:{bodies:['carter','merchant'],carry:{sack:0.08,bread:0.08}},
  townswoman:{bodies:['weaver','weaver','matron'],carry:{basket:0.45}},
  waterbearer:{bodies:['weaver','matron','carter'],carry:{jar:0.9}},
  servant:{bodies:['weaver','matron','carter'],carry:{bread:0.5,basket:0.3}},
  elder:{bodies:['matron','merchant'],old:true,gait:'old',   // (canes are for the old alone)
    carry:{stick:0.9}},
  pauper:{bodies:['carter','matron'],dull:0.6,gait:'stroll'},
  beggar:{bodies:['carter','matron','weaver'],look:'beggar',dull:0.8,gait:'stroll'},
  urchin:{bodies:['boy','girl','boy'],look:'urchin',dull:0.85},
  bard:{bodies:['merchant','weaver'],look:'merchant'},
  keeper:{bodies:['merchant','carter','matron'],look:'merchant'},
  // made bodies (aritor-bodies.js). A name pair is a man and a woman; office: whose colors and pieces; arms: what is in the hand
  boy:{bodies:['boy']},
  girl:{bodies:['girl']},
  guard:{bodies:['guard'],arms:'spear'},
  lampguard:{bodies:['guard'],arms:'lantern'},
  royal:{bodies:['royal'],arms:'halberd'},
  priest:{bodies:['robe'],office:'priest',gait:'stroll'},
  scholar:{bodies:['robe','gown'],office:'scholar',carry:{book:0.35}},
  sercie:{bodies:['robe'],office:'sercie'},
  noble:{bodies:['robe','gown','gown'],office:'noble',look:'merchant'},
};
function folkOf(who,seed,as){   // as: a spot's own {role,people,body,dull,cloth}
  const L=LIFELIKE[CITIZEN_ROLES[who]];if(!L)return null;const n=Math.floor(seed*1e6),role=as?.role||L.office||L.look||'town',people=as?.people||'',body=as?.body||L.bodies[n%L.bodies.length],old=L.old||as?.old?1:0,dull=as?.dull??L.dull??1;
  const look=aritorLook(n,{role,people:people||undefined,body,old,dull});
  if(as?.cloth){look.cloth=as.cloth.map(v=>v*(0.85+(n%7)*0.05));look.second=as.cloth}
  let roll=(seed*53.71)%1,carry=L.arms||null;for(const k in L.carry){if((roll-=L.carry[k])<0){carry=k;break}}
  // from: what makes this look again (journal/faces-data.js)
  return {look,from:[n,role,people,body,old,dull],carry,gait:L.gait,x:0,y:0,z:0,yaw:0,walk:0,talk:0,act:null,at:0,on:true};
}
// how likely somebody is at a spot, by the hour (Sunset, Dusk, Night, Eclipse, Midday, Late afternoon, Morning)
const BUSY={keep:[.8,.3,0,.6,1,1,.9],browse:[.6,.25,.04,.35,.85,.75,.7],hammer:[.8,.4,.08,.5,1,1,.9],draw:[.6,.3,.08,.3,.8,.7,1],drink:[.8,1,1,.5,.35,.45,.2],sweep:[.5,.2,0,.2,.7,.5,1],
  play:[.7,.15,0,.3,1,.9,.6],perform:[1,1,1,.5,.5,.8,.35],watch:[.8,.9,.9,.4,.55,.7,.4],load:[.7,.35,.1,.4,1,.9,1],mend:[.6,.3,.05,.4,1,.8,.9],read:[.6,.25,.05,.3,.9,.8,.7],
  lean:[.7,.7,.45,.5,.5,.6,.35],pray:[.8,.7,.3,.9,.35,.5,.9],beg:[.85,.5,.15,.6,1,1,.8]};

// geometry of several part lists in one, each vertex knowing its part (and which list it came from)
function* weld(lists){
  const names=['position','normal','uv','color','mt'],size=[3,3,2,3,4],out=names.map(()=>[]),rig=[],index=[];let base=0;
  lists.forEach((parts,v)=>parts.forEach((q,p)=>{const g=q.geometry,n=g.attributes.position.count;
    if(!n)return;names.forEach((k,i)=>{const a=g.attributes[k].array;for(let j=0;j<a.length;j++)out[i].push(a[j])});const two=g.attributes.aRig;for(let j=0;j<n;j++)if(two)rig.push(two.getX(j),v,two.getZ(j),two.getW(j));else rig.push(p,v,0,1);
    for(const j of g.index.array)index.push(base+j);base+=n}));yield;
  const G=new THREE.InstancedBufferGeometry();names.forEach((k,i)=>G.setAttribute(k,new THREE.Float32BufferAttribute(out[i],size[i])));
  G.setAttribute('fc',new THREE.Float32BufferAttribute(new Float32Array(base*4),4));G.setAttribute('aRig',new THREE.Float32BufferAttribute(rig,4));G.setIndex(index);return G;
}
// every list's clips as matrix rows, one block of rows a list
function* bake(lists,clips){
  const L=layout(clips),parts=Math.max(...lists.map(l=>l.length)),W=parts*3,data=new Float32Array(W*L.rows*lists.length*4),M=[];
  // (a clip may name how many of its last frames lean into its start, so that it comes round without a jump; a list may pose itself)
  const one=(list,k,[,,time,speed,state],row,w)=>{partMatrices(list,list.pose?list.pose(time(k)):poseParts(list,time(k,list.info),{speed,state}),M);
    for(let p=0;p<list.length;p++){const e=M[p].elements,o=(row*W+p*3)*4;for(let r=0;r<3;r++)for(let c=0;c<4;c++)data[o+r*4+c]+=e[c*4+r]*w}};
  for(const [v,list] of lists.entries()){let row=v*L.rows;for(const clip of clips){const [,n,,,,lean=0]=clip;yield;for(let k=0;k<n;k++,row++){const f=lean?smoothstep(n-lean,n,k):0;one(list,k,clip,row,1-f);if(f>0)one(list,k-n,clip,row,f)}}}
  const tex=new THREE.DataTexture(data,W,L.rows*lists.length,THREE.RGBAFormat,THREE.FloatType);tex.needsUpdate=true;return {tex,L};
}
// an unposed model (a cart) as one part that stays where it is
const still=g=>Object.assign([{geometry:g,pivot:[0,0,0],name:'all',parent:null}],{kind:'still',info:{}});

export function createLife({P,materials,light,quality='high',full,compile=null}){
  const Q=QUALITY[quality]||QUALITY.high,R=quality==='low'?55:quality==='medium'?70:85,NEAR=quality==='low'?9:quality==='medium'?13:17,CROWD=Q.crowd;
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='life';
  const MAXP=CROWD+(quality==='low'?24:48),ARENA=P.arena?130:0,NEARCAP=quality==='low'?8:quality==='medium'?18:30;
  const rand=mulberry32(0x11fe),ra=(a,b)=>a+(b-a)*rand(),own=[],stats={draws:0,people:0};

  /* ---------- the lifelike people ---------- */
  // full: how many are drawn in full at once. A guess for each setting until it is measured on real graphics cards (docs/npc-base.md, "Aritor's crowd")
  const crowd=createCrowd({island:light&&{U:light.U,taps:{low:5,medium:8,high:11}[quality]||11,inside:materials.U&&{U:materials.U,glsl:ROOM_GLSL}},compile,max:MAXP+ARENA,front:-1,cap:full??Q.full,...(quality!=='high'&&{fineShadow:0,shadowLayer:2}),   // below High the light copy casts for everybody, into the nearest shadow map only
    spare:quality==='low'?1:2,near:quality==='low'?4.6:4.8,mid:quality==='low'?14:18}),folk=[];
  group.add(crowd.group);shadowGroup.add(crowd.shadowGroup);const coming=crowd.load();

  /* ---------- batches ---------- */
  const batches={},jobs=[];
  // (a job: hand it to `jobs`, a few milliseconds at a time)
  // (like: a batch of the same parts and clips, whose baked motion serves this one too)
  function* batch(name,cap,lists,clips,shadow,hair=false,like=null){
    const G=yield*weld(lists),{tex,L}=like&&like.parts===Math.max(...lists.map(l=>l.length))?like:clips?yield*bake(lists,clips):{tex:identity(),L:{rows:1}},pair=materials.rigged(tex,L.rows,hair);
    const at=(n,k)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*k),k);a.setUsage(THREE.DynamicDrawUsage);G.setAttribute(n,a);return a};
    const B={L,tex,parts:Math.max(...lists.map(l=>l.length)),cap,n:0,A:at('iA',4),B:at('iB',4),C:at('iC',1),meshes:[new THREE.Mesh(G,pair.mat)]};group.add(B.meshes[0]);
    // (a list for `shadow`: the simpler shape that casts)
    let S=G;if(Array.isArray(shadow)){S=yield*weld(shadow);for(const [n,a] of [['iA',B.A],['iB',B.B],['iC',B.C]])S.setAttribute(n,a);own.push(S);B.S=S}
    if(shadow){B.meshes.push(new THREE.Mesh(S,pair.shadow));B.meshes[1].layers.set(3);shadowGroup.add(B.meshes[1]);crowd.casters.push({m:B.meshes[1],A:B.A,r:name.startsWith('near')?1.5:6,y:1})}
    for(const m of B.meshes){m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false}
    G.instanceCount=0;B.G=G;own.push(G,tex);batches[name]=B;return B;
  }
  const identity=()=>{const d=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0]),t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t};
  // one instance: clip name, how far through it in frames
  // (from: {was,wf,k}, the clip and frame it is still leaving, k of the way)
  function put(B,x,y,z,yaw,clip,f,scale,tint,variant=0,from=null){
    if(!B||B.n>=B.cap)return;const i=B.n++,c=clip?B.L[clip]:null,base=variant*B.L.rows;let a=0,b=0,k=0;
    if(c){const n=c[1],w=((f%n)+n)%n,j=w|0;a=base+c[0]+j;b=base+c[0]+(j+1)%n;k=w-j;
      if(from){const g=B.L[from.was];b=k>0.5?b:a;a=base+g[0]+(((from.wf%g[1])+g[1])%g[1]|0);k=from.k*from.k*(3-2*from.k)}}
    const A=B.A.array,V=B.B.array,o=i*4;A[o]=x;A[o+1]=y;A[o+2]=z;A[o+3]=yaw;V[o]=a;V[o+1]=b;V[o+2]=k;V[o+3]=scale;B.C.array[i]=tint;
  }
  // one person a step (the sculpting is slow), then their batch. Near bodies: the commonest before the visit, the rest a few frames apart
  // during it (until then the far body stands in)
  let slow=null;const later=[],FIRST=['townsman','townswoman','guard','lampguard','porter','vendor','keeper','smith'];
  [...FIRST,...CITIZEN_ROLES.filter(r=>!FIRST.includes(r)&&!OLD_FIGURE[r])].forEach((role,n)=>{const i=KIND[role];(n<FIRST.length?jobs:later).push(function*(){const p=yield*citizenPartsJob({...PEOPLE[i],lod:0});yield;yield*batch('near'+i,quality==='low'?3:6,[p],CITIZEN,true)})});
  for(let g=0;g*GROUP<PEOPLE.length;g++){const list=[];for(const who of PEOPLE.slice(g*GROUP,(g+1)*GROUP))jobs.push(function*(){list.push(yield*citizenPartsJob({...who,lod:1}))});jobs.push(()=>batch('far'+g,MAXP,list,CITIZEN,false))}
  // the light a guard's lantern lays on the ground
  const pool=(()=>{const g=new THREE.CircleGeometry(2.6,20).rotateX(-Math.PI/2),pos=g.attributes.position,col=new Float32Array(pos.count*3);col.set([0.16,0.035,0.012]);g.setAttribute('color',new THREE.BufferAttribute(col,3));
    const m=new THREE.MeshBasicMaterial({vertexColors:true,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),mesh=new THREE.InstancedMesh(g,m,10);
    mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;group.add(mesh);own.push(g,m);return mesh})(),PM=new THREE.Matrix4();
  jobs.push(...herdJobs(batch));
  {let hi,lo;jobs.push(function*(){hi=yield*lifePartsJob('padayipm',{seed:2,lod:0})},()=>batch('pady0',4,[hi],BEAST.padayipm,true),function*(){lo=yield*lifePartsJob('padayipm',{seed:2,lod:1})},()=>batch('pady1',12,[lo],BEAST.padayipm,false))}
  jobs.push(()=>batch('tide0',12,[lifeParts('tidewalker',{seed:3,lod:0})],BEAST.tidewalker,false),()=>batch('tide1',32,[lifeParts('tidewalker',{seed:3,lod:1})],BEAST.tidewalker,false));
  // (a job may hand back an iterator: a sculpture made a few milliseconds at a time)
  const build=()=>{const t=performance.now();while(jobs.length){const r=typeof jobs[0]==='function'?jobs[0]():jobs[0];if(!r?.next){jobs.shift();break}jobs[0]=r;let done=false;while(!done&&performance.now()-t<5)done=r.next().done;if(!done)break;jobs.shift();if(performance.now()-t>2)break}return !jobs.length};
  async function warm(pause=()=>new Promise(r=>setTimeout(r))){while(!build())await pause();if(await coming)await crowd.prime(pause)}

  /* ---------- where one may walk ---------- */
  // free of houses, walls, posts and the lake
  function free(x,z,r=0.35){
    if(P.arena?.holds(x,z))return false;   // (whoever is in there, arena/games.js puts there)
    const c=chunkAt(x,z);if(c<0)return false;
    if(P.shoreAt(x,z)<1.5&&P.deckAt(x,z)===null)return false;
    // nobody stands on a bank they would slide down
    const h=P.heightAt(x,z),dk=P.deckAt(x,z);if((dk===null||dk<h)&&Math.hypot(P.heightAt(x+0.8,z)-P.heightAt(x-0.8,z),P.heightAt(x,z+0.8)-P.heightAt(x,z-0.8))>1.6)return false;
    const L=P.solidsOf(c);
    for(let i=0;i<L.length;i++){const s=L[i],dx=x-s.x,dz=z-s.z;
      if(s.r!==undefined){if(dx*dx+dz*dz<(s.r+r)*(s.r+r))return false;continue}
      const lim=(s.w+s.d)*0.5+r;if(dx>lim||dx<-lim||dz>lim||dz<-lim)continue;
      const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2+r&&Math.abs(dx*si+dz*co)<s.d/2+r)return false}
    return true;
  }
  const ground=(x,z)=>{const f=P.float?.at(x,z);if(f!==null&&f!==undefined)return f;const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  // (passersby keep to the street: the rooms of a civic building have their own people)
  const inRoom=(x,z)=>{const b=P.civicAt?.(x,z);if(!b)return false;const [u,v]=b.local(x,z);return b.def.closed||b.def.rooms.some(r=>u>r.x0-0.7&&u<r.x1+0.7&&v>r.z0-0.7&&v<r.z1+0.7)};
  const shut=(x,z)=>!!P.civicAt?.(x,z)?.def.closed;   // (a place of its own, yard and all: no errand leads through it)
  const paved=(x,z)=>{const i=(x-WORLD.x0)/CELL|0,j=(z-WORLD.z0)/CELL|0;return i<0||j<0||i>=N||j>=N||inRoom(x,z)?0:P.cover[(j*N+i)*4]};

  // the main roads as short stations, filed by 64 m square
  const roads=P.roads.map(r=>{const pts=r.pts,s=[0];for(let i=2;i<pts.length;i+=2)s.push(s[s.length-1]+Math.hypot(pts[i]-pts[i-2],pts[i+1]-pts[i-1]));return {id:r.id,w:r.w,pts,s,len:s[s.length-1],ring:r.id==='ring',cart:!!P.cart&&CART_ROADS.includes(r.id)}});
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

  const kindAt=(x,z)=>{if(P.districtAt)return P.districtAt(x,z);let best=1e18,kind='common';for(const s of DISTRICT_SEEDS){const d=(x-s.x)**2+(z-s.z)**2;if(d<best){best=d;kind=s.kind}}return kind};
  const palace=P.place('palace'),markets=P.markets||[];
  const marketAt=(x,z)=>markets.some(m=>Math.hypot(x-m.x,z-m.z)<Math.max(m.w,m.d)*0.7+8);
  function pickKind(mix){let q=rand()*mix.sum;for(const m of mix)if((q-=m[1])<0)return m[0];return mix[0][0]}
  const whoAt=(x,z)=>pickKind(MIX[marketAt(x,z)?'market':palace&&Math.hypot(x-palace.x,z-palace.z)<230?'palace':kindAt(x,z)]||MIX.common);
  const oneOf=(...roles)=>KIND[roles[rand()*roles.length|0]];
  const night=()=>hour===2;

  /* ---------- people ---------- */
  // walkers are a fixed pool, so a frame makes nothing new
  const walkers=Array.from({length:CROWD},(_,i)=>({i,on:false,x:0,y:0,z:0,yaw:0,speed:1.2,road:-1,d:0,dir:1,off:0,ox:0,oz:0,who:0,scale:1,tint:0,f:0,wait:0,look:0,go:0,clip:'stand',path:[],act:null,doing:0,lead:null,side:0,stuck:0,moving:false}));
  const at=[0,0,0,0];
  const pace=k=>k===KIND.elder?ra(0.5,0.65):k===KIND.noble||k===KIND.priest||k===KIND.scholar?ra(0.75,1.0):k===KIND.porter||k===KIND.waterbearer?ra(0.8,1.05):ra(0.9,1.35);
  function fresh(w,who){w.face=w.to=null;w.go=1;w.who=who;w.speed=pace(who);w.scale=ra(0.93,1.07);w.tint=rand();w.ox=w.oz=0;w.f=rand()*20;w.wait=0;w.look=rand();w.path.length=0;w.act=null;w.doing=0;w.lead=null;w.stuck=0;w.folk=folkOf(who,w.tint);w.id='walk'+w.i;w.passing=false;w.on=true}
  // in company: a child beside a grown-up, a servant behind a noble, two friends
  function company(w){
    const n=walkers[w.i+1];if(!n||n.on||w.i+1>=want||borrowed.has('walk'+n.i)||rand()>0.42)return;
    const noble=w.who===KIND.noble,child=!noble&&!night()&&hour!==1&&rand()<0.45;
    const x=w.x+Math.cos(w.yaw)*0.7,z=w.z-Math.sin(w.yaw)*0.7;if(!free(x,z,0.25))return;
    fresh(n,noble?KIND.servant:child?oneOf('boy','girl'):rand()<0.5?w.who:whoAt(x,z));
    n.lead=w;n.side=rand()<0.5?0.72:-0.72;n.back=noble?1.1:0;n.x=x;n.z=z;n.y=ground(x,z);n.yaw=w.yaw;n.road=-1;
  }
  function spawnWalker(w,eye,first){
    const ang=rand()*TAU,d=first?ra(3,R):ra(R*0.6,R);
    let x,z,yaw=0,road=-1;
    stationsNear(eye.x,eye.z,R,near);
    if(near.length&&rand()<0.55){
      const s=near[rand()*near.length|0],r=roads[s[0]];if(!first&&Math.hypot(s[2]-eye.x,s[3]-eye.z)<R*0.5)return false;
      road=s[0];w.d=clamp(s[1]+ra(-4,4),0.5,r.len-0.5);w.dir=rand()<0.5?1:-1;
      const half=(r.ring?Math.min(r.w,14):r.w)/2;w.off=ra(-1,1)*Math.max(0.3,half-0.9);
      along(r,w.d,at);x=at[0]-at[3]*w.off;z=at[1]+at[2]*w.off;yaw=Math.atan2(-at[2]*w.dir,-at[3]*w.dir);
      if(!free(x,z))return false;
    }else{
      // thickest where there is a market
      const m=markets.length&&rand()<0.5?markets[rand()*markets.length|0]:null;
      if(m&&Math.hypot(m.x-eye.x,m.z-eye.z)<R){x=m.x+ra(-.5,.5)*m.w;z=m.z+ra(-.5,.5)*m.d}else{x=eye.x+Math.sin(ang)*d;z=eye.z+Math.cos(ang)*d}
      if(paved(x,z)<200||!free(x,z,0.5)||(!first&&Math.hypot(x-eye.x,z-eye.z)<R*0.45))return false;
      // set off the way the street runs: the longest clear reach of eight
      let best=0;for(let k=0;k<8;k++){const a=k*TAU/8+0.2;let n=0;while(n<8&&free(x-Math.sin(a)*(n+1)*3,z-Math.cos(a)*(n+1)*3)&&paved(x-Math.sin(a)*(n+1)*3,z-Math.cos(a)*(n+1)*3)>120)n++;const sc=n+rand();if(sc>best){best=sc;yaw=a}}
      if(best<2)return false;
    }
    fresh(w,whoAt(x,z));w.road=road;w.x=x;w.z=z;w.yaw=yaw;w.y=ground(x,z);
    if(rand()<0.7)errand(w);company(w);return true;
  }
  /* ---------- errands: somewhere to walk to and something to do there ---------- */
  const goals=[];
  function errand(w){
    for(let k=0;k<14;k++){
      const g=goals[rand()*goals.length|0];if(!g)return false;
      const d=Math.hypot(g.x-w.x,g.z-w.z);if(d<1.5||d>30)continue;
      if(night()&&!g.open)continue;
      w.path.length=0;
      if(g.store){const p=storePlan(g.store),S=(lx,lz)=>storeToWorld(g.store,lx,lz);
        const spot=p.spots.find(q=>q.act==='browse');if(!spot)continue;
        const front=S(p.doorX,-p.hd-1),inside=S(p.doorX,-p.hd+1.1),via=S(p.doorX,spot.z),stand=S(spot.x+ra(-.5,.5),spot.z-ra(0,.5));
        if(!clear(w.x,w.z,front[0],front[1],9))continue;
        w.path.push(front,inside,via,stand);w.act={clip:rand()<0.6?'browse':'talk',yaw:g.store.yaw+spot.yaw,dur:ra(5,14),out:[via,inside,front]}}
      else{if(!clear(w.x,w.z,g.x,g.z,9))continue;w.path.push([g.x,g.z]);w.act={clip:g.clip,yaw:g.yaw,dur:ra(4,12)}}
      w.road=-1;return true;
    }
    return false;
  }
  // (only the start of the way is looked at: what is farther is slid round, or given up on)
  function clear(ax,az,bx,bz,far){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/1.2);for(let i=1;i<n&&i*d/n<far;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;if(!free(x,z,0.22)||shut(x,z))return false}return !shut(bx,bz)}
  const TURNS=[0.45,-0.45,0.95,-0.95,1.6,-1.6,Math.PI];
  const ahead=(x,z,a,d)=>free(x-Math.sin(a)*d,z-Math.cos(a)*d,0.3)&&paved(x-Math.sin(a)*d,z-Math.cos(a)*d)>90;
  const turnTo=(w,want,k)=>{w.yaw+=Math.atan2(Math.sin(want-w.yaw),Math.cos(want-w.yaw))*Math.min(1,k)};
  // nobody walks sideways or backward: the less they face their way, the slower they go until they do
  const ease=(w,want)=>clamp(Math.cos(want-w.yaw)*1.15,0.06,1);
  // a step toward a point, sliding round what is in the way
  function stepTo(w,tx,tz,v,dt){
    const want=Math.atan2(w.x-tx,w.z-tz);v*=ease(w,want);const len=Math.min(v*dt,Math.hypot(tx-w.x,tz-w.z));
    for(const k of [0,0.6,-0.6,1.3,-1.3]){const a=want+k,x=w.x-Math.sin(a)*len,z=w.z-Math.cos(a)*len;if(free(x,z,0.22)){w.x=x;w.z=z;turnTo(w,a,dt*7);return true}}
    return false;
  }
  function walk(w,dt,eye){
    // a step or two to get going
    let v=w.speed*(0.25+0.75*w.go),clip=null;
    // spoken to: they stop, whatever they were about, and face whoever it is
    const held=w.wait>0&&w.face!==null;
    if(held){w.wait-=dt;v=0;turnTo(w,w.face,dt*5);if(w.points)clip='point';if(w.wait<=0){w.face=null;w.points=false}}
    else if(w.lead){
      const L=w.lead;if(!L.on){w.lead=null;w.road=-1}else{
        const c=Math.cos(L.yaw),n=Math.sin(L.yaw),tx=L.x+c*w.side+n*w.back,tz=L.z-n*w.side+c*w.back,d=Math.hypot(tx-w.x,tz-w.z);
        if(d>6){w.x=L.x;w.z=L.z}
        if(d>(L.moving?0.12:0.5)){v=Math.min(2,L.speed*(d>0.8?1.45:1));if(!stepTo(w,tx,tz,v,dt))v=0}else{v=0;if(L.moving)turnTo(w,L.yaw,dt*5);else{turnTo(w,Math.atan2(w.x-L.x,w.z-L.z),dt*3);clip=w.who===KIND.servant?'stand':'talk'}}
      }
    }
    if(!held&&!w.lead){
      if(w.doing>0){w.doing-=dt;v=0;clip=w.act.clip;turnTo(w,w.act.yaw,dt*5);
        if(w.doing<=0){const out=w.act.out;w.act=null;if(out){w.path.push(...out);w.act={clip:'stand',yaw:w.yaw,dur:0.4}}else if(rand()<0.5)errand(w)}}
      else if(w.wait>0){w.wait-=dt;v=0}
      else if(w.path.length){
        const t=w.path[0];
        if(Math.hypot(t[0]-w.x,t[1]-w.z)<0.28){w.path.shift();if(!w.path.length&&w.act)w.doing=w.act.dur}
        else{const px=w.x,pz=w.z;if(w.path.length===1)v*=clamp(Math.hypot(t[0]-w.x,t[1]-w.z)/0.7,0.35,1);if(!stepTo(w,t[0],t[1],v,dt))v=0;
          w.stuck=Math.hypot(w.x-px,w.z-pz)<v*dt*0.3||!v?w.stuck+dt:Math.max(0,w.stuck-dt);if(w.stuck>2.5){w.path.length=0;w.act=null;w.stuck=0}}
      }
      else if(w.road>=0){
        if(rand()<dt*0.03&&errand(w))return walk(w,0,eye);
        const r=roads[w.road];along(r,w.d,at);w.d+=v*ease(w,Math.atan2(-at[2]*w.dir,-at[3]*w.dir))*dt*w.dir;
        if(r.ring)w.d=(w.d%r.len+r.len)%r.len;else if(w.d<0.5||w.d>r.len-0.5){w.dir*=-1;w.d=clamp(w.d,0.5,r.len-0.5)}
        along(r,w.d,at);w.x=at[0]-at[3]*w.off;w.z=at[1]+at[2]*w.off;turnTo(w,Math.atan2(-at[2]*w.dir,-at[3]*w.dir),dt*5);
      }else{
        if(rand()<dt*0.08&&errand(w))return walk(w,0,eye);
        w.look-=dt;
        if(w.look<0){w.look=0.3;if(!ahead(w.x,w.z,w.yaw,1.6)){let turned=false;for(let k=0;k<TURNS.length&&!turned;k++)if(ahead(w.x,w.z,w.yaw+TURNS[k],2.4)){w.to=w.yaw+TURNS[k];turned=true}if(!turned){w.wait=2;w.face=w.yaw+Math.PI}}}
        if(w.to!==null){v*=ease(w,w.to)*0.6;turnTo(w,w.to,dt*4);if(Math.cos(w.to-w.yaw)>0.995)w.to=null}
        const x=w.x-Math.sin(w.yaw)*v*dt,z=w.z-Math.cos(w.yaw)*v*dt;if(free(x,z,0.2)){w.x=x;w.z=z}else w.look=0;
      }
    }
    w.go=v>0?Math.min(1,w.go+dt*1.8):0;w.moving=v>0;w.clip=v?'walk':clip||'stand';
    // they step round the player: aside while near, back to their line after
    const dx=w.x+w.ox-eye.x,dz=w.z+w.oz-eye.z,q=Math.hypot(dx,dz);
    if(q<1.6&&q>1e-3&&v){const push=(1.6-q)*Math.min(1,dt*5),sx=Math.cos(w.yaw),sz=-Math.sin(w.yaw),side=dx*sx+dz*sz<0?-1:1;w.ox+=sx*side*push*0.8+dx/q*push*0.5;w.oz+=sz*side*push*0.8+dz/q*push*0.5}
    else{const k=Math.exp(-dt*0.7);w.ox*=k;w.oz*=k}
    if(q<0.6&&q>1e-3){w.ox+=dx/q*(0.6-q);w.oz+=dz/q*(0.6-q)}
    // off the road when a carriage is coming
    const out=P.coaches?.aside(w.x+w.ox,w.z+w.oz);if(out){const k=Math.min(1,dt*3.5),nx=w.ox+out[0]*k,nz=w.oz+out[1]*k;if(free(w.x+nx,w.z+nz,0.2)){w.ox=nx;w.oz=nz}}
    // or somebody at a gallop (mounts/)
    const by=P.mounts?.aside(w.x+w.ox,w.z+w.oz);if(by){const k=Math.min(1,dt*6),nx=w.ox+by[0]*k,nz=w.oz+by[1]*k;if(free(w.x+nx,w.z+nz,0.2)){w.ox=nx;w.oz=nz}}
    // and round a street event's ground
    if(api.zone){const ax=w.x+w.ox-api.zone.x,az=w.z+w.oz-api.zone.z,d=Math.hypot(ax,az);if(d<api.zone.r&&d>1e-3){const push=Math.min(api.zone.r-d,dt*2)/d;w.ox+=ax*push;w.oz+=az*push}}
    if((w.ox||w.oz)&&!free(w.x+w.ox,w.z+w.oz,0.2)){w.ox*=0.5;w.oz*=0.5}
    w.y=ground(w.x+w.ox,w.z+w.oz);
  }
  // nobody walks through anybody
  function apart(w,x,z,r=0.55){const dx=w.x+w.ox-x,dz=w.z+w.oz-z,q=dx*dx+dz*dz;if(q<r*r&&q>1e-6){const d=Math.sqrt(q),push=(r-d)*0.5,nx=w.ox+dx/d*push,nz=w.oz+dz/d*push;if(free(w.x+nx,w.z+nz,0.2)){w.ox=nx;w.oz=nz}}}
  function spread(){
    for(let i=0;i<walkers.length;i++){const a=walkers[i];if(!a.on)continue;
      for(let j=0;j<walkers.length;j++){const b=walkers[j];if(j!==i&&b.on)apart(a,b.x+b.ox,b.z+b.oz)}
      for(const s of fixed)if(s.shown)apart(a,s.x,s.z);
      for(const g of squadMen)if(g.on)apart(a,g.x,g.z);
      for(const o of actors)if(o.on&&!o.coach)apart(a,o.x,o.z);
      for(const o of herd.list)if(o.on&&Math.abs(o.x-a.x)<3&&Math.abs(o.z-a.z)<3){const s=Math.sin(o.yaw),c=Math.cos(o.yaw);for(const k of [-0.9,-0.3,0.3,0.9])apart(a,o.x+s*k,o.z+c*k,1.0)}}
  }

  /* ---------- people who stay put: at their work, at stalls and tables, on benches, at their posts ---------- */
  const fixed=[],players=[];let fixedAt=[1e9,1e9],gathered=-1,known=new Map();   // known: the lifelike person at each place, so a new gathering changes nobody
  // where the eye is looking: as the hours run by, nobody appears or vanishes in front of it
  let lookX=0,lookZ=0,eyeX=0,eyeZ=0,jumps=0;
  const inView=(x,z)=>{const dx=x-eyeX,dz=z-eyeZ,d=Math.hypot(dx,dz);return d<70&&(d<4||(dx*lookX+dz*lookZ)/d>0.3)};
  // soft: the hour has moved on, so those in view stay until looked away from, and newcomers wait to be unseen
  // the look of whoever has taken a place over
  const heirSeed=(u,id,n)=>n?(u+hashStr(id+':'+n)/4294967296)%1:u;
  function gather(eye,soft=false){
    const kept=new Map(),was=soft?fixed.filter(o=>!o.waiting):[];for(const o of fixed)kept.set(o.key,o);
    fixed.length=0;goals.length=0;players.length=0;fixedAt=[eye.x,eye.z];gathered=hour;
    const before=known;known=new Map();
    const add=(x,z,y,yaw,clip,who,seed)=>{
      const at_=x.toFixed(1)+','+z.toFixed(1)+','+seed,was=kept.get(at_);
      if(was){was.leaving=false;if(!soft)was.waiting=false;was.d=Math.hypot(was.x-eye.x,was.z-eye.z);if(was.folk)known.set(was.who+':'+x.toFixed(1)+','+z.toFixed(1)+','+seed,was.folk);fixed.push(was);return was}
      const o={x,z,y,yaw,clip,who,seed,id:idAt(x,z),scale:0.93+((seed*17.3)%1)*0.14,tint:(seed*7.7)%1,d:Math.hypot(x-eye.x,z-eye.z),turn:0,shown:false,beat:-1,folk:null};
      if(LIFELIKE[CITIZEN_ROLES[who]]){const key=who+':'+x.toFixed(1)+','+z.toFixed(1)+','+seed;o.folk=before.get(key)||folkOf(who,(seed*5.3+(Math.abs(x*0.31+z*0.17))%1)%1);known.set(key,o.folk)}
      o.key=at_;o.waiting=soft&&inView(x,z);o.afloat=!!P.float?.isleAt(x,z);   // (the farm islands ride the tide)
      fixed.push(o);return o};
    const ci=Math.floor((eye.x-WORLD.x0)/128),cj=Math.floor((eye.z-WORLD.z0)/128);let posts=0;
    for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++)for(const p of P.props[chunkIJ(i,j)]||[]){
      if(Math.hypot(p.x-eye.x,p.z-eye.z)>R)continue;
      const u=(p.seed*31.7+p.x*0.173+p.z*0.317)%1,roll=Math.abs(u);
      if(p.kind==='spot'){spot(p,roll,add);
        // passers-by stop where customers, idlers and the pious do: a pace beside whoever is there
        if(p.act==='browse'||p.act==='pray'||p.act==='watch'||p.act==='draw'){const [x,z]=toWorld(p,0.85,0.15);if(free(x,z,0.25)&&!P.storeAt?.(x,z))goals.push({x,z,yaw:p.yaw,clip:p.act==='draw'?'talk':p.act})}}
      // a parked cart has its carter by it, most of the day
      else if(p.kind==='cart'){if(roll<BUSY.load[hour]+0.1)for(const [lx,lz,turn,clip] of [[-0.35,-1.95,2.6,'lean'],[1.35,-0.3,-1.57,'load'],[-1.35,0.2,1.57,'load'],[0,1.75,0,'stand']]){const [x,z]=toWorld(p,lx,lz);if(free(x,z,0.25)){add(x,z,ground(x,z),p.yaw+turn,clip==='lean'?'stand':clip,KIND.carter,p.seed);break}}}
      else if(p.kind==='stall'){const [x,z]=toWorld(p,0,-1.35);if(free(x,z,0.2))goals.push({x,z,yaw:p.yaw+Math.PI,clip:'browse'})}
      else if(p.kind==='chat'){   // two or three stopped to talk
        if(!night()&&roll<BUSY.browse[hour]+0.15){const n=p.seed<0.35?3:2;for(let q=0;q<n;q++){const a=p.seed*TAU*7+q*TAU/n,x=p.x+Math.sin(a)*0.62,z=p.z+Math.cos(a)*0.62,v=(p.seed*(q*5.3+3.1))%1;if(free(x,z,0.2))add(x,z,ground(x,z),a,q===(p.seed*9|0)%n?'talk':'stand',whoAt(x,z),v)}}}
      else if(p.kind==='bench'&&roll<BUSY.lean[hour]){const [x,z]=toWorld(p,p.seed-0.33,0);add(x,z,p.y,p.yaw,'sit',whoAt(x,z),p.seed).bench=true}
      if(p.kind==='spot'&&(p.act==='guard'||p.act==='royal'))posts++;
    }
    // those who ask, with a bowl on the ground before them (street-life.js)
    for(const a of streets.asking)if(Math.hypot(a.x-eye.x,a.z-eye.z)<R&&a.seed<BUSY.beg[hour])add(a.x,a.z,a.y,a.yaw,a.clip,KIND.beggar,a.seed).bowl=a.bowl;
    // every open shop and tavern near is somewhere to go
    for(const q of P.stores||[])if(Math.hypot(q.x-eye.x,q.z-eye.z)<R*0.7){const g={x:q.x,z:q.z,store:q,open:q.kind==='tavern'};goals.push(g);if(q.kind==='tavern'||marketAt(q.x,q.z))goals.push(g)}
    if(!P.beats&&!posts){const post=(o,lx,lz,yaw,who)=>{const [x,z]=toWorld(o,lx,lz);if(Math.hypot(x-eye.x,z-eye.z)<R&&free(x,z,0.2))add(x,z,ground(x,z),o.yaw+yaw,'guard',KIND[who],(lx*0.137+0.5)%1)};
      for(const o of P.places){
        if(o.id==='gate')for(const s of [-1,1])for(const f of [-1,1])post(o,s*(o.w/2+1),f*(o.d/2+1.5),f<0?0:Math.PI,'guard');
        else if(o.id==='palace')for(const x of [-26,-14,-6,6,14,26])for(const lz of [-o.d/2-3,-o.d/2-20])post(o,x,lz,0,'royal')}}
    if(was.length){const now=new Set(fixed);for(const o of was)if(!now.has(o)&&inView(o.x,o.z)){o.leaving=true;fixed.push(o)}}
    fixed.sort((a,b)=>a.d-b.d);
  }
  function spot(p,roll,add0){
    if(p.chance&&roll>=(p.chance[hour]??p.chance[4]))return;   // the civic buildings' people keep their own hours (a morning is as their midday)
    // whoever is at a plan spot is named after the spot, so the same keeper or guard is met again
    const add=(...a)=>{const o=add0(...a);o.id=idAt(p.x,p.z);return o};
    const store=P.storeAt?.(p.x,p.z),tav=store?.kind==='tavern',act=p.act;
    if(act==='guard'||act==='royal'){add(p.x,p.z,p.y??ground(p.x,p.z),p.yaw,'guard',act==='royal'?KIND.royal:night()&&roll<0.5?KIND.lampguard:KIND.guard,p.seed).post=true;return}
    let chance=BUSY[act]?.[hour]??0.5;
    // at home: about by day, asleep (assets/aritor-homes.js) or up by the fire at night
    if(p.home)chance=act==='lie'?(night()?1:0):night()?(act==='sit'||act==='knit'?0.3:0):0.9;
    // shops keep a lamp and their keeper after dark, taverns are full; stalls close
    if(p.chance)chance=1;else if(act==='keep')chance=tav?1:store?1:chance;else if(store&&act==='drink')chance=Math.min(1,chance+0.05);else if(store&&night()&&act!=='perform'&&act!=='watch')chance=0;
    // somebody with a name of their own (people/seats.js) is always at their place by day
    if(p.named&&!night())chance=1;
    if(act==='perform'&&tav&&(store.seed*7.3)%1>0.75)return;
    if(roll>=chance)return;
    if(act==='play'){for(let i=0,n=p.kin?1:2+(p.seed*5|0)%2;i<n;i++){const k=add(p.x,p.z,p.y??ground(p.x,p.z),0,'run',p.kin?KIND[p.who]:KIND[(p.seed*13+i)%2<1?'boy':'girl'],(p.seed+i*0.31)%1);k.id=idAt(p.x,p.z)+'#'+i;if(p.kin)dress(k,p);k.play||={x:p.x,z:p.z,a:i*1.3+p.seed*9,r:1.3+0.5*((p.seed*3+i*0.4)%1)};players.push(k)}return}
    const who=act==='beg'?KIND.beggar:p.who&&KIND[p.who]!==undefined?KIND[p.who]:act==='keep'?(tav?KIND.keeper:store?.trade==='smith'?KIND.smith:oneOf('keeper','townsman','vendor','townswoman'))
      :act==='hammer'?KIND.smith:act==='draw'?oneOf('waterbearer','townswoman','farmhand','servant'):act==='sweep'?oneOf('townswoman','servant','keeper'):act==='perform'?KIND.bard
      :act==='load'?oneOf('porter','porter','sailor'):act==='mend'?KIND.sailor:act==='read'?KIND.scholar:act==='pray'&&roll<0.2?KIND.priest:whoAt(p.x,p.z);
    const y=p.y??ground(p.x,p.z),o=add(p.x,p.z,y,p.yaw,act==='drink'?'drink':act==='beg'?BEGGING[p.seed*BEGGING.length|0]:FRAMES[act]||(p.home||p.civic||p.afloat)&&HOME_ACTS.has(act)?act:'stand',!p.home&&!p.afloat&&(who===KIND.boy||who===KIND.girl)?KIND.townsman:who,p.seed);
    dress(o,p);if(p.up)o.up=p.up;if(p.within)o.within=p.within;   // (a bed on the floor; somebody behind walls, seen from no farther than this)
    if(act==='drink'){o.scale=1}
    if(p.carry)o.arms=p.carry;   // a barmaid's tray of mugs (stores.js)
  }
  // somebody whose looks the plan has settled
  function dress(o,p){if(p.as&&o.folk&&!o.folk.as){o.folk=folkOf(o.who,p.seed,p.as);o.folk.as=true;o.folk.carry=null}}
  // children at chase round their patch
  function play(o,dt){
    const q=o.play,a=q.a+=dt*(1.5+0.6*Math.sin(q.a*0.7))/q.r,r=q.r+0.5*Math.sin(a*2.3),x=q.x+Math.cos(a)*r,z=q.z+Math.sin(a)*r;
    if(free(x,z,0.2)){o.yaw=Math.atan2(o.x-x,o.z-z);o.x=x;o.z=z;o.y=ground(x,z);o.clip='run'}else{o.clip='stand';q.a+=dt*2}
  }

  /* ---------- the guard: pairs walking their beats in step ---------- */
  const beats=(P.beats||[]).map((b,n)=>{const p=b.pts,s=[0];const m=p.length/2;for(let i=1;i<=m;i++){const a=(i-1)*2,c=(i%m)*2;s.push(s[i-1]+Math.hypot(p[c]-p[a],p[c+1]-p[a+1]))}
    let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(let i=0;i<m;i++){x0=Math.min(x0,p[i*2]);x1=Math.max(x1,p[i*2]);z0=Math.min(z0,p[i*2+1]);z1=Math.max(z1,p[i*2+1])}
    return {n,pts:p,m,s,len:s[m],kind:b.kind,x0,z0,x1,z1,squads:new Map()}});
  function onBeat(b,d,out){
    d=(d%b.len+b.len)%b.len;let lo=0,hi=b.m;while(hi-lo>1){const k=(lo+hi)>>1;if(b.s[k]<=d)lo=k;else hi=k}
    const a=lo*2,c=((lo+1)%b.m)*2,l=b.s[lo+1]-b.s[lo]||1,k=(d-b.s[lo])/l,p=b.pts;
    out[0]=lerp(p[a],p[c],k);out[1]=lerp(p[a+1],p[c+1],k);out[2]=(p[c]-p[a])/l;out[3]=(p[c+1]-p[a+1])/l;return out;
  }
  const squadMen=Array.from({length:quality==='low'?12:24},()=>({on:false,x:0,y:0,z:0,yaw:0,who:0,clip:'walk',f:0,turn:0,ox:0,oz:0,scale:1,tint:0,moving:false,speed:0.95,march:0,kind:-1,folk:null}));
  let beatT=0;
  function march(dt,eye,leapt){
    let n=0;beatT+=dt;const gap=night()||hour===1?70:120;
    for(const b of beats){
      if(eye.x<b.x0-R||eye.x>b.x1+R||eye.z<b.z0-R||eye.z>b.z1+R||b.len<8)continue;
      const count=Math.max(1,Math.round(b.len/gap));
      for(let i=0;i<count;i++){
        let q=b.squads.get(i);if(!q){q={d:i*b.len/count+beatT*0.9,stop:0,next:8+rand()*30,yaw:NaN};b.squads.set(i,q)}
        if(q.stop>0){q.stop-=dt;q.go=0}else{q.go=Math.min(1,(q.go??1)+dt*2);q.d+=dt*0.95*(0.3+0.7*q.go)*Math.min(1,0.35+q.next);if((q.next-=dt)<0){q.next=ra(18,45);q.stop=ra(4,9)}}
        onBeat(b,q.d,at);if(Math.hypot(at[0]-eye.x,at[1]-eye.z)>R||n+2>squadMen.length)continue;
        // two, three or four of them (the palace's always two): the first rank is the pair of old, the others a pace and a half behind in step
        const men=b.kind==='royal'?2:Math.min(squadMen.length-n,2+((b.n*5+i*3)%7<3?0:(b.n+i)%3===0?1:2));
        const want=Math.atan2(-at[2],-at[3]);q.yaw=Number.isFinite(q.yaw)?q.yaw+Math.atan2(Math.sin(want-q.yaw),Math.cos(want-q.yaw))*Math.min(1,dt*4):want;
        const rx=Math.cos(q.yaw),rz=-Math.sin(q.yaw);
        // the pair moves aside for someone standing in its way
        const ex=eye.x-at[0],ez=eye.z-at[1],ahead_=-ex*Math.sin(q.yaw)-ez*Math.cos(q.yaw),lat=ex*rx+ez*rz,dodge=ahead_>-1&&ahead_<3&&Math.abs(lat)<1.3?(lat>0?-1:1)*(1.3-Math.abs(lat)):0;
        q.dodge=lerp(q.dodge||0,dodge,Math.min(1,dt*4));
        for(let j=0;j<men;j++){const side=j&1?1:-1,g=squadMen[n++];let off=(j===2&&men===3?0:side*0.55)+q.dodge;if(j===2)onBeat(b,q.d-1.5,at);let x=at[0]+rx*off,z=at[1]+rz*off;if(!free(x,z,0.22)){x=at[0]+rx*side*0.2;z=at[1]+rz*side*0.2}
          g.id=`beat${b.n}.${i}.${j}`;g.on=!borrowed.has(g.id)&&!api.absent?.(g.id);g.x=x;g.z=z;g.y=ground(x,z);
            // a lantern is fetched, and put away, out of sight
            if(j===1&&(q.lamp===undefined||leapt||!inView(x,z)))q.lamp=night()||hour===1;
            g.who=b.kind==='royal'?KIND.royal:j===1&&q.lamp?KIND.lampguard:KIND.guard;
          const line=api.lineage?.(g.id)||0;
          if(g.kind!==g.who||g.of!==g.id||g.line!==line){g.kind=g.who;g.of=g.id;g.line=line;g.folk=folkOf(g.who,heirSeed(((b.n*7+i*2+(j&1)+(j>>1)*3.3)*0.137)%1,g.id,line))}g.moving=q.stop<=0;g.march=q.d;g.scale=b.kind==='royal'?1.06:1.02;g.tint=0.5;g.yaw=q.yaw;
          const px=eye.x-x,pz=eye.z-z,d=Math.hypot(px,pz),to=Math.atan2(-px,-pz),rel=Math.atan2(Math.sin(to-q.yaw),Math.cos(to-q.yaw)),watch=d<6&&Math.abs(rel)<2.1;
          if(g.moving){g.clip=watch&&Math.abs(rel)>0.35?(rel>0?'lookL':'lookR'):'walk';g.f=q.d*20/1.35}
          else{g.turn=lerp(g.turn,watch?clamp(rel,-1.2,1.2):0,Math.min(1,dt*4));g.clip=Math.abs(g.turn)>0.08?'turn':'guard'}}
      }
    }
    for(;n<squadMen.length;n++)squadMen[n].on=false;
  }
  // which frame of a piece of work: timed off the clock, so nobody jumps when the street is gathered again
  const workFrame=(clip,seed,t)=>(t+seed*40)*(FRAMES[clip]||24)/(PERIOD[clip]||17);

  /* ---------- padayipms: on the roofs, the posts and the trees, and at the stalls (padayipm.js) ---------- */
  // whoever keeps the stall turns on the thief
  const pady=createPadayipm({P,ground,free,rand:mulberry32(0x9ad1),inView,count:quality==='low'?6:10,onTheft:st=>{const [x,z]=toWorld(st,0,0.95);let k=null,b=2.2;for(const s of fixed)if(s.shown){const d=Math.hypot(s.x-x,s.z-z);if(d<b){b=d;k=s}}
    if(k){const [ax,az]=toWorld(st,0,-6);attended.set(k.id,{x:ax,z:az,left:6,yaw:k.yaw,clip:'scold'});api.onTheft?.(st.x,st.z,k.id)}}}),padys=pady.list;

  /* ---------- people an event moves ---------- */
  // actor({id,kind,seed,x,z,yaw,scale}) -> {x,y,z,yaw,clip,speed,held,look,on,lift,at,remove()}: drawn like anybody else. y follows the ground
  // (lift raises them off it); clip: 'walk', 'stand', 'talk' or a name in person-acts.js; speed: m/s while walking or running; held: a load
  // (basket, sack, bread, stick, crate, tray, jar, broom, book; null: whatever their kind carries); look: their appearance (aritorLook), set from
  // the seed; at: the clip's own clock in seconds (null: it starts from the top when the clip changes); dress: {role,body,people,old} of aritorLook where
  // the kind alone does not say it; as: who they say they are, {name,short,role,work,details,about} (people/passers.js)
  const actors=new Set(),borrowed=new Set(),attended=new Map();
  // guests: people the room moves about itself (the players, room.js), drawn as the crowd is and otherwise nobody here: crowd-person.js's
  // {on,x,y,z,yaw,look,walk,...}. One with an id and a person (an entry of the book) can be talked with, unless it is busy
  const guests=new Set();
  function actor({id,kind='townsman',seed=0.5,x=0,z=0,yaw=0,scale,person,dress,as}={}){
    const who=KIND[kind]??KIND.townsman,u=seed>=0&&seed<1?seed:Math.abs(Math.sin(seed*12.9898)*43758.5453)%1,folk=folkOf(who,u,dress);
    const a={id,kind,person,as,x,y:ground(x,z),z,yaw,clip:'stand',speed:0,held:null,on:true,lift:0,at:null,who,seed:u,tint:(u*7.7)%1,scale:scale??1,folk,far:0,arms:folk?.carry||null,was:'',since:0,remove(){actors.delete(a)}};
    if(folk&&scale)folk.look.scale*=scale;
    Object.defineProperty(a,'look',{get:()=>a.folk?.look||null,set:v=>{if(a.folk&&v)a.folk.look=v}});
    actors.add(a);return a;
  }
  // whose own an id is just now: the street's (what borrow can take), never an actor's or a guest's
  const own_=id=>walkers.some(w=>w.on&&w.id===id)?'walk':squadMen.some(g=>g.on&&g.id===id)?'guard':fixed.some(s=>s.shown&&s.id===id)?'fixed':urchins.list.some(k=>k.id===id)?'child':null;
  // api.absent(id): whoever had this place is dead, and nobody stands there yet. api.lineage(id): how many have taken it over (street/crime.js)
  // take a posted or marching guard (or anyone who stands somewhere, or a passer-by) out of the drawing, and give back an actor in the same place
  // with the same look and id, to be moved about. giveBack() or remove() puts the original back; a passer-by walks on from where they are
  // until out of view, or is gone at once if already out of it. It outlasts a new gathering and a change of hour.
  function borrow(id){
    if(borrowed.has(id))return null;
    const o=squadMen.find(g=>g.on&&g.id===id)||fixed.find(s=>s.shown&&s.id===id);if(!o)return borrowWalker(id);
    const a=actor({id,kind:CITIZEN_ROLES[o.who],seed:o.seed??0.5,x:o.x,z:o.z,yaw:o.yaw,person:api.personOf?.(id)});
    if(o.folk){a.folk={...o.folk};a.arms=o.folk.carry}a.scale=o.scale;a.tint=o.tint;
    borrowed.add(id);o.on=o.shown=false;
    a.drop=()=>{actors.delete(a);borrowed.delete(id)};
    // (shy: one who has run off is not put back at their place while the player is looking at it)
    a.remove=a.giveBack=()=>{if(!actors.delete(a))return;borrowed.delete(id);if(a.shy&&o.key&&Math.hypot(a.x-o.x,a.z-o.z)>2&&inView(o.x,o.z))o.waiting=true};return a;
  }
  // a street child leaves its pack (urchins.js hire): given back, it is gone, and the pack goes on without it
  function borrowChild(id){
    if(!urchins.list.some(k=>k.id===id))return null;
    const a=urchins.hire(id),rm=a.remove;a.urchin=true;a.person=api.personOf?.(id);
    a.drop=a.remove=a.giveBack=()=>{rm();urchins.release(id)};return a;
  }
  function borrowWalker(id){
    const w=walkers.find(q=>q.on&&q.id===id);if(!w)return borrowChild(id);
    const a=actor({id,kind:CITIZEN_ROLES[w.who],seed:w.tint,x:w.x+w.ox,z:w.z+w.oz,yaw:w.yaw,person:api.personOf?.(id)});
    if(w.folk){a.folk={...w.folk};a.arms=w.folk.carry}a.scale=w.scale;a.tint=w.tint;a.walker=true;
    borrowed.add(id);w.on=false;
    a.drop=()=>{actors.delete(a);borrowed.delete(id)};
    a.remove=a.giveBack=()=>{if(!actors.delete(a))return;borrowed.delete(id);
      if(inView(a.x,a.z))Object.assign(w,{on:true,passing:true,x:a.x,y:a.y,z:a.z,yaw:a.yaw,ox:0,oz:0,road:-1,lead:null,act:null,doing:0,wait:0,face:null,to:null,go:0,stuck:0,path:[]})};
    return a;
  }
  // somebody who stands somewhere turns to (x,z) and talks for a while, then turns back; somebody walking stops. The seated stay as they are.
  function attend(id,x,z,seconds=4){
    const s=fixed.find(q=>q.id===id);
    if(s){if(!KEEPS_DOWN.has(s.clip))attended.set(id,{x,z,left:seconds,yaw:attended.get(id)?.yaw??s.yaw});return}
    if(urchins.attend(id,x,z,seconds))return;
    const w=walkers.find(q=>q.on&&q.id===id);if(w){w.wait=seconds;w.face=Math.atan2(w.x-x,w.z-z);w.points=false;if(w.lead?.on)w.lead.wait=Math.max(w.lead.wait,seconds)}   // whoever they are out with waits too
  }
  // somebody turns to (x,z) and points that way; false for those who keep their seat, or are moved about by something else
  function show(id,x,z,seconds=3){
    const s=fixed.find(q=>q.id===id);if(s){if(KEEPS_DOWN.has(s.clip))return false;attend(id,x,z,seconds);attended.get(id).clip='point';return true}
    if(urchins.attend(id,x,z,seconds,'point'))return true;
    const met=[...actors].find(a=>a.on&&a.id===id&&id.startsWith('job:'));if(met){met.points={x,z,left:seconds,yaw:met.points?.yaw??met.yaw};return true}
    const w=walkers.find(q=>q.on&&q.id===id);if(!w)return false;attend(id,x,z,seconds);return w.points=true;
  }
  // somebody was kind to this one: street children run off with it, whooping
  const glad=id=>urchins.glad(id);
  // everybody on foot, for what must not run them over (carriages.js): their places, in a list kept between calls
  const afoot=[];
  function standing(){let n=0;const see=(x,z)=>{const o=afoot[n]||(afoot[n]={x:0,z:0});o.x=x;o.z=z;n++};
    for(const a of actors)if(a.on&&!a.coach)see(a.x,a.z);for(const g of squadMen)if(g.on)see(g.x,g.z);for(const s of fixed)if(s.shown)see(s.x,s.z);for(const w of walkers)if(w.on)see(w.x+w.ox,w.z+w.oz);
    afoot.length=n;return afoot}
  // everybody within r meters: [{id,kind,x,y,z,yaw,body,asleep?,faction?,person?,sex?}] (kind: a CITIZEN_ROLES name; faction: 'city' or 'royal' for guards;
  // sex: 'f' or 'm', of the body drawn)
  function nearby(x,z,r=10){
    const out=[],see=o=>{const dx=o.x+(o.ox||0),dz=o.z+(o.oz||0);if(!o.id||Math.hypot(dx-x,dz-z)>r)return;const kind=o.kind&&typeof o.kind==='string'?o.kind:CITIZEN_ROLES[o.who],asleep=o.clip==='lie',person=o.person??api.personOf?.(o.id),sex=ARITOR_BODIES[o.folk?.look?.body]?.sex;
      // (body: who it is that has this id just now, since the ids of those walking by are used again)
      out.push({id:o.id,kind,x:dx,y:o.y,z:dz,yaw:o.yaw,body:String(o.folk?.from?.[0]??o.tint??''),...(o.busy&&{busy:true}),...(asleep&&{asleep}),...(person&&{person}),...(o.as&&{as:o.as}),...(sex&&{sex}),...(kind==='guard'||kind==='lampguard'?{faction:'city'}:kind==='royal'?{faction:'royal'}:null)})};
    for(const a of actors)if(a.on)see(a);for(const g of squadMen)if(g.on)see({...g,kind:null});for(const s of fixed)if(s.shown)see(s);for(const w of walkers)if(w.on)see(w);for(const g of guests)if(g.on&&g.person&&!g.busy&&Math.hypot(g.x-x,g.z-z)<=r)out.push({id:g.id,kind:'townsman',x:g.x,y:g.y,z:g.z,yaw:g.yaw,body:g.person,person:g.person,sex:g.sex||'m',...(g.act==='lie'&&{asleep:true})});
    return out;
  }
  const idAt=(x,z)=>`at${x.toFixed(1)},${z.toFixed(1)}`;
  // how the one with this life id is drawn now: folkOf's `from`, or null
  const lookOf=id=>(squadMen.find(g=>g.on&&g.id===id)||fixed.find(s=>s.id===id&&s.shown))?.folk?.from||null;
  // the drawing seed of anybody standing or walking, and taking a passer-by off the street to be somebody (jobs/visit.js): an actor made with
  // that seed and kind is the same body
  const seedOf=id=>{const n=(walkers.find(w=>w.on&&w.id===id)||fixed.find(s=>s.id===id&&s.shown))?.folk?.from?.[0];return n===undefined?null:(n+0.5)/1e6};
  function retire(id){const w=walkers.find(q=>q.on&&q.id===id);if(!w)return false;w.on=false;return true}

  /* ---------- everything with hooves (herd.js), and where the street's own life belongs (street-life.js) ---------- */
  const streets=noStreetLife();jobs.push(()=>layStreetLife(P,{free,ground,paved,roads,along},streets));
  const herd=P.herd=createHerd({P,quality,R,put,batches,ground,free,roads,along,stationsNear,actor,streets,inView,rand,ra,hourOf:()=>hour});

  const urchins=createUrchins({P,actor,streets,free,ground,ra,rand,R,inView,goals,watch:()=>squadMen,cap:quality==='low'?3:quality==='medium'?5:9});
  jobs.push(()=>batch('loot',4,[still(EVENT_MODELS.loaf())],null,false));
  jobs.push(()=>batch('bowl',12,[still(PROPS.almsBowl())],null,false));

  // the animals of the country and the back streets (fauna/)
  const fauna=P.fauna=createFauna({P,quality,batch,batches,put,still,free,ground,kindAt});

  const hits=[];   // hammer blows struck this frame, for the ear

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
    c.on=true;c.dead=c.taken=c.puppet=false;c.hp=c.haul=c.hid=undefined;c.flee=0;c.yaw=rand()*TAU;c.f=rand()*32;c.wait=ra(0,6);c.dir=rand()<0.5?1:-1;c.scale=ra(0.7,1.15);
  }
  function scuttle(c,dt,level,eye){
    c.wait-=dt;if(c.flee>0){c.flee-=dt;eye=c.from}const dx=c.x-eye.x,dz=c.z-eye.z,shy=c.flee>0||dx*dx+dz*dz<2.2,moving=shy||c.wait<0;
    if(c.wait<-ra(1,4)){c.wait=ra(2,9);c.dir=rand()<0.5?1:-1}
    if(moving){const g=downhill(c.x,c.z);let ax=-g[1]*c.dir,az=g[0]*c.dir;if(shy&&ax*dx+az*dz<0){c.dir*=-1;ax=-ax;az=-az}
      const v=c.flee>0?1.1:shy?0.45:0.16;c.x+=ax*v*dt;c.z+=az*v*dt;
      // a crab goes sideways: its x axis lies along its way
      c.yaw=Math.atan2(-az*c.dir,ax*c.dir);c.f+=dt*16*11/TAU*(shy?1.4:0.8)}else c.f+=dt*3.5;
    toTide(c,level,1);c.y=P.heightAt(c.x,c.z)-0.005;c.moving=moving;
  }

  /* ---------- a frame ---------- */
  let first=true,hour=0,want=0,frame=0;const prev=new THREE.Vector3(1e9,0,0);
  function update(dt,t,eye,W,look,edge){
    if(jobs.length){build();if(jobs.length)return}
    // (the old figures are not needed once the lifelike ones are in)
    if(later.length&&!crowd.ready&&++frame%20===0||slow){slow||=later.shift()();const t0=performance.now();while(slow&&performance.now()-t0<2)if(slow.next().done)slow=null}
    if(W?.scene&&!group.parent)addTo(W.scene,W.shadowScene);
    dt=Math.min(dt||0,0.1);hour=W?.state?.hour??0;
    eyeX=eye.x;eyeZ=eye.z;lookX=look?.x||0;lookZ=look?.z||0;
    // a leap of the clock changes the street at once, as the sky changes; its running changes it unseen
    const leapt=(W?.state?.jumps??0)!==jumps,halt=!!W?.state?.total;jumps=W?.state?.jumps??0;
    shadowGroup.visible=W?.night===undefined?hour!==2:W.night<0.95;   // at night nothing of theirs shows on the ground, and it is a third of their draws
    if(prev.distanceTo(eye)>30)first=true;prev.copy(eye);
    if(first){for(const L of [walkers,padys,tides,squadMen])for(const o of L)o.on=false;herd.reset();urchins.reset();fauna.reset();pady.reset();gather(eye)}
    else if(Math.hypot(eye.x-fixedAt[0],eye.z-fixedAt[1])>12||hour!==gathered||leapt||P.stale){P.stale=false;gather(eye,hour!==gathered&&!leapt)}
    for(const k in batches)batches[k].n=0;
    folk.length=0;const lifelike=crowd.ready;
    const share=W?.state?.crowd??CROWD_BY_HOUR[hour]??1,level=W?.tide??0;
    // people: the lifelike ones go to the crowd; of the rest, the near ones in full and the others from the far batches
    let near0=0,people=0,lit=smoothstep(0.5,0.85,W?.state?.lamp??(hour>0&&hour<4?1:0)),tries=first?CROWD*8:3,pools=0;hits.length=0;
    const through=!!W?.glass?.on,gate=through?null:W?.indoor;   // (a Gado mirror shows people the eye itself does not see: arena/gado.js)
    const person=(o,x,y,z,yaw,clip,f,scale=o.scale)=>{if(people>=MAXP||gate&&!gate.person(x,y,z))return;
      if(o.who===KIND.lampguard&&pools<10&&lit>0.01){pool.setMatrixAt(pools++,PM.makeTranslation(x-Math.sin(yaw)*0.3,y+0.03,z-Math.cos(yaw)*0.3))}
      if(lifelike&&o.folk){const q=o.folk,walking=clip==='walk'||clip==='lookL'||clip==='lookR';
        q.x=x;q.y=y;q.z=z;q.yaw=yaw;q.walk=walking?o.speed:0;q.march=o.march;
        // how the ground lies where they stand, for their feet
        if((walking||clip==='run'||clip==='stand')&&(x-eye.x)**2+(z-eye.z)**2<1800){const a=ground(x+0.3,z),b=ground(x-0.3,z),c=ground(x,z+0.3),d=ground(x,z-0.3);q.gx=Math.abs(a-b)<0.24?(a-b)/0.6:0;q.gz=Math.abs(c-d)<0.24?(c-d)/0.6:0}else q.gx=q.gz=0;
        if(!o.remove)q.gaze=clip==='lookL'||clip==='lookR'?Math.atan2(x-eye.x,z-eye.z):null;
       q.talk=clip==='talk'?1:0;q.act=walking||clip==='talk'||clip==='stand'?null:o.bench?'bench':clip;q.at=t+(o.seed??o.tint)*40;
        // an actor's kick or throw starts when the event asks for it
        if(o.remove){q.carry=o.held||o.arms;q.gaze=o.gaze;q.chat=o.chat;if(o.chat)q.talk=1;if(o.was!==clip){o.was=clip;o.since=t}q.at=o.at??(clip==='run'||clip==='skip'?o.far/(clip==='run'?1.3:1.1):t-o.since)}
        folk.push(q);people++;return}
      if(HOME_ACTS.has(clip)){if(clip==='lie')return;clip=clip==='pick'?'browse':'sit'}
      if(!FRAMES[clip]&&clip!=='walk'&&clip!=='lookL'&&clip!=='lookR')clip=clip==='skip'?'run':clip==='strum'?'perform':'stand';
      const d=(x-eye.x)**2+(z-eye.z)**2;let b=null,v=0;
      if(d<NEAR*NEAR&&near0<NEARCAP){b=batches['near'+OLD[o.who]];if(b&&b.n>=b.cap)b=null}
      if(!b){b=batches['far'+(OLD[o.who]/GROUP|0)];v=OLD[o.who]%GROUP}else near0++;
      put(b,x,y,z,yaw,clip,f,scale,o.tint,v);people++};
    urchins.update(dt,eye,{dark:night()||hour===1,halt,leapt,first});
    for(const a of actors){if(!a.on||Math.hypot(a.x-eye.x,a.z-eye.z)>R*1.2)continue;
      a.y=ground(a.x,a.z)+a.lift;const p=a.points;if(p){p.left-=dt;turnTo(a,p.left>0?Math.atan2(a.x-p.x,a.z-p.z):p.yaw,dt*5);if(p.left<-0.8)a.points=null}
      const c=p?.left>0?'point':a.clip,moving=c==='walk'||c==='run'||c==='skip';if(moving)a.far+=a.speed*dt;
      person(a,a.x,a.y,a.z,a.yaw,c,c==='walk'?a.far*20/1.35:c==='run'?a.far*12/1.1:workFrame(FRAMES[c]?c:'stand',a.seed,a.at??t))}
    // in the total dark everybody stops and looks up at it
    const az=(W?.state?.sun?.az??0)*Math.PI/180,sunYaw=Math.atan2(-Math.sin(az),Math.cos(az)),up=o=>(o.seed??o.tint??0)%1<0.35?'point':'stand';
    march(halt?0:dt,eye,leapt||first);for(const g of squadMen)if(g.on)person(g,g.x,g.y,g.z,halt?sunYaw:g.yaw,halt?'stand':g.clip,g.clip==='turn'?(g.turn/2.4+0.5)*12:g.clip==='guard'?workFrame('guard',0.1,t):g.f);
    for(let i=fixed.length-1;i>=0;i--){const s=fixed[i];if((s.waiting||s.leaving)&&!inView(s.x,s.z)){if(s.leaving)fixed.splice(i,1);else s.waiting=false}}
    for(const s of fixed){const line=api.lineage?.(s.id)||0;if(line!==(s.line||0)){s.line=line;s.first??=s.folk;if(s.first&&!s.first.as){s.folk=line?folkOf(s.who,heirSeed(s.seed,s.id,line)):s.first}}
      s.shown=!s.waiting&&!borrowed.has(s.id)&&!api.absent?.(s.id)&&!(s.within&&(s.x-eye.x)**2+(s.z-eye.z)**2>s.within**2)&&!(api.seatTaken&&api.seatTaken(s.x,s.z))&&people<MAXP-Math.round(CROWD*share*0.6);if(!s.shown)continue;
      let clip=s.clip,f,yaw=s.yaw;
      const to=attended.size?attended.get(s.id):undefined;
      if(to){to.left-=dt;const want=to.left>0?Math.atan2(s.x-to.x,s.z-to.z):s.yaw,off=Math.atan2(Math.sin(want-to.yaw),Math.cos(want-to.yaw));
        to.yaw+=off*Math.min(1,dt*5);yaw=to.yaw;clip=to.left>0?to.clip||'talk':'stand';f=workFrame(clip,s.seed,t);if(to.left<=0&&Math.abs(off)<0.05)attended.delete(s.id)}
      else if(s.play){play(s,dt);yaw=s.yaw;clip=s.clip;f=(t+s.seed*9)*13}
      else{
        if(s.post){const px=eye.x-s.x,pz=eye.z-s.z,to=Math.atan2(-px,-pz),rel=Math.atan2(Math.sin(to-s.yaw),Math.cos(to-s.yaw)),watch=px*px+pz*pz<30&&Math.abs(rel)<1.9;
          s.turn=lerp(s.turn,watch?clamp(rel,-1.2,1.2):0,Math.min(1,dt*3));if(Math.abs(s.turn)>0.08)clip='turn'}
        f=clip==='turn'?(s.turn/2.4+0.5)*12:workFrame(clip,s.seed,t);
        if(clip==='hammer'){const beat=Math.floor((t+s.seed*40)/PERIOD.hammer-0.72);if(beat!==s.beat){if(s.beat>=0)hits.push(s);s.beat=beat}}
      }
      if(halt&&!FIXED_DOWN.has(clip)&&!HOME_ACTS.has(clip)){clip=up(s);yaw=sunYaw;f=workFrame('stand',s.seed,t)}
      if(s.afloat)s.y=ground(s.x,s.z)+(s.up||0);person(s,s.x,s.y,s.z,yaw,clip,f);if(s.bowl)put(batches.bowl,s.bowl[0],ground(s.bowl[0],s.bowl[1]),s.bowl[1],s.seed*TAU,null,0,1,0)}
    want=Math.round(CROWD*share);
    for(let i=0;i<walkers.length;i++){const w=walkers[i];
      if(borrowed.has('walk'+i))continue;   // (somebody has this one: borrow)
      if(w.passing&&w.on&&!inView(w.x,w.z))w.on=false;
      // as the night comes on they go home: those in view walk on until they are out of it
      if(i>=want&&(!w.on||leapt||!inView(w.x,w.z))){w.on=false;continue}
      if(w.on&&Math.hypot(w.x-eye.x,w.z-eye.z)>R*1.15)w.on=false;
      if(!w.on){while(tries>0&&!w.on){tries--;spawnWalker(w,eye,first)}if(!w.on)continue}
      if(halt){w.moving=false;w.clip=up(w);turnTo(w,sunYaw,dt*4)}else walk(w,dt,eye);
      if(w.clip==='walk')w.f+=w.speed*dt*20/1.35;
      person(w,w.x+w.ox,w.y,w.z+w.oz,w.yaw,w.clip,w.clip==='walk'?w.f:workFrame(w.clip,w.tint,t))}
    spread();
    if(lifelike){for(const g of guests)if(g.on)folk.push(g);crowd.update(dt,folk,eye,through?null:look,edge);near0+=crowd.stats.full+crowd.stats.mid}
    pool.material.color.setScalar(lit);pool.count=pools;pool.visible=pools>0;pool.instanceMatrix.needsUpdate=true;
    herd.update(dt,eye,{halt,dark:night()||hour===1,share,leapt,first,gate});
    fauna.update(dt,eye,{look:through?null:look,night:night(),halt,leapt,first,gate});
    // padayipms, out mostly after dark
    if(!halt)pady.update(dt,eye,{out:[6,8,9,6,5,5,5][hour]??5,leapt,first,day:!night()});
    for(const p of padys){if(!p.on||gate&&!gate.person(p.x,p.y,p.z))continue;const d=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z),lod=d<18&&batches.pady0.n<batches.pady0.cap?'pady0':'pady1';
      put(batches[lod],p.x,p.y,p.z,p.yaw,p.clip,p.f,1,Math.round(p.rise*512),0,p.k<1&&p.was?p:null);if(p.food&&d<40)put(batches.loot,p.fx,p.fy,p.fz,p.yaw,null,0,0.55,0)}
    let tideTries=first?600:4;
    for(const c of tides){
      if(c.on&&(Math.hypot(c.x-eye.x,c.z-eye.z)>40||Math.abs(c.y-level-0.1)>0.5&&!c.dead&&!c.puppet))c.on=false;
      if(!c.on){while(tideTries>0&&!c.on){tideTries--;spawnTide(c,eye,level,first)}if(!c.on)continue}
      if(c.on&&c.dead&&Math.hypot(c.x-eye.x,c.z-eye.z)>30&&!inView(c.x,c.z)){c.on=false;continue}
      if(!c.dead&&!c.puppet)scuttle(c,dt,level,eye);if(gate&&!gate.person(c.x,c.y,c.z))continue;const d=Math.hypot(c.x-eye.x,c.z-eye.z),lod=d<7&&batches.tide0.n<batches.tide0.cap?'tide0':'tide1';
      put(batches[lod],c.x,c.y,c.z,c.yaw,c.dead?'dead':c.moving?'walk':'stand',c.dead?0:c.f,c.scale,0)}
    // only the filled part of each buffer goes to the card
    let draws=lifelike?crowd.stats.draws:0;
    for(const k in batches){const B=batches[k];B.G.instanceCount=B.n;if(B.S)B.S.instanceCount=B.n;for(const m of B.meshes)m.visible=B.n>0;if(!B.n)continue;draws+=B.meshes.length;
      for(const a of [B.A,B.B,B.C]){a.clearUpdateRanges();a.addUpdateRange(0,B.n*a.itemSize);a.needsUpdate=true}}
    stats.draws=draws+(pools?1:0);stats.people=people;stats.near=near0;first=false;
  }

  /* ---------- the Mob Archive: has the player really spotted one? ---------- */
  const SIGHT={tidewalker:[7,()=>tides,0.06],padayipm:[30,()=>padys,0.2],bruskav:[35,()=>[...herd.list.filter(o=>o.on&&o.kind==='bruskav'),...fauna.of('bruskav')],1.2],horse:[30,()=>[...herd.list.filter(o=>o.on&&o.kind==='horse'),...fauna.of('horse')],1.3],
    ...Object.fromEntries([['goat',16,.5],['dog',14,.4],['cat',10,.2],['skotter',35,1],['pig',18,.4],['donkey',24,.8],['deer',40,.9],['rabbit',11,.12],['dragon',45,.3],['flomgogem',18,.3],['treeosk',18,.3],['vinebug',6,0],['skizat',26,1.2],['panther',40,1.0]].map(([k,reach,h])=>[k,[reach,()=>fauna.of(k),h]]))},to=[0,0,0];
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
  function dispose(){group.traverse(o=>{if(o.isInstancedMesh)o.dispose()});herd.dispose();urchins.dispose();P.herd=P.fauna=null;actors.clear();borrowed.clear();attended.clear();crowd.dispose();group.removeFromParent();shadowGroup.removeFromParent();for(const o of own)o.dispose();for(const B of Object.values(batches))for(const m of B.meshes)m.material.dispose()}
  // claim(id): somebody else stands in for them (street/party.js), so they are not drawn at their place; unclaim(id): they are ours again
  const claim=id=>!borrowed.has(id)&&!!borrowed.add(id),unclaim=id=>borrowed.delete(id);
  const api={claim,unclaim,own:own_,standing,group,shadowGroup,casters:crowd.casters,addTo,warm,update,seen,roofed,actor,near:nearby,lookOf,seedOf,retire,borrow,attend,show,glad,personOf:null,absent:null,lineage:null,dispose,stats,crowd,guests,lists:{walkers,fixed,beasts:herd.beasts,padys,tides,guards:squadMen,hits},streets,herd,urchins,pady,fauna,onTheft:null,zone:null};   // zone: {x,z,r} kept clear (events)
  // (the hunt reaches every animal through fauna: street/hunt.js)
  fauna.wild={herd,pady,tides,coaches:P.coaches,ground,free,inView};
  return api;
}
