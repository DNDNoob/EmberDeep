// Draws the farm islands (isles.js) from the water and from upon them. Beyond NEAR an island is a part of places.js's skyline (isleFar). Within it
// has one mesh of its own that rides the swell (ground, trees, rim, fields, all plain), and round the eye the plain things are taken out of that
// mesh and drawn in full: instanced in rings, a few hundred at a time, each island's own. All of an island is in its own frame under one matrix.
//   createIsles({P,materials,quality}) -> {group,shadowGroup,addTo(scene,shadowScene),update(dt,eye,frame),flush(eye),up(I),stats,dispose()}
import * as THREE from 'three';
import {merge} from './merge.js';
import {prepareIsle,ripe,ROW,ROWS,PLOT,RIM,WAY,PLANKLESS} from './isles.js';
import {pathGap} from './hamlet.js';
import * as K from '../assets/aritor-isles.js';
import {trestocur,oldTrestocur,fishingBoat} from '../assets/aritor-boats.js';
import {citySign} from '../assets/aritor-props.js';
import {TAU,lerp,smoothstep} from '../lib/math.js';
import {hash2} from '../lib/rng.js';

const NEAR=950,KEEP=1300,CLOSE=130,DROP=230,HC=16,FINE=120;
const drain=g=>{for(;;){const q=g.next();if(q.done)return q.value}};

/* ---------- the mat ---------- */
// lattice points i0..i1, j0..j1 of island L, every `by`th; whole: without the holes (from afar)
function*groundGeo(L,i0,j0,i1,j1,by,{whole=false,seed=0.4}={}){
  const S=L.step*by,W=(i1-i0)/by+1,H=(j1-j0)/by+1,n=W*H,h=new Float32Array(n),e=new Float32Array(n),N=L.cells;
  for(let b=0,k=0;b<H;b++){for(let a=0;a<W;a++,k++){const i=i0+a*by,j=j0+b*by,x=i*L.step,z=j*L.step;
      if(whole){e[k]=L.dist(x,z);h[k]=e[k]>-S*3?L.heightOf(x,z):0.4}
      else{const ti=Math.min(Math.floor(i/N),Math.floor((i1-1)/N)),tj=Math.min(Math.floor(j/N),Math.floor((j1-1)/N)),t=yield*L.tileSteps(ti,tj),q=(j-tj*N)*(N+1)+i-ti*N;h[k]=t.h[q];e[k]=t.e[q]}}
    if(b%8===7)yield}
  const id=new Int32Array(n).fill(-1),pos=[],nor=[],col=[],uv=[],idx=[],at=k=>{if(id[k]>=0)return id[k];
    const a=k%W,b=k/W|0,r=Math.min(W-1,a+1),l=Math.max(0,a-1),d=Math.min(H-1,b+1),u=Math.max(0,b-1);let x=(i0+a*by)*L.step,z=(j0+b*by)*L.step;
    // a point off the mat is drawn in to its edge
    if(e[k]<0){const gx=(e[b*W+r]-e[b*W+l])/((r-l)*S),gz=(e[d*W+a]-e[u*W+a])/((d-u)*S),q=gx*gx+gz*gz||1,m=Math.min(1,1.2*S/(Math.abs(e[k])/Math.sqrt(q)||1));x-=e[k]*gx/q*m;z-=e[k]*gz/q*m}
    const nx=-(h[b*W+r]-h[b*W+l])/((r-l)*S),nz=-(h[d*W+a]-h[u*W+a])/((d-u)*S),q=Math.hypot(nx,1,nz);
    pos.push(x,h[k],z);nor.push(nx/q,1/q,nz/q);uv.push(x,z);
    let yard=0;for(const o of L.landings)if(Math.abs(o.in[0]-x)<9)yard=Math.max(yard,smoothstep(8,3,Math.hypot(o.in[0]-x,o.in[1]-z)));for(const o of L.yards)if(Math.abs(o.x-x)<o.r+3)yard=Math.max(yard,smoothstep(o.r+2,o.r*0.6,Math.hypot(o.x-x,o.z-z)));
    col.push(L.plotAt(x,z)?1:0,Math.max(yard,smoothstep(3.4,0.7,L.toWay(x,z))),smoothstep(5,0,e[k]));return id[k]=pos.length/3-1};
  const open=(a,b)=>{if(a<0||b<0||a>=W-1||b>=H-1)return null;const k=b*W+a;return e[k]>0||e[k+1]>0||e[k+W]>0||e[k+W+1]>0};
  const wall=[];
  for(let b=0;b<H-1;b++){for(let a=0;a<W-1;a++){if(!open(a,b))continue;const k=b*W+a,p=at(k),q=at(k+1),r=at(k+W),s=at(k+W+1);idx.push(p,s,q,p,r,s);
      for(const [da,db,u,v] of [[0,-1,p,q],[1,0,q,s],[0,1,s,r],[-1,0,r,p]])if(open(a+da,b+db)===false)wall.push(u,v)}if(b%12===11)yield}
  if(!idx.length)return null;
  const top=pos.length/3,mt=[];for(let i=0;i<top;i++)mt.push(12,-3,seed,1);
  // banks down into the water, and round a tile that others lie against
  for(let i=0;i<wall.length;i+=2){const a=wall[i]*3,b=wall[i+1]*3,x0=pos[a],y0=pos[a+1],z0=pos[a+2],x1=pos[b],y1=pos[b+1],z1=pos[b+2],dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz);if(l<1e-4)continue;const nx=dz/l,nz=-dx/l,v=pos.length/3;
    pos.push(x0,y0,z0,x1,y1,z1,x1+nx*0.25+dx/l*0.35,-0.8,z1+nz*0.25+dz/l*0.35,x0+nx*0.25-dx/l*0.35,-0.8,z0+nz*0.25-dz/l*0.35);for(let q=0;q<4;q++){nor.push(nx,0.2,nz);col.push(0.105,0.066,0.036);mt.push(12,-2,seed,0.8)}uv.push(0,0.8,l,0.8,l,-0.8,0,-0.8);idx.push(v,v+1,v+2,v,v+2,v+3)}
  const g=new THREE.BufferGeometry(),F=(a,s)=>new THREE.BufferAttribute(new Float32Array(a),s);g.setAttribute('position',F(pos,3));g.setAttribute('normal',F(nor,3));g.setAttribute('uv',F(uv,2));g.setAttribute('color',F(col,3));g.setAttribute('mt',F(mt,4));g.setAttribute('fc',new THREE.BufferAttribute(new Float32Array(pos.length/3*4),4));
  g.setIndex(idx);g.computeBoundingSphere();return g;
}

// the hamlet's trodden paths and dug gardens: ribbons of the same ground laid a finger over it, fading into the grass at their sides
function pathGeo(L){
  const H=L.home,pos=[],nor=[],col=[],uv=[],idx=[],mt=[],g=(x,z)=>L.ground(x,z).h,put=(x,z,field,trod,up=0.035)=>{const a=(g(x+0.4,z)-g(x-0.4,z))/0.8,b=(g(x,z+0.4)-g(x,z-0.4))/0.8,q=Math.hypot(a,1,b);pos.push(x,g(x,z)+up,z);nor.push(-a/q,1/q,-b/q);uv.push(x,z);col.push(field,trod,0);mt.push(12,-3,0.4,1);return pos.length/3-1};
  const ACROSS=[[-1.55,0],[-0.95,0.75],[0,1],[0.95,0.75],[1.55,0]];
  for(const p of H.paths){let last=null;for(const [i,c] of p.pts.entries()){const a=p.pts[Math.max(0,i-1)],b=p.pts[Math.min(p.pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,end=i===0||i===p.pts.length-1,row=ACROSS.map(([u,k])=>{const w=u*p.w*(1+0.22*Math.sin(i*1.7+u*3+p.pts[0][0]));return put(c[0]+nx*w,c[1]+nz*w,0,end?k*0.6:k)});
      if(last)for(let j=0;j<4;j++){const [m,n,o,q]=[last[j],last[j+1],row[j],row[j+1]];idx.push(m,n,o,n,q,o)}last=row}}
  for(const o of H.gardens){const c=Math.cos(o.yaw),s=Math.sin(o.yaw),rows=[];for(let i=0;i<=4;i++){rows.push([]);for(let j=0;j<=4;j++){const u=(j/2-1)*2.1,v=(i/2-1)*1.8,rim=i%4===0||j%4===0;rows[i].push(put(o.x+u*c+v*s,o.z-u*s+v*c,0,rim?0:0.55,0.03))}}for(let i=0;i<4;i++)for(let j=0;j<4;j++)idx.push(rows[i][j],rows[i+1][j],rows[i][j+1],rows[i][j+1],rows[i+1][j],rows[i+1][j+1])}
  // every triangle looks up
  for(let i=0;i<idx.length;i+=3){const [a,b,c]=[idx[i]*3,idx[i+1]*3,idx[i+2]*3];if((pos[b+2]-pos[a+2])*(pos[c]-pos[a])-(pos[b]-pos[a])*(pos[c+2]-pos[a+2])<0){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t}}
  const q=new THREE.BufferGeometry(),F=(a,n)=>new THREE.BufferAttribute(new Float32Array(a),n);q.setAttribute('position',F(pos,3));q.setAttribute('normal',F(nor,3));q.setAttribute('uv',F(uv,2));q.setAttribute('color',F(col,3));q.setAttribute('mt',F(mt,4));q.setAttribute('fc',new THREE.BufferAttribute(new Float32Array(pos.length/3*4),4));q.setIndex(idx);return q;
}

/* ---------- plain shapes, shared by every island ---------- */
const shapes=new Map(),shape=(key,make)=>{let g=shapes.get(key);if(!g)shapes.set(key,g=make());return g};
const tree=(v,lod)=>shape(`tree${v}.${lod}`,()=>trestocur({seed:v+1,lod}));
const freeShapes=()=>{for(const g of shapes.values())g.dispose();shapes.clear()};
// where the pieces of rim stand
const rims=L=>{if(L.rims)return L.rims;const out=[];let a=0,i=0;while(a<TAU-1e-3){const e=L.edge(a),q=Math.min(a+3.5/e,TAU),b=(a+q)/2,m=L.edge(b),p=[Math.cos(a)*e,Math.sin(a)*e],n=[Math.cos(q)*L.edge(q%TAU),Math.sin(q)*L.edge(q%TAU)],yaw=Math.atan2(-(n[1]-p[1]),n[0]-p[0])+Math.PI;
    const near=L.landings.some(o=>{const d=Math.hypot(o.x-Math.cos(b)*m,o.z-Math.sin(b)*m);return d<(o.ferry?3.4:2.9)})||L.gap&&Math.hypot(L.gap.x-Math.cos(b)*m,L.gap.z-Math.sin(b)*m)<3;if(!near)out.push({x:Math.cos(b)*(m-0.7),z:Math.sin(b)*(m-0.7),y:hash2(i,3)*0.2-0.1,yaw,v:i%3,s:0.88+hash2(i,7)*0.35});a=q;i++}return L.rims=out};
// kind: [make(variant,lod), variants, reach, casts and stands in the plain mesh, (reach of the full one, plainer beyond)]
const THING={hut:[(v,l)=>K.islandHut({seed:v,lod:l}),3,75,1],longhut:[(v,l)=>K.islandHut({seed:v+5,lod:l,long:true}),2,85,1],
  // the families' (isle-homes.js): huts to walk into, what stands in them, and the blankets over the sleepers
  home:[(v,l)=>K.islandHut({seed:v,lod:l,open:true}),2,75,1],longhome:[(v,l)=>K.islandHut({seed:v+5,lod:l,long:true,open:true}),1,85,1],inside:[v=>K.islandHutInside({seed:v,baby:!!v}),2,19,0],longinside:[v=>K.islandHutInside({seed:v,baby:!!v,long:true}),2,20,0],
  cover:[v=>K.islandBlanket({seed:v}),2,13,0],doorlog:[()=>K.islandDoorlog(),1,34,0],shed:[(v,l)=>K.islandShed({seed:v,lod:l}),2,50,1],rack:[(v,l)=>K.islandRack({seed:v,lod:l}),2,60,1],
  baskets:[(v,l)=>K.islandBaskets({seed:v,lod:l}),2,28,1],crates:[(v,l)=>K.islandCrates({seed:v,lod:l}),1,35,1],fishbasket:[(v,l)=>K.jecoothBasket({seed:v,lod:l}),1,28,1],stool:[v=>K.islandStool({seed:v}),1,40,0],fire:[v=>K.islandFire({seed:v}),1,70,0],
  // the hamlet's own (hamlet.js)
  oldtree:[(v,l)=>oldTrestocur({seed:v+3,lod:l}),1,95,1],garden:[(v,l)=>K.islandGarden({seed:v,lod:l}),2,46,0,15],wash:[v=>K.islandWash({seed:v}),1,55,1],nets:[v=>K.islandNets({seed:v}),1,34,0],skiff:[(v,l)=>K.islandSkiff({seed:v,lod:l}),1,60,1],wood:[v=>K.islandWood({seed:v}),1,24,0],
  jars:[v=>K.islandJars({seed:v}),1,30,0],oven:[v=>K.islandOven({seed:v}),1,48,0],bench:[v=>K.islandBench({seed:v}),1,40,0],root:[v=>K.islandRoot({seed:v}),1,48,1],lamp:[v=>K.islandLamp({seed:v}),1,60,0]};
const PLAINLY=new Set(['hut','longhut','home','longhome','shed','oldtree','skiff']);   // also in the great island's plain mesh

// one island as the skyline keeps it (places.js), in the island's own frame
export function*isleFar(L,lod=2){
  const parts=[],R=L.R,own=[],add=(g,...at)=>parts.push([g,...at]);
  const by=Math.max(1,Math.round(R/(lod>1?9:14)/L.step)),n=Math.ceil(R*1.03/(L.step*by))*by,g=yield*groundGeo(L,-n,-n,n,n,by,{whole:true});if(g){own.push(g);add(g,0,0,0,0)}
  for(const [i,t] of L.trees.entries())if(!L.great||i%2===0){add(tree(i%3,2),t.x,t.y,t.z,t.yaw,t.s*(L.great?1.25:1))}
  for(const d of L.domes){const q=yield*K.islandDomeSteps(d,{lod:2});own.push(q);add(q,d.x,d.y,d.z,0)}
  for(const q of L.plots)add(shape('far.plot'+ripe(q.h)+!!L.great,()=>K.ordusPlot({lod:L.great?2:1,ripe:ripe(q.h)})),q.x,L.heightOf(q.x,q.z)-0.1,q.z,q.along?Math.PI/2:0);
  for(const h of L.huts)add(shape('far.hut',()=>K.islandHut({lod:1})),h.x,h.y,h.z,h.yaw,h.w>5?1.4:1);
  yield;const out=yield*merge(parts);for(const q of own)if(q!==out)q.dispose();return out;
}

export function createIsles({P,materials,quality='high'}){
  const q={low:0.62,medium:1,high:1.25}[quality]??1,group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='isles';
  const pair=materials.instanced(2),state=new Map(),stats={isles:0,near:0,worstStep:0,tris:0},still=o=>{o.matrixAutoUpdate=false;return o};
  let job=null,busy=false,time=0,was=false;   // busy: something else was done this frame

  /* ---------- rings of one kind of thing ---------- */
  // rings: [[reach, make(v), shadow?], ...] near to far; items {x,z,yaw,s,v} (y found when first wanted: at(item)); reach of the last ends it
  function layer(A,items,rings,{variants=1,cap=400,at=null,every=null,source=null,margin=0}={}){
    const cells=new Map();for(const o of items){const k=Math.floor(o.x/HC)*8192+Math.floor(o.z/HC);(cells.get(k)||cells.set(k,[]).get(k)).push(o)}
    const reach=rings.at(-1)[0],sets=rings.map(([,make,shadow],l)=>Array.from({length:variants},(_,v)=>({l,v,make,shadow,m:null,n:0})));
    const open=(o)=>{const g=o.make(o.v),ig=new THREE.InstancedBufferGeometry();for(const k in g.attributes)ig.setAttribute(k,g.attributes[k]);ig.setIndex(g.index);o.ig=ig;o.cap=cap;
      o.A=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);o.B=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);o.A.setUsage(THREE.DynamicDrawUsage);o.B.setUsage(THREE.DynamicDrawUsage);ig.setAttribute('iA',o.A);ig.setAttribute('iB',o.B);ig.instanceCount=0;
      o.m=still(new THREE.Mesh(ig,pair.mat));o.m.frustumCulled=false;A.node.add(o.m);if(o.shadow){o.s=still(new THREE.Mesh(ig,pair.shadow));o.s.frustumCulled=false;o.s.layers.set(3);A.shade.add(o.s)}};
    return {
      // (made one shape at a time, so the first look at an island is no stall)
      *open(){for(const s of sets)for(const o of s){open(o);yield}},
      fill(x,z){for(const s of sets)for(const o of s)o.n=0;
        for(let i=Math.floor((x-reach-margin)/HC);i<=(x+reach+margin)/HC;i++)for(let j=Math.floor((z-reach-margin)/HC);j<=(z+reach+margin)/HC;j++)for(const t of (source?source(i,j):cells.get(i*8192+j))||[]){
          const d=Math.hypot(t.x-x,t.z-z);if(d>reach||every&&!every(t,x,z))continue;let l=0;while(d>rings[l][0])l++;const o=sets[l][(t.v||0)%variants];if(o.n>=cap)continue;
          if(t.y===undefined)t.y=at(t);const k=o.n++*4,a=o.A.array,b=o.B.array;a[k]=t.x;a[k+1]=t.y;a[k+2]=t.z;a[k+3]=t.s||1;b[k]=t.yaw||0;b[k+1]=(t.x*0.37+t.z*0.61)%1}
        for(const s of sets)for(const o of s){o.ig.instanceCount=o.n;o.m.visible=o.n>0;if(o.s)o.s.visible=o.n>0;if(o.n)for(const a of [o.A,o.B]){a.clearUpdateRanges();a.addUpdateRange(0,o.n*4);a.needsUpdate=true}}},
      dispose(){for(const s of sets)for(const o of s){o.ig?.dispose();o.m?.removeFromParent();o.s?.removeFromParent()}},
    };
  }

  /* ---------- one island ---------- */
  const open=I=>{const A={I,L:null,node:still(new THREE.Group()),shade:still(new THREE.Group()),mid:null,layers:null,tiles:new Map(),domes:new Map(),ex:1e9,ez:1e9,tx:1e9,tz:1e9,due:[]};group.add(A.node);shadowGroup.add(A.shade);state.set(I,A);return A};
  const close=A=>{A.gone=true;shut(A);A.mid?.geometry.dispose();A.node.removeFromParent();A.shade.removeFromParent();state.delete(A.I)};
  const shut=A=>{for(const l of A.layers||[])l.dispose();A.hens?.dispose();A.layers=A.hens=null;for(const t of [...A.tiles.values(),...A.domes.values()]){for(const m of t){m.geometry.dispose();m.removeFromParent()}}A.tiles.clear();A.domes.clear();A.due=[];A.ex=1e9;if(A.mid)thin(A,1e9,1e9)};
  // the plain mesh: every part a range of its index, so that what stands in full nearer by can be left out
  function*mid(A){
    const L=A.L=yield*prepareIsle(A.I),R=L.R,parts=[],spans=[],own=[],add=(kind,g,o,...at)=>{parts.push([g,...at]);spans.push([kind,o.x,o.z,g.index.count,o])};
    if(L.great){const by=4,H=L.half;for(let j=-H;j<H;j++)for(let i=-H;i<H;i++){const N=L.cells,g=yield*groundGeo(L,i*N,j*N,(i+1)*N,(j+1)*N,by,{whole:true});if(g){own.push(g);add('tile',g,{x:(i+0.5)*L.size,z:(j+0.5)*L.size,key:i+','+j},0,0,0,0)}}}
    else{const n=Math.ceil(R*1.03/L.step),g=yield*groundGeo(L,-n,-n,n,n,1);own.push(g);add('ground',g,{x:0,z:0},0,0,0,0)}
    if(L.home){const g=pathGeo(L);own.push(g);add('paths',g,L.home,0,0,0,0)}
    for(const [i,t] of L.trees.entries())add('tree',tree(i%3,2),t,t.x,t.y,t.z,t.yaw,t.s);yield;
    const rim=rims(L);yield;for(const [i,o] of rim.entries()){if(L.great?i%2:i%3===2)continue;add('rim',shape('rim1.'+o.v,()=>K.islandRim({seed:o.v,lod:1})),o,o.x,o.y,o.z,o.yaw,o.s*(L.great?1.7:1.25));if(i%40===39)yield}
    for(const d of L.domes){const g=yield*K.islandDomeSteps(d,{lod:1});own.push(g);add('dome',g,d,d.x,d.y,d.z,0);if(L.great){const f=yield*K.islandDomeSteps(d,{lod:2});own.push(f);add('fardome',f,d,d.x,d.y,d.z,0)}}
    for(const p of L.plots){const r=ripe(p.h);p.y??=L.heightOf(p.x,p.z)-0.08;add('plot',shape('plot1.'+r,()=>K.ordusPlot({lod:1,ripe:r})),p,p.x,p.y,p.z,p.along?Math.PI/2:0);if(parts.length%200===0)yield}
    yield;
    for(const t of L.things){const k=THING[t.kind];if(k&&k[3]&&(!L.great||PLAINLY.has(t.kind)))add(t.kind,shape(t.kind+'1.0',()=>k[0](0,1)),t,t.x,t.y,t.z,t.yaw)}
    for(const o of L.landings)add('stage',shape(o.ferry?'stage1':'jetty1',()=>o.ferry?K.ferryStage({lod:1}):K.islandJetty({lod:1})),o,o.x,0,o.z,o.yaw);
    for(const b of L.boats){const s=shape('work'+b.kind,()=>fishingBoat({seed:b.kind+2,lod:1}));add('boat',s,{x:b.p[0],z:b.p[1]},b.p[0],0,b.p[1],b.yaw)}
    const g=yield*merge(parts);for(const o of own)if(o!==g)o.dispose();if(A.gone){g.dispose();return}
    let from=0;A.full=g.index.array.slice();A.spans=spans.map(([kind,x,z,n,o])=>{const s={kind,x,z,from,n,o};from+=n;return s});yield;
    A.mid=still(new THREE.Mesh(g,materials.solid));A.node.add(A.mid);
  }
  // rings, in meters: trees plain beyond the second, and so on. What a ring draws, the plain mesh leaves out
  // (a little less, so that nothing is missing between two looks)
  const OUT={tree:120*q-9,rim:70*q-9,plot:150*q-9,hut:66,longhut:76,home:66,longhome:76,shed:41,rack:51,stage:81,oldtree:86,skiff:51};
  const FAR=170,far=(s,x,z,q=FAR)=>Math.hypot(s.x-x,s.z-z)>q&&x<1e8;
  function thin(A,x,z){const I=A.mid.geometry.index.array,F=A.full;let n=0,odd=0;
    for(const s of A.spans){const out=s.kind==='tile'?A.tiles.has(s.o.key):s.kind==='dome'?A.domes.has(s.o)||A.L.great&&far(s,x,z):s.kind==='fardome'?!far(s,x,z):A.layers&&OUT[s.kind]&&Math.hypot(s.x-x,s.z-z)<=OUT[s.kind];if(out)continue;
      // across the great island: a field is its ridges, the rim every other piece
      let e=s.from+s.n;if(A.L.great&&far(s,x,z)){if(s.kind==='plot')e=s.from+K.RIDGES*(far(s,x,z,560)?0.5:1);else if((s.kind==='rim'||s.kind==='tree'&&far(s,x,z,560))&&(odd^=1))continue}
      for(let i=s.from;i<e;i++)I[n++]=F[i]}
    A.mid.geometry.setDrawRange(0,n);A.mid.geometry.index.needsUpdate=true}
  function*near(A){
    const L=A.L,g=(x,z)=>L.ground(x,z).h,out=[];
    const put=function*(...a){const l=layer(A,...a);out.push(l);yield*l.open()};
    yield*put(L.trees.map((t,i)=>({...t,v:i%3})),[[17*q,v=>tree(v,0),true],[120*q,v=>tree(v,1),false]],{variants:3,cap:420});
    yield*put(rims(L),[[20*q,v=>shape('rim0.'+v,()=>K.islandRim({seed:v}))],[70*q,v=>shape('rim1.'+v,()=>K.islandRim({seed:v,lod:1}))]],{variants:3,cap:90});
    // near squares plant by plant, farther ones whole
    // (their plants are worked out a square at a time, as one comes near)
    const close=o=>Math.hypot(o.x-A.ex,o.z-A.ez)<32*q,sown=new Map(),beds=new Map();
    const sow=p=>{const plants=[],r=ripe(p.h);for(let i=0;i<ROWS;i++)for(let c=0;c<4;c++){const row=(i+0.5-ROWS/2)*ROW,run=(c-1.5)*4,o={x:p.x+(p.along?row:run),z:p.z+(p.along?run:row),yaw:p.along?Math.PI/2:0,v:r*2+((i*5+c*3)&1),s:0.92+hash2(i+p.x,c+p.z)*0.2,p};if(hash2(c+p.z,i+p.x)>0.93)continue;plants.push(o)}return plants};
    for(const p of L.plots){const k=Math.floor(p.x/HC)*8192+Math.floor(p.z/HC);(beds.get(k)||beds.set(k,[]).get(k)).push(p)}yield;
    const row=(i,j)=>{const k=i*8192+j;let o=sown.get(k);if(o)return o;o=(beds.get(k)||[]).flatMap(sow);if(sown.size>90)sown.delete(sown.keys().next().value);sown.set(k,o);return o};
    if(L.plots.length){yield*put([],[0,1,2].map(l=>[[4.6,11.5,64*q][l],v=>shape(`ordus${l}.${v}`,()=>K.ordusRow({seed:v,ripe:v>>1,lod:l}))]),{variants:8,cap:420,at:o=>g(o.x,o.z)-0.04,every:o=>close(o.p),source:row,margin:PLOT});
      yield*put(L.plots.map(p=>({x:p.x,z:p.z,y:p.y,yaw:p.along?Math.PI/2:0,v:ripe(p.h),p})),[[150*q,v=>shape('plot0.'+v,()=>K.ordusPlot({ripe:v}))]],{variants:4,cap:220,every:o=>!close(o)})}
    // the planks of the ways
    const boards=[];for(const w of L.ways){let left=0;for(let i=1;i<w.length;i++){const a=w[i-1],b=w[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);let t=left;for(;t<l;t+=0.37)boards.push({x:lerp(a[0],b[0],t/l),z:lerp(a[1],b[1],t/l),yaw:yaw+(hash2(boards.length,3)-0.5)*0.09,v:boards.length%3,s:0.97+hash2(boards.length,5)*0.07});left=t-l}}
    yield*put(boards.filter(o=>L.deckAt(o.x,o.z)===null&&!(L.home&&Math.hypot(o.x-L.home.x,o.z-L.home.z)<PLANKLESS)),[[55*q,v=>shape('plank'+v,()=>K.islandPlank({seed:v+1}))]],{variants:3,cap:330,at:o=>g(o.x,o.z)+0.105});
    // ferns, loops of root and reeds, wherever nothing else is (found as one walks)
    out.push(yield*growth(A));
    for(const kind of new Set(L.things.map(t=>t.kind))){const k=THING[kind];if(!k)continue;const list=L.things.filter(t=>t.kind===kind).map((t,i)=>({...t,v:t.v??i%k[1]}));yield*put(list,[...(k[4]?[[k[4],v=>shape(kind+'0.'+v,()=>k[0](v,0)),k[3]>0]]:[]),[k[2],v=>shape(kind+(k[4]?'2.':'0.')+v,()=>k[0](v,k[4]?1:0)),k[3]>0]],{variants:k[1],cap:24,every:kind==='cover'?()=>api.night:null})}
    if(L.fowl.length){const l=layer(A,L.fowl,[[32*q,v=>shape('fowl'+v,()=>K.yardFowl({cock:v>1,peck:!!(v&1)})),true]],{variants:4,cap:16,every:()=>!api.night});yield*l.open();A.hens=l}
    yield*put(L.landings.filter(o=>o.ferry).map(o=>({...o,y:0,s:1})),[[90,()=>shape('stage0',()=>K.ferryStage({})),true]],{cap:2});
    yield*put(L.landings.filter(o=>!o.ferry).map(o=>({...o,y:0,s:1})),[[90,()=>shape('jetty0',()=>K.islandJetty({})),true]],{cap:8});
    for(const t of L.things)if(t.kind==='sign')yield*put([{...t,v:0,s:1.1}],[[120,()=>shape('sign.'+t.key,()=>citySign({key:t.key,form:'painted'})),true]],{cap:1});
    A.layers=out;
  }
  // the shapes every island shares, made behind the loading screen
  function*warm(){
    for(let v=0;v<3;v++)for(let l=0;l<3;l++){tree(v,l);yield}
    for(let v=0;v<3;v++){shape('rim0.'+v,()=>K.islandRim({seed:v}));shape('rim1.'+v,()=>K.islandRim({seed:v,lod:1}));shape('grow'+v,()=>K.islandGrowth({seed:v}));shape('plank'+v,()=>K.islandPlank({seed:v+1}));yield}
    for(let v=0;v<8;v++){for(let l=0;l<3;l++){shape(`ordus${l}.${v}`,()=>K.ordusRow({seed:v,ripe:v>>1,lod:l}));yield}}
    for(let v=0;v<4;v++){shape('plot0.'+v,()=>K.ordusPlot({ripe:v}));shape('plot1.'+v,()=>K.ordusPlot({lod:1,ripe:v}));yield}
    for(const kind in THING){const k=THING[kind];for(let v=0;v<k[1];v++){shape(kind+'0.'+v,()=>k[0](v,0));if(k[4])shape(kind+'2.'+v,()=>k[0](v,1));yield}if(k[3])shape(kind+'1.0',()=>k[0](0,1))}
    for(let v=0;v<4;v++){shape('fowl'+v,()=>K.yardFowl({cock:v>1,peck:!!(v&1)}));yield}
    shape('stage0',()=>K.ferryStage({}));yield;shape('jetty0',()=>K.islandJetty({}));yield;
  }
  function*growth(A){const L=A.L,made=new Map(),n=10;
    // (its list is worked out a square of 16 m at a time)
    const source=(i,j)=>{const k=i*8192+j;let o=made.get(k);if(o)return o;o=[];for(let a=0;a<n;a++)for(let b=0;b<n;b++){const u=i*n+a,v=j*n+b,x=(u+hash2(u,v,1))*HC/n,z=(v+hash2(u,v,2))*HC/n;
        if(L.dist(x,z)<RIM*0.7||L.plotAt(x,z)||L.toWay(x,z)<WAY+0.35||L.yards.some(y=>Math.hypot(y.x-x,y.z-z)<y.r*0.95)||L.clear&&Math.hypot(L.clear.x-x,L.clear.z-z)<L.clear.r||L.landings.some(y=>Math.hypot(y.in[0]-x,y.in[1]-z)<4.5)||L.homes.some(y=>Math.hypot(y.x-x,y.z-z)<y.w*0.66))continue;const e=L.ground(x,z);if(e.e<0.7)continue;const home=L.home&&Math.hypot(x-L.home.x,z-L.home.z)<46;if(home&&(pathGap(L.home,x,z)<0.25||L.home.pads.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+0.3)))continue;
        const w=hash2(u,v,3);o.push({x,z,y:e.h-0.02,yaw:w*40,v:w<0.42?0:w<0.62?1:2,s:(home?0.5:0.75)+hash2(u,v,4)*(home?0.4:0.75)})}if(made.size>60)made.delete(made.keys().next().value);made.set(k,o);return o};
    const l=layer(A,[],[[21*q,v=>shape('grow'+v,()=>K.islandGrowth({seed:v}))]],{variants:3,cap:480,source});yield*l.open();return l;
  }

  /* ---------- each frame ---------- */
  const gap=(I,e)=>Math.max(0,Math.hypot(I.x-e.x,I.z-e.z)-I.r);
  function want(eye){   // the next thing to make
    let best=null,score=1e9;const say=(s,gen,done)=>{if(s<score){score=s;best={gen,done}}};
    for(const I of P.isles){const d=gap(I,eye),A=state.get(I);
      if(!A){if(d<NEAR)say(d,()=>mid(open(I)));continue}
      if(!A.mid)continue;
      if(!A.layers){if(d<CLOSE)say(d*0.5-60,()=>near(A),()=>{A.ex=1e9;A.tx=1e9});continue}
      const L=A.L,x=eye.x-I.x,z=eye.z-I.z;
      if(L.great){const N=L.cells,S=L.size;for(let j=Math.floor((z-FINE)/S);j<=(z+FINE)/S;j++)for(let i=Math.floor((x-FINE)/S);i<=(x+FINE)/S;i++){const key=i+','+j;if(A.tiles.has(key)||!A.spans.some(s=>s.kind==='tile'&&s.o.key===key))continue;const e=Math.hypot(Math.max(i*S-x,0,x-(i+1)*S),Math.max(j*S-z,0,z-(j+1)*S));
          if(e<FINE)say(e-200,function*(){const g=yield*groundGeo(L,i*N,j*N,(i+1)*N,(j+1)*N,1);if(A.gone)return;const m=still(new THREE.Mesh(g||new THREE.BufferGeometry(),materials.solid));A.node.add(m);A.tiles.set(key,[m]);A.tx=1e9})}}
      for(const d_ of L.domes){const e=Math.max(0,Math.hypot(d_.x-x,d_.z-z)-d_.r);if(e<30*q&&!A.domes.has(d_))say(e-80,function*(){const g=yield*K.islandDomeSteps(d_,{lod:0});if(A.gone)return;const m=still(new THREE.Mesh(g,materials.solid)),s=still(new THREE.Mesh(g,materials.shadow));for(const o of [m,s]){o.position.set(d_.x,d_.y,d_.z);o.updateMatrix()}s.layers.set(3);A.node.add(m);A.shade.add(s);A.domes.set(d_,[m,s]);A.tx=1e9})}
    }
    return best;
  }
  function refresh(A,eye,frame){const x=eye.x-A.I.x,z=eye.z-A.I.z,L=A.L;
    if(A.layers&&!A.due.length&&Math.hypot(x-A.ex,z-A.ez)>2.6){A.ex=x;A.ez=z;A.due=A.layers.slice()}
    // one kind a frame when time is short
    while(A.due.length){busy=true;A.due.shift().fill(A.ex,A.ez);if(frame&&frame.left()<=0)break}
    if(Math.hypot(x-A.tx,z-A.tz)>7&&!A.due.length){busy=true;A.tx=x;A.tz=z;
      for(const [k,t] of A.tiles){const [i,j]=k.split(',').map(Number),S=L.size,e=Math.hypot(Math.max(i*S-x,0,x-(i+1)*S),Math.max(j*S-z,0,z-(j+1)*S));if(e>FINE+60){t[0].geometry.dispose();t[0].removeFromParent();A.tiles.delete(k)}}
      for(const [d,t] of A.domes)if(Math.hypot(d.x-x,d.z-z)-d.r>100*q){for(const m of t){m.geometry.dispose();m.removeFromParent()}A.domes.delete(d)}
      thin(A,A.ex===1e9?1e9:A.ex,A.ez===1e9?1e9:A.ez)}
  }
  // hens: a few quick steps, then they stand and peck (all of it from the clock); after dark they roost
  function scratch(A,eye){const L=A.L;for(const h of L.fowl){h.hx??=h.x;h.hz??=h.z;const T=2.6+h.seed*2.2,u=time/T+h.seed*31,n=Math.floor(u),f=u-n,go=smoothstep(0,0.2,f),a=[hash2(n-1,h.seed*999),hash2(n-1,h.seed*777),hash2(n,h.seed*999),hash2(n,h.seed*777)],[x0,z0,x1,z1]=[a[0],a[1],a[2],a[3]].map(v=>(v-0.5)*1.5);
      h.x=h.hx+lerp(x0,x1,go);h.z=h.hz+lerp(z0,z1,go);h.yaw=Math.atan2(x0-x1,z0-z1);h.y=L.ground(h.x,h.z).h;h.s=h.cock?1.15:1;h.v=(h.cock?2:0)+(f>0.3&&(f*T*2.4+h.seed)%1<0.55?1:0)}
    A.hens.fill(eye.x-A.I.x,eye.z-A.I.z)}
  const ride=A=>{const I=A.I,y=P.float.lift(I),[sx,sz]=P.float.tilt(I);for(const g of [A.node,A.shade]){const e=g.matrix.elements;e[1]=sx;e[9]=sz;e[12]=I.x;e[13]=y;e[14]=I.z;g.matrixWorldNeedsUpdate=true}};
  const api={
    group,shadowGroup,stats,warm,night:false,   // night: the blankets are drawn up
    addTo(scene,shadowScene){scene.add(group);shadowScene.add(shadowGroup)},
    up:I=>!!state.get(I)?.mid,
    update(dt,eye,frame){busy=false;time+=dt;if(was!==api.night){was=api.night;for(const A of state.values())A.ex=1e9}
      for(const A of [...state.values()]){const d=gap(A.I,eye);if(d>KEEP&&A.mid){close(A);continue}if(A.layers&&d>DROP)shut(A);if(!A.mid)continue;ride(A);refresh(A,eye,frame);if(A.hens)scratch(A,eye)}
      stats.isles=state.size;stats.near=[...state.values()].filter(A=>A.layers).length;
      if(!job){const w=want(eye);if(w)job={...w,it:w.gen()}}
      while(job&&!frame?.spent&&!(busy&&frame&&frame.left()<=0)){const s=performance.now(),r=job.it.next();stats.worstStep=Math.max(stats.worstStep,performance.now()-s);if(r.done){job.done?.();job=null;if(frame)frame.spent=true;break}if(!frame||frame.left()<=0)break}
    },
    flush(eye){if(job){drain(job.it);job.done?.();job=null}for(let n=0;n<400;n++){const w=want(eye);if(!w)break;drain(w.gen());w.done?.()}for(const A of state.values()){ride(A);A.ex=A.tx=1e9;refresh(A,eye,null);A.tx=1e9;refresh(A,eye,null)}},
    dispose(){job=null;for(const A of [...state.values()])close(A);freeShapes();group.removeFromParent();shadowGroup.removeFromParent()},
  };
  return api;
}
