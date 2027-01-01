// The player's hand among the townspeople (docs/aritor.md "Crime and hunting"): pockets, blows, those struck (they flee, fight back, lie senseless
// or die), the dead and who takes their places, the player's own health and creeping, and a blow or an arrow among the animals (hunt.js). No THREE,
// no page: room.js builds it, people/society.js gives it the press for pockets and searching, view.js draws the arrow and the puffs; friends in a party are shown it all by party.js. Purse, skills, reputation and the chase
// are the player's own. While it lives it tells life.js whose places stand empty (life.absent) and whose have a new face (life.lineage).
//   createCrime({P,life,book,society,hunt,tally,view,rng,say,snd,earn,setil,pay,put,gift,room,xp,skill,crawler,weapon,gore,hurtFx,rumble}) ->
//     {update(dt,me,ctx), pocket(me,listed), beside(me), reaching(me), act(a,me,hour), offer(a), label, can, seen, stealth, near(me), grip, arm, hud,
//      fade, dead(personId), escaped(), clear(), dispose(), and for a party (party.js): join(p), owned(), yield(id), remote(id,dmg,arm,behind,from),
//      landed(o,id,what), stolen(beast,kind), settle(), tally}
//   me: {x,y,z,yaw,pitch,fx,fz,crouch}   ctx: {hour, strike (held), able (on foot and free to strike), away (aloft, mounted, aboard, leaving), jumps, watching}
//   victims: life id -> {id,key,kind,state,a:{x,y,z,yaw,clip,at,speed}}  (state: fright, flee, fight, down, rise, back, dead)
import {clearLine} from '../people/watch.js';
import {freeAt,go,face,route,yawTo,dist} from '../events/kit.js';
import {statMod} from '../../bazaar-rules.js';
import {MARK} from '../people/passers.js';
import {coinWords} from '../trade/coins.js';
import {chunkAt} from '../config.js';
import {toWorld} from '../plan.js';
import {clamp} from '../../lib/math.js';
import {strengthOf} from '../arena/script.js';
import {heir} from '../people/book.js';
import {isGood} from '../trade/goods.js';
import {loot,purseKind,THINGS} from './purses.js';
import {STEALTH,HUNTING,has} from './perks.js';
import {POCKET,SLEIGHT_XP,BOW,LAND,DOWN_SECS,FIGHT,HEAL,DEATH,WARY,deathOdds,untouchable,isChild,turnedTo,facingOf,dimOf,noticeOdds,riskOf,
  hpOf,fightsBack,armOf,strikeOf,rayHit} from './rules.js';

const FLEE=5,EYE=1.6,TALL=1.6,FALL=1.17;
const OFFER={pocket:'pick their pocket',search:'search their pockets',take:'take what there is to take'};

export function createCrime({P,life,book,society,hunt=null,tally,view=null,rng=Math.random,say=()=>{},snd=()=>{},earn=()=>false,setil=()=>0,pay=()=>false,put=()=>{},
  gift=()=>false,room=()=>Infinity,xp=()=>{},skill=()=>0,crawler=()=>null,weapon=()=>null,gore=()=>false,hurtFx=()=>{},rumble=()=>{}}){
  const victims=new Map(),watch=society.watch;
  const ctx={free:(x,z,r)=>freeAt(P,x,z,r),ground:(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99)};
  let job=null,swing=null,was=false,since=1e9,arm='fists',clock=0,hp=null,hurtAt=1e9,fade=0,can=false,jumps=null,gone=false,here=null,hourNow=0;
  let seen='',sense=0,last=null,day=null,bodiesIn=0,others=null;   // others: the party's say (party.js)
  const warned=[];   // where somebody has lately shouted thief: {x,z,till}
  const maxHp=()=>strengthOf(crawler()).hp;

  /* ---------- who is who ---------- */
  const bookKind=o=>book.people[o.person]?.kind||'';
  const kindOf=o=>purseKind(o,bookKind(o)),stealth=()=>skill('stealth')||0;
  const keyOf=o=>o.id.startsWith('walk')?o.id.split('~')[0]+':'+o.body:o.id;   // (~: a friend's passer-by, standing in)
  const roof=q=>P.storeAt?.(q.x,q.z)||P.homeAt?.(q.x,q.z)||null,level=(o,me)=>Math.abs((o.y??me.y)-me.y)<1.7;
  const player=id=>{for(const g of life.guests||[])if(g.id===id)return true;return false};
  // may they be touched at all: a townsperson of the street's own, one we are already moving, or a guard giving chase
  const touchable=o=>!untouchable(o)&&!player(o.id)&&!!(life.own(o.id)||victims.get(o.id)?.a||watch.actorOf(o.id)||others?.has(o.id));
  const lying=id=>{const s=victims.get(id)?.state||others?.state(id);return s==='down'||s==='rise'||s==='dead'};
  const sees=(o,me,range)=>dist(o,me)<=range&&level(o,me)&&!o.asleep&&!lying(o.id)&&!player(o.id)&&(dist(o,me)<3||turnedTo(o,me))&&clearLine(P,o.x,o.z,me.x,me.z);
  const onlookers=(me,range,but)=>life.near(me.x,me.z,range).filter(o=>o.id!==but&&sees(o,me,range));
  // a guard who sees it comes after them, whatever is on the books
  function guards(me,seers){for(const o of seers)if(o.faction&&!lying(o.id))watch.provoke(o.id,me)}
  const guardsSee=(me,but)=>guards(me,onlookers(me,14,but));
  const record=(kind,o,text,witnesses)=>society.record({kind,to:o.person&&!o.person.startsWith(MARK)?o.person:'',text,witnesses});
  const nameOf=o=>book.people[o.person]&&!o.person.startsWith(MARK)?society.web.shortOf(o.person):'a passer-by';

  // blood is each player's own to show; a cry is heard by friends
  const puff=(x,y,z,bloody)=>{view?.puff(x,y,z,bloody&&gore());others?.puff(x,y,z,bloody)};
  const cry=(o,kind,text)=>{society.cry(o,kind,text);others?.cry(o,text)};

  /* ---------- the dead, and who has their places ---------- */
  // a place goes by the book's own person where there is one (an islander has several spots), else by the life id
  const placeOf=id=>Object.prototype.hasOwnProperty.call(book.at,id)?book.at[id]:id;
  // empty for the rest of the city day of the death and the next one; after that somebody else has it
  // (in a party the friends' dead count too, while we are with them; only our own are saved)
  const deathAt=key=>{const a=tally.now().dead.get(key),b=others?.deadOf(key);return !b?a:!a?b:{d:Math.max(a.d,b.d),n:Math.max(a.n,b.n)}};
  const empty=key=>{const e=deathAt(key);return !!e&&tally.now().day<=e.d+1};
  const taken=key=>{const e=deathAt(key);return !e?0:tally.now().day>=e.d+2?e.n:e.n-1};
  const absent=id=>empty(placeOf(id)),lineage=id=>taken(placeOf(id));
  life.absent=absent;life.lineage=lineage;
  function settle(){
    let fresh=false;
    for(const key of new Set([...tally.now().dead.keys(),...others?.deadKeys()||[]])){
      const k=taken(key),e=tally.now().dead.get(key);if(k<1||!Object.prototype.hasOwnProperty.call(book.people,key))continue;
      if(book.people[key].heir!==k){heir(book,key,k);society.chat?.forget(key)}
      if(e&&e.c<k){e.c=k;society.forget?.(key);fresh=true}
    }
    if(fresh)tally.keep();
  }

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
  // what comes out of a pocket: there is no end to them, only to the luck (purses.js)
  function lift(o){
    const L=loot(kindOf(o),rng,{has:isGood,level:skill('sleight')}),words=[];let full=false;
    if(L.setil&&earn(L.setil))words.push(coinWords(L.setil));
    for(const t of L.things)if(room()>0&&gift(t.good))words.push(THINGS[t.good]);else full=true;
    return {words:words.join(' and '),full};
  }
  const told=(got,verb,tail='')=>got.words?'You '+verb+' '+got.words+'.'+(got.full?' Your pack is full.':'')+tail:got.full?'Your pack is full.':'Their pocket is empty.';
  const crowded=me=>life.near(me.x,me.z,3).length>=4;
  const wary=q=>warned.some(w=>clock<w.till&&dist(w,q)<=WARY.range);
  function oddsFor(o,me,hour){
    let dex=0;try{dex=crawler()?statMod(crawler(),'DEX'):0}catch{}
    return noticeOdds({facing:facingOf(o,me),dark:dimOf(hour),crowd:crowded(me),rank:skill('sleight'),stealth:stealth(),dex,kind:o.faction?o.kind:kindOf(o),asleep:o.asleep,wary:wary(me)});
  }
  function resolve(o,me,hour){
    const s=tally.now(),dim=dimOf(hour),crowd=crowded(me),noticed=rng()<oddsFor(o,me,hour);
    s.picked.add(keyOf(o));
    if(noticed&&has(stealth(),STEALTH.slip)&&!s.slip){
      s.slip=true;life.attend?.(o.id,me.x,me.z,3);say('You mumble an apology. They think nothing of it.',3.5);xp('stealth',STEALTH.xp.felt);
    }else if(noticed){
      const seers=onlookers(me,12,o.id);
      life.attend?.(o.id,me.x,me.z,5);snd('aritorShout');cry(o,'steal','Thief! I felt that!');
      while(warned.length&&warned[0].till<=clock)warned.shift();warned.push({x:me.x,z:me.z,till:clock+WARY.secs});
      record('steal',o,'{name} was caught with a hand in the pocket of '+nameOf(o),[o.id,...seers.map(q=>q.id)]);
      xp('sleight',SLEIGHT_XP.caught);xp('stealth',STEALTH.xp.felt);guards(me,o.faction?[o,...seers]:seers);
    }else{
      // whoever else is turned this way may still see it
      const seers=onlookers(me,6,o.id).filter(()=>rng()<0.3*dim*(crowd?0.65:1)*(1-STEALTH.seen*stealth())),got=lift(o);
      if(got.words){snd('aritorCoin');xp('sleight',SLEIGHT_XP.took);xp('stealth',STEALTH.xp.lifted)}
      say(told(got,'lift',seers.length?'':' Nobody calls out.'),3.5);
      if(got.words||seers.length){record('steal',o,'{name} picked the pocket of '+nameOf(o),seers.map(q=>q.id));guards(me,seers)}
    }
    tally.keep();
  }

  /* ---------- somebody senseless, or dead ---------- */
  // the point of a lying body nearest (x,z): they lie on their back, the head this far behind where they stood
  function lie(v,x,z){const sx=Math.sin(v.a.yaw),sz=Math.cos(v.a.yaw),k=clamp((x-v.a.x)*sx+(z-v.a.z)*sz,0,TALL);return {x:v.a.x+sx*k,y:v.a.y,z:v.a.z+sz*k}}
  function* bodies(){yield* victims.values();if(others)yield* others.lying()}
  function beside(me){
    const s=tally.now();
    for(const v of bodies()){
      if(v.state!=='down'&&v.state!=='dead')continue;
      const o=lie(v,me.x,me.z),d=dist(o,me);
      if(d<POCKET.reach&&level(o,me)&&(d<0.7||((o.x-me.x)*me.fx+(o.z-me.z)*me.fz)/d>0.5)&&!s.picked.has(v.key))return {kind:'search',v};
    }
    const t=hunt?.beside(me);return t?{kind:'take',t}:null;
  }
  const bodyOf=v=>life.near(v.a.x,v.a.z,0.5).find(q=>q.id===v.id);
  function search(v,me){
    const o=bodyOf(v);if(!o)return;
    const got=lift(o),seers=onlookers(me,12,v.id);tally.now().picked.add(v.key);
    if(got.words)snd('aritorCoin');say(told(got,'find'),3.5);
    if(got.words||seers.length){record('rob',o,'{name} went through the pockets of '+nameOf(o)+' as they lay '+(v.state==='dead'?'dead':'senseless'),seers.map(q=>q.id));guards(me,seers)}
    tally.keep();
  }
  function act(a,me,hour){
    others?.act(a.kind==='pocket'?'pocket':'crouch');
    if(a.kind==='pocket'){if(!job)job={id:a.o.id,body:a.o.body,t:0,hour}}
    else if(a.kind==='search')search(a.v,me);
    else if(a.kind==='take')hunt.take(a.t);
  }

  /* ---------- moving somebody ---------- */
  function entry(o){
    let v=victims.get(o.id);
    if(!v){const child=isChild(o,bookKind(o));v={id:o.id,key:keyOf(o),kind:child?'child':o.faction?o.kind:kindOf(o),child,max:hpOf(child?'child':o.kind),a:null,state:'',t:0,struck:false,idle:0};v.hp=v.max;victims.set(o.id,v)}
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
  // gone for good: the body is cleared away, and nobody is put back
  function drop(v){
    if(v.a){v.a.busy=false;v.a.at=null;if(v.a.drop)v.a.drop();else v.a.remove()}
    victims.delete(v.id);
  }
  function release(v){
    if(v.state==='dead'){drop(v);return}
    if(v.a){v.a.busy=false;v.a.at=null;if(v.a.giveBack)v.a.giveBack();else v.a.remove()}
    victims.delete(v.id);
  }
  const start=(v,state)=>{v.state=state;v.t=0;v.path=null;v.unseen=0;v.cool=0.6;v.punch=-1;v.stun=0;if(v.a){v.a.at=null;v.a.busy=state!=='back';if(state==='flee')v.a.shy=true;v.a.clip='stand';v.a.speed=0}};
  // those passing by who see a blow run from it; those at their places turn to look. A child struck: up to two of the tough near by turn on whoever did it
  function fright(o,struckOne){
    let n=0,brave=0;
    for(const q of life.near(o.x,o.z,9)){
      if(q.id===o.id||victims.get(q.id)?.a||!sees(q,o,9))continue;
      if(struckOne?.child&&brave<2&&!q.faction&&dist(q,o)<=8&&touchable(q)&&!isChild(q,bookKind(q))&&fightsBack(kindOf(q),keyOf(q))){
        const v=entry(q);if(hold(v,q.y)){start(v,'fight');brave++;continue}victims.delete(q.id);
      }
      if(life.own(q.id)!=='walk'){life.attend?.(q.id,o.x,o.z,4);continue}
      if(n>=4||untouchable(q))continue;
      const v=entry(q);if(hold(v,q.y)){start(v,'fright');n++}
    }
  }
  // whoever comes on a body for the first time cries out, and those passing by run (no deed: they did not see it done)
  function found(v){
    let cried=false;
    for(const q of life.near(v.a.x,v.a.z,8)){
      if(q.id===v.id||v.saw.has(q.id)||q.asleep||q.busy||lying(q.id)||player(q.id)||!level(q,v.a)||!(dist(q,v.a)<3||turnedTo(q,v.a))||!clearLine(P,q.x,q.z,v.a.x,v.a.z))continue;
      v.saw.add(q.id);cried=true;
      if(q.faction||life.own(q.id)!=='walk'||untouchable(q)){life.attend?.(q.id,v.a.x,v.a.z,4);continue}
      const w=entry(q);if(hold(w,q.y))start(w,'fright');else victims.delete(q.id);
    }
    if(cried)snd('aritorShout');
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
    if(!hold(v,o.y)){victims.delete(v.id);return false}
    start(v,'down');v.turn=roomToFall(v);v.a.clip='fall';v.a.at=0;snd('aritorThud',{vol:0.6});return true;
  }
  // they will not get up. seers: who saw it done
  function kill(v,o,me,seers){
    v.state='dead';v.day=tally.now().day;v.unseen=0;v.saw=new Set(seers.map(q=>q.id));
    // (only a place that somebody would be found at again stands empty: a passer-by is just gone)
    if(/^(at|beat)/.test(v.id)||Object.prototype.hasOwnProperty.call(book.at,v.id))tally.die(placeOf(v.id));
    record('kill',o,'{name} killed '+nameOf(o),seers.map(q=>q.id));say('They are dead.',3.5);guards(me,seers);
  }
  // a blow at somebody who already lies senseless
  function finish(v,o,me,how){
    const die=rng()<deathOdds(how)+DEATH.again,seers=onlookers(me,12,v.id);
    puff(o.x,o.y+0.3,o.z,!v.child);snd('aritorThud',{vol:0.6});rumble(0.2,0.4,90);
    v.state='down';v.t=FALL;v.idle=0;
    if(die)kill(v,o,me,seers);else guards(me,seers);
  }
  const bloodless=o=>isChild(o,bookKind(o));
  function blow(o,dmg,me,how){
    // (a friend has them: it is their game that says what the blow does)
    if(others?.has(o.id)){
      if(others.state(o.id)==='dead')return;
      const behind=facingOf(o,me)==='behind';
      puff(o.x,o.y+(lying(o.id)?0.3:1.2),o.z,!bloodless(o));snd(soundOf(how));rumble(0.2,0.4,90);others.hit(o,dmg,how,behind);return;
    }
    const v=entry(o);if(v.state==='dead')return;
    if(lying(o.id)){finish(v,o,me,how);return}
    const first=!v.struck,behind=facingOf(o,me)==='behind';
    // (from behind, before they know of it)
    if(behind&&first&&!watch.actorOf(o.id)&&has(stealth(),STEALTH.backstab))dmg*=STEALTH.back;
    v.hp-=dmg;v.idle=0;v.struck=true;
    const down=v.hp<=0,quiet=first&&behind&&down,seers=onlookers(me,12,o.id),die=down&&rng()<deathOdds(how);
    puff(o.x,o.y+1.2,o.z,!v.child);snd(soundOf(how));rumble(0.2,0.4,90);
    if(first&&!quiet)cry(o,'hurt','Ah! Get away from me!');
    fright(o,v);
    const felled=down&&fell(v,o),killed=felled&&die;
    if(first&&!killed)record('hurt',o,'{name} struck '+nameOf(o),[...(quiet?[]:[o.id]),...seers.map(q=>q.id)]);
    if(killed)kill(v,o,me,seers);
    // (a guard is the watch's to move)
    else if(!down&&o.faction){watch.provoke(o.id,me);watch.stagger(o.id)}
    else if(!down&&hold(v,o.y)){
      if(v.state!=='fight'&&v.state!=='flee')start(v,fightsBack(v.kind,v.key)?'fight':'flee');
      v.stun=0.6;v.punch=-1;
    }
    if(felled&&quiet&&!seers.length)xp('stealth',STEALTH.xp.quiet);
    guardsSee(me,o.id);
  }

  /* ---------- in a party: a friend's blow on one of ours, and what ours did to one of theirs ---------- */
  // ours to tell of: those we have hold of, and the guards after us
  function owned(){
    const L=[];for(const v of victims.values())if(v.a)L.push({id:v.id,key:v.key,a:v.a,state:v.state,t:v.t});
    for(const c of [...watch.W.chasers,...watch.W.back])if(!victims.get(c.id)?.a)L.push({id:c.id,key:null,a:c.a,state:'chase',t:9});
    return L;
  }
  // a friend had them first
  function yield_(id){const v=victims.get(id);if(v?.a)release(v);else watch.yield(id)}
  const perish=v=>{v.state='dead';v.day=tally.now().day;v.unseen=0;v.saw=new Set()};
  // -> {down, dead, first} or null. No deed of ours, and none of our guards: it was not our doing
  function remote(id,dmg,how,behind,from){
    const held=victims.get(id),a=held?.a||watch.actorOf(id);if(!a||held?.state==='dead')return null;
    const o=life.near(a.x,a.z,0.5).find(q=>q.id===id);if(!o)return null;
    const v=entry(o),first=!v.struck;v.idle=0;v.struck=true;v.from={x:from.x,z:from.z};
    if(v.state==='down'||v.state==='rise'){const die=rng()<deathOdds(how)+DEATH.again;v.state='down';v.t=FALL;if(die)perish(v);return {down:true,dead:die,first:false}}
    v.hp-=dmg;const down=v.hp<=0,die=down&&rng()<deathOdds(how);
    if(first&&!(behind&&down))cry(o,'hurt','Ah! Get away from me!');
    fright(o,v);
    const felled=down&&fell(v,o),dead=felled&&die;
    if(dead)perish(v);
    else if(!down&&o.faction)watch.stagger(id);
    else if(!down&&hold(v,o.y)){if(v.state!=='fight'&&v.state!=='flee')start(v,'flee');v.stun=0.6;v.punch=-1}
    return {down:felled,dead,first};
  }
  const struckBy=new Set();
  // what our blow did to one a friend has, now that we hear it: the deed is ours. o: the stand-in; id: the life id it stands in for
  function landed(o,id,{down,dead,first}){
    const seers=onlookers(here||o,14,o.id);
    if(dead){
      if(/^(at|beat)/.test(id)||Object.prototype.hasOwnProperty.call(book.at,id))tally.die(placeOf(id));
      record('kill',o,'{name} killed '+nameOf(o),seers.map(q=>q.id));say('They are dead.',3.5);
    }else if(first&&!struckBy.has(o.id)){struckBy.add(o.id);record('hurt',o,'{name} struck '+nameOf(o),seers.map(q=>q.id))}
    else if(!down)return;
    if(here)guards(here,seers);
  }
  function stolen(a,kind){
    const seers=here?onlookers(here,20,''):[];
    society.record({kind:'steal',to:ownerOf(a),text:'{name} killed a '+kind+' that was not theirs',witnesses:seers.map(q=>q.id)});if(here)guards(here,seers);
  }

  /* ---------- a blow ---------- */
  const soundOf=how=>how==='warhammer'?'hitHammer':how==='bow'?'aritorArrow':how==='fists'?'aritorKick':'hitSteel';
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
    for(const [id,p] of Object.entries(book.people)){if(id.startsWith(MARK)||p.kind==='child'||empty(id))continue;const e=Math.hypot(p.x-at.x,p.z-at.z);if(e<d){d=e;best=id}}
    return best;
  }
  function strikeBeast(t,dmg,me){
    puff(t.a.x,t.a.y+0.5,t.a.z,true);snd(arm==='bow'?'aritorArrow':'aritorKick');
    const r=hunt.hit(t,dmg,me);
    if(r.killed&&!r.wild)stolen(t.a,r.kind);
  }
  const strikable=(o,me)=>level(o,me)&&!lying(o.id)&&touchable(o);
  // those lying who a blow can still be aimed at
  function* laid(){for(const v of bodies())if((v.state==='down'||v.state==='rise')&&v.a)yield v}
  // one of them in front and in reach, when nothing that stands is
  function fallen(me,reach){
    for(const v of laid()){const q=lie(v,me.x,me.z),d=dist(q,me);if(d<reach&&level(q,me)&&(d<0.7||((q.x-me.x)*me.fx+(q.z-me.z)*me.fz)/d>=0.6))return bodyOf(v)||null}
    return null;
  }
  function land(me){
    const W=strikeOf(arm),dmg=strengthOf(crawler()).dmg*W.dmg;
    if(arm==='bow'){
      const cp=Math.cos(me.pitch||0),dir=[Math.sin(me.yaw)*cp,Math.sin(me.pitch||0),-Math.cos(me.yaw)*cp],eye=[me.x,me.y+EYE-(me.crouch?0.6:0),me.z];
      let end=stopAt(eye,dir,BOW.reach),who=null;
      for(const o of life.near(me.x,me.z,BOW.reach)){const t=rayHit(eye,dir,o.x,o.z,o.y,0.35,1.8);if(t!==null&&t<end&&!lying(o.id)&&touchable(o)){end=t;who=o}}
      const beast=hunt?.ray(eye,dir,end);if(beast){end=beast.t;who=null}
      if(!who&&!beast)for(const v of laid())for(const k of [0.2,0.7,1.2]){const t=rayHit(eye,dir,v.a.x+Math.sin(v.a.yaw)*k,v.a.z+Math.cos(v.a.yaw)*k,v.a.y,0.35,0.6);if(t!==null&&t<end){const o=bodyOf(v);if(o){end=t;who=o}}}
      const to={x:eye[0]+dir[0]*end,y:eye[1]+dir[1]*end,z:eye[2]+dir[2]*end};
      const off={x:eye[0]+dir[0]*0.5,y:eye[1]-0.12,z:eye[2]+dir[2]*0.5},stays=!who&&!beast&&end<BOW.reach;
      snd('aritorBow');view?.arrow(off,to,end/BOW.speed,stays);others?.arrow(off,to,stays);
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
    if(beast&&beast.d<near)strikeBeast(beast,dmg,me);else if(who)blow(who,dmg,me,arm);else{const o=fallen(me,W.reach);if(o)blow(o,dmg,me,arm)}
    hunt?.scare(me.x,me.z,6);
  }
  // anything close that a blow could meet
  // is there a pocket, or something that lies there, for the press
  const reaching=me=>!!(beside(me)||pocket(me));
  const near=me=>life.near(me.x,me.z,3).some(o=>strikable(o,me))||!!fallen(me,2.4)||!!hunt?.near(me,4);

  /* ---------- the player's own health ---------- */
  function struck(me){
    hp-=FIGHT.lo+Math.floor(rng()*(FIGHT.hi-FIGHT.lo+1));hurtAt=0;hurtFx();rumble(0.5,0.6,160);snd('hurt');others?.act('struck');
    if(hp<=0)faint(me);
  }
  // they wake before the healer's door (or a guardhouse), and pay what they can
  function faint(me){
    clear();watch.stop();others?.act('fall');fade=1;hp=maxHp();hurtAt=1e9;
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
    const a=v.a,d=dist(a,me),f=v.from||me;   // (from: the friend who struck them)
    if(!v.path||v.i>=v.path.length){v.path=route(ctx,a.x,a.z,yawTo(f.x,f.z,a.x,a.z),24);v.i=1}
    const to=v.path[v.i];
    if(!to){a.clip='stand';a.speed=0;v.path=null}else if(go(ctx,a,to[0],to[1],FLEE,dt,0.6))v.i++;
    // (a child is never taken away while the player is looking: behind them will do)
    v.unseen=d>12&&(v.child&&(a.x-me.x)*me.fx+(a.z-me.z)*me.fz<0.2*d||!clearLine(P,a.x,a.z,me.x,me.z))?v.unseen+dt:0;
    return d>45||v.unseen>2||!v.child&&v.t>30;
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
  // the dead lie where they fell until they have been out of the player's sight a while, or the city's day is over
  function rest(v,me,dt){
    const a=v.a,d=dist(a,me);a.yaw+=(v.turn-a.yaw)*Math.min(1,dt*7);a.clip='fall';a.at=Math.min(v.t,FALL);a.speed=0;
    const seen_=d<4||((a.x-me.x)*me.fx+(a.z-me.z)*me.fz)/d>0.3&&clearLine(P,a.x,a.z,me.x,me.z);
    v.unseen=seen_?0:v.unseen+dt;
    if(d>45||v.unseen>60||v.day!==tally.now().day)drop(v);
  }
  function move(v,me,dt){
    const a=v.a;v.t+=dt;
    if(v.state==='dead'){rest(v,me,dt);return}
    if(v.step){const k=Math.min(1,dt*8);a.x+=(v.step.x-a.x)*k;a.z+=(v.step.z-a.z)*k;if(dist(a,v.step)<0.03)v.step=null}
    if(v.stun>0){v.stun-=dt;a.clip='struck';a.at=0.6-v.stun;a.speed=0;if(v.stun<=0){a.clip='stand';a.at=null}return}
    if(v.state==='fright'){if(away(v,me,dt)||v.t>8)release(v)}
    else if(v.state==='flee'){if(away(v,me,dt))release(v)}
    else if(v.state==='fight')fight(v,me,dt);
    else if(v.state==='down'){a.yaw+=(v.turn-a.yaw)*Math.min(1,dt*7);a.clip='fall';a.at=Math.min(v.t,FALL);if(v.t>DOWN_SECS)start(v,'rise')}
    else if(v.state==='rise'){a.clip='fall';a.at=Math.max(0,FALL-v.t);if(v.t>=1.2){v.hp=v.max;v.struck=false;
      // a child runs for it, a passer-by walks on, and a guard falls in again
      if(v.child)start(v,'flee');else if(a.walker||a.kind==='guard'||a.kind==='lampguard'||a.kind==='royal')release(v);else start(v,'back')}}
    else if(v.state==='back'){
      if(a.walker||go(ctx,a,v.home[0],v.home[1],1.2,dt,0.3)){a.yaw=v.home[2];release(v)}
      else if(v.t>30||v.t>4&&dist(a,me)>45)release(v);
    }
  }
  // creeping: does anybody see, and whom has one crept past
  function creep(dt,me,able){
    if((sense-=dt)>0)return;sense=0.2;
    const moved=!!last&&Math.hypot(me.x-last.x,me.z-last.z)>0.05;last={x:me.x,z:me.z};seen='';
    if(!me.crouch||!able)return;
    if(has(stealth(),STEALTH.eye))seen=onlookers(me,14,'').length?'watched':'hidden';
    if(!moved)return;
    for(const q of life.near(me.x,me.z,6)){
      if(q.asleep||lying(q.id)||player(q.id)||!level(q,me)||roof(q)!==roof(me)||isChild(q,bookKind(q))||sees(q,me,14))continue;
      const s=tally.now(),key=keyOf(q);if(!s.crept.has(key)){s.crept.add(key);xp('stealth',STEALTH.xp.crept);tally.keep()}
    }
  }
  const waitOf=a=>a==='bow'&&has(skill('hunting')||0,HUNTING.draw)?HUNTING.drawWait:strikeOf(a).wait;
  function update(dt,me,{hour=0,strike=false,able=true,away:off=false,jumps:j=0,watching=false}={}){
    if(gone)return;
    here=me;hourNow=hour;clock+=dt;since+=dt;fade=Math.max(0,fade-dt/1.4);
    if(tally.now().day!==day){day=tally.now().day;settle()}
    const leapt=jumps!==null&&j!==jumps;jumps=j;
    if(watching||leapt){clear();can=false;was=strike;if(watching)return}else if(off){stow();can=false;was=strike}
    const max=maxHp();if(hp===null)hp=max;hurtAt+=dt;if(hurtAt>HEAL.after)hp=Math.min(max,hp+HEAL.rate*dt);else hp=Math.min(max,hp);
    able=able&&!off;
    can=able&&(!!weapon()||near(me));
    creep(dt,me,able);
    if(job){
      const o=life.near(me.x,me.z,POCKET.keep).find(q=>q.id===job.id&&q.body===job.body);
      if(!o||!me.crouch||!able)job=null;else if((job.t+=dt)>=(has(stealth(),STEALTH.quick)?STEALTH.quickSecs:POCKET.secs)){job=null;resolve(o,me,hour)}
    }
    if(strike&&!was&&able&&!swing){
      society.list?.close();job=null;arm=armOf(weapon());swing={t:0,landed:false};since=0;
      if(arm!=='bow')snd(arm==='warhammer'?'swingHammer':'swingSteel');
      others?.act('strike',arm);
    }
    was=strike;
    if(swing){
      swing.t+=dt;const k=swing.t/waitOf(arm);since=0;
      if(!swing.landed&&k>=LAND){swing.landed=true;land(me)}
      if(swing&&k>=1)swing=null;
    }
    for(const v of [...victims.values()]){
      if(!victims.has(v.id))continue;
      // (a guard the watch is moving is remembered for a while)
      if(!v.a){if((v.idle+=dt)>60)victims.delete(v.id);continue}
      move(v,me,dt);
    }
    if((bodiesIn-=dt)<=0){bodiesIn=0.5;for(const v of [...victims.values()])if(v.state==='dead'&&victims.has(v.id))found(v)}
    view?.update(dt);
  }
  // give everybody back and put the weapon away
  function clear(){
    for(const v of [...victims.values()])release(v);
    job=null;swing=null;since=1e9;
  }
  // up and away (a mount, a boat, the air): the same, but the dead lie where they are and a child of the street goes on running
  function stow(){
    for(const v of [...victims.values()])if(v.state!=='dead'&&!v.a?.urchin)release(v);
    job=null;swing=null;since=1e9;
  }
  settle();day=tally.now().day;
  return {
    update,pocket,beside,reaching,act,near,clear,
    offer:a=>a.kind==='pocket'&&here&&has(stealth(),STEALTH.judge)?OFFER.pocket+' ('+riskOf(oddsFor(a.o,here,hourNow))+')':OFFER[a.kind]||'',
    // the dead: empty(a place of the book or a life id), and a chase that has been shaken off
    owned,yield:yield_,remote,landed,stolen,settle,get tally(){return tally},join:p=>{others=p;settle()},
    dead:empty,escaped:()=>xp('stealth',STEALTH.xp.escaped),
    get stealth(){return stealth()},get seen(){return here?.crouch?seen:''},
    get label(){return job?'Reaching into their pocket…':''},
    get can(){return can},
    get arm(){return swing||since<5?arm:armOf(weapon())},
    get grip(){return since<5?{swing:swing?Math.min(1,swing.t/waitOf(arm)):-1,block:0,t:clock}:null},
    // the bar, while hurt or just after a blow
    get hud(){const max=maxHp();return hp!==null&&(hp<max||since<5)?{hp:hp/max,hurt:hurtAt<0.6}:null},
    get fade(){return fade},get health(){return hp??maxHp()},victims,
    dispose(){if(gone)return;clear();gone=true;if(life.absent===absent)life.absent=life.lineage=null;hunt?.dispose();view?.dispose();if(society)society.street=null},
  };
}
