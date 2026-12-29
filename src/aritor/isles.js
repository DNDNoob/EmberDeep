// The trestocur farm islands as something one walks on: every island's outline, ground, water holes, root hills, woven branches, fields, ways,
// landings, huts and trees, worked out from its seed the first time anyone asks. Pure. src/assets/aritor-isles.js and isle-view.js draw these
// same numbers and afloat.js walks them, so what is walked on is what is drawn.
//   isleOf(I) -> layout in the island's own frame (x east, z south, y over the lake; an island never turns):
//     edge(a)  how far out the mat reaches      tile(i,j) -> the ground lattice of one square: heights and how far inside the mat each point is
//     ground(x,z) -> {h,e}  as drawn            floor(x,z) -> what one stands on, decks and planks too, or null over water
//     plots {x,z,along,h} (plotAt)    domes, hills, holes, landings, ways, huts, trees, solids, spots, lamps, things
//   prepareIsle(I)  the same layout, a little at a time (a generator)
//   layoutIsles(P)  the islands' people and lamps, handed to the plan's lists once (city.js)
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {mulberry32,valueNoise2,hash2} from '../lib/rng.js';
import {WORLD,chunkAt} from './config.js';
import {planHamlet,furnishHamlet,pathGap} from './hamlet.js';
import {farmLayout} from './quest-ground.js';
import {settleFamilies} from './isle-homes.js';

export const DECK=0.8,RIM=3.0,PLOT=17,ROW=2.3,ROWS=7,WAY=0.95;   // a landing's height; the band of woven branches; fields: a plot's side and the row spacing; half a plank way
export const STAGE={w:15,d:5,out:7};                        // the ferry's landing stage: along the edge, across, and how far off the edge its middle line ends
export const PLANKLESS=17;                                  // within so far of a hamlet's middle its ways are trodden earth
const CELL=16;
const seg=(px,pz,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,t=clamp(((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(px-ax-dx*t,pz-az-dz*t)};

// the outline (also the far look's: aritor-boats.js isleSteps)
export function isleEdge(R,seed){
  const r=mulberry32((seed|0)*7919+31),phase=r()*100;
  return {phase,edge:a=>R*(0.88+0.2*(valueNoise2(Math.cos(a)*2.2+phase,Math.sin(a)*2.2,4)-0.5)+0.07*(valueNoise2(Math.cos(a)*9+phase,Math.sin(a)*9,5)-0.5))};
}
// what a plot bears: 0 seedlings, 1 unripe green, 2 orange, 3 purple and ready
export const ripe=h=>h<0.12?0:h<0.36?1:h<0.62?2:3;
export const isleSeed=(I,n)=>(I.seed*9999|0)+n;

const KEEP=new WeakMap();
const drain=g=>{for(;;){const q=g.next();if(q.done)return q.value}};
export function*prepareIsle(I){let L=KEEP.get(I);if(!L){L=yield*layout(I);KEEP.set(I,L)}return L}
export const isleOf=I=>KEEP.get(I)||drain(prepareIsle(I));

function*layout(I){
  const R=I.r,seed=isleSeed(I,I.n),{phase,edge}=isleEdge(R,seed),r=mulberry32(seed*131+7),great=!!I.great,planted=!!I.crop;
  const L={I,R,seed,phase,edge,great,planted,step:R<60?2:R<170?3:4,cells:48,domes:[],hills:[],holes:[],landings:[],ways:[],decks:[],huts:[],trees:[],solids:[],spots:[],lamps:[],things:[],boats:[]};
  const dist=(x,z)=>edge(((Math.atan2(z,x)%TAU)+TAU)%TAU)-Math.hypot(x,z),clear=[],keep=(x,z,q)=>clear.push([x,z,q]),free=(x,z,q)=>!clear.some(c=>Math.hypot(c[0]-x,c[1]-z)<c[2]+q);
  // ---- landings: the ferry's first, then small jetties
  const land=(a,ferry)=>{const e=edge(a),c=Math.cos(a),s=Math.sin(a),yaw=Math.PI/2-a;   // +z of a landing's frame points out over the water
    const o={a,x:c*e,z:s*e,yaw,ferry,e};L.landings.push(o);const at=(lx,lz)=>[o.x+lx*Math.cos(yaw)+lz*Math.sin(yaw),o.z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];o.at=at;
    const deck=(lx,lz,w,d)=>{const [x,z]=at(lx,lz);L.decks.push({x,z,yaw,w,d,y:DECK})};
    if(ferry){deck(0,-0.45,3.4,10.2);deck(0,STAGE.out,STAGE.w,STAGE.d);
      for(const sx of [-1,1]){const [x,z]=at(sx*(STAGE.w/2-0.35),STAGE.out-STAGE.d/2+0.4);L.solids.push({x,z,r:0.18,top:4});L.lamps.push([x,3.2,z,1])}}
    else deck(0,0,2.6,12);
    const [ix,iz]=at(0,-9);o.in=[ix,iz];keep(ix,iz,ferry?8:4);keep(o.x,o.z,ferry?10:6)};
  if(I.stop)land(I.stop.a,true);
  // the small farm by the ferry's first stop, and the side of its neighbor that its bridge goes to (quest-ground.js, afloat.js)
  const farm=I.farm&&farmLayout(I.farm.a);if(farm)land(I.farm.a,false);else if(I.side!==undefined)land(I.side,false);
  for(let i=0,n=farm?0:great?7:R>120?3:R>60?2:1;i<n;i++){const a=(r()+i)/n*TAU;if(L.landings.every(q=>Math.abs(Math.atan2(Math.sin(q.a-a),Math.cos(q.a-a)))*R>(great?70:26)))land(a,false)}
  // ---- the old island's root hills; its hamlet lies on the broad one behind the ferry's stage
  const hub=L.landings[0],inward=(o,d,side=0)=>[Math.cos(o.a)*(o.e-d)-Math.sin(o.a)*side,Math.sin(o.a)*(o.e-d)+Math.cos(o.a)*side];
  if(great){
    const [hx,hz]=inward(hub,150);L.hills.push({x:hx,z:hz,r:128,h:15,flat:0.05});L.hamlet={x:hx,z:hz,r:44};
    for(let n=0;n<200&&L.hills.length<11;n++){const a=r()*TAU,q=Math.sqrt(r())*R*0.62,x=Math.cos(a)*q,z=Math.sin(a)*q,rr=45+r()*55;
      if(L.hills.every(h=>Math.hypot(h.x-x,h.z-z)>h.r+rr*0.8))L.hills.push({x,z,r:rr,h:rr*(0.13+r()*0.11),flat:0.08})}
  }else if(R>120)L.hills.push({x:(r()-0.5)*R*0.5,z:(r()-0.5)*R*0.5,r:38,h:2.6,flat:0.2});
  if(L.hamlet)keep(L.hamlet.x,L.hamlet.z,L.hamlet.r);
  // the middle of things: where a farm's huts stand, round a trodden yard
  const yards=[];
  if(great){yards.push({x:L.hamlet.x,z:L.hamlet.z,r:7,n:0});for(const o of L.landings.slice(1)){const [x,z]=inward(o,60);yards.push({x,z,r:11,n:3})}}
  else if(R>32){const [x,z]=inward(hub,Math.min(R*0.5,34),R>60?16:0);yards.push({x,z,r:R>60?11:6.5,n:R>110?5:R>60?3:1});if(R>170){const [u,v]=inward(L.landings[1]||hub,48);if(Math.hypot(u-x,v-z)>50)yards.push({x:u,z:v,r:10,n:3})}}
  L.yards=yards;for(const y of yards)if(!(great&&y===yards[0]))keep(y.x,y.z,y.r+6);
  yield;
  // ---- the woven branches: rounded like a basket turned over. One over the whole of a small island, several on a large one
  if(farm){L.domes.push({x:farm.arbor[0],z:farm.arbor[1],r:4.3,h:4.4,seed:31});keep(0,0,13.4);const e=edge(((farm.young%TAU)+TAU)%TAU);L.gap={x:Math.cos(farm.young)*e,z:Math.sin(farm.young)*e};yards.push({x:0,z:0,r:4,n:-1});L.clear={x:farm.pods[0],z:farm.pods[1],r:1.7}}
  else if(R<46)L.domes.push({x:0,z:0,r:R*0.68,h:clamp(R*0.46,7,17),seed:seed%97});
  else{const n=great?34:clamp(Math.round(R/26),2,9);
    for(let t=0;t<600&&L.domes.length<n;t++){const rr=great?26+r()*32:17+r()*15;let x,z;
      // the first stands over the way in from the ferry
      if(!L.domes.length&&I.stop&&!great)[x,z]=inward(hub,20+rr);else if(!L.domes.length&&great)[x,z]=inward(hub,56);else{const a=r()*TAU,q=Math.sqrt(r())*(edge(a)-rr-7);x=Math.cos(a)*q;z=Math.sin(a)*q}
      if(L.domes.length&&(!free(x,z,rr*0.8)||L.hills.some(h=>Math.hypot(h.x-x,h.z-z)<h.r*0.6))||L.domes.some(d=>Math.hypot(d.x-x,d.z-z)<d.r+rr+4))continue;
      L.domes.push({x,z,r:rr,h:rr*(0.46+r()*0.16)+2,seed:seed+t})}}
  yield;
  // ---- ways of planks: from every landing to the yards
  const way=(a,b)=>{const n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/14)),pts=[a],nx=-(b[1]-a[1]),nz=b[0]-a[0],l=Math.hypot(nx,nz)||1,w=(r()-0.5)*0.24;
    for(let i=1;i<n;i++){const t=i/n,o=Math.sin(t*Math.PI)*l*w+(r()-0.5)*2.2;pts.push([lerp(a[0],b[0],t)+nx/l*o,lerp(a[1],b[1],t)+nz/l*o])}pts.push(b);L.ways.push(pts)};
  for(const o of L.landings){const y=yards.slice().sort((p,q)=>Math.hypot(p.x-o.x,p.z-o.z)-Math.hypot(q.x-o.x,q.z-o.z))[0],[x,z]=o.at(0,-4);
    if(y){const d=Math.hypot(y.x-x,y.z-z)||1;way([x,z],[y.x+(x-y.x)/d*y.r*0.62,y.z+(z-y.z)/d*y.r*0.62])}else way([x,z],[x*0.15,z*0.15])}
  if(great)for(const h of L.hills.slice(1,7)){const y=yards.slice().sort((p,q)=>Math.hypot(p.x-h.x,p.z-h.z)-Math.hypot(q.x-h.x,q.z-h.z))[0];way([y.x,y.z],[h.x,h.z])}
  // planks and deck are found by squares of 16 m
  const near=new Map(),put=(o,x,z,q)=>{for(let i=Math.floor((x-q)/CELL);i<=Math.floor((x+q)/CELL);i++)for(let j=Math.floor((z-q)/CELL);j<=Math.floor((z+q)/CELL);j++){const k=i*4096+j;let c=near.get(k);if(!c)near.set(k,c={ways:[],decks:[],solids:[],holes:[]});c[o.list].push(o.o)}};
  for(const w of L.ways)for(let i=1;i<w.length;i++){const a=w[i-1],b=w[i];put({list:'ways',o:[...a,...b]},(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1])/2+6)}
  for(const d of L.decks)put({list:'decks',o:d},d.x,d.z,Math.hypot(d.w,d.d)/2+2);
  const cell=(x,z)=>near.get(Math.floor(x/CELL)*4096+Math.floor(z/CELL));
  const toWay=(x,z)=>{let d=6;const c=cell(x,z);if(c)for(const w of c.ways)d=Math.min(d,seg(x,z,...w));return d};L.toWay=toWay;
  if(L.hamlet)L.home=planHamlet(L,{r,way:toWay});
  yield;
  // ---- holes where the lake shows through, wide enough for the lattice to draw, off the ways and yards
  const least=L.step*1.7;
  for(let t=0,n=great?70:clamp(R*R/1500|0,0,16);t<n*6&&L.holes.length<n;t++){const a=r()*TAU,q=Math.sqrt(r())*(edge(a)-16),x=Math.cos(a)*q,z=Math.sin(a)*q,h=least+r()*r()*(great?14:6);
    if(q<0||!free(x,z,h+3)||toWay(x,z)<h+2.6&&toWay(x,z)<6||L.domes.some(d=>Math.abs(Math.hypot(d.x-x,d.z-z)-d.r)<h+2.5)||L.hills.some(o=>Math.hypot(o.x-x,o.z-z)<o.r*0.8)||L.holes.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+h+7))continue;
    let bridged=false;for(let i=0;i<8;i++)if(toWay(x+Math.cos(i*TAU/8)*h,z+Math.sin(i*TAU/8)*h)<2.6)bridged=true;if(bridged)continue;
    const o={x,z,r:h,s:r()*9};L.holes.push(o);put({list:'holes',o},x,z,h+8)}
  yield;
  // ---- the ground
  const heightOf=(x,z)=>{let y=0.78+(valueNoise2(x/17+phase,z/17,6)-0.5)*0.8+(valueNoise2(x/5+phase,z/5,7)-0.5)*0.16;
    for(const h of L.hills){const d=Math.hypot(x-h.x,z-h.z)/h.r;if(d<1){const k=1-smoothstep(h.flat,1,d);y+=h.h*k*(1+(valueNoise2(x/9,z/9+phase,8)-0.5)*0.25*(1-k))}}
    // the old mat has settled in swells, but lies flat at the rim, round a hole and under the branches
    if(great){let k=smoothstep(10,60,dist(x,z));if(k>0){for(const d of L.domes)if(k>0)k*=smoothstep(d.r+1,d.r+26,Math.hypot(x-d.x,z-d.z));const c=cell(x,z);if(c)for(const h of c.holes)k*=smoothstep(h.r,h.r+8,Math.hypot(x-h.x,z-h.z));y+=k*(5.5*Math.max(0,valueNoise2(x/46+phase,z/46,31)-0.3)+0.9*(valueNoise2(x/15,z/15+phase,33)-0.4))}
      if(L.home&&Math.hypot(x-L.home.x,z-L.home.z)<46)for(const o of L.home.pads){const d=Math.hypot(x-o.x,z-o.z);if(o.y!==undefined&&d<o.r+4)y=lerp(o.y,y,smoothstep(o.r,o.r+4,d))}}
    // trodden level by the landings and in the yards
    for(const o of L.landings){const d=Math.hypot(x-o.in[0],z-o.in[1]);if(d<16)y=lerp(DECK-0.05,y,smoothstep(7,16,d))}
    for(const o of yards){const d=Math.hypot(x-o.x,z-o.z);if(d<o.r+8&&o.y!==undefined)y=lerp(o.y,y,smoothstep(o.r,o.r+8,d))}
    return y};
  for(const o of yards){const y=heightOf(o.x,o.z);o.y=y;yield}
  if(L.home)for(const o of L.home.pads)o.y=heightOf(o.x,o.z);
  // how far a point is inside the mat: from the outer edge or the edge of a hole
  const insideOf=(x,z)=>{let e=dist(x,z);const c=cell(x,z);if(c)for(const h of c.holes){const a=Math.atan2(z-h.z,x-h.x);e=Math.min(e,(Math.hypot(x-h.x,z-h.z)-h.r*(1+0.16*Math.sin(a*3+h.s)+0.08*Math.sin(a*5+h.s*2)))+0.001)}return e};
  L.dist=dist;L.heightOf=heightOf;
  const N=L.cells,S=L.step,tiles=new Map(),H=Math.ceil(R*1.04/(N*S));L.half=H;L.size=N*S;
  // one square of the lattice, (N+1)^2 points: h, e, and how much of a field it is
  function*tileSteps(i,j){const key=i*4096+j;let t=tiles.get(key);if(t)return t;t={h:new Float32Array((N+1)**2),e:new Float32Array((N+1)**2),any:false};
    for(let b=0,k=0;b<=N;b++){for(let a=0;a<=N;a++,k++){const x=(i*N+a)*S,z=(j*N+b)*S,e=t.e[k]=insideOf(x,z);if(e>-S*3){t.h[k]=heightOf(x,z);t.any=true}else t.h[k]=0.4}if(b%6===5)yield}
    tiles.set(key,t);return t}
  L.tileSteps=tileSteps;L.tile=(i,j)=>tiles.get(i*4096+j)||drain(tileSteps(i,j));
  const out={h:0,e:0};
  // the lattice's own triangles (each square cut from its -x-z corner to its +x+z one)
  L.ground=(x,z)=>{const u=x/S,v=z/S,i=Math.floor(u/N),j=Math.floor(v/N),t=L.tile(i,j),a=Math.min(N-1,Math.floor(u-i*N)),b=Math.min(N-1,Math.floor(v-j*N)),fx=u-i*N-a,fz=v-j*N-b,k=b*(N+1)+a;
    const mix=A=>{const p=A[k],q=A[k+N+2];return fx>fz?p+(A[k+1]-p)*fx+(q-A[k+1])*fz:p+(A[k+N+1]-p)*fz+(q-A[k+N+1])*fx};out.h=mix(t.h);out.e=mix(t.e);return out};
  L.deckAt=(x,z)=>{const c=cell(x,z);if(c)for(const d of c.decks){const dx=x-d.x,dz=z-d.z,co=Math.cos(d.yaw),si=Math.sin(d.yaw);if(Math.abs(dx*co-dz*si)<=d.w/2&&Math.abs(dx*si+dz*co)<=d.d/2)return d.y}return null};
  L.floor=(x,z)=>{if(x*x+z*z>(R*1.04+14)**2)return null;const d=L.deckAt(x,z);if(d!==null)return d;if(x*x+z*z>R*R*1.08)return null;const g=L.ground(x,z);
    // the woven rim and the soft edge of a hole are no footing
    if(g.e<(dist(x,z)<RIM+0.5?RIM:0.55))return null;return g.h+(toWay(x,z)<WAY&&!(L.home&&Math.hypot(x-L.home.x,z-L.home.z)<PLANKLESS)?0.1:0)};
  L.solidsNear=(x,z)=>cell(x,z)?.solids;
  const solid=o=>{L.solids.push(o);put({list:'solids',o},o.x,o.z,(o.r??Math.hypot(o.w,o.d)/2)+1.2);return o};for(const s of L.solids.splice(0))solid(s);
  yield;
  // ---- huts and what stands about them
  const thing=(kind,x,z,yaw,o={})=>{const g=L.ground(x,z).h;L.things.push({kind,x,z,y:g,yaw,seed:r(),...o});return g};
  L.seat=[];
  for(const y of yards){yield;if(great&&y===yards[0]||y.n<0)continue;const n=y.n,a0=r()*TAU;
    for(let i=0;i<n;i++){const a=a0+TAU*(i+0.5)/(n<3?3:n+0.6),q=y.r+1.8,x=y.x+Math.cos(a)*q,z=y.z+Math.sin(a)*q,yaw=Math.atan2(x-y.x,z-y.z)+(r()-0.5)*0.4;
      if(toWay(x,z)<4.2||L.holes.some(h=>Math.hypot(h.x-x,h.z-z)<h.r+4)||dist(x,z)<8||L.domes.some(d=>Math.abs(Math.hypot(d.x-x,d.z-z)-d.r)<3.4))continue;
      const w=4.4,d=3.6,h=thing('hut',x,z,yaw);L.huts.push({x,z,yaw,w,d,y:h});solid({x,z,yaw,w:w+0.3,d:d+0.3,top:h+2.6});
      const c=Math.cos(yaw),s=Math.sin(yaw),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
      const [lx,lz]=at(w/2-0.3,-d/2-0.45);L.lamps.push([lx,h+2,lz,0.8]);
      const [sx,sz]=at(-w/2+0.7,-d/2-0.75);if(toWay(sx,sz)>1.4){thing('stool',sx,sz,yaw);L.seat.push({x:sx,z:sz,yaw,h:0.46});if(i%2)L.spots.push({act:'sit',x:sx,z:sz,yaw,who:'farmhand',chance:[.7,.6,0,.5,.3,.4]})}}
    // the yard: racks, baskets, a fire
    const stuff=[['rack',4.2],['rack',4.2],['baskets',2.2],['shed',5.6],['baskets',2.2],['rack',4.2],['fishbasket',1.4],['shed',5.6],['baskets',2.2]].slice(0,Math.max(3,n+2));
    for(const [kind,w] of stuff)for(let t=0;t<30;t++){const a=r()*TAU,q=(kind==='shed'?y.r+4:y.r*0.35)+r()*(y.r*0.75+2),x=y.x+Math.cos(a)*q,z=y.z+Math.sin(a)*q;
      if(toWay(x,z)<w/2+1.5||dist(x,z)<8||L.solids.some(s=>Math.hypot(s.x-x,s.z-z)<(s.r??Math.max(s.w,s.d)/2)+w/2+0.9)||L.holes.some(h=>Math.hypot(h.x-x,h.z-z)<h.r+w/2+1)||L.domes.some(d=>Math.abs(Math.hypot(d.x-x,d.z-z)-d.r)<w/2+1))continue;
      const yaw=r()*TAU,h=thing(kind,x,z,yaw),D=kind==='rack'?1.1:kind==='shed'?3.4:kind==='baskets'?1.7:1;solid({x,z,yaw,w:kind==='rack'?3.6:kind==='shed'?4.6:D,d:D,top:h+(kind==='shed'?2.6:kind==='rack'?1.9:0.9)});
      const s=Math.sin(yaw),c=Math.cos(yaw),px=x-s*(D/2+0.6),pz=z-c*(D/2+0.6);
      if(L.solids.every(o=>Math.hypot(o.x-px,o.z-pz)>(o.r??0.8)+0.3))L.spots.push({act:kind==='baskets'||kind==='fishbasket'?'load':kind==='rack'?'browse':'keep',x:px,z:pz,yaw:yaw+Math.PI,who:kind==='fishbasket'?'sailor':'farmhand',chance:[.7,.25,0,.3,.9,1]});break}
  }
  if(farm){const [x,z]=farm.hut,yaw=Math.atan2(x,z),h=thing('hut',x,z,yaw);L.huts.push({x,z,yaw,w:4.4,d:3.6,y:h});solid({x,z,yaw,w:4.7,d:3.9,top:h+2.6});const c=Math.cos(yaw),s=Math.sin(yaw),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
    {const [u,v]=at(1.9,-2.25);L.lamps.push([u,h+2,v,0.8])}{const [u,v]=at(-1.5,-2.5);thing('stool',u,v,yaw);L.seat.push({x:u,z:v,yaw,h:0.46});L.spots.push({act:'sit',x:u,z:v,yaw,who:'farmhand',chance:[.8,.7,0,.6,.2,.4]})}
    {const [u,v]=farm.rack,q=Math.atan2(u,v)+0.3,g=thing('rack',u,v,q);solid({x:u,z:v,yaw:q,w:3.6,d:1.1,top:g+1.9})}
    L.spots.push({act:'watch',x:farm.pods[0]*0.62,z:farm.pods[1]*0.62,yaw:Math.atan2(-farm.pods[0],-farm.pods[1]),who:'farmhand',chance:[.7,.3,0,.3,.9,.9]})}
  // the hamlet's houses; the rest of it when the ground's other works are known
  if(L.home)for(const h of L.home.huts){h.y=thing(h.long?'longhut':'hut',h.x,h.z,h.yaw);L.huts.push(h);solid({x:h.x,z:h.z,yaw:h.yaw,w:h.w+0.3,d:h.d+0.3,top:h.y+2.6})}
  // an overseer by the way in, and somebody on the landing with the day's baskets
  if(I.stop){const o=hub,p=(lx,lz)=>o.at(lx,lz);let [x,z]=p(3.4,-10);L.spots.push({act:'watch',x,z,yaw:o.yaw+Math.PI/2,who:'carter',chance:[.9,.3,0,.6,1,1],as:{role:'town',body:'carter'}});
    for(const [lx,lz,kind] of [[-5.6,STAGE.out-1.3,'baskets'],[5.4,STAGE.out-1.4,'crates'],[-3.6,STAGE.out-1.7,'fishbasket']]){const [u,v]=p(lx,lz);L.things.push({kind,x:u,z:v,y:DECK,yaw:o.yaw+lx*0.1,seed:r()});solid({x:u,z:v,r:0.75,top:DECK+0.9})}
    [x,z]=p(-5.4,STAGE.out+0.4);L.spots.push({act:'load',x,z,yaw:o.yaw+Math.PI,who:'porter',chance:[.8,.2,0,.4,1,1]});
    [x,z]=p(3.4,STAGE.out-0.6);L.spots.push({act:'lean',x,z,yaw:o.yaw+Math.PI,who:'farmhand',chance:[.8,.5,0,.5,.6,.8]});
    [x,z]=p(1.95,STAGE.out-STAGE.d/2+0.5);L.things.push({kind:'sign',x,z,y:DECK,yaw:o.yaw+Math.PI,seed:0.3,key:I.stop.key});solid({x,z,r:0.22,top:DECK+3})}
  for(const o of L.landings)if(!o.ferry&&!farm)L.boats.push({a:o.a,p:o.at(2.5,3.4),yaw:o.yaw,kind:r()<0.75?0:1});
  yield;
  // ---- the branches' feet are solid where a head would meet them
  for(const d of L.domes){yield;d.y=heightOf(d.x,d.z);d.ribs=ribsOf(d);
    for(const b of d.ribs)for(let t=0;t<0.5;t+=0.03){const [x,y,z]=ribAt(d,b,t),g=heightOf(d.x+x,d.z+z);if(d.y+y-g>2)break;if(toWay(d.x+x,d.z+z)>WAY+0.7&&insideOf(d.x+x,d.z+z)>1)solid({x:d.x+x,z:d.z+z,r:0.42,top:g+2.4})}}
  yield;
  // ---- fields: squares of rows, each planted whole or left wild. h: how far on it is (ripe())
  L.plots=[];const plotted=new Map(),pk=(i,j)=>(i+512)*2048+j+512;L.plotAt=(x,z)=>plotted.get(pk(Math.floor(x/PLOT),Math.floor(z/PLOT)));
  if(planted){const m=Math.ceil(R/PLOT);
    for(let j=-m;j<m;j++){if(j%5===0)yield;for(let i=-m;i<m;i++){const cx=(i+0.5)*PLOT,cz=(j+0.5)*PLOT;if(dist(cx,cz)<18||great&&valueNoise2(cx/110+phase,cz/110,21)<0.36)continue;
      if(!free(cx,cz,PLOT*0.6)||L.hills.some(h=>Math.hypot(h.x-cx,h.z-cz)<h.r*0.95+6)||L.domes.some((d,i)=>{const q=Math.hypot(d.x-cx,d.z-cz)-d.r;return q<PLOT*0.62&&(!i||q>-PLOT*0.72)})||L.holes.some(h=>Math.hypot(h.x-cx,h.z-cz)<h.r*1.25+PLOT*0.66))continue;
      let ok=true;for(let a=0;a<16&&ok;a++)ok=toWay(cx+((a&3)-1.5)*5.4,cz+((a>>2)-1.5)*5.4)>3.4;if(!ok)continue;
      const o={x:cx,z:cz,along:(i+j)&1,h:hash2(i,j,seed)};L.plots.push(o);plotted.set(pk(i,j),o)}}}
  // hands between the rows, most of them near the farms' yards
  {const near=L.plots.map(o=>[Math.min(...yards.map(y=>Math.hypot(y.x-o.x,y.z-o.z)),...L.landings.map(q=>Math.hypot(q.x-o.x,q.z-o.z)*1.2)),o]).filter(q=>q[0]<(great?95:120)).sort((a,b)=>a[0]-b[0]),n=great?60:Math.min(16,2+near.length);
    for(let i=0;i<near.length&&i<n*2;i+=2){const o=near[i][1];if(ripe(o.h)<1)continue;for(let c=0;c<(o.h*37%1<0.4?2:1);c++){const side=r()<0.5?-1:1,row=(2+(r()*3|0)-ROWS/2)*ROW,run=(r()-0.5)*12,act=r()<0.72?'pick':'load',lean=act==='pick'?0.42:0.1,x=o.x+(o.along?row+side*lean:run),z=o.z+(o.along?run:row+side*lean),yaw=o.along?(side>0?-1:1)*Math.PI/2:side>0?Math.PI:0;
      L.spots.push({act,x,z,yaw,who:'farmhand',field:true,chance:[.95,.15,0,.1,1,1]});
      // what has been picked stands in the lane
      if(act==='load'||r()<0.35){const q=act==='load'?0.95:1.7,u=o.along?[0,q]:[q,0];thing('baskets',x+u[0]*(act==='load'&&!o.along?0:1)-(act==='load'?Math.sin(yaw)*0.75:0),z+(act==='load'?0:u[1])-(act==='load'?Math.cos(yaw)*0.75:0),r()*TAU,{s:0.8})}}}}
  yield;
  // ---- trees: a belt behind the rim, groves in the wild parts, one of great age in the hamlet
  const tree=(x,z,s)=>{const y=heightOf(x,z);L.trees.push({x,y:y-0.12,z,s,yaw:r()*TAU,t:r()});solid({x,z,r:0.62*s,top:y+4})};
  const okTree=(x,z,q)=>free(x,z,q)&&!L.plotAt(x,z)&&toWay(x,z)>q+1.2&&insideOf(x,z)>1.6&&!L.solids.some(s=>Math.abs(s.x-x)<4&&Math.hypot(s.x-x,s.z-z)<(s.r??2.6)+q+0.6);
  {const n=Math.round(TAU*R*(planted?0.8:1)/(great?17:9.5));for(let i=0;i<n;i++){const a=(TAU*(i+r()*0.8)/n)%TAU,q=edge(a)-RIM-1.6-r()*5,x=Math.cos(a)*q,z=Math.sin(a)*q,s=0.55+r()*0.65;if(q>4&&okTree(x,z,1.4*s))tree(x,z,s)}
    const m=great?1500:clamp(R*R/(planted?160:75)|0,3,260);for(let i=0;i<m;i++){if(i%150===149)yield;const a=r()*TAU,q=Math.sqrt(r())*(edge(a)-9),x=Math.cos(a)*q,z=Math.sin(a)*q,s=0.55+r()*r()*(great?1.5:0.9);
      if(L.plotAt(x,z)||L.domes.some(d=>Math.abs(Math.hypot(d.x-x,d.z-z)-d.r)<2.2)||L.domes.some(d=>Math.hypot(d.x-x,d.z-z)<d.r&&s>0.75)||valueNoise2(x/22+phase,z/22,9)<0.42||!okTree(x,z,1.7*s))continue;tree(x,z,s)}
    if(L.home)furnishHamlet(L,L.home,{r,thing,solid,tree})}
  yield;
  // ---- the families, last of all: nothing above moves for them
  const unsolid=o=>{L.solids.splice(L.solids.indexOf(o),1);for(const c of near.values()){const i=c.solids.indexOf(o);if(i>=0)c.solids.splice(i,1)}};
  yield* settleFamilies(L,{thing,solid,unsolid,deck:o=>{L.decks.push(o);put({list:'decks',o},o.x,o.z,Math.hypot(o.w,o.d)/2+2)}});
  L.top=Math.max(9,...L.domes.map(d=>d.y+d.h+2),...L.hills.map(h=>h.h+15));
  return L;
}

/* ---------- a basket of branches: two families that wind opposite ways from the ground to a ring at the crown ---------- */
export const ribsOf=d=>{const n=Math.max(5,Math.round(d.r*0.36)),r=mulberry32(d.seed*77+3),out=[];
  for(let i=0;i<n*2;i++){const s=i&1?1:-1;out.push({a:TAU*(i/2|0)/n+(i&1?0.5*TAU/n:0)+(r()-0.5)*0.14,s,sweep:1.75+r()*0.7,ph:r()*9,w:0.75+r()*0.5})}return out};
export function ribAt(d,b,t){const a=b.a+b.s*b.sweep*t,q=d.r*(1-0.84*Math.pow(t,1.45))+0.35*b.s*Math.sin(t*9+b.ph)*(1-t)*t*3,y=d.h*Math.pow(Math.sin(Math.min(1,t)*Math.PI/2),0.86)+0.22*b.s*Math.sin(t*14+b.ph)*Math.min(1,t*5)-0.35*(1-Math.min(1,t*8));return [Math.cos(a)*q,y,Math.sin(a)*q]}

// how likely one of the working people of the islands is a slave of the city's (civic/slavequarters.js)
const SLAVE=0.55,FOLK=['majan','reshavi','braskite','attarian','spadillite','nandooran'];
export function layoutIsles(P){
  if(P.islesLaid)return;P.islesLaid=true;P.yardLamps=P.yardLamps||[];
  for(const I of P.isles||[]){if(I.r<32&&!I.stop&&!I.farm)continue;const L=isleOf(I);
    for(const [i,s] of L.spots.entries()){const x=I.x+s.x,z=I.z+s.z,c=chunkAt(x,z);if(c<0)continue;const u=hash2(i,I.n,41),bound=!s.kin&&s.who==='farmhand'&&u<SLAVE;
      P.props[c].push({kind:'spot',afloat:true,...s,x,z,y:L.floor(s.x,s.z)??DECK,seed:s.seed??u,...(s.kin&&{lx:s.x,lz:s.z}),...(bound&&{who:'pauper',as:{role:'slave',body:u<0.28?'carter':'weaver',dull:s.field?0.86:0.6,people:FOLK[(u*97|0)%6]}})})}
    for(const [x,y,z,k] of L.lamps)P.yardLamps.push([I.x+x,y,I.z+z,k])}
}
