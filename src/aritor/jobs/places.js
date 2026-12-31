// From the name of a place in a job to somewhere in the city to stand: {x,z,y,r}. The same every visit. Pure (the plan only).
//   square, market:<trade>, person:<id>, quay:<n>, lamp:<n>, isle:<n> (the n-th ferry stop), the side quests' own (spots.js), or any P.places id
// A spot may also say where one looks from there (lx,lz).
import {SPOTS} from './spots.js';
import {questPlaces} from '../quest-places.js';
import {layoutFerry} from '../ferry.js';
import {isleOf} from '../isles.js';
import {toWorld} from '../plan.js';
import {chunkAt} from '../config.js';

export function createPlaces(P,book){
  const floor=(x,z)=>{const f=P.float?.at(x,z);if(f!==null&&f!==undefined)return f;const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  // foot: the height one stands at, when that matters (a roof): what ends below it is not in the way
  const blocked=(x,z,r=0.55,foot)=>{
    const hit=s=>{if(s.off||foot!==undefined&&(s.top<=foot+0.25||s.bot>foot+1.6))return false;const dx=x-s.x,dz=z-s.z;if(s.r!==undefined)return dx*dx+dz*dz<(s.r+r)**2;const c=Math.cos(s.yaw),n=Math.sin(s.yaw);return Math.abs(dx*c-dz*n)<s.w/2+r&&Math.abs(dx*n+dz*c)<s.d/2+r};
    if(P.solidsOf(chunkAt(x,z))?.some(hit))return true;
    let over=false;P.float?.near(x,z,s=>{over||=hit(s)});return over;
  };
  const dry=(x,z)=>P.float?.at(x,z)!=null||P.deckAt(x,z)!==null||P.shoreAt(x,z)>1;
  // (on an island not at its very rim: one has to be able to stand round the thing)
  const rim=(x,z)=>P.float?.at(x,z)!=null&&[[1.4,0],[-1.4,0],[0,1.4],[0,-1.4]].some(([a,b])=>P.float.at(x+a,z+b)==null);
  // the nearest clear, dry footing to (x,z)
  function free(x,z){
    for(let i=0;i<220;i++){const a=i*2.4,d=Math.sqrt(i)*0.8,px=x+Math.cos(a)*d*(i?1:0),pz=z+Math.sin(a)*d*(i?1:0);if(dry(px,pz)&&!rim(px,pz)&&!blocked(px,pz))return {x:px,z:pz}}
    return {x,z};
  }
  const quays=()=>{const m=P.markets.find(q=>q.trade==='fish')||P.place('square');return P.places.filter(p=>p.id==='quay').sort((a,b)=>Math.hypot(a.x-m.x,a.z-m.z)-Math.hypot(b.x-m.x,b.z-m.z))};
  let lamps=null;
  // three lanterns a walk apart, along the way from the square
  const lamp=n=>{
    if(!lamps){const s=P.place('square'),all=[];for(let i=0;i<P.lanterns.length;i+=4){const x=P.lanterns[i],z=P.lanterns[i+2],d=Math.hypot(x-s.x,z-s.z);if(d>55)all.push([d,x,z])}
      all.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);lamps=[];for(const [,x,z] of all){if(lamps.every(q=>Math.hypot(q.x-x,q.z-z)>25)){lamps.push({x,z});if(lamps.length===3)break}}}
    return lamps[n]||lamps[0];
  };
  const isle=n=>{const F=P.ferry||layoutFerry(P),s=F.stops[1+((n-1)%(F.stops.length-1))],I=s.isle,[x,z]=isleOf(I).landings[0].at(0,-7);return {x:I.x+x,z:I.z+z,isle:I}};
  const made=new Map();
  function raw(name){
    const [kind,arg]=String(name).split(':');
    if(SPOTS[kind])return SPOTS[kind](P,arg)||null;
    if(kind==='market'){const m=P.markets.find(q=>q.trade===arg)||P.markets[0];return {x:m.x,z:m.z}}
    if(kind==='person'){const p=book.people[arg];return p&&{x:p.x,z:p.z,exact:true}}
    if(kind==='quay'){const q=quays(),p=q[(+arg||0)%q.length];return p&&{x:p.x,z:p.z}}
    if(kind==='lamp')return lamp(+arg||0);
    if(kind==='isle')return isle(+arg||1);
    const p=P.place(kind);if(!p)return null;const [x,z]=toWorld(p,0,-(p.d||4)/2-3);return {x,z};
  }
  // off: [east, south] metres from the named place
  function at(name,off){
    const key=name+'|'+(off||'');let s=made.get(key);
    if(s===undefined){
      const q=raw(name)||raw('square');
      let {x,z}=q;if(off){x+=off[0];z+=off[1]}
      if(!q.exact||off){const f=free(x,z);x=f.x;z=f.z}
      made.set(key,s={x,z,r:q.r,lx:q.lx,lz:q.lz,isle:!!q.isle,fixed:q.y});
    }
    return {...s,y:s.fixed??floor(s.x,s.z)};
  }
  // which ferry stop serves a point: 0 the mainland. The small farm is reached from the island its bridge is on
  let F;
  function stopOf(p){
    F??=P.ferry||layoutFerry(P);
    const D=questPlaces(P).island;
    if(D&&Math.hypot(p.x-D.x,p.z-D.z)<D.isle.r+14)return F.stops.findIndex(s=>s.isle===D.isle.farm.host);
    return Math.max(0,F.stops.findIndex(s=>s.isle&&Math.hypot(p.x-s.isle.x,p.z-s.isle.z)<s.isle.r*1.05+3));
  }
  return {at,free,floor,blocked,stopOf,get stage(){return (F??=P.ferry||layoutFerry(P)).stage}};
}
