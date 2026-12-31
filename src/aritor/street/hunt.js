// Hunting (docs/aritor.md "Crime and hunting"): which animals can be hurt, a blow or an arrow among them, the one that lies where it fell, and what
// is taken from it. It works on the haunts that are awake (../fauna/); the taken and the killed stay gone until the next city day. No THREE.
//   createHunt({fauna,tally,say,snd,gift,room,xp}) -> {strike(me,reach), ray(eye,dir,max), hit(t,dmg,from) -> {killed,wild,kind}, scare(x,z,r),
//     beside(me), take(t), near(me,r), dispose()}
import {KINDS} from '../fauna/minds.js';
import {ANIMALS,rayHit} from './rules.js';

const PLACE=new Set(['tree','roost','stall']);
export function createHunt({fauna,tally,say=()=>{},snd=()=>{},gift=()=>false,room=()=>0,xp=()=>{}}){
  const key=(H,a)=>H.id+':'+a.i;
  // a haunt woken again is without those gone today
  if(fauna){fauna.gone=(H,a)=>tally.now().gone.has(key(H,a));for(const L of fauna.live.values())for(const a of L.beasts)if(fauna.gone(L.haunt,a))a.on=false}
  function* beasts(){
    if(fauna)for(const L of fauna.live.values())if(!PLACE.has(L.haunt.kind))for(const a of L.beasts)if(a.on&&Object.prototype.hasOwnProperty.call(ANIMALS,a.kind))yield {L,a};
  }
  // nose to tail: half its length, half its width, and how high it stands
  const size=a=>{const K=KINDS[a.kind];return {l:(K.len-K.r)*a.scale,r:K.r*a.scale,h:K.tall*a.scale}};
  // how far (x,z) is from its body, and the nearest point of it
  function reachTo(a,x,z){
    const {l,r}=size(a),sx=-Math.sin(a.yaw),sz=-Math.cos(a.yaw),k=Math.max(-l,Math.min(l,(x-a.x)*sx+(z-a.z)*sz)),px=a.x+sx*k,pz=a.z+sz*k;
    return {d:Math.max(0,Math.hypot(x-px,z-pz)-r),x:px,z:pz};
  }
  // the nearest in front within reach of a blow
  function strike(me,reach){
    let best=null;
    for(const t of beasts()){if(t.a.dead||Math.abs(t.a.y-me.y)>1.7)continue;const q=reachTo(t.a,me.x,me.z),dx=q.x-me.x,dz=q.z-me.z,l=Math.hypot(dx,dz);
      if(q.d>reach||l>0.3&&(dx*me.fx+dz*me.fz)/l<0.6)continue;if(!best||q.d<best.d)best={...t,d:q.d}}
    return best;
  }
  function ray(eye,dir,max){
    let best=null;
    for(const t of beasts()){if(t.a.dead)continue;const {l,r,h}=size(t.a),sx=-Math.sin(t.a.yaw),sz=-Math.cos(t.a.yaw);
      for(const k of [-l,0,l]){const at=rayHit(eye,dir,t.a.x+sx*k,t.a.z+sz*k,t.a.y,Math.max(r,0.2),Math.max(h,0.35));if(at!==null&&at<max){max=at;best={...t,t:at}}}}
    return best;
  }
  // shy ones near a blow or an arrow bolt; a herd that has been hit all goes
  function scare(x,z,r,hit=null){
    if(!fauna)return;
    for(const L of fauna.live.values()){
      if(PLACE.has(L.haunt.kind))continue;
      if(L===hit)fauna.minds.scare(L,x,z,()=>true);
      else if(L.beasts.some(a=>a.on&&Math.hypot(a.x-x,a.z-z)<r))fauna.minds.scare(L,x,z,a=>KINDS[a.kind].shy[1]>=8&&Math.hypot(a.x-x,a.z-z)<r);
    }
  }
  function hit(t,dmg,from){
    const {L,a}=t,A=ANIMALS[a.kind];a.hp=(a.hp??A.hp)-dmg;
    const killed=a.hp<=0;
    if(killed){a.dead=true;a.v=0;a.going=false;a.act='stand';Object.assign(a.gait,{clip:'dead',f:0,k:1,was:undefined});const s=tally.now();s.gone.add(key(L.haunt,a));tally.keep()}
    else a.slow=0.7;
    scare(from.x,from.z,6,L);
    return {killed,wild:!!A.wild,kind:a.kind};
  }
  // one lying within a pace, to be taken
  function beside(me){
    for(const t of beasts()){if(!t.a.dead)continue;const q=reachTo(t.a,me.x,me.z),dx=q.x-me.x,dz=q.z-me.z,l=Math.hypot(dx,dz);
      if(q.d<1.3&&Math.abs(t.a.y-me.y)<1.7&&(l<0.5||(dx*me.fx+dz*me.fz)/l>0.3))return t}
    return null;
  }
  function take({a}){
    const A=ANIMALS[a.kind];if(!a.on||!a.dead)return;
    if(room()<A.goods.length){say('Your pack has no room for it. You leave it where it lies.',3.5);return}
    for(const g of A.goods)if(!gift(g))return;
    a.on=false;snd('voxelLeaf');if(A.wild)xp('survival',A.xp);
    say(A.goods.length>1?'You take the meat and the hide.':'You take the meat.',3);
  }
  // is there anything to strike close by
  function near(me,r){for(const t of beasts())if(!t.a.dead&&Math.hypot(t.a.x-me.x,t.a.z-me.z)<r&&Math.abs(t.a.y-me.y)<1.7)return true;return false}
  return {strike,ray,hit,scare,beside,take,near,dispose(){if(fauna)fauna.gone=null}};
}
