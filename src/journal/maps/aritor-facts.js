// What the map of Aritor may say, worked out from the city's own map (src/aritor/map.js), its plan and the names on its signs
// (src/aritor/signs.js): the sheet's bounds, the names, where each belongs, and where the player is. Pure: no page, no THREE.
// Nothing secret or hidden is read here: a name is on the map only if a sign, a notice or the district itself says it.
import * as M from '../../aritor/map.js';
import {TAVERNS,SHOPS,PLACE_SIGNS} from '../../aritor/signs.js';
import {LOT,KIND_NAMES} from '../../aritor/plan.js';
import {yardsOf} from '../../aritor/mounts/yards.js';
import {fitAspect} from './geom.js';

const sign=k=>PLACE_SIGNS[k]?.[0]||'';
export function signName(key){
  if(!key)return '';
  if(/^t\d+$/.test(key))return TAVERNS[+key.slice(1)]?.[0]||'';
  const [kind,trade]=key.split('.');
  if(kind==='s'||kind==='f')return SHOPS[trade]?.[kind==='s'?0:1]||'';
  return sign(key);
}
// a district's name as its gateway signs letter it ('' for a quarter that has none)
export const districtName=kind=>sign('d.'+kind);
export const inDistrict=kind=>{const n=districtName(kind);return n?(kind==='old'||kind==='south'?'in '+n:'in the '+n):''};

// the city's own box, from the traced map, with a margin of lake
export function cityBox(west=650,east=260){
  const xs=[],zs=[];
  for(const [x,z] of M.COAST)if(x>M.GATE.x){xs.push(x);zs.push(z)}
  for(const [x,z] of M.WALL){xs.push(x);zs.push(z)}
  return {x0:Math.min(...xs)-west,z0:Math.min(...zs)-260,x1:Math.max(...xs)+east,z1:Math.max(...zs)+340};
}
export const bounds=aspect=>fitAspect(cityBox(),aspect);
// what the whole-city view opens on. On a tall page the city itself fills the width, with lake above and below; the country west of the
// wall stays on the sheet, a drag away
export const TALL=.8;
export const home=aspect=>aspect<TALL?fitAspect(cityBox(120,140),aspect):bounds(aspect);
// the waterline as a polygon whose western end runs on, ragged, off the sheet, so the land does not stop short in straight lines
export function coast(b){
  const west=Math.min(...M.COAST.map(p=>p[0]))+300,keep=M.COAST.filter(p=>p[0]>=west);
  const run=(from,to,lean)=>{const out=[],n=30;for(let i=1;i<=n;i++){const t=i/n,w=Math.min(1,t*5);
    out.push([from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t+w*(Math.sin(t*23+lean)*70+Math.sin(t*61+lean*2)*34+Math.sin(t*137)*14)])}return out};
  const first=keep[0],last=keep[keep.length-1],far=b.x0-900;
  return [...keep,...run(last,[far,last[1]+260],1),...run([far,first[1]-420],first,4).slice(0,-1)];
}

/* ---------- what the map may show ---------- */
// The kinds of P.places this map draws in a way of its own. Any other entry the city adds gets a plain drawing and its own name.
const KNOWN=new Set(['setil',   // (the country's barns and stables: setil.js)
  'palace','library','barbitseum','tega','school','college','quad','square','mosaic','market','oboras','belltower','well','fountain','gate','wall','walltower','townmark','door','spring','waterfall','quay','bridge','sercie']);
// NEVER on the map: the dragon and its clearing, street events, the curiosities, catacombs and the ways into them, the palace's private
// court, and anything flagged hidden or secret. An entry whose words say any of that is left out altogether.
const NEVER=/dragon|\bden\b|lair|clearing|catacomb|crypt|ossuar|undercroft|sewer|curio|\bevents?\b|aritea|\bcourt(yard)?\b|hidden|secret/i;
// (one exception: the Dragon Post's offices, which say so over their doors. Only those words, and only on those sites)
const never=(p,v)=>NEVER.test(p.site?.startsWith('post-')?v.replace(/\bDragon Post\b/g,''):v);
export const hush=p=>!p||!!p.hidden||!!p.secret||Object.entries(p).some(([k,v])=>typeof v==='string'?never(p,v):!!v&&NEVER.test(k));
export const buildings=P=>P.places.filter(p=>!hush(p));
const titled=v=>String(v||'').replace(/([a-z])([A-Z])/g,'$1 $2').split(/[\s_.-]+/).filter(Boolean).map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
const givenName=p=>p.name||p.label||p.title||signName(p.sign)||'';
// the entries this map knows nothing about: {p,x,z,w,d,round,open,name}. A name it cannot read off the entry comes from the entry's kind,
// and only for something with a footprint; whatever has no name and no footprint is not a building
export function others(P){
  const out=[];
  for(const p of buildings(P)){
    if(KNOWN.has(p.id))continue;
    const w=p.w||(p.r?p.r*2:0),d=p.d||(p.r?p.r*2:0),id=['building','landmark','place'].includes(p.id)?p.kind:p.id;
    const name=givenName(p)||sign(p.id)||(w&&d?titled(id):'');
    if(!name&&!(w&&d)||never(p,name))continue;
    out.push({p,x:p.x,z:p.z,w,d,round:!p.w&&!!p.r,open:!!p.open||/cemeter|grave|burial|garden|park|orchard|field/i.test(id+' '+name),name});
  }
  return out;
}

// where the village's cart and ferry call: {name,x,z,away: out on the island}
export const stopsOfVillage=P=>[...(P.cart?.stops||[]).filter(s=>s.id!=='gate').map(s=>({name:sign(s.key),x:s.x,z:s.z,away:s.id==='village'})),...(P.cove?.stops||[]).map((s,i)=>({name:sign(s.key),x:s.x,z:s.z,away:i>0}))];
// every named place: {name, x, z, kind, r (how far off one is still "at" it)}
export function places(P){
  const out=[],add=(kind,name,x,z,r=40)=>{if(name)out.push({kind,name,x,z,r})};
  const at=id=>buildings(P).find(p=>p.id===id);
  const palace=at('palace');if(palace)add('palace','The Palace',palace.x,palace.z,Math.max(palace.w,palace.d)*.6);
  const gate=at('gate');if(gate)add('gate',sign('westgate'),gate.x,gate.z,40);
  const square=at('square');if(square)add('square',sign('square'),square.x,square.z,Math.max(square.w,square.d)*.6);
  const h=M.HARBOR[M.HARBOR.length>>1];add('harbor',sign('harbor'),h[0],h[1],220);
  const bar=at('barbitseum');if(bar)add('great',sign('barbitseum'),bar.x,bar.z,(bar.r||90)+25);
  const lib=at('library');if(lib)add('great',sign('library'),lib.x,lib.z,Math.max(lib.w,lib.d)*.6);
  const tega=at('tega');if(tega)add('great',sign('tega'),tega.x,tega.z,45);
  for(const m of P.markets||[])add('market',sign(m.trade==='fish'?'fishmarket':'m.'+m.trade),m.x,m.z,Math.max(m.w,m.d)*.7);
  const door=at('door');if(door)add('door','The Door',door.x,door.z,30);
  // where the lake ferries call
  for(const s of P.coach?.stops||[])add('other',sign(s.key),s.x,s.z,30);
  for(const s of P.ferry?.stops||[])if(s.isle)add('isle',sign(s.key),s.isle.x,s.isle.z,s.isle.r*1.1+20);else add('other',sign(s.key),s.x,s.z,30);
  // and what goes to the village on the island and back: this end of it (the other is on the island's sheet, setil.js)
  for(const s of stopsOfVillage(P))if(!s.away)add('other',s.name,s.x,s.z,30);
  // where mounts are sold, by the board over the stalls
  if(P.solidsOf)for(const y of yardsOf(P))add('other',y.name,y.x,y.z,18);
  // a school or a tower of the college that the city has given a name of its own
  for(const p of buildings(P))if(KNOWN.has(p.id)&&p.id!=='tega'&&p.name&&!never(p,p.name))add('other',p.name,p.x,p.z,Math.max(p.w||0,p.d||0,60)*.6);
  for(const o of others(P))add('other',o.name,o.x,o.z,Math.max(o.w,o.d,60)*.6);
  return out;
}
// the walk-in shops and taverns, by the names over their doors
// `family`: the sign over the door carries a family's name, not just the trade's word
// (those of the village out on the island are on its own sheet: setil.js)
export const stores=(P,village=false)=>(P.stores||[]).filter(s=>!!s.village===village&&!hush(s)).map(s=>({kind:s.kind,name:signName(s.sign),family:!!s.sign?.startsWith('f.'),x:s.x,z:s.z,w:s.w,d:s.d,yaw:s.yaw})).filter(s=>s.name);
export const RING_NAME=sign('ring');
// the streets that have a name, to be lettered along their course: {name,line}. (A street's id is not a sign's key: the harbor's
// street is not called "Harbor", so only the ring road and a 'road.<id>' sign count.)
export const namedRoads=P=>(P.roads||[]).filter(r=>!hush(r)).map(r=>({name:r.name||(r.id==='ring'?RING_NAME:sign('road.'+r.id)),line:r.pts})).filter(r=>r.name&&!NEVER.test(r.name));

// one name a district, laid along its buildings: {kind,name,x,z,angle (radians, screen clockwise),bend (meters),span (meters)}
export function districtLabels(P){
  const by=new Map(),L=P.lots,CELL=200;
  for(let i=0;i<L.length;i+=LOT){
    const kind=KIND_NAMES[L[i+9]];if(!districtName(kind))continue;
    if(!by.has(kind))by.set(kind,new Map());
    const cells=by.get(kind),key=Math.floor(L[i]/CELL)*4096+Math.floor(L[i+1]/CELL);
    if(!cells.has(key))cells.set(key,[]);cells.get(key).push([L[i],L[i+1]]);
  }
  const out=[];
  for(const [kind,cells] of by){
    // the largest patch of the district (cells that touch)
    const seen=new Set();let best=[];
    for(const start of cells.keys()){
      if(seen.has(start))continue;seen.add(start);const stack=[start],pts=[];
      while(stack.length){const k=stack.pop();pts.push(...cells.get(k));
        for(const d of [1,-1,4096,-4096,4097,4095,-4097,-4095])if(cells.has(k+d)&&!seen.has(k+d)){seen.add(k+d);stack.push(k+d)}}
      if(pts.length>best.length)best=pts;
    }
    if(best.length<20)continue;
    let x=0,z=0;for(const p of best){x+=p[0];z+=p[1]}x/=best.length;z/=best.length;
    let xx=0,zz=0,xz=0;for(const p of best){const a=p[0]-x,b=p[1]-z;xx+=a*a;zz+=b*b;xz+=a*b}
    let angle=Math.atan2(2*xz,xx-zz)/2;
    angle=Math.max(-.7,Math.min(.7,angle));   // lettering stays readable
    const c=Math.cos(angle),s=Math.sin(angle);
    // the long way through the patch, and how it bows
    const uv=best.map(p=>[(p[0]-x)*c+(p[1]-z)*s,-(p[0]-x)*s+(p[1]-z)*c]),us=uv.map(p=>p[0]).sort((a,b)=>a-b);
    const span=us[us.length*.93|0]-us[us.length*.07|0],half=span/2||1;
    let num=0,den=0;const mean=uv.reduce((a,p)=>a+(p[0]/half)**2,0)/uv.length;
    for(const [u,v] of uv){const q=(u/half)**2-mean;num+=q*v;den+=q*q}
    const bend=Math.max(-.16,Math.min(.16,(den?num/den:0)/span))*span;
    out.push({kind,name:districtName(kind),x,z,angle,bend,span,weight:best.length});
  }
  return out.sort((a,b)=>b.weight-a.weight);
}

const SHOPWORDS={Baker:"a baker's",Butcher:"a butcher's",Fishmonger:"a fishmonger's",Cloth:'a cloth shop',Potter:"a potter's",Bookbinder:"a bookbinder's",Smith:'a smithy',Lanterns:'a lantern shop',
  Apothecary:"an apothecary's",Vintner:"a vintner's",Jeweler:"a jeweler's",Armorer:"an armorer's",Ropemaker:"a ropemaker's",Secondhand:'a secondhand shop',Flowers:'a flower shop',Barber:"a barber's"};
const COMPASS=['north','northeast','east','southeast','south','southwest','west','northwest'];
export const bearing=(dx,dz)=>COMPASS[(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8];
function lineDistance(x,z,pts){
  let best=1e9;
  for(let i=2;i<pts.length;i+=2){const ax=pts[i-2],az=pts[i-1],dx=pts[i]-ax,dz=pts[i+1]-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t))}
  return best;
}
// where the player is, in words: {district, near, text}
export function locate(P,x,z){
  const kind=P.districtAt(x,z),gate=P.places.find(p=>p.id==='gate'),west=gate&&x<gate.x-40;
  const afloat=P.shoreAt(x,z)<0&&!(P.deckAt?.(x,z)!==null&&P.deckAt);
  const where=west?'in the country west of the West Gate':afloat?(P.float?.at(x,z)??null)!==null?'out on Koran Lake':'out over Koran Lake':inDistrict(kind);
  const say=(lead,near)=>({district:west||afloat?'':districtName(kind),near,text:'You are '+[lead,near].filter(Boolean).join(', ')+'.'});
  const store=P.storeAt?.(x,z);
  if(store&&signName(store.sign))return say('inside '+signName(store.sign),where);
  const list=places(P).concat(stores(P).map(s=>({...s,r:22})));
  // the closest thing one is at, measured by how far into its ground; else the nearest named place and which way it lies
  let at=null,score=1,far=null,best=1e9;
  for(const p of list){const d=Math.hypot(p.x-x,p.z-z),q=d/p.r;if(q<score){score=q;at=p}if(d<best&&p.kind!=='tavern'&&p.kind!=='shop'){best=d;far=p}}
  const spoken=p=>SHOPWORDS[p.name]||(/^the /i.test(p.name)?'the '+p.name.slice(4):p.kind==='shop'||p.kind==='tavern'||p.kind==='isle'||p.name==='Tega School'?p.name:'the '+p.name);
  const ring=P.roads?.find(r=>r.id==='ring'),onRing=ring&&!at&&lineDistance(x,z,ring.pts)<14;
  // beside or beyond the gate itself, "west of the West Gate" would be said twice over
  const lead=p=>west&&p?.kind==='gate'?'out in the country':where;
  if(at)return say(lead(at),'near '+spoken(at));
  if(onRing)return say(where,'on '+RING_NAME);
  if(!far)return say(where||'in Aritor','');
  const m=Math.max(10,Math.round(best/10)*10),dist=m>=1000?(m/1000).toFixed(1)+' km':m+' m';
  return say(lead(far),dist+' '+bearing(x-far.x,z-far.z)+' of '+spoken(far));
}
