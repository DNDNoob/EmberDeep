// What can be used once in a race (src/kart/shop.js, ITEMS), as rules: what each does to the kart that uses it, what is left lying on the road, what flies up
// it, and what happens to whoever is hit. No THREE, no page. race.js calls stepItems once a step; whatever happened is in R.events for the view.
//   use(R,c)            the item c has picked is used up       hear(R,e)   the same, from a friend's machine
//   Every machine decides hits only for the karts it drives itself (drives), and tells the others.
import {TRACK,ROAD,road,roadY,wrapS} from './track.js';
import {ITEM} from './shop.js';

const {N,ds}=TRACK,LIFE=60,ARMED=0.5,GRACE=2.2,REACH={popcorn:1.7,floss:1.9,jack:1.5,pie:1.7};
export const SPIN=0.95,HONK=14;
export const drives=(R,c)=>c.kind!=='friend'&&!(R.net&&c.kind==='cpu');
const boosted=(c,s)=>{c.boost=Math.max(c.boost,s*c.mod.boost)};
/** The nearest kart up the road from p, within so many meters. */
export const aheadOf=(R,p,far,not)=>{let best=null,b=far;for(const o of R.karts){if(o===not||o.done)continue;const g=(o.p-p)*ds;if(g>1&&g<b){b=g;best=o}}return best};
const note=(R,e)=>{R.events.push(e);return e};

/** Something goes wrong for c. by: whoever did it. Returns what the others need to hear, or null when it did not take. */
export function hit(R,c,kind,by=-1,id=0){
  if(kind!=='floss'&&R.t<(c.safe||0)&&!c.shield)return null;
  if(c.shield>0){c.shield=0;c.safe=R.t+1;return note(R,{type:'hit',slot:c.slot,k:'pop',id,by})}
  c.drift=0;c.charge=0;
  if(kind==='popcorn'){c.spin=SPIN;c.v*=0.6;c.boost=0}
  else if(kind==='jack'){c.spin=SPIN;c.v*=0.5;c.boost=0;c.vy=8.2;c.air=true;c.up=0}
  else if(kind==='pie'){c.blind=3.2;c.v*=0.7}
  else if(kind==='horn'){c.v*=0.68;c.boost=0;c.fright=0.7}
  else if(kind==='floss'){const fresh=!(c.sticky>0);c.sticky=1.6;c.boost=0;if(!fresh)return null;return note(R,{type:'hit',slot:c.slot,k:kind,id,by})}
  c.safe=R.t+GRACE;return note(R,{type:'hit',slot:c.slot,k:kind,id,by});
}
const honk=(R,c)=>{for(const o of R.karts)if(o!==c&&drives(R,o)&&!o.done&&Math.hypot(o.x-c.x,o.z-c.z)<HONK&&hit(R,o,'horn',c.slot)&&o.fright){const s=Math.sign(Math.cos(c.a)*(o.x-c.x)+Math.sin(c.a)*(o.z-c.z))||1;o.bx+=Math.cos(c.a)*s*6;o.bz+=Math.sin(c.a)*s*6}};
const lay=(R,e)=>{if(R.things.some(t=>t.id===e.id))return;R.things.push({id:e.id,k:e.k,x:e.x,z:e.z,i:e.i,d:e.d,p:e.p,v:e.v,by:e.slot,y:roadY(e.i,e.d),born:R.t})};
/** c uses the item it has picked. Returns {slot,k,...} to tell the others, or null. */
export function use(R,c){
  if(R.phase!=='race'||c.done||!c.pack.length||c.spin>0)return null;const k=c.pack[c.pick]||c.pack[0],q=road(c.i,c.d),e={type:'use',slot:c.slot,k,id:0,x:c.x,z:c.z,i:c.i,d:c.d,p:c.p,v:0};
  if(k==='magnet'){const o=aheadOf(R,c.p,70,c);if(!o)return null;e.v=o.slot}
  c.pack.splice(c.pack.indexOf(k),1);c.pick=0;
  if(ITEM[k].trap){const i=wrapS(c.i-2.6/ds),r=road(i,c.d);Object.assign(e,{id:c.slot*1000+ ++R.laid,x:r.x,z:r.z,i});lay(R,e)}
  else if(k==='pie'){Object.assign(e,{id:c.slot*1000+ ++R.laid,x:q.x,z:q.z,p:c.p+2.4/ds,v:Math.max(27,c.v+14)});lay(R,e)}
  effect(R,c,e);return note(R,e);
}
/** What it does to its own kart, and to those around it. */
function effect(R,c,e){
  const k=e.k,own=drives(R,c);if(k==='lucky')c.lucky=true;
  if(own){
    if(k==='soda'){boosted(c,2.4);c.fizz=c.boost;c.shoved=R.t;c.shove=3}
    else if(k==='bubble')c.shield=10;
    else if(k==='pogo'){c.vy=9.4;c.air=true;c.up=0;c.pogo=true;c.drift=0;c.charge=0}
    else if(k==='magnet')c.pull={t:3,to:e.v};
  }
  if(k==='horn')honk(R,c);
  if(k==='magnet'){const o=R.karts[e.v];if(o&&drives(R,o)){if(o.shield>0)hit(R,o,'magnet',c.slot);else o.drag=3}}
}
/** From a friend's machine: {a:'use',s,k,id,x,z,i,d,p,v} or {a:'hit',s,k,id}. */
export function hear(R,q){
  const c=R.karts[q.s];if(!c)return;
  if(q.a==='use'){const e={type:'use',slot:q.s,k:q.k,id:q.id,x:q.x,z:q.z,i:wrapS(q.i),d:q.d,p:q.p,v:q.v,far:true};if(q.id)lay(R,e);effect(R,c,e);note(R,e)}
  else{take(R,q.id,q.k);note(R,{type:'hit',slot:q.s,k:q.k,id:q.id,far:true})}
}
const take=(R,id)=>{const i=R.things.findIndex(t=>t.id===id);if(i>=0&&R.things[i].k!=='floss')R.things.splice(i,1)};
export function stepItems(R,dt){
  for(const c of R.karts){
    for(const k of ['shield','blind','sticky','drag','fright','fizz'])if(c[k]>0)c[k]=Math.max(0,c[k]-dt);
    if(c.pull&&(c.pull.t-=dt)<=0)c.pull=null;
  }
  for(let j=R.things.length-1;j>=0;j--){
    const t=R.things[j],age=R.t-t.born;let gone=age>(t.k==='pie'?3.6:t.k==='floss'?26:LIFE);
    if(t.k==='pie'){
      const o=aheadOf(R,t.p-2/ds,45,R.karts[t.by]);t.p+=t.v*dt/ds;t.i=wrapS(t.i+t.v*dt/ds);if(o)t.d+=Math.max(-7*dt,Math.min(7*dt,o.d-t.d));const q=road(t.i,t.d);t.x=q.x;t.z=q.z;t.y=q.y+0.85;
    }
    if(!gone&&(t.k==='pie'||age>ARMED))for(const c of R.karts){
      if(!drives(R,c)||c.done||t.k==='pie'&&c.slot===t.by||c.y-(t.k==='pie'?t.y-0.85:t.y)>(t.k==='pie'?1.6:0.8)||Math.hypot(c.x-t.x,c.z-t.z)>REACH[t.k])continue;
      const e=hit(R,c,t.k,t.by,t.id);if(e&&t.k!=='floss'){gone=true;break}
    }
    if(gone){const at=R.things.indexOf(t);if(at>=0)R.things.splice(at,1)}
  }
}
/** What the computer does with what it carries: now and then, and only when there is a reason. */
export function plan(R,c){
  if(!c.pack.length||R.t<(c.idea??=11+R.rng()*16)||c.done)return;c.idea=R.t+0.7+R.rng()*1.4;
  const k=c.pack[0],near=(a,b)=>R.karts.some(o=>{const g=(o.p-c.p)*ds;return o!==c&&!o.done&&g>a&&g<b}),bend=Math.abs(TRACK.k[Math.floor(wrapS(c.i+14/ds))]);
  const now=k==='soda'?bend<0.012:ITEM[k].trap?near(-18,-3):k==='pie'?near(7,34):k==='horn'?near(-9,9):k==='magnet'?near(12,60):k==='pogo'?R.things.some(t=>{const g=((t.i-c.i+N)%N)*ds;return t.by!==c.slot&&g>2&&g<11&&Math.abs(t.d-c.d)<2}):k==='bubble'?near(-12,12):false;
  if(now)use(R,c);
}
/** Sideways, to miss what is lying ahead. The sharper ones see it; now and then nobody does. */
export function dodge(R,c){let s=0;for(const t of R.things){if(t.k==='pie'||(t.id*7+c.slot*3)%5<1)continue;const g=((t.i-c.i+N)%N)*ds;if(g>1&&g<17&&Math.abs(t.d-c.d)<2)s+=(t.d>c.d||t.d>ROAD-2?-1:1)*2.4}return s}
export const CPU_ITEMS=['soda','popcorn','pie','floss','bubble','horn','jack','magnet','pogo'];
