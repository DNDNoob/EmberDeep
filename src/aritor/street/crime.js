// The player's hand among the townspeople (docs/aritor.md "Crime and hunting"): pockets, blows, those struck (they flee, fight back or lie
// senseless, never dead), the player's own health, and a blow or an arrow among the animals (hunt.js). No THREE, no page: room.js builds it,
// people/society.js gives it the press for pockets and searching, view.js draws the arrow and the puffs. Only the player who does it sees it.
//   createCrime({P,life,book,society,hunt,tally,view,rng,say,snd,earn,setil,pay,put,xp,skill,crawler,weapon,gore,hurtFx,rumble}) ->
//     {update(dt,me,ctx), pocket(me,listed), beside(me), reaching(me), act(a,me,hour), offer(a), label, can, near(me), grip, arm, hud, fade, clear(), dispose()}
//   me: {x,y,z,yaw,pitch,fx,fz,crouch}   ctx: {hour, strike (held), able (on foot and free to strike), away (aloft, mounted, aboard, leaving), jumps, watching}
import {clearLine} from '../people/watch.js';
import {freeAt,go,face,route,yawTo,dist} from '../events/kit.js';
import {statMod} from '../../bazaar-rules.js';
import {MARK} from '../people/passers.js';
import {coinWords} from '../trade/coins.js';
import {chunkAt} from '../config.js';
import {toWorld} from '../plan.js';
import {clamp} from '../../lib/math.js';
import {strengthOf} from '../arena/script.js';
import {POCKET,SLEIGHT_XP,BOW,LAND,DOWN_SECS,FIGHT,HEAL,untouchable,turnedTo,facingOf,dimOf,noticeOdds,takings,purseKind,hpOf,fightsBack,armOf,strikeOf,rayHit} from './rules.js';

const FLEE=5,EYE=1.6,TALL=1.6;
const EMPTY='Their pocket is empty. People are holding their purses close today.';
const OFFER={pocket:'pick their pocket',search:'search their pockets',take:'take the meat and hide'};

export function createCrime({P,life,book,society,hunt=null,tally,view=null,rng=Math.random,say=()=>{},snd=()=>{},earn=()=>false,setil=()=>0,pay=()=>false,put=()=>{},
  xp=()=>{},skill=()=>0,crawler=()=>null,weapon=()=>null,gore=()=>false,hurtFx=()=>{},rumble=()=>{}}){
  const victims=new Map(),watch=society.watch;
  const ctx={free:(x,z,r)=>freeAt(P,x,z,r),ground:(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99)};
  let job=null,swing=null,was=false,since=1e9,arm='fists',clock=0,hp=null,hurtAt=1e9,fade=0,can=false,jumps=null,gone=false,here=null;
  const maxHp=()=>strengthOf(crawler()).hp;

  /* ---------- who is who ---------- */
  const bookKind=o=>book.people[o.person]?.kind||'';
  const keyOf=o=>o.id.startsWith('walk')?o.id+':'+o.body:o.id;
  const roof=q=>P.storeAt?.(q.x,q.z)||P.homeAt?.(q.x,q.z)||null,level=(o,me)=>Math.abs((o.y??me.y)-me.y)<1.7;
  const player=id=>{for(const g of life.guests||[])if(g.id===id)return true;return false};
  // may they be touched at all: a townsperson of the street's own, one we are already moving, or a guard giving chase
  const touchable=o=>!untouchable(o,bookKind(o))&&!player(o.id)&&!!(life.own(o.id)||victims.get(o.id)?.a||watch.actorOf(o.id));
  const lying=id=>{const s=victims.get(id)?.state;return s==='down'||s==='rise'};
  const sees=(o,me,range)=>dist(o,me)<=range&&level(o,me)&&!o.asleep&&!lying(o.id)&&!player(o.id)&&(dist(o,me)<3||turnedTo(o,me))&&clearLine(P,o.x,o.z,me.x,me.z);
  const onlookers=(me,range,but)=>life.near(me.x,me.z,range).filter(o=>o.id!==but&&sees(o,me,range));
  // a guard who sees it comes after them, whatever is on the books
  function guards(me,seers){for(const o of seers)if(o.faction&&!lying(o.id))watch.provoke(o.id,me)}
  const guardsSee=(me,but)=>guards(me,onlookers(me,14,but));
  const record=(kind,o,text,witnesses)=>society.record({kind,to:o.person&&!o.person.startsWith(MARK)?o.person:'',text,witnesses});
  const nameOf=o=>book.people[o.person]&&!o.person.startsWith(MARK)?society.web.shortOf(o.person):'a passer-by';

  /* ---------- pockets ---------- */
  // whoever's pocket is within reach of a crouching hand; listed: the reply list is open on them, and it has the press
  function pocket(me,listed=''){
    if(!me.crouch)return null;
    const s=tally.now(),under=roof(me);let best=null,score=-1e9;
    for(const o of life.near(me.x,me.z,POCKET.reach)){
      const d=dist(o,me),f=d<0.7?1:((o.x-me.x)*me.fx+(o.z-me.z)*me.fz)/d;
      if(o.busy||f<0.6||o.person&&o.person===listed||!level(o,me)||roof(o)!==under||s.picked.has(keyOf(o))||!touchable(o)||watch.actorOf(o.id))continue;
      if(f-d*0.15>score){score=f-d*0.15;best=o}
    }
    return best;
  }
  function lift(o){
    const s=tally.now(),n=Math.min(takings(purseKind(o,bookKind(o)),rng),POCKET.cap-s.took);
    if(n<=0||!earn(n))return 0;
    s.took+=n;return n;
  }
  const emptyLine=()=>tally.now().took>=POCKET.cap?EMPTY:'Their pocket is empty.';
  function resolve(o,me,hour){
    const s=tally.now(),kind=purseKind(o,bookKind(o)),dim=dimOf(hour);
    let dex=0;try{dex=crawler()?statMod(crawler(),'DEX'):0}catch{}
    const crowd=life.near(me.x,me.z,3).length>=4;
    const noticed=rng()<noticeOdds({facing:facingOf(o,me),dark:dim,crowd,rank:skill('sleight'),dex,kind:o.faction?o.kind:kind,asleep:o.asleep,today:s.picked.size});
    s.picked.add(keyOf(o));
    if(noticed){
      const seers=onlookers(me,12,o.id);
      life.attend?.(o.id,me.x,me.z,5);snd('aritorShout');society.cry(o,'steal','Thief! I felt that!');
      record('steal',o,'{name} was caught with a hand in the pocket of '+nameOf(o),[o.id,...seers.map(q=>q.id)]);
      xp('sleight',SLEIGHT_XP.caught);guards(me,o.faction?[o,...seers]:seers);
    }else{
      // whoever else is turned this way may still see it
      const seers=onlookers(me,6,o.id).filter(()=>rng()<0.3*dim*(crowd?0.65:1)),n=lift(o);
      if(n){snd('aritorCoin');xp('sleight',SLEIGHT_XP.took);say('You lift '+coinWords(n)+'.'+(seers.length?'':' Nobody calls out.'),3.5)}else say(emptyLine(),3.5);
      if(n||seers.length){record('steal',o,'{name} picked the pocket of '+nameOf(o),seers.map(q=>q.id));guards(me,seers)}
    }
    tally.keep();
  }

  /* ---------- somebody senseless ---------- */
  function beside(me){
    const s=tally.now();
    for(const v of victims.values()){
      if(v.state!=='down')continue;
      // (they lie on their back, the head this far behind where they stood)
      const sx=Math.sin(v.a.yaw),sz=Math.cos(v.a.yaw),k=clamp((me.x-v.a.x)*sx+(me.z-v.a.z)*sz,0,TALL),o={x:v.a.x+sx*k,y:v.a.y,z:v.a.z+sz*k},d=dist(o,me);
      if(d<POCKET.reach&&level(o,me)&&(d<0.7||((o.x-me.x)*me.fx+(o.z-me.z)*me.fz)/d>0.5)&&!s.picked.has(v.key))return {kind:'search',v};
    }
    const t=hunt?.beside(me);return t?{kind:'take',t}:null;
  }
  function search(v,me){
    const o=life.near(v.a.x,v.a.z,0.5).find(q=>q.id===v.id);if(!o)return;
    const n=lift(o),seers=onlookers(me,12,v.id);tally.now().picked.add(v.key);
    if(n){snd('aritorCoin');say('You find '+coinWords(n)+'.',3.5)}else say(emptyLine(),3.5);
    if(n||seers.length){record('rob',o,'{name} went through the pockets of '+nameOf(o)+' as they lay senseless',seers.map(q=>q.id));guards(me,seers)}
    tally.keep();
  }
  function act(a,me,hour){
    if(a.kind==='pocket'){if(!job)job={id:a.o.id,body:a.o.body,t:0,hour}}
    else if(a.kind==='search')search(a.v,me);
    else if(a.kind==='take')hunt.take(a.t);
  }

  /* ---------- moving somebody ---------- */
  function entry(o){
    let v=victims.get(o.id);
    if(!v){v={id:o.id,key:keyOf(o),kind:o.faction?o.kind:purseKind(o,bookKind(o)),max:hpOf(o.kind),a:null,state:'',t:0,struck:false,idle:0};v.hp=v.max;victims.set(o.id,v)}
    return v;
  }
  function hold(v,y){
    if(v.a)return true;
    const a=life.borrow(v.id);if(!a)return false;
    v.a=a;a.busy=true;a.lift=Number.isFinite(y)?y-a.y:0;v.home=[a.x,a.z,a.yaw];offSeat(v);return true;
  }
  // somebody on a bench or behind a table comes off it first, a step ahead or to a side, never into the player
  function offSeat(v){
    const a=v.a;v.step=null;if(ctx.free(a.x,a.z,0.2))return;
    for(const q of [0,0.8,-0.8,1.57,-1.57,3.14])for(const d of [0.45,0.65,0.85]){const x=a.x-Math.sin(a.yaw+q)*d,z=a.z-Math.cos(a.yaw+q)*d;if((!here||Math.hypot(x-here.x,z-here.z)>1)&&ctx.free(x,z,0.3)&&Math.abs(ctx.ground(x,z)-a.y)<0.4){v.step={x,z};v.home=[x,z,a.yaw];return}}
  }
  function release(v){
    if(v.a){v.a.busy=false;v.a.at=null;if(v.a.giveBack)v.a.giveBack();else v.a.remove()}
    victims.delete(v.id);
  }
  const start=(v,state)=>{v.state=state;v.t=0;v.path=null;v.unseen=0;v.cool=0.6;v.punch=-1;if(v.a){v.a.at=null;v.a.busy=state!=='back';v.a.clip='stand';v.a.speed=0}};
  // those passing by who see a blow run from it; those at their places turn to look
  function fright(o){
    let n=0;
    for(const q of life.near(o.x,o.z,9)){
      if(q.id===o.id||victims.get(q.id)?.a||!sees(q,o,9))continue;
      if(life.own(q.id)!=='walk'){life.attend?.(q.id,o.x,o.z,4);continue}
      if(n>=4||untouchable(q,bookKind(q)))continue;
      const v=entry(q);if(hold(v,q.y)){start(v,'fright');n++}
    }
  }
  // which way they come down: straight back, or turned a little so as not to lie in a wall or a bench
  function roomToFall(v){
    const a={x:v.step?.x??v.a.x,z:v.step?.z??v.a.z,y:v.a.y,yaw:v.a.yaw};
    for(const q of [0,0.5,-0.5,1,-1,1.6,-1.6,2.3,-2.3,3.1]){const s=Math.sin(a.yaw+q),c=Math.cos(a.yaw+q);if([0.5,1,TALL].every(k=>ctx.free(a.x+s*k,a.z+c*k,0.25)&&Math.abs(ctx.ground(a.x+s*k,a.z+c*k)-a.y)<0.4))return a.yaw+q}
    return a.yaw;
  }
  function fell(v,o){
    const chaser=watch.fell(v.id);
    if(chaser){v.a=chaser;chaser.busy=true;v.home=[chaser.x,chaser.z,chaser.yaw]}
    if(!hold(v,o.y)){victims.delete(v.id);return}
    start(v,'down');v.turn=roomToFall(v);v.a.clip='fall';v.a.at=0;snd('aritorThud',{vol:0.6});
  }
  function blow(o,dmg,me,how){
    const v=entry(o),first=!v.struck,behind=facingOf(o,me)==='behind';
    v.hp-=dmg;v.idle=0;v.struck=true;
    const down=v.hp<=0,quiet=first&&behind&&down,seers=onlookers(me,12,o.id);
    view?.puff(o.x,o.y+1.2,o.z,gore());snd(how==='warhammer'?'hitHammer':how==='bow'?'aritorArrow':how==='fists'?'aritorKick':'hitSteel');rumble(0.2,0.4,90);
    if(first)record('hurt',o,'{name} struck '+nameOf(o),[...(quiet?[]:[o.id]),...seers.map(q=>q.id)]);
    if(first&&!quiet)society.cry(o,'hurt','Ah! Get away from me!');
    fright(o);
    if(down)fell(v,o);
    // (a guard is the watch's to move)
    else if(o.faction){watch.provoke(o.id,me);watch.stagger(o.id)}
    else if(hold(v,o.y)){
      if(v.state!=='fight'&&v.state!=='flee')start(v,fightsBack(v.kind,v.key)?'fight':'flee');
      v.stun=0.6;v.punch=-1;
    }
    guardsSee(me,o.id);
  }

  /* ---------- a blow ---------- */
  // how far an arrow goes before a wall or the ground has it
  function stopAt(eye,dir,max){
    for(let t=0.4;t<max;t+=0.4){
      const x=eye[0]+dir[0]*t,y=eye[1]+dir[1]*t,z=eye[2]+dir[2]*t,c=chunkAt(x,z);if(y<ctx.ground(x,z))return t;if(c<0)continue;
      for(const s of P.solidsOf(c)){
        if(s.top!==undefined&&y>s.top||s.bot!==undefined&&y<s.bot)continue;const dx=x-s.x,dz=z-s.z;
        if(s.r!==undefined){if(s.r>=0.35&&dx*dx+dz*dz<s.r*s.r)return t;continue}
        const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2&&Math.abs(dx*si+dz*co)<s.d/2)return t;
      }
    }
    return max;
  }
  // theirs, with no name asked: the nearest of the book's own people
  function ownerOf(at){
    let best='',d=90;
    for(const [id,p] of Object.entries(book.people)){if(id.startsWith(MARK)||p.kind==='child')continue;const e=Math.hypot(p.x-at.x,p.z-at.z);if(e<d){d=e;best=id}}
    return best;
  }
  function strikeBeast(t,dmg,me){
    view?.puff(t.a.x,t.a.y+0.5,t.a.z,gore());snd(arm==='bow'?'aritorArrow':'aritorKick');
    const r=hunt.hit(t,dmg,me);
    if(r.killed&&!r.wild){
      const seers=onlookers(me,20,'');
      society.record({kind:'steal',to:ownerOf(t.a),text:'{name} killed a '+r.kind+' that was not theirs',witnesses:seers.map(q=>q.id)});guards(me,seers);
    }
  }
  const strikable=(o,me)=>level(o,me)&&!lying(o.id)&&touchable(o);
  function land(me){
    const W=strikeOf(arm),dmg=strengthOf(crawler()).dmg*W.dmg;
    if(arm==='bow'){
      const cp=Math.cos(me.pitch||0),dir=[Math.sin(me.yaw)*cp,Math.sin(me.pitch||0),-Math.cos(me.yaw)*cp],eye=[me.x,me.y+EYE-(me.crouch?0.6:0),me.z];
      let end=stopAt(eye,dir,BOW.reach),who=null;
      for(const o of life.near(me.x,me.z,BOW.reach)){const t=rayHit(eye,dir,o.x,o.z,o.y,0.35,1.8);if(t!==null&&t<end&&!lying(o.id)&&touchable(o)){end=t;who=o}}
      const beast=hunt?.ray(eye,dir,end);if(beast){end=beast.t;who=null}
      const to={x:eye[0]+dir[0]*end,y:eye[1]+dir[1]*end,z:eye[2]+dir[2]*end};
      snd('aritorBow');view?.arrow({x:eye[0]+dir[0]*0.5,y:eye[1]-0.12,z:eye[2]+dir[2]*0.5},to,end/BOW.speed,!who&&!beast&&end<BOW.reach);
      if(who)blow(who,dmg,me,arm);else if(beast)strikeBeast(beast,dmg,me);
      hunt?.scare(to.x,to.z,6);
      return;
    }
    let who=null,near=1e9;
    for(const o of life.near(me.x,me.z,W.reach)){
      const d=dist(o,me),f=d<0.7?1:((o.x-me.x)*me.fx+(o.z-me.z)*me.fz)/d;
      if(f>=0.6&&d<near&&strikable(o,me)&&clearLine(P,me.x,me.z,o.x,o.z)){near=d;who=o}
    }
    const beast=hunt?.strike(me,W.reach);
    if(beast&&beast.d<near)strikeBeast(beast,dmg,me);else if(who)blow(who,dmg,me,arm);
    hunt?.scare(me.x,me.z,6);
  }
  // anything close that a blow could meet
  // is there a pocket, or something that lies there, for the press
  const reaching=me=>!!(beside(me)||pocket(me));
  const near=me=>life.near(me.x,me.z,3).some(o=>strikable(o,me))||!!hunt?.near(me,4);

  /* ---------- the player's own health ---------- */
  function struck(me){
    hp-=FIGHT.lo+Math.floor(rng()*(FIGHT.hi-FIGHT.lo+1));hurtAt=0;hurtFx();rumble(0.5,0.6,160);snd('hurt');
    if(hp<=0)faint(me);
  }
  // they wake before the healer's door (or a guardhouse), and pay what they can
  function faint(me){
    clear();watch.stop();fade=1;hp=maxHp();hurtAt=1e9;
    const H=P.civic?.find(b=>b.id==='healer');
    if(H){const [x,z]=H.world(3.4,-8.6),[dx,dz]=H.world(3.4,-6.7);put(x,z,Math.atan2(dx-x,-(dz-z)))}
    else{
      let g=null,d=1e9;for(const p of P.places){if(p.id!=='townmark'||p.mark!=='guardhouse')continue;const e=dist(p,me);if(e<d){d=e;g=p}}
      if(g){const [x,z]=toWorld(g,0,-g.d/2-2.6);put(x,z,Math.atan2(g.x-x,-(g.z-z)))}
    }
    const fee=Math.min(HEAL.fee,Math.max(0,Math.floor(setil()))),paid=fee&&pay(fee)?fee:0;
    say('You wake at the healer\'s. '+(paid?'They have patched you up and taken '+coinWords(paid)+' for it.':'They have patched you up. You had nothing to pay them with.'),6);
  }

  /* ---------- every frame ---------- */
  function away(v,me,dt){
    const a=v.a,d=dist(a,me);
    if(!v.path||v.i>=v.path.length){v.path=route(ctx,a.x,a.z,yawTo(me.x,me.z,a.x,a.z),24);v.i=1}
    const to=v.path[v.i];
    if(!to){a.clip='stand';a.speed=0;v.path=null}else if(go(ctx,a,to[0],to[1],FLEE,dt,0.6))v.i++;
    v.unseen=d>12&&!clearLine(P,a.x,a.z,me.x,me.z)?v.unseen+dt:0;
    return d>45||v.unseen>2||v.t>30;
  }
  function fight(v,me,dt){
    const a=v.a,same=Math.abs(a.y-me.y)<1.7;let d=dist(a,me);
    // (nobody fights chest to chest: they give ground)
    if(d<0.85&&d>0.01&&same&&!v.step){const k=Math.min(0.85-d,dt*1.6)/d,x=a.x+(a.x-me.x)*k,z=a.z+(a.z-me.z)*k;if(ctx.free(x,z,0.25)){a.x=x;a.z=z;d=dist(a,me)}}
    if(d>FIGHT.giveUp){start(v,'back');return}
    if(v.punch>=0){
      const p0=v.punch;v.punch+=dt;a.clip='punch';a.at=v.punch;face(a,me.x,me.z);
      if(p0<FIGHT.land&&v.punch>=FIGHT.land&&d<FIGHT.reach&&same)struck(me);
      if(v.punch>FIGHT.act)v.punch=-1;
      return;
    }
    v.cool-=dt;
    if(d>FIGHT.close){a.at=null;go(ctx,a,me.x,me.z,FIGHT.speed,dt,FIGHT.close*0.9);return}
    face(a,me.x,me.z);a.clip='fists';a.at=null;a.speed=0;
    if(v.cool<=0&&same){v.cool=FIGHT.every;v.punch=0}
  }
  function move(v,me,dt){
    const a=v.a;v.t+=dt;
    if(v.step){const k=Math.min(1,dt*8);a.x+=(v.step.x-a.x)*k;a.z+=(v.step.z-a.z)*k;if(dist(a,v.step)<0.03)v.step=null}
    if(v.stun>0){v.stun-=dt;a.clip='struck';a.at=0.6-v.stun;a.speed=0;if(v.stun<=0){a.clip='stand';a.at=null}return}
    if(v.state==='fright'){if(away(v,me,dt)||v.t>8)release(v)}
    else if(v.state==='flee'){if(away(v,me,dt))release(v)}
    else if(v.state==='fight')fight(v,me,dt);
    else if(v.state==='down'){a.yaw+=(v.turn-a.yaw)*Math.min(1,dt*7);a.clip='fall';a.at=Math.min(v.t,1.17);if(v.t>DOWN_SECS)start(v,'rise')}
    else if(v.state==='rise'){a.clip='fall';a.at=Math.max(0,1.17-v.t);if(v.t>=1.2){v.hp=v.max;v.struck=false;
      // a passer-by walks on, and a guard falls in again
      if(a.walker||a.kind==='guard'||a.kind==='lampguard'||a.kind==='royal')release(v);else start(v,'back')}}
    else if(v.state==='back'){
      if(a.walker||go(ctx,a,v.home[0],v.home[1],1.2,dt,0.3)){a.yaw=v.home[2];release(v)}
      else if(v.t>30||v.t>4&&dist(a,me)>45)release(v);
    }
  }
  function update(dt,me,{hour=0,strike=false,able=true,away:off=false,jumps:j=0,watching=false}={}){
    if(gone)return;
    here=me;clock+=dt;since+=dt;fade=Math.max(0,fade-dt/1.4);
    const leapt=jumps!==null&&j!==jumps;jumps=j;
    if(watching||off||leapt){clear();can=false;was=strike;if(watching)return}
    const max=maxHp();if(hp===null)hp=max;hurtAt+=dt;if(hurtAt>HEAL.after)hp=Math.min(max,hp+HEAL.rate*dt);else hp=Math.min(max,hp);
    able=able&&!off;
    can=able&&(!!weapon()||near(me));
    if(job){
      const o=life.near(me.x,me.z,POCKET.keep).find(q=>q.id===job.id&&q.body===job.body);
      if(!o||!me.crouch||!able)job=null;else if((job.t+=dt)>=POCKET.secs){job=null;resolve(o,me,hour)}
    }
    if(strike&&!was&&able&&!swing){
      society.list?.close();job=null;arm=armOf(weapon());swing={t:0,landed:false};since=0;
      if(arm!=='bow')snd(arm==='warhammer'?'swingHammer':'swingSteel');
    }
    was=strike;
    if(swing){
      swing.t+=dt;const k=swing.t/strikeOf(arm).wait;since=0;
      if(!swing.landed&&k>=LAND){swing.landed=true;land(me)}
      if(swing&&k>=1)swing=null;
    }
    for(const v of [...victims.values()]){
      if(!victims.has(v.id))continue;
      // (a guard the watch is moving is remembered for a while)
      if(!v.a){if((v.idle+=dt)>60)victims.delete(v.id);continue}
      move(v,me,dt);
    }
    view?.update(dt);
  }
  // give everybody back and put the weapon away
  function clear(){
    for(const v of [...victims.values()])release(v);
    job=null;swing=null;since=1e9;
  }
  return {
    update,pocket,beside,reaching,act,near,clear,offer:a=>OFFER[a.kind]||'',
    get label(){return job?'Reaching into their pocket…':''},
    get can(){return can},
    get arm(){return swing||since<5?arm:armOf(weapon())},
    get grip(){return since<5?{swing:swing?Math.min(1,swing.t/strikeOf(arm).wait):-1,block:0,t:clock}:null},
    // the bar, while hurt or just after a blow
    get hud(){const max=maxHp();return hp!==null&&(hp<max||since<5)?{hp:hp/max,hurt:hurtAt<0.6}:null},
    get fade(){return fade},get health(){return hp??maxHp()},victims,
    dispose(){if(gone)return;clear();gone=true;hunt?.dispose();view?.dispose();if(society)society.street=null},
  };
}
