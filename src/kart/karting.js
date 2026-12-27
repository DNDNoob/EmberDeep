// A visit to the go-karts: the paddock's counter, the grid, the race, the results. This is the view and the wiring; how a kart drives is src/kart/race.js, the road is
// track.js, the scenery world.js, the counter's screen garage.js, what is sold there shop.js,
// what an item does items.js, what it looks like effects.js, who sits in a kart driver.js, the numbers on screen hud.js.
// With friends, everybody's own machine drives their own kart; the first name on the grid drives the computer's karts for all of them.
import * as THREE from 'three';
import {clamp,smoothstep} from '../lib/math.js';
import {kartModel,kartDriverModel} from '../assets/kart.js';
import {itemModel,wearModel} from '../assets/kart-wear.js';
import {picture} from '../prizes/icons.js';
import {CODE,glitchedBy} from './matrix.js';
import {DEEP,HALL,MOUTH,fromHall} from './deep.js';
import {createRace,stepRace,standing,placeOf,wrongWay,rescue,surface,wayOf,stepOf,flagsOf,LAPS,KARTS,PRIZE,CPU_SKILL} from './race.js';
import {use,hear as heard} from './items.js';
import {UPGRADE,ITEM,WEAR,MAX_ITEM,packItem,repack} from './shop.js';
import {playerDriver,playerStanding,seatPose} from './driver.js';
import {createEffects} from './effects.js';
import {RIVALS,PAINTS,normalizeLook,validLook} from './look.js';
import {road,wrapS,TRACK} from './track.js';
import {createGarage} from './garage.js';
import {raceHtml,raceLive,resultHtml,clockText} from './hud.js';

const css=n=>'#'+n.toString(16).padStart(6,'0'),SEATS=[4,6,3,5],SPARK=[0xffffff,0x3aa8ff,0xff8a1c,0xb84aff];   // friends start among the computer's karts, not ahead of them
/** where: the turntable your kart stands on, and the way the camera looks at it. purse(): {kit,tickets,coins}; spend(n): tickets off, false when there are not enough;
 *  body(id): an avatar of a player, '' for your own. All the rest are the room's own hooks. */
export function createKarting({group,course,where,renderer,body,snd,rumble,say,view,look,saveLook,pay,purse,spend,charge,save,award,mad,me,name,friends,tell,claim,cursor,left,landed,deeper}){
  // deeper(): is this player farther down than the hall?
  let phase='',look0=normalizeLook(null),garage=null,show=null,R=null,mine=null,models=[],ids=[],n=0,told=0,frame='',third=true,seen='',camYaw=0,camP=new THREE.Vector3(),jolt=0,hum=0,squeal=0,over=0,paid=null,cheer=0,lit=-1,fov=70,wrong=false,rows=[],ready=false,orbit=0;
  const looks=new Map(),waiting=[],away=new Set(),V=new THREE.Vector3(),W=new THREE.Vector3(),Q=new THREE.Quaternion(),E=new THREE.Euler(),M=new THREE.Matrix4(),S1=new THREE.Vector3(),C=new THREE.Color();
  let raced=false,sent=null,odd=null,flash=0,parked=null,fx=null,shown=null,told2=-99,known='',camAt=null,held=0;const kit=()=>purse().kit;
  // ---- pictures for the counter, one a frame
  const wanted=[];const thumb=(kind,id)=>{const key='kart:'+kind+':'+id,src=pics.get(key);if(src)return src;if(!wanted.some(q=>q.key===key))wanted.push({key,kind,id});return ''},pics=new Map();
  function develop(){const q=wanted.shift();if(!q||!renderer)return;const m=()=>kind3(q.kind,q.id),slot=WEAR[q.id]?.slot;pics.set(q.key,picture(renderer,q.key,m,q.kind==='item'?Math.PI-0.45:slot==='wheel'?-Math.PI/2-0.35:slot==='back'?0.35:slot==='tail'?0.5:slot==='trail'?-0.9:Math.PI-0.45)||'data:,');if(!wanted.length||wanted.length%5===0)garage?.fresh()}
  const kind3=(kind,id)=>kind==='item'?itemModel(id):wearModel(id);
  function clear(){for(const m of models)group.remove(m.kart);models=[]}
  function place3(m,x,y,z,yaw){m.position.set(x,y,z);m.rotation.set(0,yaw,0,'YXZ')}
  const sitter=(id,look)=>{const a=body?.(id);return a?playerDriver(a,look):kartDriverModel({look})};
  /** Your kart on the turntable, whether you are at the counter or only walking by. */
  function showKart(){
    if(!show){show={kart:kartModel(look()),driver:null,look:null,turn:0};show.kart.userData.noAO=true;place3(show.kart,where.x,where.y,where.z,0);group.add(show.kart)}
    if(show.look!==look()){show.look=look();show.kart.userData.paint(look())}return show;
  }
  const sample=id=>{if(shown?.id===id)return;if(shown){shown.m.removeFromParent();shown=null}if(id){const m=wearModel(id);m.position.set(0,0.12,1.55);m.scale.setScalar(1.3);show.kart.userData.chassis.add(m);shown={id,m}}};
  const paint=q=>{showKart();show.kart.userData.paint(q);show.driver?.userData.paint(q);show.you?.userData.paint(q);sample(phase==='garage'?q.on.trail:'')};
  function openGarage(at){
    phase='garage';raced=false;clear();R=null;ready=false;paid=null;look0=normalizeLook(look());showKart();
    show.driver=sitter('',look0);show.driver.position.set(...show.kart.userData.seat);show.kart.userData.chassis.add(show.driver);{const a=body?.('');if(a){show.you=playerStanding(a,look0);show.you.position.set(where.x,where.y,where.z);show.you.visible=false;group.add(show.you)}}paint(look0);
    garage=createGarage({look:look0,snd,thumb,deal,race:go,leave,state:()=>{const p=purse();return {kit:p.kit,tickets:p.tickets,coins:p.coins,lap:p.lap?clockText(p.lap):'',mad:mad?.()}},
      change(q,keep){paint(q);if(!keep)return;if(keep.plate===CODE&&look0.plate!==CODE){garage?.say('"That plate is not in my book."');garage?.twitch()}look0=keep;saveLook(keep);show.look=look();if(ready)tell('kart',{a:'look',q:keep});if(Object.keys(keep.on).length===7)award('carnivalDressed')}});
    garage.open(at);cursor(true);claim(true);tell('kart',{a:'in'});camAt=null;
  }
  function shut(){garage?.close();garage=null;if(show){sample('');if(show.driver){show.driver.removeFromParent();show.driver=null}show.you?.removeFromParent();show.you=null;show.kart.userData.paint(look())}}
  /** The attendant's side of it: 'pass', 'part' (buy, then fit or take off), 'item' (one more), 'pack' (in, then out again), 'wear'. */
  function deal(what,id){
    const k=kit(),none=()=>{snd('carnNone');return '"Not enough tickets. The midway is that way."'};
    if(what==='pass'){if(k.passes>=99)return '"That will do."';if(!charge()){snd('carnNone');return 'You need a coin. The ticket booth sells them.'}k.passes++;save();return '"One race ticket. Hold on to it, and hold on."'}
    if(what==='part'){const u=UPGRADE[id];if(!k.own.includes(id)){if(!spend(u.cost))return none();k.own.push(id);k.fit.push(id);snd('kartWrench');save();if(k.own.length===10)award('carnivalTuned');return '"'+u.name+', fitted while you wait."'}
      const i=k.fit.indexOf(id);if(i>=0)k.fit.splice(i,1);else k.fit.push(id);k.pack=repack(k,k.pack);snd('kartWrench');save();return u.name+(i>=0?' is off.':' is on.')}
    if(what==='item'){const u=ITEM[id];if(k.bag[id]>=MAX_ITEM){snd('carnNone');return 'You cannot carry any more of those.'}if(!spend(u.cost))return none();k.bag[id]++;const fits=packItem(k,id,true);snd('carnCoin');save();return u.name+(fits?', packed for the next race.':', in your locker.')}
    if(what==='pack'){const n=k.pack.filter(q=>q===id).length;if(packItem(k,id,true))snd('carnPress');else if(n){while(packItem(k,id,false));snd('carnPress')}else{snd('carnNone');return 'The kart is full. Take something out first.'}save();return ''}
    if(what==='wear'){const w=WEAR[id];if(!spend(w.cost))return none();k.wears.push(id);snd('carnCheer',{v:0.6});save();return '"'+w.name+'! It is very you."'}
    return '';
  }
  const grid=()=>waiting.filter(id=>id!==me());
  function go(){
    if(kit().passes<1){if(garage){garage.say(deal('pass',''))}else snd('carnNone');return}
    if(!friends().length){start([me()],(Math.random()*4294967296)>>>0,1);return}
    if(!ready){ready=true;tell('kart',{a:'look',q:look0});tell('duel',{a:'join',g:'kart'});snd('carnGo');return}
    if(waiting.length>1)tell('duel',{a:'go',g:'kart'});else{tell('duel',{a:'quit',g:'kart'});ready=false;start([me()],(Math.random()*4294967296)>>>0,1)}
  }
  function leave(){if(ready)tell('duel',{a:'quit',g:'kart'});ready=false;shut();phase='';cursor(false);claim(false);tell('kart',{a:'out'});left()}
  function start(who,seed,no){
    if(kit().passes<1){if(who.length>1)tell('duel',{a:'quit',g:'kart'});return}kit().passes--;save();shut();look0=normalizeLook(look());cursor(false);fx??=createEffects({group});fx.clear();phase='race';raced=true;ids=who;n=no;over=0;paid=null;lit=-1;frame='';wrong=false;told=0;orbit=0;seen=view();
    const humans=new Map();who.forEach((id,i)=>humans.set(SEATS[i%SEATS.length],id));let c=0;const drivers=[];
    for(let i=0;i<KARTS;i++){const id=humans.get(i);if(id===undefined){const q=RIVALS[(seed+c*3)%RIVALS.length];drivers.push({kind:'cpu',name:q.name,look:q,face:q.face,skill:CPU_SKILL[c]});c++}else drivers.push(id===me()?{kind:'you',id,name:'You',look:look0,face:'',fit:kit().fit,pack:kit().pack}:{kind:'friend',id,name:name(id),look:normalizeLook(looks.get(id)),face:''})}
    R=createRace({seed,drivers});R.net=who.length>1&&who[0]!==me();R.glitch=glitched();R.wait=4.2;mine=R.karts.find(k=>k.kind==='you');
    models=R.karts.map(k=>{const kart=kartModel(k.look),driver=k.face?kartDriverModel({face:k.face,look:k.look}):sitter(k===mine?'':k.id,k.look);driver.position.set(...kart.userData.seat);if(k.face)driver.scale.setScalar(0.98);kart.userData.chassis.add(driver);kart.userData.noAO=true;group.add(kart);return {kart,driver,roll:0,pitch:0,twirl:0}});held=1;
    camYaw=mine.a;tell('kart',{a:'in'});if(who.length>1)tell('kart',{a:'look',q:look0});
  }
  function finish(){
    const place=placeOf(R,mine),prize=(PRIZE[place-1]||0)*(mine.lucky?2:1);paid={place,prize};cheer=6;pay(prize,place,mine);snd(place===1?'carnCheer':'carnBell',{v:1.4});if(place===1)rumble(600,0.8,0.9);
    if(ids.length>1){tell('kart',{a:'fin',t:mine.done});tell('duel',{a:'end',g:'kart',n,v:-mine.done})}
  }
  // ---- the glitch: on for everybody while anybody here has the plate
  const glitched=()=>{const here=new Set(friends().map(f=>f.id));return glitchedBy([look(),...[...looks].filter(([id])=>here.has(id)).map(([,q])=>q)])},below=()=>phase==='deep'||!!mine?.under;
  function watch(t,dt,h){
    flash=Math.max(0,flash-dt*1.7);const on=glitched()||!!R?.glitch||phase==='deep';
    if(on!==odd){const first=odd===null;odd=on;course.glitch(on);if(!first||on){snd('kartGlitch');if(on&&!first){flash=1;say('Something is wrong with the go-kart course.',4)}else if(!first)say('The go-kart course is itself again.',3)}}
    const u=course.under(),low=below();course.skin.set(on&&phase!=='race'&&!low);course.skin.tick(t,h);course.group.visible=!low;if(u)u.group.visible=low&&!deeper?.();
  }
  /** The bottom of the way down. You are out of the race; your kart ticks as it cools. The elevator there is src/below/'s. */
  function arrive(){
    quit();models=[];phase='deep';ids=[];tell('kart',{a:'out'});const u=course.under(),p=fromHall(...HALL.kart);parked=kartModel(look0);parked.userData.noAO=true;place3(parked,p.x,HALL.y,p.z,HALL.ry+0.5);group.add(parked);snd('carnThud');landed?.(u);
  }
  function climb(){if(parked){group.remove(parked);parked=null}phase='';claim(false);left()}
  function quit(){fx?.clear();if(ids.length>1&&!mine?.done)tell('duel',{a:'quit',g:'kart'});clear();R=null;mine=null}
  function send(){
    const pack=k=>[k.slot,k.x,k.y,k.z,k.a,k.v,k.p,k.slide,k.steer,flagsOf(k)].map(v=>Math.round(v*100)/100),list=[mine,...(R.net?[]:R.karts.filter(k=>k.kind==='cpu'))].map(pack);
    tell('kart',{a:'at',n,k:list});
  }
  /** What was used and who was hit, for the ears and the friends. */
  const USED={soda:'kartFizz',popcorn:'kartSpill',pie:'carnThrow',floss:'kartFloss',bubble:'kartBubble',magnet:'kartMagnet',horn:'kartHonk',pogo:'kartPogo',jack:'kartWind',lucky:'carnBell'},HURT={popcorn:'kartSpin',jack:'kartJack',pie:'carnSplat',floss:'kartFloss',horn:'carnYelp',pop:'kartPop',magnet:'kartMagnet'};
  const CRY={popcorn:'Butter!',pie:'Right in the face!',floss:'Stuck in cotton candy!',jack:'Surprise!',horn:'HONK!',pop:'Your bubble took it.'};
  function events(){
    for(const e of R.events.splice(0)){
      if(e.type==='under'){if(e.slot===mine.slot){flash=1;jolt=1;snd('kartGlitch');rumble(400,0.8,0.8)}continue}
      const k=R.karts[e.slot],near=k===mine?1:Math.max(0,1-Math.hypot(k.x-camP.x,k.z-camP.z)/55);
      if(near>0)snd((e.type==='use'?USED:HURT)[e.k],{v:near});if(e.type==='hit')fx.burst(e.k,k.x,k.y,k.z);else if(e.k==='horn'||e.k==='soda'||e.k==='pogo')fx.burst('',k.x,k.y,k.z);
      if(k===mine&&e.type==='hit'){say(CRY[e.k]||'',1.6);jolt=1;rumble(350,0.8,0.8)}
      if(k===mine&&e.type==='use'){const p=kit();p.bag[e.k]=Math.max(0,p.bag[e.k]-1);p.pack=repack(p,mine.pack);save();if(e.k==='lucky')say('Double or... well, double. If you make the top three.',2.6)}
      if(e.type==='hit'&&e.by===mine.slot&&k!==mine&&e.k!=='pop'&&near>0)say('Got '+k.name+'!',1.4);
      if(ids.length>1&&!e.far)tell('kart',e.type==='use'?{a:'use',n,s:e.slot,k:e.k,id:e.id,q:[e.x,e.z,e.i,e.d,e.p,e.v].map(v=>Math.round(v*100)/100)}:{a:'hit',n,s:e.slot,k:e.k,id:e.id});
    }
  }
  /** What the karts sound like, and what flies off them. */
  function fuss(dt,t){
    for(const [i,k] of R.karts.entries()){
      const d=Math.hypot(k.x-camP.x,k.z-camP.z);if(d>70)continue;const fx1=Math.sin(k.a+k.slide),fz=-Math.cos(k.a+k.slide),m=models[i];
      const rear=s=>[k.x-fx1*0.68-fz*s*0.7,k.y+0.08,k.z-fz*0.68+fx1*s*0.7];
      if(k.drift&&!k.air&&Math.random()<dt*50){const s=Math.random()<0.5?-1:1,p=rear(s),st=stepOf(k.charge);if(st||Math.random()<0.4)fx.spark(...p,-fx1*2,-fz*2,SPARK[st]);if(Math.random()<0.4)fx.puff(p[0],p[1]+0.1,p[2],0.18,0xd8d0c8)}
      fx.trail(k.look.on?.trail,k,[k.x-fx1*0.9,k.y,k.z-fz*0.9],dt,Math.min(1,k.v/14));if(k.sticky>0&&Math.random()<dt*18)fx.puff(...rear(Math.random()<0.5?-1:1),0.2,0xff9acb);if(k.tow>0.5&&k===mine&&Math.random()<dt*16)fx.puff(k.x+fx1*2+(Math.random()-0.5)*1.6,k.y+0.7,k.z+fz*2,0.05,0xffffff,0.35);
      if(k.off&&k.v>4&&Math.random()<dt*22)fx.puff(...rear(Math.random()<0.5?-1:1),0.2,0x7a9a50);
      if(k.land===R.t&&k.fell>0.25){for(let j=0;j<8;j++)fx.puff(...rear(j%2?1:-1),0.26,0xc8b89a);if(k===mine){jolt=0.6;snd('carnThud');rumble(220,0.7,0.5)}}
      if(k.shoved===R.t&&k===mine){snd('kartBoost',{r:k.shove||0});rumble(300,0.5,0.7)}
      if(k===mine){if(k.bump===R.t||k.wall===R.t){jolt=Math.min(1,k.hit/7);snd('carnBump',{v:Math.min(1,k.hit/8)});rumble(180,0.6*jolt,0.6)}if(k.lapped===R.t&&k.lap<LAPS){snd('carnBell');say(k.lap===LAPS-1?'Final lap!':'Lap '+(k.lap+1),1.8)}}
    }
    if((hum-=dt)<=0){hum=0.085;snd('kartEngine',{f:52+Math.abs(mine.v)*7.4+(mine.boost>0?26:0)+(mine.air?22:0),v:0.55+0.45*Math.abs(mine.gas)});let near=null,b=26;for(const k of R.karts){if(k===mine)continue;const d=Math.hypot(k.x-mine.x,k.z-mine.z);if(d<b){b=d;near=k}}if(near)snd('kartEngine',{f:60+Math.abs(near.v)*7.8,v:0.4*(1-b/26)})}
    if(mine.drift&&!mine.air&&(squeal-=dt)<=0){squeal=0.13;snd('kartSkid',{v:0.6+0.2*stepOf(mine.charge)})}
  }
  const K={
    looks,deal,thumb,openGarage,glitched,below,watch,climb,arrive,
    /** How the frame is to be drawn: null as usual, or {flash, keep} written in characters (matrix.js). */
    matrix:()=>phase==='race'&&R?.glitch||phase==='deep'?{flash,keep:below()?course.under()?.keep||null:null}:null,
    phase:()=>phase,race:()=>R,kart:()=>mine,raced:()=>raced,look:()=>look0,cheer:()=>cheer,garage:()=>garage,away,waiting:()=>waiting,
    enter(){openGarage('race')},leave,start,
    /** Through the gate: straight to the grid when you hold a ticket. */
    toTrack(){if(kit().passes<1||!friends().length){go();return}openGarage('race');go()},
    /** Use the item in slot i of the ones you carry (a tap on it). */
    tap(i){if(phase==='race'&&mine&&i<mine.pack.length){mine.pick=i;held=2}},
    /** Tell the others what you have on, now and then, so whoever walks in later sees it too. */
    share(t){const who=friends().map(f=>f.id).join();if(!who){known='';return}const now=look();if(who===known&&t-told2<(now===sent?18:1))return;known=who;told2=t;sent=now;tell('kart',{a:'look',q:normalizeLook(look())})},
    /** Walk out in the middle of it all (the room is closing). */
    drop(){shut();quit();phase='';if(parked)group.remove(parked);parked=null;if(show){group.remove(show.kart);show=null}},
    /** One frame. inp: the room's input; edge(k): just pressed. */
    update(dt,inp,press,back,edge,t){
      cheer=Math.max(0,cheer-dt);if(phase)develop();
      if(phase==='garage'){
        for(const [k,x,y] of [['navUp',0,-1],['navDown',0,1],['navLeft',-1,0],['navRight',1,0]])if(edge(k))garage.move(x,y);if(press)garage?.hit();if(back){leave();return}
        if(garage){const g=grid(),has=kit().passes>0;garage.line(friends().length?ready?(g.length?'On the grid with you: '+g.map(name).join(', ')+'.':'You are on the grid. Your friends have been told.'):(g.length?g.map(name).join(' and ')+' '+(g.length>1?'are':'is')+' on the grid.':'Friends can join you on the grid.'):has?'Your kart is waiting.':'No race without a race ticket.',!has?'Buy a race ticket · 1 coin':ready?(waiting.length>1?'Start the race!':'Race without them'):friends().length?'To the grid':'To the starting line',!has&&purse().coins<1)}
        return;
      }
      if(phase==='deep')return;   // on foot: src/below/ has them
      if(!R)return;
      const v=view();if(v!==seen||edge('crouch')&&!paid){seen=v;third=!third}
      if(edge('tool')&&mine.pack.length>1){mine.pick=(mine.pick+1)%mine.pack.length;snd('carnPress')}
      if((press||held===2)&&!paid&&held){if(mine.pack.length&&R.phase==='race'&&!use(R,mine))snd('carnNone')}held=1;
      const I={gas:clamp(-(inp.my||0),-1,1),steer:clamp((inp.mx||0)+Math.sign(inp.lx||0)*Math.min(1,Math.abs(inp.lx||0)),-1,1),drift:!!(inp.jump||inp.sprint)};
      // small steps, so a slow machine drives the same race
      let left=Math.min(dt,0.12);while(left>1e-5){const h=Math.min(left,1/60);stepRace(R,h,I);left-=h;events();if(R.phase!=='count')fuss(h,t)}
      if(R.phase==='count'){const k=R.wait>3?0:R.wait>2?2:R.wait>1?4:R.wait>0?5:6;if(k!==lit){lit=k;course.gantry.userData.lamps(k);if(k)snd('carnCount')}}else if(lit!==6){lit=6;course.gantry.userData.lamps(6);snd('carnGo');snd('carnCheer',{v:0.8})}
      wrong=R.phase==='race'&&!mine.done&&wrongWay(R,mine,dt);if(wrong&&mine.wrong>3.5){rescue(mine);mine.wrong=0}
      if(R.phase==='race'&&!mine.done&&Math.abs(mine.v)<0.7&&I.gas>0.5){mine.stuck=(mine.stuck||0)+dt;if(mine.stuck>2){rescue(mine);mine.stuck=0}}else mine.stuck=0;
      if(mine.under&&mine.i>DEEP.N-5&&mine.v<4){arrive();return}
      if(ids.length>1&&(told+=dt)>0.1){
        told=0;send();
        // a friend who has gone quiet becomes one of the computer's; if it was the one driving those, the next on the list takes over
        for(const k of R.karts)if(k.kind==='friend'&&!k.done&&(k.net?k.net.age>4:R.t>7)){k.kind='cpu';k.skill=0.94;k.pack=[];surface(k);ids=ids.filter(q=>q!==k.id);R.net=ids[0]!==me()}
      }
      if(mine.done&&!paid)finish();
      if(paid){over+=dt;if(over>1.2&&press){quit();openGarage();return}if(back||over>60){quit();phase='';claim(false);tell('kart',{a:'out'});left();return}}
      else if(back){if(over<0){quit();phase='';claim(false);tell('kart',{a:'out'});left();return}over=-3;say('Press again to leave the race.',2.5)}else if(over<0)over=Math.min(0,over+dt);
    },
    /** The camera, into p and q (aspect: of the window); returns the field of view. */
    eye(t,dt,p,q,aspect=1.7){
      jolt*=Math.exp(-dt*5);
      if(phase==='garage'){
        const f=garage.focus(),[far,h0,aim]=f==='suit'?[3.1,1.4,0.95]:f==='back'?[2.8,1.55,1.12]:f==='head'||f==='face'?[1.55,1.72,1.62]:f==='nose'?[2.6,1.25,0.7]:f==='wheel'?[2.6,0.85,0.5]:f==='tail'?[4.6,1.9,1.12]:[3.6,1.6,0.76];camAt??=[far,h0,aim];[far,h0,aim].forEach((v,i)=>{camAt[i]+=(v-camAt[i])*Math.min(1,dt*4)});
        const tall=aspect<0.9,d=camAt[0]*(tall?1.5:1),y=camAt[1],a=camAt[2]-(tall?d*0.21:0),s=tall?0:d*0.27;   // the screen takes the right side, or the lower half of a phone
        p.set(where.x+where.fx*d+where.sx*s*0.6,y,where.z+where.fz*d+where.sz*s*0.6);V.set(where.x+where.sx*s,a+0.1,where.z+where.sz*s);Q.setFromRotationMatrix(M.lookAt(p,V,W.set(0,1,0)));q.copy(Q);camP.copy(p);return 50;
      }
      const k=mine,h=k.a+k.slide*(third?0.28:1),d=((h-camYaw+Math.PI)%6.28319+6.28319)%6.28319-Math.PI;camYaw+=d*Math.min(1,dt*(third?6.5:16));
      const quick=smoothstep(8,24,k.v),fx=Math.sin(camYaw),fz=-Math.cos(camYaw),r=wayOf(k).road(k.i,0),up=Math.atan(r.steep)*(Math.sin(k.a)*r.tx-Math.cos(k.a)*r.tz);
      if(paid&&over>0.6){orbit+=dt*0.35;const a=k.a+Math.PI*0.85+orbit,R1=5.2;p.set(k.x+Math.sin(a)*R1,k.y+1.9,k.z-Math.cos(a)*R1);V.set(k.x,k.y+0.7,k.z)}
      else if(third){const back=4.5+0.5*quick;p.set(k.x-fx*back,k.y+2.05-Math.sin(up)*back*0.85,k.z-fz*back);V.set(k.x+fx*4,k.y+0.85+Math.sin(up)*4,k.z+fz*4)}
      else{p.set(k.x-fx*0.36,k.y+1.1,k.z-fz*0.36);V.set(p.x+fx*6,p.y-0.8+Math.sin(up)*6+(k.air?-0.3:0),p.z+fz*6)}
      const s=jolt*0.09+(k.off?0.02*quick:0)+(k.boost>0?0.012:0);p.x+=Math.sin(t*61)*s;p.y+=Math.sin(t*53+1)*s;
      Q.setFromRotationMatrix(M.lookAt(p,V,W.set(0,1,0)));q.copy(Q);const roll=third?k.slide*0.05:-(k.steer*0.02+k.slide*0.06);q.multiply(Q.setFromEuler(E.set(0,0,roll)));camP.copy(p);
      fov+=((third?66:78)+quick*8+(k.boost>0?9:0)-fov)*Math.min(1,dt*5);return paid&&over>0.6?56:fov;
    },
    /** Every kart where the race says it is. */
    draw(t,dt,eye){
      fx?.step(dt);const by=eye?Math.hypot(where.x-eye.x,where.z-eye.z):99;if(phase==='garage'||!R&&by<30)showKart();
      if(show){
        // it turns by itself, or holds still to show what you are picking
        show.kart.visible=!R&&by<34;const f=phase==='garage'?garage.focus():'',face=Math.atan2(-where.fx,-where.fz),sway=Math.sin(t*0.6),hold={suit:0.35,head:0.35,face:0.35,nose:0.35,back:2.7,tail:2.7,trail:2.7,wheel:1.25}[f];
        if(hold===undefined)show.turn+=dt*0.45;else show.turn+=(((face+hold+sway*0.45-show.turn+Math.PI)%6.28319+6.28319)%6.28319-Math.PI)*Math.min(1,dt*5);
        const up=!!show.you&&['suit','head','face','back'].includes(f);if(up)show.kart.visible=false;if(show.you){show.you.visible=up;show.you.rotation.y=show.turn;if(up)show.you.userData.sit(t,{go:f==='back'?0.45:0.1})}
        show.kart.rotation.y=show.turn;const busy=f==='trail'||f==='tail'||f==='back';show.kart.userData.pose(t,Math.sin(t*0.8)*0.5,f==='wheel'?t*2:0,0,0,busy?0.6:0.15);if(show.driver)seatPose(show.driver)(t,Math.sin(t*0.8)*0.5,0,0,0,{go:busy?0.6:0.15});
      }
      if(!R)return;fx.things(R,t,dt);
      R.karts.forEach((k,i)=>{
        const m=models[i],far=Math.hypot(k.x-camP.x,k.z-camP.z)>190||!!k.under!==!!mine?.under;m.kart.visible=!far;if(far)return;const way=wayOf(k),r=way.road(k.i,0),yaw=k.a+k.slide,f=Math.sin(yaw)*r.tx-Math.cos(yaw)*r.tz,s=Math.cos(yaw)*r.tx+Math.sin(yaw)*r.tz,bank=way.bank[Math.floor(k.i)],steep=Math.atan(r.steep);
        const tilt=k.air?clamp(k.vy*0.03,-0.25,0.22):steep*f+bank*s*-1,lean=k.air?0:steep*s*-1-bank*f;m.pitch+=(tilt-m.pitch)*Math.min(1,dt*10);m.lean=(m.lean||0)+(lean-(m.lean||0))*Math.min(1,dt*10);m.roll+=k.v*dt;
        const hop=k.hop!==undefined&&R.t-k.hop<0.22&&k.drift?Math.sin((R.t-k.hop)/0.22*Math.PI)*0.16:0;m.kart.position.set(k.x,k.y+0.02+hop,k.z);if(k.spin>0)m.twirl+=dt*13.4;else if(m.twirl){m.twirl%=6.28319;m.twirl+=dt*13.4;if(m.twirl>6.28319)m.twirl=0}m.kart.rotation.set(m.pitch,-yaw+m.twirl,m.lean,'YXZ');fx.wear(m,k,t,k===mine&&!third&&!paid);const go=clamp(Math.abs(k.v)/22,0,1);
        const behind=k!==mine&&mine&&k.p>mine.p&&(k.p-mine.p)<9&&Math.sin(t*0.9+i)>0.5?(i%2?1:-1)*0.5:0;m.kart.userData.pose(t+i,k.steer,m.roll,k.slide,Math.min(1,Math.max(0,k.boost)*2.5),go);m.driver.userData.own(k===mine&&!third&&!paid);seatPose(m.driver)(t+i,k.steer,k.drift?k.drift:k.steer*0.4,k.done&&(PRIZE[placeOf(R,k)-1]||0)?1:0,behind,{go,boost:k.boost>0?1:0});
      });
    },
    hud(root,c,put){
      if(phase!=='race'||!R)return false;const order=standing(R),place=order.indexOf(mine)+1,colorOf=k=>css(PAINTS[k.look.body]),shout=R.phase==='count'?(R.wait<3?String(Math.ceil(R.wait)):''):R.t<0.9?'GO!':wrong?'WRONG WAY':'';
      if(paid&&over>0.9){put(resultHtml(order.map((k,i)=>({place:i+1,name:k.name,time:k.done,color:colorOf(k),me:k===mine})),paid.place===1?'You win!':paid.place<=3?'On the podium':'Across the line',(paid.prize?'+'+paid.prize+' tickets'+(mine.lucky?', doubled':'')+' · ':'')+'your best lap '+clockText(mine.best),c.hit+' back to the paddock · '+c.back+' step away'));frame='';return true}
      const key=[place,mine.lap,shout,mine.pack.join(),mine.pick,mine.under,order.map(k=>k.slot+(k.done?'d':'')).join()].join('|');if(key!==frame){frame=key;rows=order.map(k=>({name:k.name,color:colorOf(k),me:k===mine,done:!!k.done}));put(raceHtml({lost:mine.under,place,lap:mine.lap,rows,K:c,shout,items:mine.pack.map((id,i)=>({name:ITEM[id].name,src:thumb('item',id),on:i===mine.pick})),n:R.karts.length,note:R.phase==='count'?c.fore+' drive · '+c.side+' steer · hold '+c.drift+' in a bend to drift, let go for a boost<br>'+(mine.pack.length?c.hit+' uses an item'+(mine.pack.length>1?' · '+c.swap+' picks another':'')+' · ':'')+c.view+' changes the view · '+c.back+' leaves':''}))}
      if(root?.querySelector)raceLive(root,R,mine,R.karts.map(colorOf));return true;
    },
    /** From the host: kind 'kart', or 'duel' for the grid. */
    hear(kind,id,d){
      if(kind==='duel'){
        if(d.a==='room'){const was=waiting.length;waiting.splice(0,99,...(d.on?[]:d.who));if(waiting.length>was&&waiting.at(-1)!==me()){const by=waiting.at(-1);if(phase==='garage')snd('carnGo');else if(phase==='')say(name(by)+' is on the grid at the go-karts.',4)}}
        else if(d.a==='go'){waiting.length=0;ready=false;if(d.who.includes(me())){if(phase==='garage')start(d.who,d.seed,d.n);else tell('duel',{a:'quit',g:'kart'})}}
        return;
      }
      if(id===me())return;
      if(d.a==='in'){away.add(id)}else if(d.a==='out')away.delete(id);
      else if(d.a==='look'&&validLook(d.q)){const q=normalizeLook(d.q);looks.set(id,q);const i=R?R.karts.findIndex(k=>k.id===id):-1;if(i>=0){R.karts[i].look=q;models[i].kart.userData.paint(q);models[i].driver.userData.paint(q);frame=''}}
      else if(R&&d.a==='at'&&d.n===n)for(const q of d.k){const k=R.karts[q[0]];if(!k||k===mine||k.kind==='friend'&&k.id!==id||k.kind==='cpu'&&!(R.net&&id===ids[0]))continue;k.net={x:q[1],y:q[2],z:q[3],a:q[4],v:q[5],p:q[6],slide:q[7],steer:q[8],boost:q[9],age:0}}
      else if(R&&(d.a==='use'||d.a==='hit')&&d.n===n&&R.phase==='race'){const k=R.karts[d.s];if(k&&k!==mine&&(k.kind==='friend'?k.id===id:R.net&&id===ids[0])){const [x=0,z=0,i=0,e=0,p=0,v=0]=d.q||[];heard(R,{a:d.a,s:d.s,k:d.k,id:d.id,x,z,i,d:e,p,v})}}
      else if(R&&d.a==='fin'&&ids.includes(id)){const k=R.karts.find(k=>k.id===id);if(k){k.done=d.t;k.lap=LAPS;frame=''}}
    },
    /** Tests: the heading for the gap in the hay. */
    way(c){const q=road(MOUTH.i+3,13);return Math.atan2(q.x-c.x,-(q.z-c.z))},
    /** Tests: the heading that keeps kart c on the road. */
    aim(c){if(c.under){const q=DEEP.road(c.i+5+Math.max(4,c.v)*0.6);return Math.atan2(q.x-c.x,-(q.z-c.z))+c.slide*0.32}const q=road(wrapS(c.i+5+Math.max(4,c.v)*0.6),0);return Math.atan2(q.x-c.x,-(q.z-c.z))+c.slide*0.32},
    /** Tests and pictures: set the whole field down s of the way round, yours at the back, rolling. */
    put(s,v=13){R.phase='race';R.wait=0;R.karts.forEach((k,j)=>{const i=wrapS(s*TRACK.N-(k===mine?9:j*3)),q=road(i,j%2?1.8:-1.8);Object.assign(k,{x:q.x,y:q.y,z:q.z,i,d:0,a:Math.atan2(q.tx,-q.tz),v,p:i,vy:0,air:false})});camYaw=mine.a},
    /** Body for the others and for the purse of positions: where you are now. */
    body:()=>mine?{x:mine.x,y:mine.y,z:mine.z}:null};
  return K;
}
