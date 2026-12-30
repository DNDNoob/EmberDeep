// Finding the city's plants and animals for the journal's Nature chapter (src/journal/nature.js): one is found when the player is near
// it and has it in view for about a second. room.js calls check() a few times a second. Everything is looked up where the city keeps it
// (the plan, the gardens' planting, the undergrowth round the player, the animals about), so what is no longer placed is simply not
// found. Pure but for the callbacks: no THREE objects are made and nothing is allocated by a check that finds nothing.
// Never here: the metal dragon, P.curios, event props and animals, people, and anything in the palace's private court.
//
// createNature({P,trees,green,life,places,ferries,load,save,say,snd}) -> {check(dt,x,y,z,fx,fy,fz), ready, found(id)}
import {SPECIES} from '../journal/nature-species.js';
import {cleanNature} from '../journal/nature-data.js';
import {locate} from '../journal/maps/aritor-facts.js';
import {ARITEA_COURT} from '../assets/aritor-palace.js';
import {TREE,TREE_KINDS,toWorld} from './plan.js';

export const DWELL=1,GAP=5,CHECK_RAYS=16;
// the animals out on the island and about the city (fauna/): how high each is looked at and how big it is
const WILD=[['bruskav',1.1,1.4],['horse',1.2,1.1],['skotter',1.2,1],['goat',.5,.5],['pig',.4,.5],['donkey',.8,.7],['deer',.8,.7],['rabbit',.12,.18],['dog',.4,.4],['cat',.2,.2],['dragon',.3,.6],['flomgogem',.3,.35],['treeosk',.3,.35],['vinebug',0,.08],['skizat',1.4,1.1],['panther',1.0,1.1]];
const AT=Object.fromEntries(SPECIES.map((s,i)=>[s.id,i]));
// how far off each can be made out (m): a few for a flower, tens for a tree or a beast
export const REACH={froughter:32,broadleaf:30,pine:35,cypress:30,olive:24,palm:45,skideram:45,trestocur:150,ordus:30,tomalt:40,ivy:14,
  poplar:45,spire:45,oak:45,box:7,rose:10,oleander:14,lavender:7,lilac:16,juniper:12,laurel:14,berry:10,broom:10,pampas:14,
  hibiscus:11,bougainvillea:12,fern:8,taro:10,reeds:10,wildflowers:6,'bed-daisies':7,'flower-spikes':7,waterlily:10,
  tidewalker:6,padayipm:20,bruskav:28,basodor:45,jecooth:11,horse:26,
  skotter:32,goat:16,pig:16,donkey:22,deer:40,rabbit:11,dog:14,cat:9,dragon:45,flomgogem:20,treeosk:20,vinebug:6,skizat:26,panther:40};
// is a thing of this radius near enough, and roughly on screen? -> its distance, or -1. (fx,fy,fz) the way the player looks, unit length
const WIDE=0.3,COS=Math.cos(WIDE),SIN=Math.sin(WIDE),LEAST=0.55;
export function inSight(ex,ey,ez,fx,fy,fz,x,y,z,radius,reach){
  const dx=x-ex,dy=y-ey,dz=z-ez,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(d>reach)return -1;
  if(d<radius)return d;
  const q=Math.sqrt(d*d+radius*radius),need=Math.max(LEAST,COS*d/q-SIN*radius/q);
  return (dx*fx+dy*fy+dz*fz)/d>=need?d:-1;
}
// where a sighting was made, in the map's words ("in the Harbor, near the Fish Market"); the map's hush rule keeps secrets out
export const whereWords=(P,x,z)=>locate(P,x,z).text.replace(/^You are /,'').replace(/\.$/,'');

// The plan's trees by kind (plan.js TREE_KINDS) as [species, height seen at, radius] at scale 1, and the greenery's shrubs as [species,
// greenery kind, height, radius]. A species with no row in nature-species.js, or a kind the city does not plant, is simply passed over,
// so a new one needs only its row there.
export const TREES={broad:['broadleaf',5.5,3],pine:['pine',8,3],cypress:['cypress',5,1.2],olive:['olive',3,2],poplar:['poplar',9,2],spire:['spire',9,1.5],
  oak:['oak',10,7],umbrella:['pine',13,5],froughter:['froughter',6,5],skideram:['skideram',9,4],trestocur:['trestocur',5,4]};
const SHRUBS=[['box','box',0.5,0.6],['box','hedge',0.5,0.8],['rose','rose',0.7,0.7],['oleander','oleander',1.3,1],['lavender','lavender',0.3,0.6],['lilac','lilac',1.4,1.1],
  ['juniper','juniper',0.8,0.6],['laurel','laurel',1,1],['berry','berry',0.8,0.8],['broom','broom',0.8,0.7],['pampas','pampas',1.1,0.9]];

const CELL=32,FAR=48,STEP=5,cellKey=(i,j)=>i*4096+j;

export function createNature({P,trees,green,life,places,ferries,load,save,say,snd}){
  const n=SPECIES.length,held=new Float32Array(n),best=new Float64Array(n),known=new Uint8Array(n),reach=SPECIES.map(s=>REACH[s.id]||8);
  for(const id in cleanNature(load()).seen)known[AT[id]]=1;
  const queue=[];let wait=0;

  /* ---------- what stands still, filed by 32 m square as [species,x,y,z,radius, ...]; a little more of it each check ---------- */
  const grid=new Map();
  const file=(id,x,y,z,r)=>{if(AT[id]===undefined)return;const k=cellKey(Math.floor(x/CELL),Math.floor(z/CELL));let L=grid.get(k);if(!L)grid.set(k,L=[]);L.push(AT[id],x,y,z,r)};
  function*filing(){
    // nothing in the private court
    const pal=P.places?.find(p=>p.id==='palace'),C=ARITEA_COURT,c=Math.cos(pal?.yaw||0),s=Math.sin(pal?.yaw||0);
    const shut=(x,z)=>{if(!pal)return false;const dx=x-pal.x,dz=z-pal.z,lx=dx*c-dz*s,lz=dx*s+dz*c;return lx>C.x0-1&&lx<C.x1+1&&lz>C.z0-1&&lz<C.z1+1};
    // the plan's trees (with the planters'); bushes are nobody in particular
    const T=trees?.records||P.trees||[];
    for(let i=0,m=0;i<T.length;i+=TREE){const k=TREES[TREE_KINDS[T[i+4]]];if(k&&!shut(T[i],T[i+2])){const q=T[i+3];file(k[0],T[i],T[i+1]+k[1]*q,T[i+2],k[2]*q)}if(++m%3000===0)yield}
    yield;
    // what the gardens plant
    const grown={froughter:['froughter',3,4],broad:['broadleaf',4.4,2.4],cypress:['cypress',3.6,1],vine:['tomalt',1.8,1.6],daisy:['bed-daisies',0.3,0.6],spike:['flower-spikes',0.4,0.6]};
    let m=0;
    for(const t of places?.planting||[]){const k=grown[t.kind];if(k&&!shut(t.x,t.z)){const q=t.s||1;file(k[0],t.x,t.y+k[1]*q,t.z,k[2]*q)}if(++m%3000===0)yield}
    // the lilies lie toward both ends of each pool
    for(const g of P.garden||[])if(g.kind==='pool')for(const end of [-1,1]){const [x,z]=toWorld(g,0,end*(g.d/2-1.6));file('waterlily',x,g.y+0.35,z,Math.min(3,g.w/3))}
    // the schools' yards each have their skideram tree, its crowns showing over the wall
    for(const p of P.places||[])if(p.id==='tega'||p.id==='school'){const [x,z]=p.id==='tega'?toWorld(p,21.6,12.4):[p.x,p.z];file('skideram',x,p.y+6,z,p.id==='tega'?4:8)}
  }
  let job=filing();

  /* ---------- one check ---------- */
  let ex=0,ey=0,ez=0,fx=0,fy=0,fz=1,rays=0;
  const clear=(x,y,z,d,r)=>{
    if(!life?.roofed)return true;
    for(let a=1.5,end=d-Math.max(1,r);a<end;a+=1){const k=a/d;if(life.roofed(ex+(x-ex)*k,ey+(y-ey)*k,ez+(z-ez)*k))return false}
    return true;
  };
  const look=(i,x,y,z,r)=>{
    if(known[i])return;
    const d=inSight(ex,ey,ez,fx,fy,fz,x,y,z,r,reach[i]);
    if(d<0||d>=best[i]||rays>=CHECK_RAYS)return;
    rays++;if(clear(x,y,z,d,r))best[i]=d;
  };
  const about=(id,list,h,r)=>{const i=AT[id];if(list&&!known[i])for(const o of list)if(o.on)look(i,o.x,o.y+h,o.z,r)};
  // the undergrowth round the player (greenery.js): [x,y,z,size,yaw,tint,stretch,reach]
  const under=(id,kind,h,r,tall=false)=>{const i=AT[id],L=i!==undefined&&!known[i]&&green?.placed?.(kind);if(!L)return;
    for(const q of L){const s=q[3],dx=q[0]-ex,dz=q[2]-ez;if(dx*dx+dz*dz<FAR*FAR)look(i,q[0],q[1]+h*s*(tall?q[6]:1),q[2],r*s)}};
  function scan(){
    for(let i=Math.floor((ex-FAR)/CELL),i1=Math.floor((ex+FAR)/CELL),j1=Math.floor((ez+FAR)/CELL);i<=i1;i++)for(let j=Math.floor((ez-FAR)/CELL);j<=j1;j++){
      const L=grid.get(cellKey(i,j));if(L)for(let k=0;k<L.length;k+=STEP)look(L[k],L[k+1],L[k+2],L[k+3],L[k+4])}
    under('fern','fern',0.4,0.7);under('taro','taro',0.8,0.9);under('reeds','reed',1.1,0.7);under('wildflowers','wild',0.2,0.6);
    under('hibiscus','hibiscus',0.6,1);under('bougainvillea','bougain',0.8,1,true);under('palm','palm',8,3);
    under('ivy','ivy',1.8,1.6,true);under('ivy','ivy2',1.8,1.6,true);
    for(const q of SHRUBS)under(q[0],q[1],q[2],q[3]);
    // the ferns and wildflowers under the trees (trees.js): [x,y,z,size,...,kind at 8]
    const U=trees?.under;
    if(U)for(const u of U)if(u[8]===0)look(AT.fern,u[0],u[1]+0.4*u[3],u[2],0.7*u[3]);else if(u[8]===2)look(AT.wildflowers,u[0],u[1]+0.2,u[2],0.6);
    const L=life?.lists;
    if(L){about('padayipm',L.padys,0.25,0.4);about('tidewalker',L.tides,0.08,0.25);about('bruskav',L.beasts,1.1,1.4)}
    const wild=life?.fauna;if(wild)for(const q of WILD)about(q[0],wild.of(q[0]),q[1],q[2]);
    if(!known[AT.horse])for(const o of life?.herd?.list||[])if(o.on&&o.kind==='horse')look(AT.horse,o.x,o.y+1.2,o.z,1.1);
    // the basodors swim under their boats, where only places.js and the ferries know them; jecooth by the farm islands' edges
    for(const f of ferries?.fish()||[])look(AT.jecooth,f.x,f.y,f.z,0.4);
    for(const L of [places?.beasts,ferries?.beasts])for(const q of L||[])if(q?.g.visible){const e=q.g.matrix.elements;look(AT.basodor,e[12],e[13]+1,e[14],4)}
    // out on the farm islands: trestocurs crowd the rim, ordus stands in the fields of the planted ones
    for(const I of P.isles||[]){
      const dx=ex-I.x,dz=ez-I.z,l=Math.sqrt(dx*dx+dz*dz)||1;if(l>I.r+reach[AT.trestocur])continue;
      let k=Math.min(l,I.r*0.9)/l;look(AT.trestocur,I.x+dx*k,5,I.z+dz*k,4);
      if(I.crop){k=Math.min(l,I.r*0.7)/l;look(AT.ordus,I.x+dx*k,1.5,I.z+dz*k,3)}
    }
  }

  function record(i){
    const {id,name}=SPECIES[i];known[i]=1;
    // read again first: the first sighting of anything is never written over
    const now=cleanNature(load());
    if(!now.seen[id]){now.seen[id]={where:whereWords(P,ex,ez),at:Date.now()};save(now);queue.push(name)}
  }
  return {
    get ready(){return !job},
    found:id=>!!known[AT[id]],
    check(dt,x,y,z,dirx,diry,dirz){
      if((wait-=dt)<=0&&queue.length){wait=GAP;say('Sketched: '+queue.shift());snd('voxelLeaf')}
      if(job){if(job.next().done)job=null;return}
      ex=x;ey=y;ez=z;fx=dirx;fy=diry;fz=dirz;rays=0;best.fill(Infinity);
      scan();
      for(let i=0;i<n;i++){
        if(best[i]===Infinity){held[i]=0;continue}
        if((held[i]+=dt)>=DWELL-1e-6&&!known[i])record(i);
      }
    },
  };
}
