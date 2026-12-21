// The open desert round the desert market: dunes that go on forever, made a chunk at a time from the seed as you walk (like the
// Still Wood's endless wood), with rocks, cacti, bones, dead trees, ruins, wrecked carts and oases, and things that happen out there:
// marauders who ambush you, sandstorms, a lost trader, buried treasure and mirages. You leave the town by the desert gate in the
// caravan yard's south wall. Pure: no DOM, no Three.js; src/bazaar.js draws it and runs the events. Only the desert market uses it.
import {hashStr,mulberry32} from './lib/rng.js';

export const CHUNK=32;                       // meters a side
export const VIEW=3;                         // chunks kept round the player each way (7 x 7)
// the town's footprint (x0,x1,z0,z1): the desert keeps out of it, and you come and go only through the gate
export const TOWN=[-52,48,-77.7,6];
export const GATE={x:0,z:-77.2,half:2.2};
export const ROAD_HALF=3.2;                  // the caravan road runs south from the gate, flat and clear
// an episode's place stands far out in the dunes (src/bazaar.js PLACE): the desert keeps clear of it
export const KEEP_CLEAR=[{x:600,z:0,r:70}];

// ---- value noise, smooth and seeded
const h2=(x,z,s)=>{let h=(Math.imul(x,374761393)+Math.imul(z,668265263)+Math.imul(s,982451653))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
const fade=t=>t*t*(3-2*t);
function noise(x,z,s){
  const xi=Math.floor(x),zi=Math.floor(z),xf=fade(x-xi),zf=fade(z-zi);
  const a=h2(xi,zi,s),b=h2(xi+1,zi,s),c=h2(xi,zi+1,s),d=h2(xi+1,zi+1,s);
  return a+(b-a)*xf+(c-a)*zf+(a-b-c+d)*xf*zf;
}
// how far (m) a point is from the town's footprint; 0 inside it
export function townDistance(x,z){
  const [x0,x1,z0,z1]=TOWN,dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1);
  return Math.hypot(dx,dz);
}
const smooth=(a,b,t)=>{const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k)};
// the road: from the gate straight south, then wandering
export const roadX=z=>z>GATE.z?0:Math.sin(z*0.011)*14*smooth(0,120,GATE.z-z)+Math.sin(z*0.0047+1.3)*30*smooth(60,400,GATE.z-z);
const onRoad=(x,z)=>z<GATE.z+1&&Math.abs(x-roadX(z))<ROAD_HALF;
// the ground's height (m): long crested dunes rising away from town, flat on the road, at the oases and round the town
export function desertHeight(x,z,seed=1){
  const away=smooth(6,40,townDistance(x,z));
  if(away<=0)return 0;
  const s=seed|0,w=x*0.62+z*0.78;                  // dunes run across the wind
  let h=Math.pow(Math.abs(Math.sin(w*0.045+noise(x*0.012,z*0.012,s)*4)),1.6)*4.2;   // crests
  h+=noise(x*0.03,z*0.03,s+1)*3.2+noise(x*0.09,z*0.09,s+2)*0.6-1.4;
  h=Math.max(0,h)*away;
  if(z<GATE.z+2){const r=Math.abs(x-roadX(z));h*=smooth(ROAD_HALF,ROAD_HALF+9,r)}      // the road is flat
  for(const c of KEEP_CLEAR){const d=Math.hypot(x-c.x,z-c.z);h*=smooth(c.r*0.7,c.r*1.1,d)}
  const o=oasisNear(x,z,s);if(o)h*=smooth(o.r,o.r+14,Math.hypot(x-o.x,z-o.z));
  return h;
}
// an oasis: one in some 400 m cells, never near the town or the road's start
const oases=new Map();
function oasisOf(cx,cz,seed){
  const key=cx+','+cz+','+seed;if(oases.has(key))return oases.get(key);
  const r=mulberry32(hashStr('oasis'+key));let o=null;
  if(r()<=0.55){const ox=(cx+0.2+r()*0.6)*400,oz=(cz+0.2+r()*0.6)*400;
    if(townDistance(ox,oz)>=120&&!KEEP_CLEAR.some(c=>Math.hypot(ox-c.x,oz-c.z)<c.r+40))o={x:ox,z:oz,r:9+r()*5,seed:Math.floor(r()*1e9)}}
  if(oases.size>2000)oases.clear();
  oases.set(key,o);return o;
}
export function oasisNear(x,z,seed=1){
  const C=400,cx=Math.floor(x/C),cz=Math.floor(z/C);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const o=oasisOf(cx+i,cz+j,seed);if(o&&Math.hypot(x-o.x,z-o.z)<120)return o}
  return null;
}
// ---- what stands in one chunk: [{kind,x,z,rot,s}] and circles you bump into [{x,z,r}]. The same chunk always comes out the same.
export const PROP_KINDS=['rock','boulder','cactus','bones','deadtree','ruin','cart','palm','pool','skull','obelisk'];
export function desertChunk(cx,cz,seed=1){
  const r=mulberry32(hashStr('chunk'+cx+','+cz+','+seed)),props=[],solid=[];
  const x0=cx*CHUNK,z0=cz*CHUNK;
  const clear=(x,z,pad)=>townDistance(x,z)>pad+4&&!onRoadPad(x,z,pad)&&!KEEP_CLEAR.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+pad)&&
    !props.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+pad);
  const onRoadPad=(x,z,pad)=>z<GATE.z+2&&Math.abs(x-roadX(z))<ROAD_HALF+pad;
  const put=(kind,pad,s=1)=>{for(let t=0;t<6;t++){const x=x0+r()*CHUNK,z=z0+r()*CHUNK;if(!clear(x,z,pad))continue;
    const o=oasisNear(x,z,seed);if(o&&Math.hypot(x-o.x,z-o.z)<o.r+3)continue;
    const p={kind,x,z,rot:r()*Math.PI*2,s,r:pad};props.push(p);if(pad>0.3)solid.push({x,z,r:pad*0.85});return p}return null};
  if(townDistance(x0+CHUNK/2,z0+CHUNK/2)<10)return {props,solid};
  for(let i=Math.floor(r()*4);i>0;i--)put('rock',0.6,0.5+r()*0.8);
  if(r()<0.35)put('boulder',1.6,0.9+r()*0.8);
  for(let i=Math.floor(r()*3);i>0;i--)put('cactus',0.5,0.7+r()*0.6);
  if(r()<0.18)put('bones',0.2,0.8+r()*0.4);
  if(r()<0.12)put('deadtree',0.5,0.8+r()*0.5);
  if(r()<0.05)put('skull',2.2,1);
  if(r()<0.06)put('ruin',3.5,0.8+r()*0.5);
  if(r()<0.05)put('cart',1.8,1);
  if(r()<0.025)put('obelisk',1.2,1+r()*0.6);
  // an oasis in this chunk: its pool and palms
  const o=oasisNear(x0+CHUNK/2,z0+CHUNK/2,seed);
  if(o&&o.x>=x0&&o.x<x0+CHUNK&&o.z>=z0&&o.z<z0+CHUNK){
    props.push({kind:'pool',x:o.x,z:o.z,rot:0,s:o.r,r:o.r});
    const pr=mulberry32(o.seed);for(let i=0;i<6;i++){const a=pr()*Math.PI*2,d=o.r+1.5+pr()*4,x=o.x+Math.cos(a)*d,z=o.z+Math.sin(a)*d;
      props.push({kind:'palm',x,z,rot:pr()*6.28,s:0.8+pr()*0.5,r:0.5});solid.push({x,z,r:0.45})}
  }
  return {props,solid};
}

// ---- events out in the dunes. One every 50 to 100 s of being well out in the desert, never two at once.
export const EVENTS=[
  {id:'marauders',weight:35,far:55,name:'Marauders'},
  {id:'sandstorm',weight:20,far:40,name:'A sandstorm'},
  {id:'trader',weight:15,far:40,name:'A lost trader'},
  {id:'treasure',weight:15,far:35,name:'Something buried'},
  {id:'mirage',weight:15,far:45,name:'A mirage'},
];
export function createDesertEvents(seed=1){
  const r=mulberry32((seed>>>0)^0xde5e47);
  const E={next:35+r()*30,active:null,count:0};
  // dt seconds passed; out: how far you are from town (m), busy: something else is going on (a bout, a station, an event).
  // Returns an event id to start now, or null.
  E.tick=(dt,{out=0,busy=false,signed=true}={})=>{
    if(E.active||busy||out<30)return null;
    E.next-=dt;if(E.next>0)return null;
    const ok=EVENTS.filter(e=>out>=e.far&&(e.id!=='marauders'||signed));
    const total=ok.reduce((a,e)=>a+e.weight,0);let k=r()*total,pick=ok[0];
    for(const e of ok){k-=e.weight;if(k<=0){pick=e;break}}
    E.next=50+r()*50;E.count++;
    return pick?.id||null;
  };
  E.rand=r;
  return E;
}
// a band of marauders by how far out you are: further out, bigger bands and a chief
export function marauderBand(out,rng=Math.random){
  const n=out>260?3:out>130?2+Math.floor(rng()*2):2;
  return out>200&&rng()<0.5?[...Array(n-1).fill('marauder'),'marauder-chief']:Array(n).fill('marauder');
}
export const MARAUDER_SAYS=['Your gems or your water, crawler!','Nobody crosses these dunes for free.','Get them!','The sand will keep your bones.'];
export const TRADER_SAYS=['Water? Charms? I have been lost three days, friend, and I will sell cheap.','The market moved again, did it? Of course it did.'];
export const MIRAGE_SAYS=['The water shimmers... and is gone. A mirage.','Palms and a pool, right there. Then only sand.'];
