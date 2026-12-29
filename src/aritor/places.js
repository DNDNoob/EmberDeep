// Puts everything that is not an ordinary building where the plan says: landmarks, squares, bridges, quays and piers, wells and fountains,
// the stream and its spring and waterfall, the lanterns, the things lying about in near chunks, farm islands and boats.
//
// createPlaces({P,materials,light,quality,landmarks,ownStream}) -> {group,shadowGroup,addTo(scene,shadowScene),prepare(),update(dt,t,eye,W),
//   flush(eye),propsFor(chunk),hooks,door,dial,stats,dispose()}
//   prepare() is a generator (yield* it, or step it in idle time): the skyline, templates and the early models of the great buildings.
//   update() then streams the rest a few milliseconds a frame; flush(eye) builds all that is wanted from eye at once (tests, loading).
//   propsFor / hooks are what createStream (stream.js) needs for the near chunks' things; with ownStream (default) update() runs that itself.
//   door = {group,leaf,setOpen(0..1)}, dial = {group,rings,turn(i,angle)}.
import * as THREE from 'three';
import {CHUNKS,QUALITY} from './config.js';
import {waysideSteps} from '../assets/aritor-wayside.js';
import {createStream,frameBudget} from './stream.js';
import {civicExterior} from '../assets/aritor-civic.js';
import {toWorld,KIND_NAMES,FLAG,LOT} from './plan.js';
import {DISTRICT_LOOK,roofHeight} from './material.js';
import {LANDMARKS} from '../assets/aritor-landmarks.js';
import {stairs} from './sercie.js';
import * as A from '../assets/aritor-props.js';
import * as B from '../assets/aritor-boats.js';
import * as G from '../assets/aritor-gardens.js';
import {monumentSteps} from '../assets/aritor-monuments.js';
import {priceBoard,SHIP_BOARD} from '../assets/aritor-trade.js';
import {createGroves} from './trees.js';
import {ARITEA_COURT,COURT_BEDS,COURT_LAMPS,SANCTUARY} from '../assets/aritor-palace.js';
import {Kit,MAT} from '../assets/aritor-kit.js';
import {quayWall} from './stonework.js';
import {lifeParts,poseParts,partMatrices} from '../assets/aritor-life.js';
import {mulberry32,hash2} from '../lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from '../lib/math.js';

const KEYS=['position','normal','uv','color','mt','fc'],STEP=14000;   // vertices touched between two yields
// one geometry out of many already in world space, or placed by [geometry,x,y,z,yaw,scale]; a generator, one part a step
function*merge(parts){
  if(parts.length===1&&!parts[0][0]){const g=parts[0];return g}
  let nv=0,ni=0;for(const p of parts){const g=p[0]||p;nv+=g.attributes.position.count;ni+=g.index.count}
  if(!nv)return null;
  const size=parts.length?KEYS.map(k=>(parts[0][0]||parts[0]).attributes[k].itemSize):[],out=[],box=new THREE.Box3();
  for(let j=0;j<KEYS.length;j++){out.push(new Float32Array(nv*size[j]));if(nv>STEP)yield}
  const I=new Uint32Array(ni);let v=0,i=0,since=0;
  for(const p of parts){
    const g=p[0]||p,n=g.attributes.position.count,src=g.index.array;
    for(let a=0;a<n;a+=STEP){
      const m=Math.min(STEP,n-a);KEYS.forEach((k,j)=>out[j].set(g.attributes[k].array.subarray(a*size[j],(a+m)*size[j]),(v+a)*size[j]));
      move(out[0],out[1],v+a,m,p[0]?p[1]:0,p[0]?p[2]:0,p[0]?p[3]:0,p[0]&&p[4]||0,p[0]?p[5]??1:1,box);
      if((since+=m)>=STEP){since=0;yield}
    }
    for(let a=0;a<src.length;a+=STEP*3){const end=Math.min(src.length,a+STEP*3);for(let q=a;q<end;q++)I[i+q]=src[q]+v;if(src.length>STEP*3)yield}
    v+=n;i+=src.length;
  }
  const m=new THREE.BufferGeometry();KEYS.forEach((k,j)=>m.setAttribute(k,new THREE.BufferAttribute(out[j],size[j])));m.setIndex(new THREE.BufferAttribute(I,1));
  m.boundingBox=box;m.boundingSphere=box.getBoundingSphere(new THREE.Sphere());return m;
}
function move(P,N,v,n,x,y,z,yaw,s,box){
  const c=Math.cos(yaw),q=Math.sin(yaw),lo=box.min,hi=box.max;
  for(let i=v*3;i<(v+n)*3;i+=3){const a=P[i]*s,b=P[i+2]*s,d=N[i],e=N[i+2],X=P[i]=a*c+b*q+x,Y=P[i+1]=P[i+1]*s+y,Z=P[i+2]=b*c-a*q+z;N[i]=d*c+e*q;N[i+2]=e*c-d*q;
    if(X<lo.x)lo.x=X;if(Y<lo.y)lo.y=Y;if(Z<lo.z)lo.z=Z;if(X>hi.x)hi.x=X;if(Y>hi.y)hi.y=Y;if(Z>hi.z)hi.z=Z}
}
// a geometry to its place in the world, in slices
function*place(g,p,y=p.y){
  const P=g.attributes.position.array,N=g.attributes.normal.array,n=P.length/3,box=new THREE.Box3();
  for(let a=0;a<n;a+=STEP){move(P,N,a,Math.min(STEP,n-a),p.x,y,p.z,p.yaw||0,1,box);if(n>STEP)yield}
  g.boundingBox=box;box.getBoundingSphere(g.boundingSphere??=new THREE.Sphere());return g;
}
// a great model cut into squares of `size` meters over the same buffers, so that what is behind the eye, or outside the nearest shadow
// map, is left out of the draw
function*pieces(g,size){
  const P=g.attributes.position.array,I=g.index.array,cells=new Map();
  for(let t=0;t<I.length;t+=3){
    const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,k=Math.floor((P[a]+P[b]+P[c])/3/size)*8192+Math.floor((P[a+2]+P[b+2]+P[c+2])/3/size);
    let L=cells.get(k);if(!L)cells.set(k,L=[]);L.push(t);if(t%60000===59997)yield}
  yield;const out=[],v=new THREE.Vector3();
  for(const L of cells.values()){
    const idx=new Uint32Array(L.length*3),box=new THREE.Box3();L.forEach((t,i)=>{for(let j=0;j<3;j++){const q=idx[i*3+j]=I[t+j];box.expandByPoint(v.fromArray(P,q*3))}});
    const q=new THREE.BufferGeometry();for(const n in g.attributes)q.setAttribute(n,g.attributes[n]);q.setIndex(new THREE.BufferAttribute(idx,1));q.boundingBox=box;q.boundingSphere=box.getBoundingSphere(new THREE.Sphere());out.push(q);yield}
  return out;
}
const world=(g,p,y=p.y)=>drain(place(g,p,y));
const drain=it=>{for(;;){const r=it.next();if(r.done)return r.value}};
const radiusOf=p=>p.r??Math.hypot(p.w||p.len||10,p.d||10)/2;

export function createPlaces({P,materials,light,quality='high',landmarks=LANDMARKS,ownStream=true,clock=()=>performance.now()}){
  const Q=QUALITY[quality]||QUALITY.medium,detail={low:0.7,medium:1,high:1.15}[quality]??1;
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='places';
  const owned=new Set(),own=g=>(g&&owned.add(g),g),free=g=>{if(g&&owned.delete(g))g.dispose()};
  const stats={items:0,built:0,disposed:0,skylineTris:0,chunks:0,worstStep:0};
  // a mesh and, if it casts, its twin in the shadow scene
  const mesh=(geo,shadow=false,{count,cull=true}={})=>{
    const make=m=>{const q=count===undefined?new THREE.Mesh(geo,m):new THREE.InstancedMesh(geo,m,count);q.matrixAutoUpdate=false;q.frustumCulled=cull;return q};
    const o={geo,main:make(materials.solid),shadow:shadow?make(materials.shadow):null};
    group.add(o.main);if(o.shadow)shadowGroup.add(o.shadow);return o;
  };
  // a great building casts its full shape into the two near shadow maps and its middle level into the wide ones
  const stand=geo=>{const m=new THREE.Mesh(geo,materials.shadow);m.matrixAutoUpdate=false;m.layers.set(1);shadowGroup.add(m);return {geo,main:m,shadow:null,aside:true}};
  // a shadow cast by another, simpler shape than the one that is seen
  const caster=geo=>{const m=new THREE.Mesh(geo,materials.shadow);m.matrixAutoUpdate=false;shadowGroup.add(m);return {geo,main:m,shadow:null,aside:true}};
  const drop=o=>{if(!o)return;(o.aside?shadowGroup:group).remove(o.main);if(o.shadow)shadowGroup.remove(o.shadow);if(o.main.isInstancedMesh){o.main.dispose();o.shadow?.dispose()}free(o.geo)};
  const vis=(o,v)=>{o.main.visible=v;if(o.shadow)o.shadow.visible=v};
  const setPos=(o,x,y,z,yaw=0)=>{for(const m of [o.main,o.shadow])if(m){m.position.set(x,y,z);m.rotation.set(0,yaw,0);m.updateMatrix()}};

  /* ---------- items: things with levels of detail ---------- */
  // item: {x,z,r, d0,d1 (meters beyond r where lod 0 / 1 end), make(lod)->generator of {objs,geoLod2}, far:bool, keep1}
  const items=[];
  const addItem=o=>{items.push({built:[null,null],shown:-1,d0:200,d1:900,far:true,...o});return items.at(-1)};
  // a made level is a list of {geo,main,shadow} objects
  const show=(it,level)=>{
    if(it.shown===level)return;
    for(let l=0;l<2;l++)if(it.built[l])for(const o of it.built[l])vis(o,l===level);
    it.shown=level;sky.hide(it,level<2);
  };
  const discard=(it,l)=>{if(!it.built[l])return;for(const o of it.built[l])drop(o);it.built[l]=null;stats.disposed++;if(it.shown===l)it.shown=-1};

  /* ---------- the skyline: lod 2 of everything over one set of buffers, a mesh for each square of 2600 m (what is behind the eye is not
     drawn), each item a range of its square's index ---------- */
  const SQ=2600,sky={parts:[],ranges:new Map(),cells:new Map(),hidden:new Set(),
    add(it,g){if(g)this.parts.push([it,own(g)])},
    *build(){
      let at=0;const spans=this.parts.map(([it,g])=>{const n=g.index.count,s=[it,at,n];at+=n;return s});
      const g=yield*merge(this.parts.map(p=>p[1]));for(const [,q] of this.parts)free(q);this.parts=[];if(!g)return;
      own(g);const I=g.index.array,P=g.attributes.position.array,by=new Map(),v=new THREE.Vector3();stats.skylineTris=I.length/3;
      for(const s of spans){const k=Math.floor(s[0].x/SQ)+','+Math.floor(s[0].z/SQ);(by.get(k)||by.set(k,[]).get(k)).push(s)}
      for(const [k,list] of by){const full=new Uint32Array(list.reduce((n,s)=>n+s[2],0)),box=new THREE.Box3();let n=0;
        for(const [it,s,len] of list){full.set(I.subarray(s,s+len),n);this.ranges.set(it,[k,n,len]);n+=len}
        for(let i=0;i<n;i++){box.expandByPoint(v.fromArray(P,full[i]*3));if(i%30000===29999)yield}
        const q=new THREE.BufferGeometry();for(const a in g.attributes)q.setAttribute(a,g.attributes[a]);q.setIndex(new THREE.BufferAttribute(full.slice(),1));q.boundingBox=box;q.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
        this.cells.set(k,{full,obj:mesh(own(q)),dirty:true});yield}
    },
    hide(it,v){const r=this.ranges.get(it);if(!r||this.hidden.has(it)===v)return;v?this.hidden.add(it):this.hidden.delete(it);this.cells.get(r[0]).dirty=true},
    flush(){
      for(const [k,c] of this.cells){if(!c.dirty)continue;c.dirty=false;const I=c.obj.geo.index.array,F=c.full;let n=0,from=0;
        const skip=[...this.hidden].map(it=>this.ranges.get(it)).filter(r=>r[0]===k).sort((a,b)=>a[1]-b[1]);
        for(const [,s,len] of [...skip,[k,F.length,0]]){I.set(F.subarray(from,s),n);n+=s-from;from=s+len}
        c.obj.geo.index.needsUpdate=true;c.obj.geo.setDrawRange(0,n);c.obj.main.visible=n>0}
    },
  };

  /* ---------- what the items are ---------- */
  const places=id=>P.places.filter(p=>p.id===id);
  // places of one family close together share a mesh
  const clusters=(list,size)=>{const m=new Map();for(const p of list){const k=Math.floor(p.x/size)+','+Math.floor(p.z/size);(m.get(k)||m.set(k,[]).get(k)).push(p)}
    return [...m.values()].map(c=>{const x=c.reduce((s,p)=>s+p.x,0)/c.length,z=c.reduce((s,p)=>s+p.z,0)/c.length;return {list:c,x,z,r:Math.max(...c.map(p=>Math.hypot(p.x-x,p.z-z)+radiusOf(p)))}})};
  // an item made of parts that are built in world space: part(p,lod) -> generator returning a geometry
  const family=(list,size,part,opt={})=>{for(const c of clusters(list,size))addItem({x:c.x,z:c.z,r:c.r,...opt,
    *geo(lod){const out=[];for(const p of c.list){const g=yield*part(p,lod);if(g)out.push(g);yield}const g=yield*merge(out);for(const q of out)if(q!==g)q.dispose();return g},
    *make(lod){const g=yield*this.geo(lod);if(!g)return [];const objs=opt.early&&lod===0?(yield*pieces(g,120)).map(q=>mesh(own(q),true)):[mesh(own(g),lod===0&&opt.shadow!==false)];
      // a piece of the palace seen at its middle level still throws its shadow while the whole is near (plan() below)
      if(opt.anchor&&lod===1){const s=stand(g);s.main.layers.enable(2);objs.push(s)}
      if(opt.early&&lod===0){for(const o of objs)o.shadow.layers.set(2);const low=yield*this.geo(1);if(low)objs.push(stand(own(low)))}if(opt.wide&&lod===0){for(const o of objs)o.shadow?.layers.set(2);const low=yield*this.geo(1);if(low)objs.push(stand(own(low)))}if(opt.cast&&lod===0){const low=yield*this.geo(1);if(low){const c=caster(own(low));c.main.layers.set(3);objs.push(c)}}if(opt.low&&lod===0)objs[0].shadow?.layers.set(3);if(opt.extra)for(const p of c.list)objs.push(...opt.extra(p,lod));return objs}})};
  // ---- landmarks ----
  const seeded=(p,i)=>({...p,seed:p.seed??(Math.abs(Math.round(p.x*7+p.z*13))%997)+1});
  const stepsDeck=P.decks.find(d=>d.kind==='palacesteps');
  function*landmark(p,lod){
    const L=landmarks[p.id];if(!L||lod>1&&p.section&&p.section!=='main')return null;
    // (the skyline has the palace whole)
    const o={...seeded(p),lod,drop:stepsDeck?stepsDeck.y1-stepsDeck.y0:undefined};
    const g=L.steps?yield*L.steps(o):L.build(o);return g?yield*place(g,p):null;
  }
  // low-end machines take the fine model of a great building only close to
  const great=quality==='low'?{d0:110,d1:1500}:{d1:1900};
  for(const id of ['library','barbitseum'])for(const p of places(id))family([p],1,landmark,{d0:260,keep1:true,early:true,...great});
  // the palace in pieces, so that only what is near and in view is drawn in full: [name, middle x, middle z, radius] in its own frame
  const SECTIONS=[['base',0,-60,190],['main',0,0,95],['west',-135,8,100],['east',135,20,120],['gardens',0,110,190],
    // (Aritea's courtyard is shut in: its fine model is only worth drawing from close above)
    ['court',159,60,28,45]];
  for(const p of places('palace'))for(const [section,lx,lz,r,near=150] of SECTIONS){const [x,z]=toWorld(p,lx,lz);
    family([p],1,function*(p,lod){return yield*landmark({...p,section},lod)},{keep1:true,early:true,x,z,r,...great,d0:Math.min(near,great.d0??150),anchor:{x:p.x,z:p.z,r:250}})}
  // Sercie Tower, its crag and its bridge, each drawn as finely as one is near to it
  for(const p of places('sercie'))for(const [section,z,r,near] of [['rock',0,60,170],['bridge',-92,70,170],['halls',8,36,190],['tower',2,40,230]]){const [x,wz]=toWorld(p,0,z);
    family([p],1,function*(p,lod){const g=yield*LANDMARKS.sercie.steps({...p,lod,section});return yield*place(g,p)},{keep1:true,early:true,x,z:wz,r,...great,d0:Math.min(near,great.d0??near)})}
  for(const id of ['tega','oboras','gate','quad'])family(places(id),400,landmark,{d0:id==='gate'?140:220,d1:900,...(id==='gate'?{shadow:false,cast:true}:{})});
  family(places('college'),500,landmark,{d0:220,d1:1100});
  family(places('school'),300,landmark,{d0:200,d1:800});
  family(places('belltower'),500,landmark,{d0:200,d1:900});
  // the crowns of the hills (assets/aritor-monuments.js)
  family(places('hillmark'),1,function*(p,lod){return yield*place(yield*monumentSteps({form:p.form,seed:3,lod}),p)},{d0:150,d1:900});
  family([...places('wall'),...places('walltower')],200,landmark,{d0:120,d1:800,shadow:false,cast:true});
  // the civic buildings (civic/): their outsides
  const outside=function*(b,lod){const k=new Kit();yield*civicExterior(k,b,lod);const g=yield*k.buildSteps();return yield*place(g,b)};
  family((P.civic||[]).filter(b=>!b.def.at&&!b.def.yard),1,outside,{d0:150,d1:800,wide:true});
  // (a yard full of small things: its middle level casts for it)
  family((P.civic||[]).filter(b=>!b.def.at&&b.def.yard),1,outside,{d0:150,d1:800,shadow:false,cast:true});
  // ---- the plaza and the square ----
  for(const p of places('mosaic'))family([p],1,function*(p,lod){
    // laid on the ground itself, which is not quite level under it
    const g=yield*place(yield*A.mosaicSteps({lod,r:p.r}),p,0),a=g.attributes.position,lift=[0.05,0.09,0.3][lod];for(let i=0;i<a.count;i++){a.setY(i,a.getY(i)+P.heightAt(a.getX(i),a.getZ(i))+lift);if(i%12000===11999)yield}return g},{d0:170,d1:900,shadow:false});
  family(places('square'),1,function*(p,lod){return world(A.square({seed:3,lod,trees:false}),p)},{d0:200,d1:800});
  // ---- bridges ----
  family(places('bridge'),420,function*(p,lod){
    const low=Math.min(P.heightAt(p.x,p.z),p.y0,p.y1);
    return world(A.bridge({seed:Math.round(p.x)&1023,lod,w:p.w,d:p.d,y0:p.y0,y1:p.y1,base:low-0.6}),p,0)},{d0:200,d1:900});
  // ---- harbor walls and piers: the tops of walls that overlap are kept a finger apart so they do not fight ----
  family(places('quay'),380,function*(p,lod){
    const seed=Math.abs(Math.round(p.x*3+p.z))&2047,g=p.pier?A.pier({seed,lod,w:p.w,d:p.d,y:p.y+0.03}):A.quay({seed,lod,w:p.w,d:p.d,y:p.y-(seed%5)*0.006});
    return world(g,p,0)},{d0:200,d1:1100});
  // ---- the walls that hold the town over the quays (stonework.js) ----
  family((P.quayWalls||[]).map(q=>({...q,r:q.w/2+4})),1,function*(q,lod){const k=new Kit();quayWall(k,q,Math.min(lod,1));return yield*k.buildSteps()},{d0:130,d1:900});
  // ---- the older road's ruins, the woods path's flags, the edges of the stream (wayside.js) ----
  {const far=new Set(['column','lintel','head','hand','wreck','pier']);
    family((P.wayside||[]).filter(c=>c.parts.some(p=>far.has(p.kind))),46,(c,lod)=>waysideSteps(c.parts,Math.min(lod,1)),{d0:70,d1:420,far:false});
    family((P.wayside||[]).filter(c=>!c.parts.some(p=>far.has(p.kind))),46,(c,lod)=>waysideSteps(c.parts,Math.min(lod,1)),{d0:46,d1:190,far:false,shadow:false})}
  // ---- wells and fountains (the plan lists them among the chunks' props) ----
  const water=[];for(const c of P.props)for(const p of c)if(p.kind==='well'||p.kind==='fountain')water.push({...p,id:p.kind,r:4});
  const jetGeo=new Map(),jets=[];
  const jetsOf=(p,lod)=>{if(p.kind!=='fountain')return [];
    if(!jetGeo.has(lod))jetGeo.set(lod,own(A.arispringJets({lod})));
    const o={geo:null,main:new THREE.Mesh(jetGeo.get(lod),materials.solid),shadow:null};o.main.matrixAutoUpdate=false;o.main.position.set(p.x,p.y+A.JET_Y,p.z);o.main.updateMatrix();group.add(o.main);jets.push(o.main);return [o]};
  family(water,260,function*(p,lod){return world(p.kind==='well'?A.wiverwell({seed:p.seed*999|0,lod}):A.arispring({seed:p.seed*999|0,lod}),p)},{d0:120,d1:520,far:false,low:true,extra:jetsOf});
  // ---- monuments and wiverwells (adorn.js): each form sculpted once, in slices, then copied to its place ----
  const sculpted=new Map(),adorned=[];for(const c of P.props)for(const p of c)if(p.kind==='adorn')adorned.push({...p,r:3,w:0});
  family(adorned,56,function*(p,lod){const v=p.form==='shrine'||p.form==='relief'||p.form==='bust'?1+(p.seed*3|0):2,k=p.form+v+'.'+lod;
    if(!sculpted.has(k))sculpted.set(k,own(yield*monumentSteps({form:p.form,seed:v,lod})));
    return world(sculpted.get(k).clone(),p)},{d0:20,d1:210,far:false,shadow:false,cast:true});
  // ---- the spring, the stream and the fall ----
  family(places('spring'),1,function*(p,lod){return world(A.spring({seed:5,lod}),p)},{d0:170,d1:700,far:false});
  const fall=places('waterfall')[0];let lip=null;
  if(fall){
    // the cliff's edge: walk toward the bay until the ground is gone
    let z=0;while(z>-60&&P.heightAt(...toWorld(fall,0,z-1))>fall.y-2.5)z-=1;
    const bed=[];for(let q=18;q>0;q-=3)bed.push([q,Math.max(P.heightAt(...toWorld(fall,0,z+q)),fall.y)]);bed.push([0,Math.max(P.heightAt(...toWorld(fall,0,z)),fall.y)]);
    const [x,wz]=toWorld(fall,0,z),h=bed.at(-1)[1];lip={x,z:wz,y:h,yaw:fall.yaw,w:fall.w,bed,r:30};
    family([lip],1,function*(p,lod){return world(A.waterfall({seed:2,lod,w:p.w+1,h:p.y,bed:p.bed}),p,0)},{d0:350,d1:1600});
  }
  function streamGeometry(){
    const S=P.stream;if(!S)return null;const k=new Kit(),n=S.length/4;k.mat(MAT.WATER,{color:[0.012,0.09,0.09],seed:0.4});
    let v=0,prev=null;
    for(let i=0;i<n;i++){
      const a=Math.max(0,i-1)*4,b=Math.min(n-1,i+1)*4,dx=S[b]-S[a],dz=S[b+2]-S[a+2],l=Math.hypot(dx,dz)||1,x=S[i*4],y=S[i*4+1],z=S[i*4+2],w=S[i*4+3]*0.5+3,row=[[x+dz/l*w,y,z-dx/l*w],[x-dz/l*w,y,z+dx/l*w]];
      if(lip&&Math.hypot(x-lip.x,z-lip.z)<30)continue;
      if(prev){const L=Math.hypot(x-prev.x,z-prev.z);k.quad(prev.row[0],prev.row[1],row[1],row[0],{uv:[[w,v],[-w,v],[-w,v+L],[w,v+L]]});v+=L}
      prev={row,x,z};
    }
    const g=k.build();
    // whichever way the stream runs, its face is up
    const N=g.attributes.normal;if(N.count&&N.getY(0)<0){const I=g.index.array;for(let i=0;i<I.length;i+=3){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}for(let i=0;i<N.count;i++)N.setXYZ(i,0,1,0)}
    return g;
  }

  /* ---------- the palace gardens (P.garden, from gardens.js by way of the plan) ---------- */
  const garden=P.garden||[],dm=v=>Math.round((v||0)*10)/10;
  const GROWS={froughter:'froughter',tree:'broad',cypress:'cypress'};
  // one template for every shape that is asked for
  const piece=(p,lod)=>{
    const w=dm(p.w),d=dm(p.d),key=(k,make)=>tpl(`g.${p.kind}.${k}.${lod}`,()=>make(lod));
    switch(p.kind){
      case 'hedge':return key(w+'.'+d,lod=>G.hedge({w,d,h:p.r||1,lod}));
      case 'flowerbed':{const c=p.seed%6;return key(w+'.'+d+'.'+c,lod=>G.flowerbed({seed:c,w,d,lod}))}
      case 'pool':return key(w+'.'+d,lod=>G.pool({w,d,lod}));
      case 'tomaltwall':{const s=p.seed===1?1:2+p.seed%3;return key(w+'.'+s,lod=>G.tomaltWall({seed:s,w,lod}))}
      case 'balustrade':return key(w,lod=>G.railing({w,lod}));
      case 'pavilion':return key(p.r,lod=>G.pavilion({r:p.r||4.4,lod}));
      // small things are not worth a place in the skyline
      case 'urn':{const s=p.seed%3;return lod>1?null:key(s,lod=>G.urn({seed:s,lod}))}
      case 'statue':return null;   // (adorn.js stands a monument or a well here)
      case 'bench':return lod>1?null:key(0,lod=>A.bench({marble:true,lod}));
      case 'wiverwell':return null;
      default:return null}
  };
  // what is long or wide stands at the highest ground under it (its sides reach down)
  // (water and flowers sit a little into the uphill side, so that the downhill side does not stand up as a box)
  const SINK={pool:0.2,flowerbed:0.15,hedge:0,pavilion:0};
  const footing=p=>{
    if(!(p.kind in SINK))return p.y;
    const w=(p.w||p.r*2||0)/2,d=(p.d||p.r*2||0)/2;let y=p.y;
    for(const a of [-1,1])for(const b of [-1,1])y=Math.max(y,P.heightAt(...toWorld(p,a*w,b*d)));return Math.max(p.y,y-SINK[p.kind]);
  };
  const FLAT={flowerbed:1,urn:1,bench:1};
  for(const c of clusters(garden.filter(p=>!GROWS[p.kind]&&p.kind!=='lantern'),230))addItem({x:c.x,z:c.z,r:c.r,d0:55,d1:520,
    *geo(lod,cast){const parts=[];for(const p of c.list){if(cast&&FLAT[p.kind])continue;const had=shared.size,g=piece(p,lod);if(shared.size>had)yield;if(g)parts.push([g,p.x,footing(p),p.z,p.yaw])}return yield*merge(parts)},
    *make(lod){const g=yield*this.geo(lod);if(!g)return [];const objs=[mesh(own(g),false)];if(!lod){const low=yield*this.geo(1,true);if(low){const c=caster(own(low));c.main.layers.set(3);objs.push(c)}}return objs}});
  // the trees, flowers and vines are leaves and blossom (trees.js): all gathered here, instanced there
  const planting=[],courtLamps=[];
  {
    for(const p of garden)if(GROWS[p.kind])planting.push({kind:GROWS[p.kind],x:p.x,y:p.y-0.05,z:p.z,yaw:p.yaw,s:p.r||1,v:p.seed});
    const benches=garden.filter(p=>p.kind==='bench');
    // a bed: plants close set in drifts of one color and kind, the soil showing between
    const bedPlants=(at,y,yaw,w,d,seed)=>{
      const r=mulberry32(seed*31+5),nx=Math.max(1,Math.round((w-0.3)/0.36)),nz=Math.max(1,Math.round((d-0.3)/0.36));
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){if(r()<0.06)continue;
        const a=-w/2+0.15+(i+0.5+(r()-0.5)*0.8)*(w-0.3)/nx,b=-d/2+0.15+(j+0.5+(r()-0.5)*0.8)*(d-0.3)/nz,[x,z]=at(a,b),f=G.drift(a,b,seed);
        if(benches.some(q=>Math.hypot(q.x-x,q.z-z)<1.15))continue;
        planting.push({kind:f.spike?'spike':'daisy',x,y,z,yaw:r()*TAU,s:f.size*(0.8+r()*0.45),v:r()<0.07?0:f.color})}};
    for(const [n,p] of garden.entries())if(p.kind==='flowerbed')bedPlants((a,b)=>toWorld(p,a,b),footing(p)+0.13,p.yaw,p.w,p.d,p.seed%6+n%3*6);
    // tomalt vine over a wall face: panels side by side, leaving the padayipm's hole clear
    const vines=(at,y,yaw,w,o={})=>{const n=Math.max(1,Math.round(w/1.8));
      for(let i=0;i<n;i++){const a=-w/2+(i+0.5)*w/n;if(o.hole&&Math.abs(a)<1.2)continue;const [x,z]=at(a);planting.push({kind:'vine',x,y,z,yaw,s:(o.s||1)*(0.85+hash2(i,n)*0.25),v:i})}};
    for(const p of garden)if(p.kind==='tomaltwall')for(const s of [-1,1])vines(a=>toWorld(p,a,s*0.23),p.y,p.yaw+(s<0?0:Math.PI),p.w,{hole:p.seed===1});
    for(const p of places('palace')){
      const C=ARITEA_COURT,at=(x,z)=>toWorld(p,x,z),[tx,tz]=C.tree,y=p.y+C.y;
      for(const [x,z,s,yaw] of [[tx,tz,1.65,0.7],[170,48.6,0.66,2.1],[148,71,0.72,4]]){const [X,Z]=at(x,z);planting.push({kind:'froughter',x:X,y:y+0.08,z:Z,yaw:p.yaw+yaw,s,v:s>1?0:1})}
      for(const [x,z,w,d,c] of COURT_BEDS)bedPlants((a,b)=>at(x+a,z+b),y+0.2,p.yaw,w,d,c);
      const mz=(C.z0+C.z1)/2,len=C.z1-C.z0;
      vines(a=>at(C.x0+0.58,mz+a),y,p.yaw-Math.PI/2,len,{hole:true});
      vines(a=>at(C.x0+0.04,mz+a),y+3.3,p.yaw-Math.PI/2,len-2,{s:0.8});
      const S=SANCTUARY,m=(S.z0+S.z1)/2;
      for(const [a,b] of [[S.z0+0.5,m-3.4],[m+3.4,S.z1-0.5]])for(let h=0;h<4;h++)vines(q=>at(S.x0-0.06,(a+b)/2+q),p.y+h*3.4,p.yaw+Math.PI/2,(b-a)*(1-h*0.16),{s:1.1});
      for(const [x,z] of COURT_LAMPS){const [X,Z]=at(x,z);courtLamps.push([X,y+2.45,Z,1.5])}
      // one hangs over the well, and lights the boughs
      const [X,Z]=at(159,59);courtLamps.push([X,y+3.4,Z,2]);
    }
  }
  const groves=createGroves({materials,quality,list:planting});
  group.add(groves.group);shadowGroup.add(groves.shadowGroup);
  // the froughter seeds, sailing up out of the blossom into the sky
  function seeds(){
    const pos=[],dat=[],r=mulberry32(517);
    for(const t of planting.filter(t=>t.kind==='froughter'&&t.s<=1.3))for(let i=0;i<14;i++){const a=r()*TAU,q=Math.sqrt(r())*4;
      pos.push(t.x+Math.cos(a)*q,t.y+1.8+r()*3,t.z+Math.sin(a)*q);dat.push(0.018+r()*0.02,r(),r()*TAU)}
    for(const p of places('palace'))for(let i=0;i<40;i++){const a=r()*TAU,q=Math.sqrt(r())*5,[x,z]=toWorld(p,ARITEA_COURT.tree[0]+Math.cos(a)*q,ARITEA_COURT.tree[1]+Math.sin(a)*q);
      pos.push(x,p.y+ARITEA_COURT.y+2.4+r()*4,z);dat.push(0.018+r()*0.02,r(),r()*TAU)}
    if(!pos.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('dat',new THREE.Float32BufferAttribute(dat,3));
    points(g,`uniform float uTime,uPx;in vec3 dat;out float vA;
void main(){float t=fract(uTime*dat.x+dat.y);vec3 p=position;p.y+=t*t*14.0+t*16.0;p.x+=sin(t*11.0+dat.z)*(0.3+t*3.5);p.z+=cos(t*8.0+dat.z*2.0)*(0.3+t*3.0);
  vec4 v=viewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*v;float s=projectionMatrix[1][1]*uPx*0.11/max(-v.z,0.5);gl_PointSize=clamp(s,1.0,14.0);
  vA=smoothstep(0.0,0.06,t)*(1.0-smoothstep(0.6,1.0,t))*(1.0-smoothstep(90.0,190.0,length(v.xyz)))*min(1.0,s);if(vA<0.004)gl_Position=vec4(2.0,2.0,2.0,1.0);}`,
`uniform vec3 uAir;in float vA;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;o=vec4(uAir*1.5+0.02,vA*(1.0-r*r*0.6));}`,{transparent:true,depthWrite:false});
  }

  /* ---------- farm islands ---------- */
  const shared=new Map(),tpl=(key,make)=>{let g=shared.get(key);if(!g)shared.set(key,g=own(make()));return g};
  // instanced trees and plants: the template's arrays are shared, the matrices are each island's own
  const spread=(geo,list,shadow)=>{
    if(!list.length)return null;const o=mesh(geo,shadow,{count:list.length}),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),s=new THREE.Vector3();
    list.forEach((t,i)=>{m.compose(p.set(t.x,t.y,t.z),q.setFromAxisAngle(up,t.yaw),s.setScalar(t.s));o.main.setMatrixAt(i,m);o.shadow?.setMatrixAt(i,m)});
    o.geo=null;for(const x of [o.main,o.shadow])x?.computeBoundingSphere();return o;
  };
  for(const [n,I] of (P.isles||[]).entries()){
    const opts=lod=>({r:I.r,seed:(I.seed*9999|0)+n,crop:I.crop,lod}),at=g=>g.translate(I.x,0,I.z),v=n%3;
    addItem({x:I.x,z:I.z,r:I.r,d0:260,d1:1000,float:true,
      *geo(lod){
        const Pt=yield*B.isleSteps(opts(lod)),parts=[Pt.base];
        const T=tpl('tree'+lod+v,()=>B.trestocur({seed:v+1,lod})),O=tpl('ordus'+lod+v,()=>B.ordus({seed:v+1,lod:Math.max(lod,lod?2:0)}));
        for(const [i,t] of Pt.trees.entries())if(lod<2||!(i%2))parts.push([T,t.x,t.y,t.z,t.yaw,t.s*(lod<2?1:0.9)]);
        for(const [i,t] of Pt.plants.entries())if(lod<2||!(i%3))parts.push([O,t.x,t.y,t.z,t.yaw,t.s]);
        const g=yield*merge(parts);Pt.base.dispose();return at(g);
      },
      *make(lod){
        if(lod)return [mesh(own(yield*this.geo(lod)),false)];
        const Pt=yield*B.isleSteps(opts(0)),out=[mesh(own(at(Pt.base)),true)];yield;
        const move=list=>list.map(t=>({...t,x:t.x+I.x,z:t.z+I.z}));
        for(const [list,key,make,cast] of [[Pt.trees,'tree0',s=>B.trestocur({seed:s,lod:0}),true],[Pt.plants,'ordus0',s=>B.ordus({seed:s,lod:0}),false]]){
          const o=spread(tpl(key+v,()=>make(v+1)),move(list),cast);if(o)out.push(o);yield}
        return out;
      }});
  }

  /* ---------- the door and the dial ---------- */
  const extras=[];
  const door={group:null,leaf:null,open:0,setOpen(a){this.open=a;if(this.leaf){this.leaf.rotation.y=-a*1.7;this.leaf.updateMatrix();this.shade.rotation.y=-a*1.7;this.shade.updateMatrix();this.shade.updateMatrixWorld(true)}}};
  const dial={group:null,rings:[],angle:[0.4,2.3,4.4],turn(i,a){this.angle[i]=a;const r=this.rings[i];if(!r)return;for(const m of r){m.quaternion.setFromAxisAngle(AX[i],a);m.updateMatrix();m.updateMatrixWorld(true)}}};
  const AX=A.DIAL_AXES.map(a=>new THREE.Vector3(...a).normalize());
  const standing=(p,y=p.y)=>{const g=new THREE.Group(),s=new THREE.Group();for(const q of [g,s]){q.position.set(p.x,y,p.z);q.rotation.y=p.yaw;q.updateMatrix();q.matrixAutoUpdate=false}group.add(g);shadowGroup.add(s);extras.push({x:p.x,z:p.z,g,s});return [g,s]};
  const part=(to,geo,pos)=>to.map((t,i)=>{const m=new THREE.Mesh(geo,i?materials.shadow:materials.solid);if(pos)m.position.set(...pos);m.updateMatrix();m.matrixAutoUpdate=false;t.add(m);return m});
  function*doors(){
    for(const p of places('door')){const D=A.aritorDoorParts({}),to=standing(p);own(D.frame);own(D.leaf);part(to,D.frame);[door.leaf,door.shade]=part(to,D.leaf,D.pivot);door.group=to[0];door.setOpen(door.open)}
    yield;
    for(const p of places('dial')){const D=A.trystDialParts({}),to=standing(p);own(D.base);part(to,D.base);dial.rings=D.rings.map(g=>part(to,own(g),D.pivot));dial.group=to[0];dial.angle.forEach((a,i)=>dial.turn(i,a))}
  }

  /* ---------- lanterns ---------- */
  // (the gardens' own lanterns are among them: the plan puts them there)
  const lanterns=P.lanterns,nL=lanterns.length/4,cell=64,grid=new Map();
  for(let i=0;i<nL;i++){const k=Math.floor(lanterns[i*4]/cell)+4096*Math.floor(lanterns[i*4+2]/cell);(grid.get(k)||grid.set(k,[]).get(k)).push(i)}
  const bands=[];   // instanced levels: {r, iA, iB, geo}
  const nearR={low:35,medium:55,high:70}[quality]??65,midR={low:260,medium:420,high:600}[quality]??420;
  const pair=materials.instanced(2);
  function lanternBand(lod,cap,shadow){
    const src=own(A.lantern({seed:4,lod})),g=new THREE.InstancedBufferGeometry();for(const k in src.attributes)g.setAttribute(k,src.attributes[k]);g.setIndex(src.index);
    const iA=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4),iB=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);g.setAttribute('iA',iA);g.setAttribute('iB',iB);g.instanceCount=0;own(g);
    const meshes=[new THREE.Mesh(g,pair.mat)];group.add(meshes[0]);
    // a post's shadow is the same from the simpler model, and only the two near maps are fine enough to hold it
    let sg=null;if(shadow){const low=own(A.lantern({seed:4,lod:1}));sg=new THREE.InstancedBufferGeometry();for(const k in low.attributes)sg.setAttribute(k,low.attributes[k]);sg.setIndex(low.index);sg.setAttribute('iA',iA);sg.setAttribute('iB',iB);sg.instanceCount=0;own(sg);
      const m=new THREE.Mesh(sg,pair.shadow);m.layers.set(3);meshes.push(m);shadowGroup.add(m)}
    for(const m of meshes){m.frustumCulled=false;m.matrixAutoUpdate=false}
    bands.push({iA,iB,g,sg,cap});
  }
  lanternBand(0,quality==='low'?220:640,true);lanternBand(1,quality==='low'?1400:3200,false);lanternBand(2,quality==='low'?1400:3200,false);   // (from 240 m a post is a few pixels tall)
  const lastFill=new THREE.Vector2(1e9,1e9);
  function fill(eye){
    if(Math.hypot(eye.x-lastFill.x,eye.z-lastFill.y)<8)return;lastFill.set(eye.x,eye.z);
    const n=[0,0,0],R=midR;
    for(let j=Math.floor((eye.z-R)/cell);j<=(eye.z+R)/cell;j++)for(let i=Math.floor((eye.x-R)/cell);i<=(eye.x+R)/cell;i++)for(const q of grid.get(i+4096*j)||[]){
      const o=q*4,d=Math.hypot(lanterns[o]-eye.x,lanterns[o+2]-eye.z);if(d>R)continue;
      let b=d<nearR?0:d<240?1:2;if(b===0&&n[0]>=bands[0].cap)b=1;const B_=bands[b];if(n[b]>=B_.cap)continue;const at=n[b]++*4;
      B_.iA.array.set([lanterns[o],lanterns[o+1],lanterns[o+2],1],at);B_.iB.array.set([lanterns[o+3],(q*0.137)%1,0,0],at);
    }
    bands.forEach((b,i)=>{b.g.instanceCount=n[i];if(b.sg)b.sg.instanceCount=n[i];b.iA.needsUpdate=b.iB.needsUpdate=true});
  }

  /* ---------- points: far lanterns as red sparks, and soft spray and mist ---------- */
  const uni={uTime:{value:0},uGlow:{value:0},uShut:{value:0},uMist:{value:0},uGush:{value:0.3},uTide:{value:0},uAir:{value:new THREE.Color(0.8,0.85,0.9)},uPx:{value:700}};
  const points=(geo,vs,fs,extra={})=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:uni,vertexShader:vs,fragmentShader:'layout(location=0) out vec4 o;\n'+fs,...extra}),p=new THREE.Points(own(geo),m);
    p.frustumCulled=false;p.matrixAutoUpdate=false;group.add(p);extras.push({mat:m});return p};
  {
    const pos=new Float32Array(nL*3);for(let i=0;i<nL;i++){const o=i*4,yaw=lanterns[o+3];pos.set([lanterns[o]-Math.sin(yaw)*A.LANTERN.arm,lanterns[o+1]+A.LANTERN.y,lanterns[o+2]-Math.cos(yaw)*A.LANTERN.arm],i*3)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    points(g,`uniform float uTime,uPx,uShut,uGlow;out float vK;
void main(){vec4 v=viewMatrix*vec4(position,1.0);float d=length(v.xyz);gl_Position=projectionMatrix*v;
  // inside the glass cube up close; a spark of at least a pixel and a half from afar
  float s=max(projectionMatrix[1][1]*uPx*0.3/max(-v.z,1.0),1.0);gl_PointSize=d<90.0?0.0:clamp(s,1.6,9.0);
  if(d<90.0)gl_Position=vec4(2.0,2.0,2.0,1.0);
  float f=0.85+0.15*sin(uTime*(2.0+fract(position.x*0.37))*2.0+position.z);vK=(0.22+uGlow*2.4)*f*(1.0-0.65*uShut)*exp(-d/5200.0)*smoothstep(90.0,260.0,d)+0.1;}`,
`in float vK;void main(){if(length(gl_PointCoord-0.5)>0.55)discard;o=vec4(vec3(1.0,0.14,0.045)*vK,1.0);}`);
  }
  function spray(){
    const base=[],vel=[],dat=[],r=mulberry32(91);
    const put=(x,y,z,vx,vy,vz,size,rate,kind)=>{base.push(x,y,z);vel.push(vx,vy,vz);dat.push(size,rate,r(),kind)};
    if(lip){const T=Math.sqrt(lip.y/4.9),[x,z]=toWorld(lip,0,-4.2*T),[dx,dz]=[-Math.sin(lip.yaw),-Math.cos(lip.yaw)];
      for(let i=0;i<260;i++){const a=r()*TAU,q=r()*5;put(x+Math.cos(a)*q,0.2,z+Math.sin(a)*q,dx*r()*4+Math.cos(a)*2,1.5+r()*5,dz*r()*4+Math.sin(a)*2,0.5+r()*r()*3.5,0.3+r()*0.4,0)}
      for(let i=0;i<160;i++){const t=r()*T,[px,pz]=toWorld(lip,(r()-0.5)*(lip.w+4*t/T),-4.2*t);put(px,lip.y-4.9*t*t,pz,dx*2+(r()-0.5)*2,-3-r()*6,dz*2+(r()-0.5)*2,0.3+r()*1.2,0.5+r(),0)}}
    for(const p of [...water.filter(p=>p.kind==='fountain'),...places('spring')]){
      for(let i=0;i<26;i++){const a=r()*TAU,q=r()*6;put(p.x+Math.cos(a)*q,p.y+0.4+r()*0.6,p.z+Math.sin(a)*q,(r()-0.3)*7,0.3+r()*0.5,(r()-0.3)*7,2.5+r()*4,0.04+r()*0.05,1)}
      if(p.kind==='fountain')for(let i=0;i<40;i++){const a=r()*TAU;put(p.x,p.y+4.2,p.z,Math.cos(a)*r()*1.7,0.4+r()*1.4,Math.sin(a)*r()*1.7,0.07+r()*0.16,0.5+r()*0.5,2)}}
    // smoke from the smiths' chimneys and forges
    {const smoke=(x,y,z,n)=>{for(let i=0;i<n;i++)put(x+(r()-0.5)*0.2,y,z+(r()-0.5)*0.2,0.6+r()*0.5,4+r()*2,0.3+r()*0.4,0.7+r()*0.6,0.09+r()*0.03,3)};
      for(const p of places('townmark'))if(p.mark==='forge'){const [x,z]=toWorld(p,1.6,0.6);smoke(x,p.y+6.5,z,12)}
      const L_=P.lots,smith=KIND_NAMES.indexOf('smith');
      for(let i=0;i<L_.length;i+=LOT){const style=L_[i+7],w=L_[i+3],d=L_[i+4],seed=L_[i+8];if(L_[i+9]!==smith||(seed*53.3)%1>(style===7?0.8:0.3)||(L_[i+11]&FLAG.flat))continue;
        const turn=d>w,u=0.24*(turn?d:w),v=0.14*(turn?w:d),o={x:L_[i],z:L_[i+1],yaw:L_[i+5]},[x,z]=toWorld(o,turn?v:u,turn?-u:v);smoke(x,L_[i+2]+L_[i+6]*3.3+roofHeight(w,d)*0.8+0.6,z,7)}}
    const g=new THREE.BufferGeometry(),F=(a,n)=>new THREE.Float32BufferAttribute(a,n);g.setAttribute('position',F(base,3));g.setAttribute('vel',F(vel,3));g.setAttribute('dat',F(dat,4));
    points(g,`uniform float uTime,uPx,uMist,uGush,uTide;in vec3 vel;in vec4 dat;out float vA,vS;
void main(){float t=fract(uTime*dat.y+dat.z),kind=dat.w;vec3 p=position+vel*t;float a=sin(t*3.14159);
  if(kind<0.5){p.y+=-6.0*t*t+uTide;a*=0.34;}else if(kind<1.5){a*=uMist*0.16;}else if(kind>2.5){p.x+=t*t*3.0;p.z+=t*t*1.2;a*=0.2*(1.0-t*0.6);}else{p.y-=3.6*t*t;a*=uGush*0.7;}
  vec4 v=viewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*v;float s=projectionMatrix[1][1]*uPx*dat.x*(0.6+0.8*t)/max(-v.z,0.5);
  if(kind>2.5)s*=0.45+1.3*t;vS=kind>2.5?0.38:1.0;gl_PointSize=min(s,140.0);vA=a*smoothstep(1.0,6.0,-v.z)*min(1.0,s);if(vA<0.004)gl_Position=vec4(2.0,2.0,2.0,1.0);}`,
`uniform vec3 uAir;in float vA,vS;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;o=vec4(uAir*vS,vA*(1.0-r*r));}`,{transparent:true,depthWrite:false});
  }

  /* ---------- the things lying about in a near chunk ---------- */
  const skip=new Set(['well','fountain','spot','adorn']);
  // (a maker that takes a level also has a plain form, for shadows and for a chunk seen from farther off)
  const propKey=(p)=>{const s=p.seed*997|0;switch(p.kind){
    case 'stall':return p.trade?['stall.'+p.trade+s%2,lod=>A.stall({seed:s%2+1,trade:p.trade,lod})]:['stall'+s%5,lod=>A.stall({seed:s%5,lod})];
    case 'sign':return ['sign.'+p.form+p.key,()=>A.citySign({key:p.key,form:p.form,seed:3})];case 'board':return ['board'+s%3,()=>A.noticeBoard({seed:s%3+1})];case 'priceboard':return ['priceboard',()=>priceBoard({seed:1})];case 'shipboard':return ['shipboard',()=>priceBoard({seed:2,size:SHIP_BOARD})];
    case 'curio':return ['curio.'+p.curio,()=>A.curio({kind:p.curio,seed:5})];
    case 'mark':return ['mark.'+p.mark+s%2,lod=>A.townmark({mark:p.mark,seed:s%2+1,trees:false,lod})];case 'guardhouse':return ['guardhouse',()=>A.guardhouse({seed:3})];
    case 'gateway':{const L_=DISTRICT_LOOK[KIND_NAMES.indexOf(p.district)],marble=p.district==='noble'||p.district==='college',w=Math.round(p.w);return ['gate.'+w+'.'+p.district+(p.arch?'a':'')+p.name+p.back,()=>A.gateway({w,arch:p.arch,name:p.name,back:p.back,color:L_.cloth[0],stone:L_.walls[1].map(v=>v*0.8+0.08),marble})]}case 'cart':return s%9===0?['carriage'+s%3,lod=>A.carriage({seed:s%3,lod})]:['cart'+s%4,lod=>A.cart({seed:s%4,lod})];
    case 'barrel':return ['barrel'+s%3,lod=>A.barrel({seed:s%3,lod})];case 'crate':return ['crate'+s%3,lod=>A.crate({seed:s%3,lod})];case 'bench':return ['bench'+s%4,lod=>A.bench({seed:s%4,lod})];
    case 'banner':return ['banner'+s%2,()=>A.banner({seed:s%2})];
    case 'planter':return ['planter'+s%3,()=>A.planter({seed:s%3+1,lod:1,tree:false})];case 'flagpole':return ['flagpole'+s%3,()=>A.flagpole({seed:s%3})];
    case 'flock':return ['flock'+s%3,lod=>A.flock({seed:s%3,lod})];case 'figure':return ['figure'+s%3,lod=>G.statue({seed:s%3,lod})];case 'boat':return ['slip'+s%2,()=>B.fishingBoat({seed:s%2+1})];
    default:return null}};
  const NEAR_PROPS={low:18,medium:28,high:38}[quality]??28;
  const has=chunk=>!!P.props[chunk]?.some(p=>!skip.has(p.kind));
  function*propsFor(chunk){
    const parts=[],plain=[],temp=[],covers=[];
    for(const p of P.props[chunk]||[]){
      if(skip.has(p.kind))continue;
      if(p.kind==='rock'){const g=A.rock({seed:p.seed*9999|0,r:p.r,base:p.y,lod:quality==='low'&&p.r<1.8?1:0});temp.push(g);parts.push([g,p.x,p.y,p.z,p.yaw]);yield}
      else if(p.kind==='laundry'){const g=A.laundry({seed:p.seed*9999|0,x1:p.x1-p.x,z1:p.z1-p.z,y0:0,y1:p.y1-p.y});temp.push(g);parts.push([g,p.x,p.y,p.z,0]);yield}
      else{const k=propKey(p);if(!k)continue;if(!shared.has(k[0])){tpl(k[0],()=>k[1](0));yield}const low=k[0]+'~';if(k[1].length&&!shared.has(low)){tpl(low,()=>k[1](1));yield}
        const g=shared.get(k[0]),slip=p.kind==='boat',at=[p.x,p.y+(slip?0.45:0),p.z,p.yaw];parts.push([g,...at]);if(k[1].length)plain[parts.length-1]=[shared.get(low),...at];
        // market goods stand beside every third stall
        if(p.kind==='stall'){const c=(p.seed*999|0)%3;covers.push([tpl('cover'+c,()=>A.stallCover({seed:c})),p.x,p.y,p.z,p.yaw,1,p.seed])}
        if(p.kind==='stall'&&!p.trade&&p.seed<0.34){const [x,z]=toWorld(p,2.3,0.1);if(Math.abs(P.heightAt(x,z)-p.y)<0.25)parts.push([tpl('goods',()=>A.goods({seed:2})),x,p.y,z,p.yaw])}
      }
    }
    const g=yield*merge(parts);if(g&&plain.length)g.userData.plain=own(yield*merge(parts.map((q,i)=>plain[i]||q)));for(const q of temp)q.dispose();
    if(g&&covers.length){const n=own(yield*merge(covers));let from=0;n.userData={k:-1,rest:n.attributes.position.array.slice(),list:covers.map(([q,x,y,z,yaw,,seed])=>{const o={from,n:q.attributes.position.count,x,y,z,yaw,seed,k:1};from+=o.n;return o})};g.userData.night=n}
    return g;
  }
  const chunks=new Map();let dark=-1;
  // stalls are covered one after another as the night comes on, and cleared again before the morning
  const cover=o=>{
    const g=o.night.geometry,{rest,list}=g.userData,a=g.attributes.position;let any=false,moved=false;
    for(const q of list){const k=smoothstep(0,1,(dark-0.64-((q.seed*7.31)%1)*0.2)/0.1);if(k>0)any=true;if(k===q.k)continue;q.k=k;moved=true;A.drawCover(a.array,rest,q.from,q.n,q,k)}
    if(moved)a.needsUpdate=true;o.night.visible=any};
  const hooks={has,build:propsFor,
    show:(c,g)=>{if(!g||chunks.has(c))return;own(g);const o={geo:null,main:new THREE.Mesh(g,materials.solid),shadow:new THREE.Mesh(g.userData.plain||g,materials.shadow),full:g};o.shadow.layers.set(quality==='low'?2:3);o.main.matrixAutoUpdate=o.shadow.matrixAutoUpdate=false;group.add(o.main);shadowGroup.add(o.shadow);chunks.set(c,o);
      if(g.userData.night){o.night=new THREE.Mesh(g.userData.night,materials.solid);o.night.matrixAutoUpdate=false;cover(o);group.add(o.night)}stats.chunks=chunks.size},
    hide:c=>{const o=chunks.get(c);if(!o)return;group.remove(o.main);if(o.night)group.remove(o.night);shadowGroup.remove(o.shadow);chunks.delete(c);stats.chunks=chunks.size},
    dispose:g=>{if(g){free(g.userData.night);free(g.userData.plain);free(g)}},setLevel:()=>{}};
  const stream=ownStream?createStream({...hooks,near:Math.min(Q.near,170),cache:40,budgetMs:Math.min(1.5,Q.build),clock}):null;

  /* ---------- boats ---------- */
  const KINDS=[h=>B.ship({seed:1,lod:h}),h=>B.ship({seed:2,lod:h}),h=>B.barge({lod:h}),h=>B.fishingBoat({seed:3,lod:h}),h=>B.patrolBoat({lod:h})];
  const boatGeo=(kind,lod,harness)=>tpl(`boat${kind}.${lod}.${harness?1:0}`,()=>harness?[B.ship,B.ship,B.barge,B.fishingBoat,B.patrolBoat][kind]({seed:kind===1?2:kind===3?3:1,lod,harness}):KINDS[kind](lod));
  const boats=[],fleet=new Map();   // fleet: the distant boats of one kind and level are one instanced mesh
  const addBoat=o=>{const m=new THREE.Mesh(undefined,materials.solid),s=new THREE.Mesh(undefined,materials.shadow);m.visible=s.visible=false;m.matrixAutoUpdate=s.matrixAutoUpdate=false;group.add(m);shadowGroup.add(s);
    boats.push({m,sm:s,lod:-1,phase:boats.length*1.7,speed:0,...o})};
  {
    const r=mulberry32(4242);
    for(const [n,route] of (P.boats||[]).entries()){const p=route.pts,at=[0];for(let i=2;i<p.length;i+=2)at.push(at.at(-1)+Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]));
      const count=quality==='low'?3:6;
      for(let i=0;i<count;i++){const kind=(n+i*2)%5;addBoat({route:p,at,length:at.at(-1),s:at.at(-1)*(i+r()*0.6)/count,speed:(i&1?1:-1)*0+2.2+r()*1.6,kind,harness:(i+n)%3===0&&kind!==3})}}
    // made fast at the piers, and here and there along the wall: these lie still enough to share a mesh per stretch of harbor
    const moored=[],moor=o=>moored.push({...o,w:18,d:18});
    for(const p of places('quay')){
      if(p.pier){for(let z=-p.d/2+14;z<p.d/2-6;z+=17)for(const s of [-1,1])if(r()<0.62){const kind=r()<0.55?3:r()<0.5?0:2,off=p.w/2+(kind===3?1.6:kind===2?3.4:3),[x,wz]=toWorld(p,s*off,z);
            if(P.shoreAt(x,wz)<-3)moor({x,z:wz,yaw:p.yaw+(r()<0.5?0:Math.PI),kind})}}
      else if(r()<0.35){const [x,z]=toWorld(p,(r()-0.5)*p.w*0.5,p.d/2+2);if(P.shoreAt(x,z)<-2)moor({x,z,yaw:p.yaw+Math.PI/2*(r()<0.5?1:-1),kind:3})}
    }
    // and one at the foot of the Sercies' stair
    for(const p of places('sercie')){const g=stairs(p.y).stage,o=Math.sign(g.x*Math.cos(g.yaw)-g.z*Math.sin(g.yaw))*(g.w/2+3),[x,z]=toWorld(p,g.x+Math.cos(g.yaw)*o,g.z-Math.sin(g.yaw)*o);moor({x,z,yaw:p.yaw+g.yaw,kind:3})}
    family(moored,360,function*(p,lod){return world(KINDS[p.kind](lod),p,0)},{d0:200,d1:1000,float:true,shadow:false});
  }
  const pos={x:0,z:0,dx:0,dz:0};
  const along=(b,s)=>{const at=b.at,p=b.route;s=((s%b.length)+b.length)%b.length;let lo=0,hi=at.length-1;while(hi-lo>1){const m=(lo+hi)>>1;at[m]<=s?lo=m:hi=m}
    const t=(s-at[lo])/(at[hi]-at[lo]||1);pos.x=lerp(p[lo*2],p[hi*2],t);pos.z=lerp(p[lo*2+1],p[hi*2+1],t);return pos};
  // two basodors are enough to put under whichever harnessed boats are closest
  const beasts=[];
  function beast(i){
    if(beasts[i])return beasts[i];const parts=lifeParts('basodor',{seed:i+1}),g=new THREE.Group();g.matrixAutoUpdate=false;
    const meshes=parts.map(q=>{const m=new THREE.Mesh(q.geometry,materials.solid);m.matrixAutoUpdate=false;g.add(m);return m});group.add(g);return beasts[i]={parts,g,meshes,mats:[]};
  }
  const bm=new THREE.Matrix4(),bq=new THREE.Quaternion(),bp=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),eu=new THREE.Euler();
  const sailing=[],HULL=[[12.5,22.5],[9,17],[8,3.6],[3.8,6.4],[9.5,14]];   // by kind: half its length, its masthead
  function sail(t,eye,tide,budget,view){
    const team=[];sailing.length=0;for(const f of fleet.values())f.main.count=0;
    for(const b of boats){
      let x=b.x,z=b.z,yaw=b.yaw;
      if(b.route){const s=b.s+b.speed*t;const a=along(b,s+9),ax=a.x,az=a.z,c=along(b,s-9),dx=ax-c.x,dz=az-c.z;const m=along(b,s);x=m.x;z=m.z;yaw=Math.atan2(-dx,-dz)}
      const d=Math.hypot(x-eye.x,z-eye.z),far=5200;if(d<260)sailing.push({x,z,r:HULL[b.kind][0],top:tide+HULL[b.kind][1]});
      const lod=d>far?-1:d<220*detail?0:d<900*detail?1:2;
      if(lod!==b.lod){
        // a level not built yet waits its turn: one a frame
        const key=`boat${b.kind}.${lod}.${b.harness?1:0}`;
        if(lod<0){b.m.visible=false;b.lod=lod}
        else if(shared.has(key)||budget.boats-->0){const g=boatGeo(b.kind,lod,b.harness);b.m.geometry=g;b.sm.geometry=g;b.lod=lod}
      }
      const shownFar=b.lod>0;b.m.visible=b.lod===0;b.sm.visible=b.m.visible&&d<120;
      if(b.lod<0)continue;
      const w=b.phase+t*0.9;eu.set(Math.sin(w*1.1)*0.014,yaw,Math.sin(w)*0.028,'YXZ');
      bm.compose(bp.set(x,tide+Math.sin(w*1.3)*0.08,z),bq.setFromEuler(eu),one);if(shownFar){
        // (the far ones share a mesh, so those out of the picture are left out one by one)
        if(view&&(x-eye.x)*view.x-eye.y*view.y+(z-eye.z)*view.z<view.edge*Math.hypot(d,eye.y)-40)continue;
        const key=b.kind+'.'+b.lod+'.'+(b.harness?1:0);let f=fleet.get(key);if(!f){f=mesh(boatGeo(b.kind,b.lod,b.harness),false,{count:boats.length,cull:false});f.main.count=0;fleet.set(key,f)}f.main.setMatrixAt(f.main.count++,bm);f.main.instanceMatrix.needsUpdate=true}else{b.m.matrix.copy(bm);b.m.matrixWorldNeedsUpdate=true}
      if(b.sm.visible){b.sm.matrix.copy(bm);b.sm.matrixWorldNeedsUpdate=true}
      if(b.harness&&b.route&&d<450)team.push([d,b,x,z,yaw]);
    }
    team.sort((a,b)=>a[0]-b[0]);
    for(let i=0;i<2;i++){
      const e=team[i];if(!e){if(beasts[i])beasts[i].g.visible=false;continue}
      const [,b,x,z,yaw]=e,c=beast(i),L=[25,18,16,7.4,19][b.kind],ahead=L/2+4;
      c.g.visible=true;c.g.matrix.compose(bp.set(x-Math.sin(yaw)*ahead,tide-1.45+Math.sin(t*1.7+i)*0.12,z-Math.cos(yaw)*ahead),bq.setFromAxisAngle(UP,yaw),one);c.g.matrixWorldNeedsUpdate=true;
      partMatrices(c.parts,poseParts(c.parts,t+i*3,{speed:b.speed}),c.mats);c.meshes.forEach((m,j)=>{m.matrix.copy(c.mats[j]);m.matrixWorldNeedsUpdate=true});
    }
  }
  const UP=new THREE.Vector3(0,1,0);

  /* ---------- building what is wanted ---------- */
  let job=null,ready=false;
  const dist=(it,e)=>Math.max(0,Math.hypot(it.x-e.x,it.z-e.z,Math.max(0,e.y-60))-it.r);
  // show the best that stands, and name the most pressing thing still to be built
  function plan(eye){
    let best=null,score=Infinity;
    for(const it of items){
      const d=dist(it,eye),d0=it.d0*detail,d1=it.d1*detail,cur=it.shown;
      // pieces of one building turn to the skyline together
      const want=d<d0*(cur===0?1.15:1)?0:(it.anchor?dist(it.anchor,eye):d)<d1*(cur>=0&&cur<=1?1.12:1)?1:2;
      let level=want;while(level<2&&!it.built[level])level++;
      // nothing coarser stands: a finer one will do
      if(level===2&&want===2)level=2;else if(level===2&&!it.far)level=it.built[0]?0:2;
      show(it,level);
      if(it.anchor&&level===1){const near=dist(it.anchor,eye)<330*detail;for(const o of it.built[1])if(o.aside)o.main.visible=near}
      for(let l=0;l<2;l++){
        const reach=l?d1:d0;
        if(!it.built[l]){
          if(d<reach*1.35&&want<=l){const s=d/reach+(l===want?0:1.5);if(s<score){score=s;best=[it,l]}}
          else if(l===1&&d<d1*1.35){const s=1+d/d1;if(s<score){score=s;best=[it,l]}}
        }else if(d>reach*2.2+150&&!(l===1&&it.keep1)&&it.shown!==l)discard(it,l);
      }
    }
    return best;
  }
  function work(eye,frame){
    const next=plan(eye);
    if(!job&&next)job={it:next[0],lod:next[1],gen:next[0].make(next[1])};
    while(job&&!frame.spent){
      const s0=clock(),r=job.gen.next();stats.worstStep=Math.max(stats.worstStep,clock()-s0);
      if(r.done){const {it,lod}=job;job=null;it.built[lod]=r.value;for(const o of r.value)vis(o,false);it.shown=-1;stats.built++;plan(eye);frame.spent=true;break}
      if(frame.left()<=0)break;
    }
  }

  function*prepare(){
    for(const it of items){stats.items++;if(!it.far)continue;const g=yield*it.geo(2);sky.add(it,g);yield}
    yield*sky.build();
    const s=streamGeometry();if(s)mesh(own(s),false);yield;
    yield*doors();yield;spray();seeds();yield;
    yield*groves.build();groves.done();
    // the great buildings' middle level is made before anyone asks
    for(const it of items)if(it.early){const objs=yield*it.make(1);for(const o of objs)vis(o,false);it.built[1]=objs;stats.built++;yield}
    for(let k=0;k<5;k++)for(const lod of [2,1]){boatGeo(k,lod,false);yield}
    ready=true;
  }
  let prep=null,time=0,lamped=false;
  const step=frame=>{prep??=prepare();while(!ready){const s0=clock(),r=prep.next();stats.worstStep=Math.max(stats.worstStep,clock()-s0);if(r.done||frame.left()<=0)break}return ready};
  const own_=frameBudget(Q.build,clock);
  const eyeAt=new THREE.Vector3(),last=new THREE.Vector3(1e9,0,0),vel=new THREE.Vector2();
  // frame: the city's shared budget for this frame (stream.js), or one of our own
  function update(dt,t,eye,W,frame,view){
    if(!frame){frame=own_;frame.begin()}
    time=t??time+dt;eyeAt.copy(eye);
    if(W&&!lamped&&W.lampsFrom){lamped=true;
      // the real lamps hang where the lantern glass is, not at its foot
      const L=[];for(let i=0;i<nL;i++){const o=i*4,yaw=lanterns[o+3];L.push([lanterns[o]-Math.sin(yaw)*A.LANTERN.arm,lanterns[o+1]+A.LANTERN.y,lanterns[o+2]-Math.cos(yaw)*A.LANTERN.arm])}
      W.lampsFrom(L.concat(courtLamps,P.yardLamps||[]))}
    const st=W?.state||W||{},night=W?.night??st.night??0,shade=st.shade??0,gush=st.gush??0,mist=st.mist??0,tide=W?.tide??st.tide??0;
    const k=1-Math.exp(-(dt||0)*1.5),ease=(u,v)=>{u.value+=(v-u.value)*(dt>0.5?1:k)};
    ease(materials.U.uShutter,shade);ease(uni.uGush,0.2+0.8*gush);ease(uni.uMist,mist);ease(uni.uShut,shade);
    uni.uTime.value=time;uni.uGlow.value=materials.U.uGlowK.value;uni.uTide.value=tide;
    uni.uAir.value.setRGB(0.75,0.8,0.86).multiplyScalar(1-0.98*smoothstep(0,0.85,night)).add(tmpColor.setRGB(0.02,0.018,0.035).multiplyScalar(night));
    for(const j of jets){const s=0.25+0.95*(uni.uGush.value-0.2)/0.8;if(Math.abs(j.scale.y-s)>0.005){j.scale.set(0.75+0.25*s,s,0.75+0.25*s);j.updateMatrix();j.matrixWorldNeedsUpdate=true}}
    if(Math.abs(dark-night)>0.0004||night!==dark&&(night===0||night===1)){dark=night;for(const o of chunks.values())if(o.night)cover(o)}
    for(const o of chunks.values()){const u=o.full.userData;if(u.plain&&o.full.boundingBox)o.main.geometry=o.full.boundingBox.distanceToPoint(eye)<NEAR_PROPS+(o.main.geometry===o.full?8:0)?o.full:u.plain}
    if(!step(frame))return;
    fill(eye);groves.update(eye);
    work(eye,frame);
    sky.flush();
    if(stream){vel.set(eye.x-last.x,eye.z-last.z);if(vel.length()>40||!dt)vel.set(0,0);else vel.divideScalar(dt);stream.update(eye.x,eye.z,vel.x,vel.y,frame)}
    last.copy(eye);
    // what floats rides the tide; moored boats also lift a little
    for(const it of items){if(!it.float||it.shown<0||it.shown>1)continue;const y=tide+(it.r<60?Math.sin(time*1.1+it.x)*0.04:0);for(const o of it.built[it.shown]||[])if(Math.abs(o.main.position.y-y)>0.003)setPos(o,0,y,0)}
    for(const e of extras)if(e.g)e.g.visible=e.s.visible=Math.hypot(e.x-eye.x,e.z-eye.z)<600;
    sail(time,eye,tide,{boats:1},view);
  }
  const tmpColor=new THREE.Color();
  // everything wanted from here, now: for tests and loading screens
  function flush(eye){
    prep??=prepare();while(!ready)if(prep.next().done)break;
    job=null;
    for(let n=0;n<600;n++){const next=plan(eye);if(!next)break;const [it,l]=next,objs=drain(it.make(l));for(const o of objs)vis(o,false);it.built[l]=objs;it.shown=-1;stats.built++}
    plan(eye);sky.flush();lastFill.set(1e9,1e9);fill(eye);groves.reset();groves.update(eye);stream?.flush(eye.x,eye.z);
    sail(time,eye,uni.uTide.value,{boats:1e9});
  }
  return {
    // the boats under way, as something a flier must not go through: where, how wide and how high
    afloat:()=>sailing,
    group,shadowGroup,items,boats,beasts,planting,stats,door,dial,prepare,update,flush,propsFor,hooks,
    get ready(){return ready},
    casters:groves.casters,
    addTo(scene,shadowScene){scene.add(group);shadowScene.add(shadowGroup)},
    dispose(){
      stream?.dispose();job=null;
      for(const it of items)for(let l=0;l<2;l++)discard(it,l);
      groves.dispose();
      for(const g of owned)g.dispose();owned.clear();shared.clear();
      for(const e of extras)e.mat?.dispose();
      for(const root of [group,shadowGroup])root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});   // where each copy stands has a buffer of its own
      group.removeFromParent();shadowGroup.removeFromParent();group.clear();shadowGroup.clear();
    },
  };
}
