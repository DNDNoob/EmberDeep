// Hunting (docs/aritor.md "Crime and hunting"): every animal about, wherever it lives (the haunts of ../fauna/, padayipms, tidewalkers, the
// beasts in harness, riders' and tied horses), a blow or an arrow among them, the one that lies where it fell, and what is taken from it. Who
// they are and what they give: quarry.js. The killed stay gone until the next city day. It moves itself by fauna.tick. No THREE.
//   createHunt({fauna,tally,say,snd,gift,room,xp,skill(id) -> rank,rng,trail(x,y,z)}) -> {strike(me,reach), ray(eye,dir,max),
//     hit(t,dmg,from,by?) -> {killed,wild,kind}, scare(x,z,r), beside(me), take(t), near(me,r), keyOf(t), find(key), apply(key,state),
//     release(key), join(party), dispose()}  (by {rank}: a friend's blow, whose xp is theirs: it comes back as .xp. party.js)
//   t: {a (the body: x,y,z,yaw), kind, src, L?, d (strike) | t (ray)}   wild (of hit): nobody's, so no theft
//   state: {x,y,z,yaw,hp,dead,gone,kind}, as another player tells it
import {KINDS} from '../fauna/minds.js';
import {ANIMALS,BODY,GOT} from './quarry.js';
import {rayHit,BOW} from './rules.js';
import {HUNTING,has} from './perks.js';
import {GOODS} from '../trade/goods.js';
import {PELT,peltTint} from '../../assets/aritor-beasts.js';

// how long the bow takes to draw
export const drawWait=rank=>has(rank,HUNTING.draw)?HUNTING.drawWait:BOW.wait;
const LONG=15,TRAIL={every:1.2,secs:40},POOL=new Set(['padayipm','tidewalker']);
const known=k=>Object.prototype.hasOwnProperty.call(ANIMALS,k),many=Math.random().toString(36).slice(2,7);

export function createHunt({fauna,tally,say=()=>{},snd=()=>{},gift=()=>false,room=()=>0,xp=()=>{},skill=()=>0,rng=Math.random,trail=()=>{}}){
  const falls=[],trails=[],stands=new Set(),lost=new Set();let serial=0,gone_=false,others=null;
  const wild=()=>fauna?.wild;
  const gone=k=>tally.now().gone.has(k),remember=k=>{tally.now().gone.add(k);tally.keep()};
  // a haunt woken again is without those gone today, and so are the rails, the riders and the carriages
  if(fauna){
    fauna.gone=(H,a)=>gone(H.id+':'+a.i);
    for(const L of fauna.live.values())for(const a of L.beasts)if(fauna.gone(L.haunt,a))a.on=false;
    fauna.tick=tick;const W=wild();if(W){W.herd.gone=gone;if(W.coaches)W.coaches.gone=c=>gone('coach:'+c.k)}
  }
  function* bodies(){
    if(!fauna)return;
    for(const L of fauna.live.values())for(const a of L.beasts)if(a.on&&known(a.kind))yield {a,kind:a.kind,src:'haunt',L};
    for(const a of stands)if(a.on)yield {a,kind:a.kind,src:'stand'};
    const W=wild();if(!W)return;
    for(const a of W.pady.list)if(a.on)yield {a,kind:'padayipm',src:'pady'};
    for(const a of W.tides)if(a.on)yield {a,kind:'tidewalker',src:'tide'};
    for(const a of W.herd.beasts)if(a.on&&!a.taken)yield {a,kind:'bruskav',src:'cart'};
    for(const a of W.herd.mounts)if(a.on&&!a.taken&&Number.isFinite(a.x))yield {a,kind:'horse',src:'rider'};
    for(const a of W.herd.tied)if(a.shown&&!a.taken)yield {a,kind:'horse',src:'tied'};
    for(const c of W.coaches?.list||[])if(c.near&&!c.beast.taken)yield {a:c.beast,kind:'bruskav',src:'coach',c};
  }
  // the name it goes by; one that means the same animal to everybody (or after a reload) is `lasting`
  function keyOf(t){
    const a=t.a;
    if(t.src==='haunt')return t.L.haunt.id+':'+a.i;
    if(t.src==='tied')return a.key;
    if(t.src==='rider')return 'rider:'+a.key;
    if(t.src==='coach')return 'coach:'+a.k;
    return a.hid||(a.hid=t.kind+'#'+many+'.'+(++serial));
  }
  const lasting=key=>!key.includes('#');
  const find=key=>{for(const t of bodies())if(keyOf(t)===key)return t;return null};

  // nose to tail: half its length, half its width, and how high it stands
  const size=({a,kind})=>{const B=BODY[kind],K=B||KINDS[kind],s=a.scale||1;return {l:(B?K.len:K.len-K.r)*s,r:K.r*s,h:K.tall*s}};
  // how far (x,z) is from its body, and the nearest point of it
  function reachTo(t,x,z){
    const a=t.a,{l,r}=size(t),sx=-Math.sin(a.yaw),sz=-Math.cos(a.yaw),k=Math.max(-l,Math.min(l,(x-a.x)*sx+(z-a.z)*sz)),px=a.x+sx*k,pz=a.z+sz*k;
    return {d:Math.max(0,Math.hypot(x-px,z-pz)-r),x:px,z:pz};
  }
  // the nearest in front within reach of a blow
  function strike(me,reach){
    let best=null;
    for(const t of bodies()){if(t.a.dead||Math.abs(t.a.y-me.y)>1.7)continue;const q=reachTo(t,me.x,me.z),dx=q.x-me.x,dz=q.z-me.z,l=Math.hypot(dx,dz);
      if(q.d>reach||l>0.3&&(dx*me.fx+dz*me.fz)/l<0.6)continue;if(!best||q.d<best.d)best={...t,d:q.d}}
    return best;
  }
  function ray(eye,dir,max){
    let best=null;
    for(const t of bodies()){if(t.a.dead)continue;const {l,r,h}=size(t),a=t.a,sx=-Math.sin(a.yaw),sz=-Math.cos(a.yaw),
      // (one on a trunk: the arrow has it before the bark does)
      pad=t.L?.haunt.kind==='tree'?0.45:0;
      for(const k of [-l,0,l]){const at=rayHit(eye,dir,a.x+sx*k,a.z+sz*k,a.y,Math.max(r,0.2),Math.max(h,0.35));if(at!==null&&at-pad<max){max=at-pad;best={...t,t:max}}}}
    return best;
  }
  // shy ones near a blow or an arrow bolt; a herd that has been hit all goes
  function scare(x,z,r,hit=null){
    if(!fauna)return;
    for(const L of fauna.live.values()){
      const still=L.haunt.kind==='tree'||L.haunt.kind==='roost';
      if(L===hit)fauna.minds.scare(L,x,z,()=>true);
      else if(L.beasts.some(a=>a.on&&Math.hypot(a.x-x,a.z-z)<r))fauna.minds.scare(L,x,z,a=>(still||KINDS[a.kind].shy[1]>=8)&&Math.hypot(a.x-x,a.z-z)<r);
    }
    const W=wild();if(!W)return;
    for(const p of W.pady.list)if(p.on&&!p.dead&&!p.puppet&&p.hp===undefined&&Math.hypot(p.x-x,p.z-z)<r&&p.leg?.t==='rest')W.pady.flee(p,x,z);
    for(const c of W.tides)if(c.on&&!c.dead&&Math.hypot(c.x-x,c.z-z)<r){c.flee=3;c.from={x,z}}
  }
  // has it noticed anybody (or been hurt already)?
  const noticed=({a,kind,L})=>a.hp!==undefined||a.wary>0||L?.alarm>0||a.spur>0||a.flee>0||(kind==='padayipm'?a.clip==='run'||a.clip==='glide':!!L&&a.v>(KINDS[kind].pace?.[0]||1)*1.5);

  /* ---------- hurt, and felled ---------- */
  // where one that is up in the air (on a roof, a trunk, the wing) comes to lie
  function landing(a,far){
    const W=wild();if(!W||W.free(a.x,a.z,0.25))return [a.x,a.z];
    for(let r=0.5;r<=far;r+=r<6?0.5:2)for(let i=0;i<16;i++){const q=i/16*Math.PI*2,x=a.x+Math.sin(q)*r,z=a.z+Math.cos(q)*r;if(W.free(x,z,0.25))return [x,z]}
    return [a.x,a.z];
  }
  function die(t){
    const {a,kind,src}=t,W=wild();
    Object.assign(a,{dead:true,v:0,going:false,act:'stand',food:false,spur:0,toss:0,flee:0,air:false,wary:0,moving:false});
    if(src==='haunt'||src==='stand')Object.assign(a.gait,{clip:'dead',f:0,k:1,was:undefined});
    else if(src==='pady')Object.assign(a,{clip:'dead',f:0,k:1,was:null,legs:[],leg:null,site:null});
    if(W&&(src==='haunt'||src==='pady'||src==='stand')){
      const h=a.y-W.ground(a.x,a.z);
      if(h>0.2){const [x,z]=landing(a,kind==='dragon'?60:12),T=Math.max(0.3,Math.sqrt(2*h/9.8));falls.push({a,x,z,vx:(x-a.x)/T,vz:(z-a.z)/T,vy:0,left:T})}
      else{a.y=W.ground(a.x,a.z);a.rise=0}
    }
    const key=keyOf(t);if(lasting(key))remember(key);
  }
  function flee(t,from){
    const {a,kind,src,c}=t,W=wild();
    if(src==='haunt'){a.slow=0.7;if(kind==='dog'){a.keen=0;a.lost=60}}
    else if(src==='pady'){if(!a.puppet)W.pady.flee(a,from.x,from.z)}
    else if(src==='tide'){a.flee=4;a.from={x:from.x,z:from.z}}
    else if(src==='cart')a.spur=6;
    else if(src==='rider')W.herd.spur(a);
    else if(src==='tied')a.toss=4;
    else if(src==='coach')c.spur=5;
  }
  function hit(t,dmg,from,by=null){
    const {a,kind,L}=t,A=ANIMALS[kind],rank=by?by.rank:skill('hunting'),clean=a.hp===undefined,unaware=!noticed(t),far=Math.hypot(a.x-from.x,a.z-from.z)>LONG;
    // (a back-street cat is nobody's)
    const owned=!A.wild&&!(kind==='cat'&&L?.haunt.kind==='street');
    // (the haunt is a friend's to move: the blow goes to them, and they say what came of it)
    if(!by&&others?.lead(t)){others.beast(keyOf(t),dmg,from,rank);return {killed:false,wild:true,kind,sent:true}}
    if(!by)others?.hurt(keyOf(t));
    a.hp=(a.hp??A.hp)-dmg*(1+HUNTING.dmg*rank)*(has(rank,HUNTING.unaware)&&unaware?2:1);
    const killed=a.hp<=0,won=killed&&A.wild?Math.round(A.xp*(1+(clean?0.5:0)+(far?0.5:0))):0;
    if(killed){die(t);if(won&&!by)xp('hunting',won)}
    else{flee(t,from);if(!by&&has(rank,HUNTING.trail)&&!trails.some(q=>q.t.a===a))trails.push({t,x:a.x,z:a.z,left:TRAIL.secs})}
    scare(from.x,from.z,6,L);
    return {killed,wild:!owned,kind,xp:won};
  }
  function tick(dt){
    for(let i=falls.length-1;i>=0;i--){
      const F=falls[i],a=F.a,W=wild();
      if(!a.dead||!a.on){falls.splice(i,1);continue}
      F.vy-=9.8*dt;a.y+=F.vy*dt;a.rise*=Math.exp(-dt*8);const k=Math.min(dt,Math.max(0,F.left));F.left-=dt;a.x+=F.vx*k;a.z+=F.vz*k;
      const floor=W.ground(F.x,F.z);if(F.left<=0&&a.y<=floor){a.x=F.x;a.z=F.z;a.y=floor;a.rise=0;falls.splice(i,1);snd('aritorThud',{vol:0.4})}
    }
    // the trail of one that got away hurt
    for(let i=trails.length-1;i>=0;i--){
      const q=trails[i],a=q.t.a;
      if((q.left-=dt)<0||a.dead||a.on===false||a.hp===undefined){trails.splice(i,1);continue}
      if(Math.hypot(a.x-q.x,a.z-q.z)<TRAIL.every)continue;
      q.x=a.x;q.z=a.z;trail(a.x,a.air?wild()?.ground(a.x,a.z)??a.y:a.y,a.z);
    }
  }

  /* ---------- taken ---------- */
  // one lying within a pace with something to take
  function beside(me){
    for(const t of bodies()){if(!t.a.dead||!ANIMALS[t.kind].goods.length)continue;const q=reachTo(t,me.x,me.z),dx=q.x-me.x,dz=q.z-me.z,l=Math.hypot(dx,dz);
      if(q.d<1.3&&Math.abs(t.a.y-me.y)<1.7&&(l<0.5||(dx*me.fx+dz*me.fz)/l>0.3))return t}
    return null;
  }
  // what this one gives (settled the first time it is tried)
  function haul(kind){
    const A=ANIMALS[kind],rank=skill('hunting'),out=[...A.goods],hide=out.find(g=>GOODS[g].tags.includes('leather'));
    if(hide&&has(rank,HUNTING.clean)&&rng()<HUNTING.cleanOdds)out.push(hide);
    if(A.trophy&&has(rank,HUNTING.trophy)&&rng()<HUNTING.trophyOdds)out.push(A.trophy);
    return out;
  }
  const told=got=>{const n={};for(const g of got)n[g]=(n[g]||0)+1;const L=Object.entries(n).map(([g,k])=>GOT[g]?.[k>1?1:0]||GOODS[g].say);return L.length>1?L.slice(0,-1).join(', ')+' and '+L.at(-1):L[0]};
  function take(t){
    const {a,kind,src}=t,A=ANIMALS[kind];if(!a.dead||a.taken||a.on===false)return;
    const got=a.haul||(a.haul=haul(kind));
    if(!got.length)return;
    if(room()<got.length){say('Your pack has no room for it. You leave it where it lies.',3.5);return}
    for(const g of got)if(!gift(g))return;
    const key=keyOf(t);lost.add(key);a.taken=true;others?.took(key);
    if(src==='haunt'||src==='pady'||src==='tide'||src==='stand')a.on=false;
    if(src==='stand')drop(a);
    snd('voxelLeaf');
    if(A.wild){xp('survival',Math.round(A.xp/2));xp('hunting',Math.round(A.xp/2))}
    say('You take '+told(got)+'.',3);
  }
  // is there anything to strike close by
  function near(me,r){for(const t of bodies())if(!t.a.dead&&Math.hypot(t.a.x-me.x,t.a.z-me.z)<r&&Math.abs(t.a.y-me.y)<1.7)return true;return false}

  /* ---------- as another player tells it ---------- */
  function drop(a){stands.delete(a);fauna.guests.delete(a)}
  // a body of our own for one that is not about here
  function standIn(key,kind,s){
    const W=wild(),at={x:s.x,y:s.y??0,z:s.z,yaw:s.yaw||0,dead:false,taken:false,puppet:true,hid:key,hp:undefined,haul:undefined};
    if(POOL.has(kind)){
      const list=kind==='padayipm'?W?.pady.list:W?.tides,a=list?.find(q=>!q.on);if(!a)return null;
      Object.assign(a,at,{on:true,clip:'sit',f:0,k:1,was:null,rise:0,legs:[],leg:null,site:null,food:false,moving:false,flee:0,scale:a.scale||1});
      return {a,kind,src:kind==='padayipm'?'pady':'tide'};
    }
    if(!KINDS[kind])return null;
    const a={...at,kind,on:true,rise:0,scale:1,tint:PELT[kind]?peltTint(kind,0.4):0.4,variant:0,gait:{clip:'stand',f:0,k:1}};
    stands.add(a);fauna.guests.add(a);return {a,kind,src:'stand'};
  }
  // one a friend told of and has stopped telling of: ours no longer
  function release(key){
    const t=find(key);if(!t?.a.puppet)return;
    Object.assign(t.a,{on:false,puppet:false,dead:false,hp:undefined,hid:undefined,haul:undefined});if(t.src==='stand')drop(t.a);
  }
  function apply(key,s){
    if(!fauna||typeof key!=='string'||!s)return;
    let t=find(key);
    if(s.gone){
      lost.add(key);if(lasting(key))remember(key);
      if(t){Object.assign(t.a,{dead:true,taken:true});if(t.src!=='cart'&&t.src!=='rider'&&t.src!=='tied'&&t.src!=='coach')t.a.on=false;if(t.src==='stand')drop(t.a)}
      return;
    }
    if(!t){
      if(lost.has(key)||s.dead!==true&&lasting(key)&&gone(key)||!known(s.kind)||!Number.isFinite(s.x+s.z))return;
      t=standIn(key,s.kind,s);if(!t)return;
    }
    const a=t.a;
    if(t.src==='coach'){const q=t.c.line.project(s.x,s.z);if(q&&!a.dead)t.c.s=q.s}
    else if(Number.isFinite(s.x+s.z)){a.x=s.x;a.z=s.z;if(Number.isFinite(s.y))a.y=s.y}
    if(Number.isFinite(s.yaw))a.yaw=s.yaw;
    if(s.dead&&!a.dead)die(t);
    if(Number.isFinite(s.hp))a.hp=s.hp;
  }
  function dispose(){
    if(gone_)return;gone_=true;
    for(const a of [...stands])drop(a);falls.length=trails.length=0;
    if(!fauna)return;fauna.gone=fauna.tick=null;const W=wild();if(W){W.herd.gone=null;if(W.coaches)W.coaches.gone=null}
  }
  return {strike,ray,hit,scare,beside,take,near,keyOf,find,apply,release,join:p=>{others=p},reward:n=>xp('hunting',n),dispose};
}
