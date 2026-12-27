// A strange door onto an evening carnival. Walk the midway, buy coins with gems at the ticket booth, play any of twenty-nine games for tickets, throw
// a pie at somebody, and leave by either gate whenever you like. This file is the visit: walking, the stands, the purse, the camera and friends.
//   src/carnival/rules*.js, climb.js, pusher.js  the games, rules only        src/carnival/purse.js   coins, tickets, snacks; the prize shelf is src/prizes/
//   src/carnival/stage-*.js           what each game looks like    src/carnival/layout.js  where everything stands
//   src/carnival/grounds.js, crowd.js the grounds and the people   src/carnival/hud.js, cues.js   screen and sound
//   src/carnival/pies.js              pies in the air              src/carnival/moonshot.js       what the High Striker can do to the moon
//   src/carnival/meteors.js           what comes down afterward     src/carnival/fortunes.js       what Madame Cassia sees
//   src/kart/                         the go-karts: the course over the south fence, the race, and the paddock where you get ready for it
//   src/below/                        what the elevator at the bottom of the course's way down goes to: the lab, the stairs, the room at the foot
//   src/show/                         and what is behind the shutter in that room
//   src/carnival/likeness.js          the player as a stand shows them: their own avatar, always
//   src/carnival/match.js, versus.js  friends playing one stand against each other
//   src/carnival/wingsuit.js, flying.js  the quick way down from Cloud Peak
//   src/carnival/rides.js, riding.js  the rides you can get on      src/carnival/sky.js, weather.js  the hour of the day and the weather
// Everyone in a shared visit has their own purse and plays their own games, or takes on friends at the same stand. They see each other at the stands, on
// the rides and in the air, under one sky, and big wins ring out for all.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {spotted} from './room-mobs.js';
import {clamp,ease,smoothstep} from './lib/math.js';
import {mulberry32} from './lib/rng.js';
import {glow} from './lib/materials.js';
import {GAMES,GAME_IDS,PIGS,restock} from './carnival/rules.js';
import {COIN_GEMS,TICKET_PACK,PIES,MAX_PIES,SNACKS,PRIZES,BET_STEP,normalizePurse,pigChance,betLimit} from './carnival/purse.js';
import {PADDOCK,START,BOUND,BOOTHS,GATES,KIOSKS,collide,stationAt,throughGate,toWorld,facing,stand} from './carnival/layout.js';
import {buildGrounds} from './carnival/grounds.js';
import {createCrowd} from './carnival/crowd.js';
import {createCues} from './carnival/cues.js';
import {createPies} from './carnival/pies.js';
import {createMoonshot,BLAST_AT} from './carnival/moonshot.js';
import {purseHtml,promptHtml,filmHtml,creamHtml,boardHtml,flightHtml,gameHtml,gameLive,gameKey} from './carnival/hud.js';
import {skeeStage,dartStage,bottleStage,ringStage,duckStage,clawStage,pusherStage} from './carnival/stage-aim.js';
import {bullStage,cannonStage,tugStage,logStage,ropeStage,poleStage,bumperStage} from './carnival/stage-yard.js';
import {dunkStage,moleStage,eatStage,rangeStage,knifeStage,guessStage,fortuneStage} from './carnival/stage-row.js';
import {hallStage} from './carnival/stage-hall.js';
import {createMeteors} from './carnival/meteors.js';
import {RIDES} from './carnival/rides.js';
import {createRiding} from './carnival/riding.js';
import {createVersus} from './carnival/versus.js';
import {createKarting} from './kart/karting.js';
import {createLikeness} from './carnival/likeness.js';
import {dress} from './kart/driver.js';
import {setHands} from './assets/carnival-booths.js';
import {DUELS,BONUS} from './carnival/match.js';
import {createFlying} from './carnival/flying.js';
import {HOOPS} from './carnival/wingsuit.js';
import {shellsAt,LIFT} from './carnival/weather.js';
import {hourAt} from './carnival/sky.js';
import {clockText} from './kart/hud.js';
import {HALL,fromHall} from './kart/deep.js';
import {DROP,FOOT,SHOW,GALLERY} from './below/plan.js';
import {createBelow} from './below/below.js';
import {createMatrixView} from './kart/matrix.js';
import {playBeat,BEAT,SOUR_BEAT} from './carnival/waltz.js';
import {chaseBulbs} from './assets/carnival-kit.js';
import {capOf} from './prizes/index.js';
import {readyIcon,warmIcons} from './prizes/icons.js';
import {PUSH} from './carnival/pusher.js';
import {strikerStage,ladderStage,hangStage,pigStage,cupStage,sackStage,wallStage} from './carnival/stage-body.js';

const EYE=1.6,SAVE='room.carnival',BIG=50,BLANK='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const STAGES={skee:skeeStage,darts:dartStage,bottles:bottleStage,rings:ringStage,cups:cupStage,claw:clawStage,ducks:duckStage,striker:strikerStage,hang:hangStage,ladder:ladderStage,pigs:pigStage,wall:wallStage,sack:sackStage,pusher:pusherStage,
  bull:bullStage,cannon:cannonStage,tug:tugStage,log:logStage,rope:ropeStage,pole:poleStage,bumper:bumperStage,dunk:dunkStage,mole:moleStage,eat:eatStage,hall:hallStage,range:rangeStage,knives:knifeStage,guess:guessStage,fortune:fortuneStage};
const GRUFF={tickets:'"You. Money first."',striker:'"Haven\'t you done enough?"',pies:'"Oh, good. Give the moon killer a weapon."',claw:'"I hope it slips."',cups:'"Find the moon, why don\'t you."',hang:'"Let go. See if I care."',wall:'"There used to be a view."',pigs:'"The pigs heard about it."',sack:'"The children are crying."',darts:'"Keep those pointed away from the sky."',skee:'"Roll it. Just roll it."',bottles:'"Break something of mine this time."',ladder:'"Mind the fall."',ducks:'"The ducks navigate by that, you know."',rings:'"One toss. Then move along."',pusher:'"Always pushing it, aren\'t you."',
  bull:'"I told him what you did."',cannon:'"Do NOT aim it at anything."',tug:'"He liked that moon."',log:'"Try the deep end."',rope:'"The net is optional today."',pole:'"Extra grease. Just for you."',bumper:'"Everyone out there is aiming for you."',dunk:'"Of course you want to throw something."',mole:'"Leave them alone."',eat:'"I hope it is the old filling."',hall:'"Take a good look at yourself."',range:'"Haven\'t you shot enough?"',knives:'"She asked for somebody else."',guess:'"I know exactly what you are."',fortune:'"I saw what you did. I see it every time I close my eyes."'};

export function carnivalRoom({group,scene,cam,renderer,o,A,finish,onClear,seed=7}){
  const sd=(seed>>>0)||1,dice=mulberry32(sd^0x3a7f);
  cam.fov=72;cam.near=0.06;cam.far=760;
  const prevBg=scene.background;onClear(()=>{scene.background=prevBg;scene.fog=null;chaseBulbs(0)});
  const low=!!o.low,ground=buildGrounds({group,scene,renderer,low,seed:sd}),crowd=createCrowd({group,low,seed:sd}),cues=createCues(o);
  // you look like yourself wherever a stand shows you: your own sleeves and hands, your own avatar, and what you bought at the paddock
  setHands(o.avatarColors?.());const wearing=id=>id?karting.looks.get(id)?.on||{}:P().kart.on,likeness=createLikeness({o,on:wearing});let mine=null;
  const stages={};for(const id of GAME_IDS)stages[id]=STAGES[id](ground.inner[id],{group,low,tower:ground.tower,friendAt:()=>onSeat(),renderer,self:likeness.self,avatar:likeness.avatar,rival:()=>versus.rival()});
  const film=createMoonshot({group,ground,crowd,snd:(n,p)=>o.snd(n,p),rumble:(...a)=>o.rumble?.(...a)});
  ground.dress();
  // paper confetti for a win
  const bits=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05,0.08),glow({side:THREE.DoubleSide}),110),paper=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),ONE=new THREE.Vector3(1,1,1),V=new THREE.Vector3();
  const INK=[0xff5a4a,0xffd23f,0x5fb8ff,0x7fe08a,0xf59ad0,0xffffff].map(c=>new THREE.Color(c));for(let i=0;i<110;i++){bits.setMatrixAt(i,M.makeScale(0,0,0));bits.setColorAt(i,INK[i%6])}
  bits.frustumCulled=false;bits.visible=false;group.add(bits);
  const confetti=(x,y,z,n)=>{for(let i=0;i<n;i++)paper.push({x,y,z,vx:(dice()-0.5)*4,vy:2+dice()*3.4,vz:(dice()-0.5)*4,a:dice()*6,w:4+dice()*8,life:2.6+dice()});paper.splice(0,Math.max(0,paper.length-110));bits.visible=true};

  const S={t:0,yaw:0,pitch:0,bloom:low?0.2:0.34,seed:sd,ambience:'carnival',fade:0,game:null,panel:'',sel:0,at:'',purse:normalizePurse(null),seen:new Set(),wasPress:true};
  const walker=S.walker=createRoomWalker({o,eye:EYE,x:START.x,z:START.z,snap:0.25,collide:b=>under()?below.collide(b):collide(b),groundAt:()=>under()?below.groundAt():0,speedMul:()=>under()?below.slow():1}),b=walker.b;
  // at the bottom of the way down (src/kart/deep.js), and wherever its elevator goes (src/below/), the floor is another one
  const under=()=>karting?.phase()==='deep';let karting=null,below=null,mood=null;
  let ahead=0,synced=-99,queue=null,blendIn=0.5,strikeN=-1,thunder=null,shellN=-1,started=false,practice=false,rolls=null,bed=null,last={},cream=0,seat=-1,wet=9,shake=0,thrown=0,spent=0,meteors=null,moonIn=-1,boomIn=0,filming=false,mutter=6,splats=new Set(),sour=0,lastHud='',html='',organ=0,beat=0,mashed=0,blend=1,note='',pigSet={pig:0,bet:25,use:{}};
  const from={p:new THREE.Vector3(),q:new THREE.Quaternion(),fov:72},want={p:new THREE.Vector3(),q:new THREE.Quaternion(),fov:72},view={p:new THREE.Vector3(),look:new THREE.Vector3(),fov:72,roll:0,free:0},rig=new THREE.Object3D();

  // the visit's clock: what the sun, the weather and the rides go by. In a shared visit the host's sets it, so everyone sees one sky and one wheel
  const clock=S.clock=()=>S.t+ahead;
  function sync(){if(A.party?.()&&S.t-synced>25){synced=S.t;o.roomEvent?.('clock',0)}}

  // ---- the purse ------------------------------------------------------------------------------------------------------------
  const P=()=>S.purse;
  const save=()=>{if(!practice&&!A.watching)o.save?.(SAVE,P())};
  const award=id=>{if(!practice&&!A.watching)o.achieve?.(id)};
  // the moon stays gone, and everybody stays angry, until you walk out of the gate
  function setMoon(gone,since=1e3){if(gone)ground.shootMoon(since);crowd.setMood(gone);for(const id of ['cups','guess','fortune'])stages[id].mood(gone);sour=gone?1:0}
  // and then the pieces of it come down
  function rain(delay){
    meteors??=createMeteors({group,booths:ground.booths,seed:sd,low,snd:(n,p)=>o.snd(n,p),hit(x,y,z,size,booth){
      const d=Math.hypot(b.x-x,b.z-z),v=clamp(1.25-d/38,0.12,1.1);o.snd('carnImpact',{v});shake=Math.max(shake,0.16*v*(0.6+size));if(d<14)o.rumble?.(420,v,v);
      crowd.blast(x,z,size*1.4);if(booth)confetti(x,y,z,24);
      if(!booth&&!S.game&&!aboard()&&!aloft()&&!karting.phase()&&!film.playing()&&seat<0&&b.y<1.2&&d<size*2.3){   // too close: up you go
        const k=1/Math.max(0.2,d);b.y=Math.max(b.y,0.02);b.vy=7.5+size*3;b.vx=(b.x-x)*k*5;b.vz=(b.z-z)*k*5;o.say(crowd.mood()?'You had that coming.':'A piece of the moon just missed you. Mostly.',2.6);
      }
    }});
    if(!meteors.active())meteors.start(delay);
  }
  function wake(){   // the first frame inside: read what the player carries now, not when the room was built
    started=true;
    practice=!!(o.archiving?.()||o.previewing?.());
    S.purse=normalizePurse(practice?{coins:20,tickets:50}:o.load?.(SAVE,null));
    if(!practice&&held('pass')){P().coins++;save();o.say('You flash your season pass. The first coin is on the house.',3.5)}
  }
  const gems=()=>o.gemCount?.()??0;
  function buyCoins(n){
    if(!practice&&!o.spendGems?.(n*COIN_GEMS)){note='Not enough gems.';o.snd('carnNone');return}
    P().coins+=n;note=n===1?'One coin. Have fun!':n+' coins. Have fun!';o.snd('carnCoin');save();
  }
  function buyTickets(){
    if(!practice&&!o.spendGems?.(TICKET_PACK.gems)){note='Not enough gems.';o.snd('carnNone');return}
    P().tickets+=TICKET_PACK.tickets;note=TICKET_PACK.tickets+' tickets.';o.snd('carnTickets',{n:TICKET_PACK.tickets});save();
  }
  function buySnack(s){
    if(P().tickets<s.cost){note='Not enough tickets.';o.snd('carnNone');return}
    P().tickets-=s.cost;P().snacks[s.id]++;note=s.name+', to go.';o.snd('carnCoin');save();
  }
  // the shelf: what you already carry decides what is still for sale
  const held=id=>o.prizes?.count(id)|0,sold=q=>q.once?P().won.includes(q.id)||held(q.id)>0:held(q.id)>=capOf(q);
  function buyPrize(q){
    if(sold(q)){note=q.once?'That one is yours already.':'You cannot carry another.';o.snd('carnNone');return}
    if(P().tickets<q.cost){note='Not enough tickets.';o.snd('carnNone');return}
    P().tickets-=q.cost;if(q.once)P().won.push(q.id);if(!practice)o.prizes?.give(q.id);note=q.id==='tonic'?'You drink it right there. The counter feels very light.':q.kind==='home'?q.name+'. '+(q.id==='pass'?'Good for life.':'They will deliver it.'):q.name+'. It is all yours!';o.snd(q.id==='tonic'?'carnDrink':'carnCheer');if(q.id==='pig')o.snd('carnOink');o.rumble?.(500,0.5,0.8);confetti(b.x-Math.sin(S.yaw)*-1.1,2,b.z-Math.cos(S.yaw)*1.1,q.cost>=400?70:24);save();
  }

  // ---- the two counters with a list: the ticket booth and the pigs' betting window ----------------------------------------------
  const PANELS={
    prizes:()=>({title:'The Prize Shelf',line:note||(crowd.mood()?'"Look, don\'t touch."':'"Everything you see here, somebody won."'),body:P().tickets+' tickets',grid:7,rows:[
      ...PRIZES.map(q=>{const gone=sold(q),n=held(q.id);return {label:card(q,gone,n),line:'<b>'+q.name+'</b>'+(gone&&q.once?' · yours':n?' · you have '+n:'')+'<br>'+q.line,act:()=>buyPrize(q),off:gone||P().tickets<q.cost}}),
      {label:'Back to the window',act:()=>openPanel('tickets')}]}),
    tickets:()=>({title:'Ticket Booth',line:note||(crowd.mood()?GRUFF.tickets:'"Step right up! One coin, one game."'),body:(practice?'Practice purse':gems()+' gems')+' · '+P().coins+' coins · '+P().tickets+' tickets',rows:[
      {label:'1 coin · '+COIN_GEMS+' gems',act:()=>buyCoins(1),off:!practice&&gems()<COIN_GEMS},
      {label:'5 coins · '+5*COIN_GEMS+' gems',act:()=>buyCoins(5),off:!practice&&gems()<5*COIN_GEMS},
      {label:TICKET_PACK.tickets+' tickets · '+TICKET_PACK.gems+' gems',act:buyTickets,off:!practice&&gems()<TICKET_PACK.gems},
      {label:'<b>The prize shelf</b> · '+PRIZES.length+' prizes<br><small>What all those tickets are for.</small>',act:()=>openPanel('prizes')},
      ...SNACKS.map(s=>({label:'Pig snack: '+s.name+' · '+s.cost+' tickets'+(P().snacks[s.id]?' (have '+P().snacks[s.id]+')':'')+'<br><small>'+s.line+'</small>',act:()=>buySnack(s),off:P().tickets<s.cost})),
      {label:'Step away',act:closePanel}]}),
    pigs:()=>{
      const max=betLimit(P().tickets);pigSet.bet=clamp(pigSet.bet,Math.min(BET_STEP,max),Math.max(BET_STEP,max));
      for(const s of SNACKS)if(!P().snacks[s.id])pigSet.use[s.id]=false;
      const turn=d=>{pigSet.pig=(pigSet.pig+d+4)%4;o.snd('carnOink',{v:0.7})},raise=d=>{pigSet.bet=clamp(pigSet.bet+d*BET_STEP,Math.min(BET_STEP,max),Math.max(BET_STEP,max));o.snd('carnPress')};
      return {title:GAMES.pigs.name,line:note||(crowd.mood()?GRUFF.pigs:'"Pick your pig, place your bet!"'),body:P().coins+' coins · '+P().tickets+' tickets · win and your bet is doubled',rows:[
        {label:'◀ &nbsp;'+PIGS[pigSet.pig]+'&nbsp; ▶',left:()=>turn(-1),right:()=>turn(1),act:()=>turn(1)},
        {label:'◀ &nbsp;Bet '+pigSet.bet+' tickets&nbsp; ▶',left:()=>raise(-1),right:()=>raise(1),act:()=>raise(1),off:max<BET_STEP},
        ...SNACKS.map(s=>({label:(pigSet.use[s.id]?'☑ ':'☐ ')+s.name+' · +'+Math.round(s.odds*100)+'% (have '+P().snacks[s.id]+')',act:()=>{pigSet.use[s.id]=!pigSet.use[s.id];o.snd('carnPress')},off:!P().snacks[s.id]})),
        {label:'<b>And they\'re off!</b> · 1 coin · '+Math.round(pigChance(pigSet.use)*100)+'% to win, more if you holler',act:()=>startGame('pigs'),off:max<BET_STEP||P().coins<1},
        {label:'Step away',act:closePanel}]};
    }};
  PANELS.dunk=()=>({title:GAMES.dunk.name,line:note||(crowd.mood()?GRUFF.dunk:'"Dunk him, or be him!"'),body:P().coins+' coins',rows:[
    {label:'Throw · 1 coin',act:()=>startGame('dunk'),off:P().coins<1},...(canDuel('dunk')?duelRows('dunk'):[]),{label:'Take the seat<br><small>Somebody has to. Let a friend throw.</small>',act:sit,off:onSeat()},{label:'Step away',act:closePanel}]});
  // ---- friends against each other ------------------------------------------------------------------------------------------------------
  const versus=createVersus({group,stages,snd:(n,p)=>o.snd(n,p),me:()=>o.roomMe?.()||'',name:id=>nameOf(id),tell:d=>{if(A.party())o.roomEvent?.('duel',d)}});
  const names=ids=>ids.map(id=>id===o.roomMe?.()?'you':nameOf(id)).join(', ').replace(/, ([^,]*)$/,' and $1'),canDuel=id=>Object.hasOwn(DUELS,id)&&!!A.party()&&friends().length>0;
  const duelRows=id=>{const who=versus.waiting(id),mine=who.includes(o.roomMe?.()),full=who.length>=DUELS[id].max;return mine?[
      {label:'<b>Start!</b><br><small>'+(who.length>1?'Same game, same luck, at the same moment':'Waiting for somebody to take you on')+'</small>',act:()=>versus.go(id),off:who.length<2},{label:'Never mind',act:()=>versus.quit()}]
    :[{label:(who.length?'<b>Take on '+names(who)+'</b>':'Challenge your friends')+' · 1 coin<br><small>'+(full?'Full up':'+'+BONUS+' tickets for each friend you beat · up to '+DUELS[id].max+' at once')+'</small>',act:()=>versus.join(id),off:P().coins<1||full}]};
  let duelAt='';PANELS.duel=()=>{const id=duelAt,who=versus.waiting(id),mine=who.includes(o.roomMe?.());return {title:GAMES[id].name,line:note||(mine?who.length>1?'In: '+names(who)+'.':'Your friends have been told. Hold on...':crowd.mood()?GRUFF[id]:'"One player? Or have you brought a rival?"'),body:P().coins+' coins',rows:[
    ...(mine?[]:[{label:'Play alone · 1 coin',act:()=>startGame(id),off:P().coins<1}]),...duelRows(id),{label:'Step away',act:closePanel}]}};
  function atStand(id){duelAt=id;openPanel('duel');if(versus.waiting(id).length)S.sel=1}
  function heard(q){
    if(!q)return;
    if(q.start){const g=q.start.g;if(S.game)stopGame(true);if(aboard()||aloft()||seat>=0){versus.leave();return}startGame(g,q.start.seed)}
    else if(q.asked){o.snd('carnGo');if(!S.game||S.game.id!==q.asked.g||S.game.paid)o.say(nameOf(q.asked.by)+(q.asked.mine?' is in!':' wants a rival at '+GAMES[q.asked.g].name+'.'),4)}
    else if(q.done){const d=q.done;
      if(d.bonus){P().tickets+=d.bonus;save();award('carnivalDuel');o.snd('carnBell');o.snd('carnCheer',{v:1.2});o.rumble?.(400,0.7,0.8);confetti(b.x,2.4,b.z,60)}else o.snd(d.tie?'carnBell':'carnNone');
      verdict=d.won?d.tie?'A tie!':'You win!':(d.by.length?names(d.by):'Nobody')+' won';verdictAt=S.t;if(!S.game)o.say(verdict+(d.bonus?' +'+d.bonus+' tickets':''),3.5);won=d.bonus;
    }
  }
  let verdict='',verdictAt=-9,won=0;
  const card=(q,gone,n)=>'<img alt="" src="'+(readyIcon(q.id)||BLANK)+'"><b>'+q.name+'</b><span>'+(gone&&q.once?'yours':q.cost+(n?' · ×'+n:''))+'</span>';
  function openPanel(id){S.panel=id;S.sel=0;note='';o.snd('carnPress')}
  function closePanel(){if(S.panel==='duel'||S.panel==='dunk')versus.quit();S.panel='';note=''}
  function rowsNow(){return PANELS[S.panel]()}
  // the seat over the water: a friend throws, you wait
  const seatAt=()=>{const q=stages.dunk.seat,w=toWorld(BOOTHS.dunk,q.x,q.z);return {x:w.x,y:q.y,z:w.z}};
  function onSeat(){const q=seatAt();return friends().some(f=>Math.hypot(f.x-q.x,f.z-q.z)<0.7&&f.y>0.4)}
  function sit(){closePanel();seat=0;wet=9;cut();S.yaw=facing(BOOTHS.dunk)+Math.PI;S.pitch=0;o.say('You climb up. The water looks cold.',2.5)}
  function standUp(){seat=-1;Object.assign(b,{...stand('dunk'),y:0,vx:0,vy:0,vz:0});S.yaw=facing(BOOTHS.dunk);cut()}
  function runRow(r,dir){if(!r)return;if(r.off){o.snd('carnNone');return}if(dir<0)r.left?.();else if(dir>0)r.right?.();else r.act?.()}
  S.choose=i=>{if(A.watching||!S.panel)return false;const p=rowsNow(),r=p.rows[i];if(!r)return false;if(p.grid&&r.line&&S.sel!==i){S.sel=i;note='';o.snd('carnPress');return true}S.sel=i;runRow(r,0);return true};   // on the shelf the first tap only looks
  S.everyonePlays=true;

  // ---- playing ----------------------------------------------------------------------------------------------------------------
  S.controlMode=()=>S.panel||karting.phase()==='garage'?'choice':under()?below.show()?.choice()?'choice':'walk':karting.phase()?'drive':S.game||seat>=0||riding.on()||flying.now()?'table':'walk';
  S.ownAim=()=>!!S.game||film.playing()||seat>=0||!!flying.now()||!!karting.phase();   // every game aims with its own sight, so the walking crosshair goes away
  S.mashing=()=>!!S.game&&!!GAMES[S.game.id].mash;
  S.mash=()=>{if(!S.mashing())return false;mashed++;return true};
  function cut(secs=0.5){blendIn=secs;from.p.copy(cam.position);from.q.copy(cam.quaternion);from.fov=cam.fov;blend=0}
  function startGame(id,match=0){   // match: the seed everyone in it plays from
    if(!match)versus.quit();
    if(P().coins<1){if(match)versus.leave();note='You need a coin.';o.snd('carnNone');return false}
    P().coins--;spent++;const g=GAMES[id],ctx={};if(id==='guess')ctx.facts=facts();
    if(id==='claw'){ctx.rolls=rolls||stages.claw.heap();ctx.pity=P().pity}
    if(id==='pusher')ctx.bed=bed||stages.pusher.bed();
    if(id==='pigs'){
      ctx.pig=pigSet.pig;ctx.bet=pigSet.bet;ctx.chance=pigChance(pigSet.use);P().tickets-=pigSet.bet;
      for(const s of SNACKS)if(pigSet.use[s.id])P().snacks[s.id]--;
    }
    const rng=mulberry32(match||(dice()*4294967296)>>>0),G=g.start(rng,ctx);if(id==='pigs')G.goggles=!!pigSet.use.goggles;
    if(!S.game||S.game.id!==id)cut();
    S.panel='';note='';S.game={id,G,rng,b:BOOTHS[id],paid:false};S.yaw=facing(BOOTHS[id]);S.pitch=0;mashed=0;last={ax:0};cues.reset();verdict='';if(match)versus.begin(G);
    stages[id].enter?.(G);o.snd('carnCoin');save();return true;
  }
  // what the man with the scale knows about you
  function facts(){
    const num=(k,d=0)=>{const v=o.load?.(k,d);return Number.isFinite(+v)?Math.max(0,Math.floor(+v)):0},p=P(),out=[
      {n:gems(),say:s=>'"Look at those pockets. You have '+s+' gems."'},{n:p.coins,say:s=>'"I hear them jingling. '+s[0].toUpperCase()+s.slice(1)+' coins on you."'},{n:p.tickets,say:s=>'"You smell like paper. '+s[0].toUpperCase()+s.slice(1)+' tickets."'},
      {n:num('deepest'),say:s=>'"Knees like that? You have been '+s+' floors down, at your deepest."'},{n:Object.keys(p.best).filter(k=>p.best[k]>0).length,say:s=>'"You have won tickets at '+s+' of our games. Lucky ones."'},
      {n:spent,say:s=>'"A fool and their coins. You have spent '+s+' since you walked in."'},{n:thrown,say:s=>'"There is cream on your sleeve. '+s[0].toUpperCase()+s.slice(1)+' pies thrown today."'},
      {n:Object.values(p.best).reduce((a,v)=>Math.max(a,v),0),say:s=>'"Your best game here ever paid '+s+' tickets. I looked it up."'}];
    const ach=o.load?.('ach',null);if(ach&&typeof ach==='object')out.push({n:(Array.isArray(ach)?ach:Object.keys(ach)).length,say:s=>'"Show-off. You have '+s+' achievements."'});
    return out;
  }
  function payOut(){
    const {id,G}=S.game,n=G.tickets|0,p=P();S.game.paid=true;
    if(GAMES[id].free){if(id==='fortune'&&!practice&&!A.watching&&G.over)o.fortune?.(G.id,G.floors);award('carnival');save();return}
    p.tickets+=n;
    if(id==='claw'){rolls=G.rolls;if(G.paid)restock(rolls,G.paid.v,S.game.rng).from=1;p.pity=n?0:Math.min(8,p.pity+1);stages.claw.rest(rolls)}
    if(id==='pusher'){bed=G.bed;stages.pusher.rest(bed);
      for(const k of G.gifts||[]){const q=PUSH.kinds[k];if(q.gems&&!practice)o.rewardGems?.(q.gems);if(q.coins)p.coins+=q.coins;if(q.snack)p.snacks[q.snack]++;award('carnivalTreasure')}
      if(G.gifts?.length)celebrate('pusher',true)}
    if(n>(p.best[id]||0))p.best[id]=n;
    save();o.snd(n?'carnTickets':'carnNone',{n});
    award('carnival');if(GAME_IDS.every(k=>GAMES[k].free||p.best[k]>0))award('carnivalAll');
    if(id==='striker'&&G.win)award('carnivalStriker');if(id==='hang'&&n)award('carnivalHang');if(id==='claw'&&n===100)award('carnivalClaw');if(id==='wall'&&n===10)award('carnivalPeak');
    const top=n>=BIG||id==='striker'&&G.win||id==='wall'&&n===10;
        if(id==='striker'&&G.win&&!ground.moonGone()){   // that puck is not coming back, and neither is the moon
      S.panel='';film.play();if(A.party())o.roomEvent?.('win',{g:id,n});return;
    }
    if(n>=8||top){celebrate(id,top);o.rumble?.(300,0.6,0.7);if(top&&A.party())o.roomEvent?.('win',{g:id,n})}
  }
  function celebrate(id,big){const w=toWorld(BOOTHS[id],0,0.4);if(crowd.mood()){o.snd('carnBoo',{v:0.7});return}crowd.cheer(id,big?6:3);o.snd('carnCheer',{v:big?1.6:1});if(id!=='wall')confetti(w.x,2.4,w.z,big?90:40);else confetti(BOOTHS.wall.x,ground.tower.userData.top+BOOTHS.wall.x+2,BOOTHS.wall.z-1.4,90)}
  function stopGame(quiet){
    const g=S.game;if(!g)return;if(!quiet)versus.leave();
    if(!g.paid){g.G.tickets=GAMES[g.id].settle(g.G);if(g.id==='claw')g.G.got=null;payOut();if(g.G.tickets)o.say('You take your '+g.G.tickets+(g.G.tickets===1?' ticket':' tickets')+' and step away.',2.5)}
    const far=b.y>3||Math.hypot(b.x-stand(g.id).x,b.z-stand(g.id).z)>6;
    S.game=null;Object.assign(b,{...stand(g.id),y:0,vx:0,vy:0,vz:0});S.yaw=facing(g.b);S.pitch=0;
    if(far){S.fade=1;blend=1}else cut();
  }
  // ---- pies: three for a coin, good for one thing -----------------------------------------------------------------------------------
  const friends=()=>{const out=[];for(const [id,{pose,at}] of o.roomPeers?.()||[])if(id!==o.roomMe?.()&&pose&&performance.now()-at<2000)out.push({id,x:pose[0],y:pose[1],z:pose[2]});return out};
  const nameOf=id=>o.roomPeers?.()?.get(id)?.peer?.name||'A friend';
  const creamed=line=>{cream=1;o.snd('carnSplat');o.rumble?.(200,0.7,0.5);o.say(line,4.5)};
  const pies=createPies({group,crowd,friends,hit(kind,what){
    if(kind==='gone')return;
    if(kind==='me'){creamed('The clown got you back.');return}
    o.snd('carnSplat',{v:0.8});
    if(kind==='person'){
      const line=crowd.pie(what);o.snd('carnHey');o.say(line,2.2);splats.add(what);if(splats.size>=5)award('carnivalPie');
    }else if(kind==='friend'){if(A.party())o.roomEvent?.('pie',{to:what.id});o.say('Right in the face of '+nameOf(what.id)+'!',2.4)}
  }});
  const V2=new THREE.Vector3();
  // ---- the rides: a coin at the gate, then the next empty car -------------------------------------------------------------------------
  const riding=createRiding({ground,friends,me:()=>o.roomMe?.()||'',snd:(n,p)=>o.snd(n,p),rumble:(...a)=>o.rumble?.(...a),tell:d=>{if(A.party())o.roomEvent?.('ride',d)}}),aboard=()=>riding.on();
  function lineUp(id){
    if(id==='kart'){o.snd('carnPress');cut(0.7);karting.enter();return}
    if(queue){queue=null;o.snd('carnPress');return}
    if(P().coins<1){o.say('You need a coin. The ticket booth is by the front gate.',2.5);o.snd('carnNone');return}
    queue=id;o.snd('carnPress');
  }
  function climbIn(id,car){
    if(!riding.board(id,car,clock())){queue=null;o.say('That car is full. The next one is on its way.',2.5);queue=id;fullAt=S.t;return}
    P().coins--;spent++;queue=null;o.snd('carnCoin');cut(1.3);S.yaw=id==='wheel'?Math.PI/2:0;S.pitch=0;save();
    if(!practice){P().rode=[...new Set([...P().rode,id])];save();if(Object.keys(RIDES).every(k=>P().rode.includes(k)))award('carnivalRides')}
  }
  let fullAt=-9;
  function getOff(quick){
    const r=aboard();if(!r)return;const q=RIDES[r.id];riding.leave();Object.assign(b,{x:q.x,y:0,z:q.z,vx:0,vy:0,vz:0});S.yaw=q.ry;S.pitch=0;if(quick){S.fade=1;blend=1}else{cut(1.3);o.snd('carnLock')}
  }
  function ride(dt,inp,press,back){
    const r=aboard(),T=clock();lookStep(S,dt,inp.lx,inp.ly,MOVE.roomPitch);if(r.id!=='wheel')S.yaw=clamp(S.yaw,-2.2,2.2);
    if(back){if(r.leaving||r.id!=='wheel'&&T-r.t0<4){getOff(true);return}r.leaving=true;if(r.id==='wheel')o.say('You will step off at the bottom. Press again to climb down now.',3);else o.say('It does not stop for anybody. Press again to close your eyes and be done with it.',3.5)}
    if(press&&r.id==='wheel')throwPie();
    if(riding.update(T,dt,r.id==='wheel'?inp.mx||0:0)==='off')getOff(false);
  }
  // ---- the go-karts ----------------------------------------------------------------------------------------------------------------------
  karting=createKarting({group,course:ground.course,where:{...toWorld(PADDOCK,...PADDOCK.spot),y:0.16,fx:1,fz:0,sx:0,sz:-1},renderer,body:likeness.make,snd:(n,p)=>o.snd(n,p),rumble:(...a)=>o.rumble?.(...a),say:(...a)=>o.say(...a),view:()=>o.cameraView?.()||'first',
    look:()=>P().kart,saveLook(q){P().kart=q;save()},mad:()=>crowd.mood(),purse:()=>({kit:P().kit,tickets:P().tickets,coins:P().coins,lap:P().lap}),save,award,spend(n){if(P().tickets<n)return false;P().tickets-=n;return true},charge(){if(P().coins<1)return false;P().coins--;spent++;o.snd('carnCoin');save();return true},
    pay(prize,place,k){P().tickets+=prize;if(!P().lap||k.best<P().lap)P().lap=k.best;P().rode=[...new Set([...P().rode,'kart'])];save();if(prize)o.snd('carnTickets',{n:prize});award('carnival');if(place===1){award('carnivalKart');if(A.party())o.roomEvent?.('win',{g:'kart',n:prize})}if(Object.keys(RIDES).every(q=>P().rode.includes(q)))award('carnivalRides')},
    me:()=>o.roomMe?.()||'',name:id=>nameOf(id),friends,tell:(kind,d)=>{if(A.party())o.roomEvent?.(kind,d)},cursor:on=>o.freeCursor?.(on),claim(){},left(){const q=RIDES.kart;Object.assign(b,{x:q.x,y:0,z:q.z,vx:0,vy:0,vz:0});S.yaw=q.ry;S.pitch=0;if(karting.raced()){S.fade=1;blend=1}else cut(0.6)},
    landed(u){Object.assign(b,{x:HALL.x,y:HALL.y,z:HALL.z,vx:0,vy:0,vz:0});S.yaw=-HALL.ry;S.pitch=0;cut(1.4);below.arrive(u)},deeper:()=>below.deep()});
  below=createBelow({group,o,b,cam,scene,low,snd:(n,p)=>o.snd(n,p),say:(...a)=>o.say(...a),rumble:(...a)=>o.rumble?.(...a),clock,avatar:()=>likeness.make(''),fade:k=>{S.fade=Math.max(S.fade,k)},spot(id,...at){if(!A.watching&&!S.seen.has(id)&&looksAt(below.world(...at),15)){S.seen.add(id);if(id==='follower')o.mob?.('follower',sd);else o.mob?.('lab-robot',sd)}},
    game:{root:group,me:()=>o.roomMe?.()||'me',name:id=>id&&id!==o.roomMe?.()?nameOf(id):String(o.me?.().name||'You'),friends,tell:d=>{if(A.party())o.roomEvent?.('show',d)},party:()=>!!A.party(),make:likeness.make,dress:(a,id,t)=>dress(a,wearing(id),{t}),turn:(yaw,pitch)=>{S.yaw=yaw;S.pitch=pitch},hammer:()=>P().hammer>0,
      pay(n){P().tickets+=n;P().hammer=1;save();award('carnivalShow');o.snd('carnTickets',{n:Math.min(99,n)});o.say('+'+n+' tickets, and a very good hammer. The elevator is back the way you came.',6)},lose(){finish({k:'dead',why:'carnival',practice})}},
    home(caught){S.at='';below.leave();karting.climb();S.fade=1;blend=1;o.say(caught?'You wake up in your kart. Your torch is out.':'The doors open behind the paddock. Nobody saw you come up.',4.5)}});
  /** On foot in the hall at the bottom, or below it. */
  function hall(dt,inp,press,back,edge){
    const q=below.show();if(q?.on()){
      if(q.free()){lookStep(S,dt,inp.lx,inp.ly,MOVE.roomPitch);walker.step(dt,inp,S.yaw)}else{b.vx=b.vz=b.vy=0}S.at='';const end=q.update(S.t,dt,inp,press,back,edge);below.step(S.t,dt);
      if(end==='won'){q.strike();Object.assign(b,{...fromHall(SHOW.x,SHOW.z+5.2),y:HALL.y-DROP+FOOT.y,vx:0,vy:0,vz:0});S.yaw=-HALL.ry+Math.PI;S.pitch=0;o.freeCursor?.(false);S.fade=1;blend=1}return;
    }
    if(press)below.pressed=true;
    lookStep(S,dt,inp.lx,inp.ly,MOVE.roomPitch);walker.step(dt,inp,S.yaw);below.step(S.t,dt);if(!under())return;S.at=below.at(Math.sin(S.yaw),-Math.cos(S.yaw));
    if(press&&S.at==='kart'){S.at='';below.leave();karting.climb()}else if(press&&S.at)below.use(S.at,S.t);if(below.show()?.on())o.freeCursor?.(true);
  }
  // while the course is glitched, whoever is out on it sees it written in characters
  const page=createMatrixView({renderer,scene});let mx=null;const drawn=(w,h)=>page.draw(cam,{t:S.t,...mx},w,h);
  function reality(dt){
    if(A.watching){const w=seen.mx;ground.course.glitch(w>0);const u=ground.course.under();if(u){u.group.visible=w>1;ground.course.group.visible=w<2}mx=w&&w<3?{flash:0,keep:w>1?u.keep:null}:null;if(w>2)below.peek(u);else if(below.on())below.leave()}
    else{karting.watch(S.t,dt,renderer?.domElement?.height||900);mx=below.deep()?null:karting.matrix()}
    S.renderFrame=mx?drawn:null;cam.far=!A.watching&&karting.below()?150:760;document.body?.classList.toggle('kart-matrix',!!mx);
  }
  onClear(()=>{karting.drop();below.clear();page.dispose();ground.course.skin.dispose();document.body?.classList.remove('kart-matrix');likeness.clear();if(mine)dress(mine,{},{t:0})});
  S.dress=(avatar,id)=>{if(!id)mine=avatar;dress(avatar,wearing(id),{t:S.t,go:Math.min(1,Math.hypot(b.vx,b.vz)/9)})};
  // ---- the wingsuit: only from the top of Cloud Peak -------------------------------------------------------------------------------------
  const flying=createFlying({group,snd:(n,p)=>o.snd(n,p),rumble:(...a)=>o.rumble?.(...a)}),aloft=()=>flying.now();
  let landed=null,suitAt=0,frameDt=0;const suit=c=>{suitAt=0;if(A.party())o.roomEvent?.('ride',{r:c===null?'':'suit',c:c||0,s:0})};
  function takeOff(){cam.getWorldDirection(V2);S.yaw=Math.atan2(V2.x,-V2.z);S.pitch=-0.35;S.game=null;landed=null;flying.jump(cam.position.x,cam.position.y-1.45,cam.position.z,S.yaw);cut(0.3);suit(0)}
  function fly(dt,inp,press){
    const F=aloft(),ax=inp.mx||0,phase=F.phase;lookStep(S,dt,inp.lx,inp.ly,MOVE.roomPitch);S.yaw+=ax*1.5*dt;
    const lead=((S.yaw-F.yaw+Math.PI)%6.28319+6.28319)%6.28319-Math.PI;S.yaw=F.yaw+clamp(lead,-1.1,1.1);
    flying.step(dt,{yaw:S.yaw,pitch:S.pitch,ax,ay:inp.my||0,hit:press});if((suitAt+=dt)>4||F.phase!==phase&&F.phase==='chute')suit(F.phase==='chute'?1:0);
    if(F.phase!=='down'||F.ft<0.7)return;
    P().tickets+=F.tickets;save();o.snd(F.tickets?'carnTickets':'carnNone',{n:F.tickets});if(F.pay)award('carnivalWingsuit');if(F.pay===10||F.n===HOOPS.length){o.snd('carnCheer',{v:1.4});confetti(F.x,2.2,F.z,80);if(A.party())o.roomEvent?.('win',{g:'wall',n:Math.max(1,F.tickets)})}
    const out=Math.abs(F.x)>BOUND.x1-0.5||F.z<BOUND.z0+0.5||F.z>BOUND.z1-0.5;Object.assign(b,{x:clamp(F.x,BOUND.x0+0.6,BOUND.x1-0.6),y:0,z:clamp(F.z,BOUND.z0+0.6,BOUND.z1-0.6),vx:0,vy:0,vz:0});collide(b);
    landed={F,t:4.5};flying.end();suit(null);S.pitch=0;if(out){S.fade=1;blend=1;o.say('You walk back in with grass in your hair.',3)}else cut(0.3);
  }
  let smashed=0;
  S.peerPlace=id=>{if(karting.away.has(id)||under()&&below.show()?.peer(id)==='hide'){seatOut.x=seatOut.z=0;seatOut.y=-50;seatOut.hide=true;seatOut.tilt=null;seatOut.act=null;return seatOut}seatOut.hide=false;const foe=versus.place(id,S.t,S.game?.G);if(foe)return foe;const q=riding.others.get(id);if(q?.r==='suit'&&performance.now()-q.at<9000)return flying.place(id,q.c,o.roomPeers().get(id).pose,frameDt,seatOut);seatOut.vx=0;return riding.place(id,clock(),peerYaw(id),seatOut)};
  const seatOut={p:new THREE.Vector3()},peerYaw=id=>o.roomPeers?.()?.get(id)?.pose?.[3]||0;
  // ---- what the weather sounds like --------------------------------------------------------------------------------------------------
  function ears(q,dt){
    const w=ground.now().w,T=clock();
    if(q.strike&&q.strike.n!==strikeN){strikeN=q.strike.n;thunder={in:0.5+q.strike.far*2.4,v:1-0.55*q.strike.far}}
    if(thunder&&(thunder.in-=dt)<0){o.snd('carnThunder',{v:thunder.v});if(thunder.v>0.8)o.rumble?.(900,0.35,0.5);thunder=null}
    if(q.show>=0)for(const s of shellsAt(q.show)){if(s.age>LIFT&&s.i>shellN){shellN=s.i;o.snd('carnFirework',{v:0.75-0.1*(s.i%3),r:s.kind});if(s.i%6===1)o.snd('carnCheer',{v:0.5});if(s.i===0&&!S.game)o.say('Fireworks!',2)}}else shellN=-1;
    const r=aboard(),high=cam.position.y>45||r&&r.v>11||aloft()?.phase==='fly';
    S.ambience=below.deep()?below.ambience():karting.below()?'carnival-hush':high?'carnival-high':w.rain>0.3?w.bolt>0.5?'carnival-storm':'carnival-rain':w.wind>0.6?'carnival-wind':w.snow>0.4||w.fog>0.6?'carnival-hush':hourAt(ground.now().T)==='night'?'carnival-night':'carnival';
  }
  function buyPies(){
    if(P().pies+PIES>MAX_PIES){o.say('You cannot carry any more pies.',2);o.snd('carnNone');return}
    if(P().coins<1){o.say('You need a coin. The ticket booth is by the front gate.',2.5);o.snd('carnNone');return}
    P().coins--;spent++;P().pies+=PIES;o.snd('carnCoin');save();
  }
  function throwPie(){
    if(P().pies<1)return false;P().pies--;thrown++;const cp=Math.cos(S.pitch);V.set(Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp);V2.set(b.x,b.y+EYE-0.1,b.z).addScaledVector(V,0.45);
    pies.throw(V2,V);o.snd('carnThrow');save();return true;
  }
  crowd.onRevenge=p=>{   // clowns do not let a pie go
    V2.set(p.x,1.6,p.z);const d=Math.hypot(b.x-p.x,b.z-p.z);if(d>16||b.y>2||S.game)return;
    const v=9.5,T=d/v;V.set((b.x-p.x)/v/T,(b.y+1.45-1.6+4.5*T*T-1.1*T)/v/T,(b.z-p.z)/v/T);pies.throw({x:p.x+V.x*0.5,y:1.6,z:p.z+V.z*0.5},V,false,v);o.snd('carnThrow');
  };
  let bowed=false;crowd.onBow=()=>{o.snd('carnStep');if(!bowed){bowed=true;o.say('The clowns sweep into a bow.',2.6)}};
  // what friends did, relayed by the host
  S.partyInput=(kind,data,id)=>{
    if(kind==='clock'){if(data&&Number.isFinite(data.T)){const e=data.T-clock();ahead+=Math.abs(e)>1.5||S.t<4?e:e*0.4}return}
    if(kind==='kart'||kind==='duel'&&data?.g==='kart'){if(data&&!A.watching)karting.hear(kind,id,data);return}
    if(kind==='duel'){if(data&&!A.watching)heard(versus.hear(id,data));return}
    if(!data||id===o.roomMe?.())return;
    if(kind==='show'){if(data.a==='smash'){smashed++;below.window()?.strike(GALLERY.glass.x0+3+(smashed*3.7)%9)}else if(!A.watching&&below.show())below.show().hear(id,data);return}
    if(kind==='ride'){riding.hear(id,data);return}
    if(kind==='pie'){if(data.to===o.roomMe?.())creamed(nameOf(id)+' got you with a pie!');return}
    if(kind==='dunk'){if(data.to===o.roomMe?.()&&seat>=0){wet=0;stages.dunk.splash();o.snd('carnSplash');o.rumble?.(300,0.8,0.8);o.say(nameOf(id)+' dunked you!',3)}else stages.dunk.splash();return}
    if(kind==='win'&&data.g==='kart'){o.say(nameOf(id)+' just won a go-kart race!',3.5);return}
    if(kind!=='win'||!Object.hasOwn(GAMES,data.g))return;
    if(data.g==='striker'&&!ground.moonGone()){moonIn=BLAST_AT;rain(BLAST_AT+14);o.say('Something just left the High Striker. '+nameOf(id)+' hit it.',3.5);return}
    celebrate(data.g,true);o.say(nameOf(id)+' just won big at '+GAMES[data.g].name+'!',3.5);
  };

  // ---- the frame ----------------------------------------------------------------------------------------------------------------
  const device=()=>o.inputDevice?.()||'keyboard',label=a=>o.control?.(a)||'';
  function keysNow(){
    const d=device(),pad=d==='controller',touch=d==='touch',side=touch||pad?'Stick':'A / D';
    return {touch,use:touch?'Use':label('press'),hit:touch?'Tap Use':label('press'),back:touch?'Tap here':label('alternate'),mash:touch?'USE':label('mash'),side,fore:touch||pad?'Stick':'W / S',move:touch||pad?'Stick':'W A S D',
      
      wall:(touch||pad?'Stick':'W A S D')+' climbs any way · orange holds and ledges rest your grip<br>Out of reach? Hold '+(touch?'Use':label('press'))+' and a direction, let go on the mark'};
  }
  function drawHud(){
    if(A.watching){show('<small>'+(A.label||'')+'</small>');return}
    if(film.playing()){lastHud='';show(filmHtml(film.line));return}
    const K=keysNow();let h=purseHtml(P(),practice)+creamHtml(cream);
    if(S.game){
      const {id,G}=S.game,V=versus.now(),R=V?versus.board(G):[],late=V&&!V.rank&&V.over?R.filter(q=>!q.me&&!q.over&&!q.gone).map(q=>q.name):[];
      if(V)h+=boardHtml(R,V.rank?verdict+(won?' · +'+won+' tickets':''):late.length?'Waiting for '+late.join(', ').replace(/, ([^,]*)$/,' and $1'):'',V.wait>0?String(Math.ceil(V.wait)):V.rank&&S.t-verdictAt<2.6?verdict.toUpperCase():'');
      const k=gameKey(id,G,K)+h;
      if(k!==lastHud){lastHud=k;h+=gameHtml(id,G,K,V?V.rank?K.hit+' rematch (1 coin)':'The others are still at it':'')+(K.touch?'<button type="button" class="carn-leave" data-room-choice="0">Step away</button>':'');show(h)}
      const root=typeof document!=='undefined'&&document.getElementById?.('roomHud');if(root?.querySelector)gameLive(root,id,G);
      return;
    }
    if(under()&&(below.show()?.on()||below.show()?.mode()==='lobby')){lastHud='';below.show().hud({use:K.use,pick:K.touch?'Tap one':label('navLeft')+'/'+label('navRight')+' and '+K.hit,type:device()==='keyboard',run:K.move+' to run · '+(K.touch?'Jump':label('jump'))+' to jump',duck:(K.touch?'Crouch':label('crouch'))+' to duck',swing:K.use+' to swing',dirs:(K.touch||device()==='controller'?'Stick':'Arrows or W A S D')+' and '+K.use},typeof document!=='undefined'&&document.getElementById?.('roomHud'),h=>show(h));return}
    if(under()){lastHud='';show(S.at==='call'?promptHtml('XY489',below.lift().t>=0?'It is coming':K.hit+' to call the elevator',''):S.at==='in'?promptHtml('XY489','It is waiting for you',''):S.at==='kart'?promptHtml('Your kart',K.hit+' to drive back up',''):S.at==='shutter'?promptHtml('Contestants only',K.hit+' to raise the shutter','Nobody leaves early. Losers do not leave at all.'):S.at==='glass'?promptHtml('Glass',K.hit+' to swing the hammer',''):S.at==='up'?promptHtml('Elevator',K.hit+' to go back up to the paddock',''):'');return}
    if(karting.phase()){lastHud='';if(karting.phase()==='garage'){show('');return}if(karting.hud(typeof document!=='undefined'&&document.getElementById?.('roomHud'),{hit:K.touch?'Use':label('press'),back:K.back,drift:K.touch?'Jump':label('jump'),side:K.side,fore:K.fore,swap:K.touch?'Tap an item':label('tool'),view:K.touch?'Crouch':label('crouch')},h=>show(h)))return}
    lastHud='';
    if(aloft()){show(h+flightHtml(aloft(),K,HOOPS.length));return}
    if(landed)h+=flightHtml(landed.F,K,HOOPS.length);
    if(S.panel){
      const p=rowsNow();S.sel=clamp(S.sel,0,p.rows.length-1);
      const on=p.rows[S.sel],foot=p.grid?(K.touch?'Tap to look, tap again to buy':label('navUp')+'/'+label('navDown')+'/'+label('navLeft')+'/'+label('navRight')+' look · '+label('press')+' buy · '+label('alternate')+' step away'):K.touch?'Tap a choice · walk away to leave':label('navUp')+'/'+label('navDown')+' choose · '+(S.panel==='pigs'?label('navLeft')+'/'+label('navRight')+' change · ':'')+label('press')+' pick · '+label('alternate')+' step away';
      const btn=(r,i)=>'<button type="button" data-room-choice="'+i+'" aria-pressed="'+(i===S.sel)+'"'+(r.off?' class="bz-off"':'')+'>'+r.label+'</button>',small='<small>'+foot+'</small></div>';
      if(p.grid)h=creamHtml(cream)+'<div class="bazaar-panel carn-panel carn-shelf"><b>'+p.title+'<em>'+p.body+'</em></b><p class="bz-line">'+p.line+'</p><div class="carn-grid">'+p.rows.slice(0,-1).map(btn).join('')+'</div><div class="carn-about">'+(on?.line||'&nbsp;<br>&nbsp;')+'</div>'+btn(p.rows.at(-1),p.rows.length-1)+small;
      else h+='<div class="bazaar-panel carn-panel"><b>'+p.title+'</b><p class="bz-line">'+p.line+'</p><p>'+p.body+'</p>'+p.rows.map(btn).join('')+small;
    }else if(S.at==='tickets')h+=promptHtml('Ticket Booth',K.hit+' to buy coins',crowd.mood()?GRUFF.tickets:'');
    else if(aboard())h+=aboard().t0+7>clock()?'<div class="carn-prompt"><span>'+(aboard().id==='wheel'?'Look around · '+K.side+' rock the car · '+K.back+' step off at the bottom':'Look around and hold on')+'</span></div>':'';
    else if(S.at==='ride:kart')h+=promptHtml('Go-Kart Paddock',K.hit+' to talk to the attendant'+(P().lap?' · best lap '+clockText(P().lap):'')+(karting.waiting().length?'<br><b>'+names(karting.waiting())+(karting.waiting().length>1?' are':' is')+' on the grid!</b>':''),crowd.mood()?'"You. Try not to hit anything in the sky."':RIDES.kart.line);
    else if(S.at==='kart:gate')h+=promptHtml(karting.glitched()?'T0 TH3 TR4CK':'To the Track',P().kit.passes?K.hit+' to race · you have '+P().kit.passes+(P().kit.passes===1?' ticket':' tickets'):'You need a race ticket · the attendant at the counter has them');
    else if(S.at.startsWith('ride:')){const id=S.at.slice(5),q=RIDES[id],n=riding.next(id,clock()).wait;h+=promptHtml(q.name,queue?'Next car in '+Math.ceil(n)+' · '+K.hit+' to change your mind':P().coins?K.hit+' to ride · 1 coin':'1 coin · the ticket booth sells them',q.line)}
    else if(S.at==='pies')h+=promptHtml('Fresh Pies',K.hit+' for three · 1 coin',crowd.mood()?GRUFF.pies:'');
    else if(S.at)h+=promptHtml(GAMES[S.at].name,S.at==='pigs'?K.hit+' to place a bet':GAMES[S.at].free&&P().coins?K.hit+' to ask · 1 coin':P().coins?K.hit+' to play · 1 coin'+(P().best[S.at]?' · best '+P().best[S.at]:'')+(versus.waiting(S.at).length?'<br><b>'+names(versus.waiting(S.at))+(versus.waiting(S.at).length>1?' want':' wants')+' a rival!</b>':''):'1 coin · the ticket booth sells them',crowd.mood()?GRUFF[S.at]:'');
    if(P().pies&&!S.panel&&aboard()?.id!=='wood'&&aboard()?.id!=='steel')h+='<div class="carn-pies">'+P().pies+(P().pies===1?' pie':' pies')+' · '+(K.touch?'Tap Use':S.at?K.back:K.hit)+' to throw</div>';
    show(h);
  }
  function show(h){if(h!==html){html=h;o.hud(h)}}
  const choose=S.choose;S.choose=i=>{if(film.playing())return false;if(karting.phase()==='race'){karting.tap(i);return true}if(under()&&below.show()?.on())return below.show().choose(i);if(S.game){stopGame();return true}return choose(i)};
  Object.assign(S,{karting,below,versus,atStand,riding,flying,takeOff,lineUp,climbIn,getOff,ahead:v=>{ahead=v-S.t},resync:()=>{synced=-99}});

  function walk(dt,inp,press,back,edge){
    lookStep(S,dt,inp.lx,inp.ly,MOVE.roomPitch);
    walker.step(dt,inp,S.yaw);
    if(throughGate(b.x,b.z)){finish({k:'leave',why:'carnival'});return false}
    const fx=Math.sin(S.yaw),fz=-Math.cos(S.yaw);
    if(S.panel){
      const kiosk=KIOSKS.reduce((a,q)=>Math.hypot(q.x-b.x,q.z-b.z)<Math.hypot(a.x-b.x,a.z-b.z)?q:a),home=S.panel==='tickets'||S.panel==='prizes'?{x:kiosk.x,z:kiosk.z+1.8}:stand(S.panel==='duel'?duelAt:S.panel);
      if(back||Math.hypot(b.x-home.x,b.z-home.z)>(S.panel==='pigs'?4.2:2.4)){closePanel();return true}
      const p=rowsNow(),n=p.rows.length,go=d=>{const was=S.sel;S.sel=p.grid?Math.abs(d)===1?(S.sel+d+n)%n:clamp(S.sel+d*p.grid/10,0,n-1):(S.sel+d/10+n)%n;if(S.sel!==was){note='';o.snd('carnPress')}};
      if(edge('navUp'))go(-10);if(edge('navDown'))go(10);if(p.grid){if(edge('navLeft'))go(-1);if(edge('navRight'))go(1);if(press)runRow(p.rows[S.sel],0)}
      else if(edge('navLeft'))runRow(rowsNow().rows[S.sel],-1);else if(edge('navRight'))runRow(rowsNow().rows[S.sel],1);else if(press)runRow(rowsNow().rows[S.sel],0);
      return true;
    }
    S.at=stationAt(b.x,b.z,fx,fz);
    if(queue){if(S.at!=='ride:'+queue)queue=null;else{const n=riding.next(queue,clock());if(n.wait<=0&&S.t-fullAt>3)climbIn(queue,n.car);if(aboard())return true}}
    if(press){
      if(S.at==='kart:gate'){karting.toTrack();return true}
      if(S.at.startsWith('ride:')){lineUp(S.at.slice(5));return true}
      if(S.at==='tickets'||S.at==='pigs'||S.at==='dunk'&&A.party())openPanel(S.at);
      else if(S.at==='pies')buyPies();
      else if(S.at&&canDuel(S.at))atStand(S.at);
      else if(S.at){if(!startGame(S.at))o.say('You need a coin. The ticket booth is by the front gate.',2.5)}
      else{const g=GATES.find(g=>Math.hypot(b.x-g.x,b.z-g.z)<2.2&&fx*-g.in[0]+fz*-g.in[1]>0.5);if(g){finish({k:'leave',why:'carnival'});return false}throwPie()}
    }else if(back)throwPie();
    return true;
  }
  function play(dt,inp,press,back){
    const g=S.game,{id,G}=g,ax=inp.mx||0,ay=-(inp.my||0),turn=view.free?0:S.yaw-facing(g.b),tilt=view.free?0:S.pitch,I={ax,ay,mx:turn,my:tilt,turn:inp.lx||0,up:ay>0.5&&!(last.ay>0.5),down:ay<-0.5&&!(last.ay<-0.5),hit:press,hold:!!inp.press,left:ax<-0.5&&!(last.ax<-0.5),right:ax>0.5&&!(last.ax>0.5),mash:mashed};mashed=0;last.ax=ax;last.ay=ay;
    if(back){stopGame();return}
    if(view.free)lookStep(S,dt,inp.lx,inp.ly,MOVE.roomPitch);
    if(!G.over){
      const hits=G.score;if(versus.before(G,dt)){GAMES[id].step(G,dt,I,g.rng);versus.after(G)}cues.play(id,G,I);
      if(id==='dunk'&&G.score>hits){const q=seatAt(),f=friends().find(f=>Math.hypot(f.x-q.x,f.z-q.z)<0.7&&f.y>0.4);if(f&&A.party())o.roomEvent?.('dunk',{to:f.id})}
      if(G.over){versus.finish(G);if(!g.paid){payOut();S.hold=0.7}}
    }else if(versus.finish(G,dt),(S.hold-=dt)<=0&&press){
      if(versus.in(id)){if(versus.now().rank&&P().coins>0){stopGame();versus.join(id);atStand(id)}return}
      if(id==='wall'&&G.tickets===10)takeOff();
      else if(id==='pigs'){stopGame();openPanel('pigs')}
      else if(!startGame(id)){o.say('Out of coins. The ticket booth is by the front gate.',2.5);stopGame()}
    }
    if(S.game&&!G.over){const q=versus.aside(stages[id].body?.(G)||{x:0,y:0,z:g.b.stand}),w=toWorld(g.b,q.x,q.z);Object.assign(b,{x:w.x,y:q.y,z:w.z,vx:0,vy:0,vz:0})}
  }
  // what the camera does up on the seat, dry and otherwise
  function seatCamera(dt){
    wet+=dt;const q=seatAt(),base=facing(BOOTHS.dunk)+Math.PI,down=wet<2.3?smoothstep(0,0.32,wet)*(1-smoothstep(1.7,2.3,wet)):0;S.yaw=clamp(S.yaw,base-1.2,base+1.2);Object.assign(b,{x:q.x,y:q.y-0.75-1.05*down,z:q.z,vx:0,vy:0,vz:0});
    want.p.set(q.x,q.y+0.72-1.15*down+Math.sin(S.t*9)*0.03*down,q.z);want.q.setFromEuler(E.set(S.pitch+0.3*down,-S.yaw,Math.sin(S.t*6)*0.1*down,'YXZ'));E.order='XYZ';want.fov=74;
  }
  let onAir=false;
  function aimCamera(dt){
    const g=S.game,shot=film.update(dt,S.t);
    if(shot){
      cam.position.copy(shot.p);if(shot.shake)cam.position.add(V.set(Math.sin(S.t*61),Math.sin(S.t*53+1),Math.sin(S.t*47+2)).multiplyScalar(shot.shake));
      cam.up.set(0,1,0);cam.lookAt(shot.look);cam.fov=shot.fov;filming=true;S.yaw=facing(BOOTHS.striker);S.pitch=0;return;
    }
    if(filming){filming=false;setMoon(true,20);rain(7);cut()}
    if(g){
      Object.assign(view,{fov:72,roll:0,free:0});stages[g.id].cam(g.G,view,S.t);versus.frame(view);
      const p=toWorld(g.b,view.p.x,view.p.z),l=toWorld(g.b,view.look.x,view.look.z);
      rig.position.set(p.x,view.p.y,p.z);rig.up.set(0,1,0);rig.lookAt(2*p.x-l.x,2*view.p.y-view.look.y,2*p.z-l.z);   // an Object3D looks along +z, a camera along -z
      want.p.copy(rig.position);want.q.copy(rig.quaternion);want.fov=view.fov;
      if(view.free){const base=facing(g.b);S.yaw=clamp(S.yaw,base-view.free,base+view.free);want.q.premultiply(Q.setFromEuler(E.set(0,base-S.yaw,0)));want.q.multiply(Q.setFromEuler(E.set(S.pitch,0,0)))}
      else{S.yaw=facing(g.b);S.pitch=0}
      if(view.roll)want.q.multiply(Q.setFromEuler(E.set(0,0,view.roll)));
    }else if(seat>=0)seatCamera(dt);
    else if(under()&&below.show()?.filming()){want.fov=below.show().eye(S.t,want.p,want.q);blend=1;onAir=true}
    else if(karting.phase()&&!under()){want.fov=karting.eye(S.t,dt,want.p,want.q,cam.aspect);if(karting.phase()==='race')blend=1;const k=karting.body();if(k)Object.assign(b,{x:k.x,y:k.y,z:k.z,vx:0,vy:0,vz:0})}
    else if(aloft()){const F=aloft();want.fov=flying.eye(S.t,S.yaw,S.pitch,want.p,want.q);Object.assign(b,{x:F.x,y:F.y,z:F.z,vx:0,vy:0,vz:0})}
    else if(aboard()){want.fov=riding.eye(clock(),S.yaw,S.pitch,want.p,want.q);Object.assign(b,{x:want.p.x,y:want.p.y-EYE,z:want.p.z,vx:0,vy:0,vz:0})}
    else{
      if(onAir){onAir=false;cut(0.8)}shake=Math.max(shake,below?.show()?.shake()||0);
      want.p.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);want.q.setFromEuler(E.set(S.pitch,-S.yaw,0,'YXZ'));E.order='XYZ';want.fov=72;
    }
    blend=Math.min(1,blend+dt/blendIn);const k=ease(blend);
    if(k<1){cam.position.lerpVectors(from.p,want.p,k);cam.quaternion.slerpQuaternions(from.q,want.q,k);cam.fov=from.fov+(want.fov-from.fov)*k}
    else{cam.position.copy(want.p);cam.quaternion.copy(want.q);cam.fov=want.fov}
    if(shake>0.001&&S.game?.id!=='hall'){shake*=Math.exp(-dt*3.4);cam.position.add(V.set(Math.sin(S.t*71)*shake,Math.sin(S.t*59+1)*shake,Math.sin(S.t*67+2)*shake))}
  }
  function music(dt){   // the band organ plays from the middle of the midway
    if(film.hush()||karting.below())return;   // the band has stopped to look
    if((organ-=dt)>0)return;
    const racing=!!karting.race();organ+=sour?SOUR_BEAT:racing?BEAT*0.66:BEAT;if(organ<0)organ=0;   // out on the kart course the tune comes over the loudspeakers, and in a hurry
    playBeat((n,p)=>o.snd(n,p),beat++,racing?0.55:clamp(1.15-Math.hypot(cam.position.x,cam.position.y-2,cam.position.z-4)/42,0.06,1),!!sour||!!mx);
  }
  const roars=ground.rides.map(()=>0);
  function rides(){   // each train thunders by once a lap, at the bottom of its first drop
    ground.rides.forEach((r,i)=>{const w=r.userData.where(clock()),d=Math.hypot(w.p.x-cam.position.x,w.p.y-cam.position.y,w.p.z-cam.position.z);if(w.v>15&&S.t-roars[i]>9){roars[i]=S.t;if(d<95)o.snd('carnCoaster',{v:clamp(1.1-d/85,0.1,0.8)})}});
  }
  function scenery(dt){
    mood=below.draw(S.t,dt);
    ears(ground.update(clock(),cam.position,dt,S.game?.id||(seat>=0?'dunk':''),S.t,film.playing()||filming,riding.swing,!!karting.race(),karting.cheer(),mood||karting.below()),dt);ground.weather.umbrellas(crowd.people,ground.now().w.rain,S.t,dt);meteors?.update(dt,S.t,b,film.playing()||!!aboard()||!!aloft()||!!karting.phase()||S.game?.id==='wall'&&b.y>30||S.game?.id==='hall');crowd.update(S.t,dt,b,!!o.prizes?.on('coat'));pies.update(dt,S.t,b,cam,P().pies>0&&!S.game&&seat<0&&!aloft()&&!karting.phase()&&(!aboard()||aboard().id==='wheel')&&!S.panel&&!A.watching&&!film.playing());
    if(cream>0)cream=Math.max(0,cream-dt/3.4);
    if(moonIn>=0&&(moonIn-=dt)<0){moonIn=-1;ground.shootMoon(0);boomIn=0.6}
    if(boomIn>0&&(boomIn-=dt)<=0){o.snd('carnBoom');o.rumble?.(1200,1,1)}
    for(const id of GAME_IDS)if(ground.inner[id].visible)stages[id].draw(S.game?.id===id?S.game.G:null,S.t,dt);
    if(paper.length){
      for(let i=paper.length-1;i>=0;i--){const p=paper[i];if((p.life-=dt)<=0||p.y<0.02&&p.vy<0&&p.life<1){paper.splice(i,1);continue}p.vy-=5*dt;p.vx*=1-dt*1.4;p.vz*=1-dt*1.4;p.vy=Math.max(p.vy,-1.5);p.x+=p.vx*dt;p.y=Math.max(0.02,p.y+p.vy*dt);p.z+=p.vz*dt;p.a+=p.w*dt}
      for(let i=0;i<110;i++){const p=paper[i];if(p)bits.setMatrixAt(i,M.compose(V.set(p.x,p.y,p.z),Q.setFromEuler(E.set(p.a,p.a*0.7,p.a*0.3)),ONE));else bits.setMatrixAt(i,M.makeScale(0,0,0))}
      bits.instanceMatrix.needsUpdate=true;
    }else bits.visible=false;
  }
  const down={};
  S.update=(dt,inp)=>{
    if(!started&&!A.watching)wake();
    S.t+=dt;S.fade=Math.max(0,S.fade-dt*1.6);if(!A.watching)sync();
    if(!A.watching){
      const edge=k=>{const now=!!inp[k],was=down[k];return now&&!was},press=!!inp.press&&!S.wasPress,back=edge('alternate')||(S.game||S.panel||aboard()||karting.phase())&&edge('back');
      const go=film.playing()||filming?true:seat>=0?((back||press&&wet>2.4)&&standUp(),true):aboard()?(ride(dt,inp,press,back),true):aloft()?(fly(dt,inp,press),true):karting.phase()?(karting.update(dt,inp,press,back,edge,S.t),under()&&hall(dt,inp,press,back,edge),true):S.game?(play(dt,inp,press,back),true):walk(dt,inp,press,back,edge);
      S.wasPress=!!inp.press;for(const k of ['alternate','back','navUp','navDown','navLeft','navRight','tool','crouch'])down[k]=!!inp[k];
      if(!go)return;
      note_mobs();if(S.t>1.2&&!S.game)warmIcons(renderer);
      if(!S.game&&!S.panel&&!aboard()&&!aloft()&&!karting.phase()&&(mutter-=dt)<=0){const line=crowd.grumble(b.x,b.z);mutter=line?9+dice()*9:1;if(line)o.say(line,3)}
    }
    if(A.watching)watchCam();else aimCamera(dt);
    reality(dt);
    if(!A.watching||A.active)music(dt);rides();
    if(S.game)versus.draw(S.t,S.game.G);if(S.game?.id==='wall'&&S.game.G.tickets===10)flying.ready();if(landed&&(landed.t-=dt)<0)landed=null;frameDt=dt;flying.draw(S.t,dt,cam);karting.draw(S.t,dt,cam.position);if(!A.watching&&A.party?.())karting.share(S.t);
    scenery(dt);drawHud();
  };
  const looksAt=(at,far)=>{const cp=Math.cos(S.pitch);return spotted([b.x,EYE+b.y,b.z],[Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp],at,far)};
  function note_mobs(){   // the clowns and the pigs go in the Mob Archive the first time you look at one
    if(S.game||aboard()||aloft()||karting.phase()||S.seen.has('clown')&&S.seen.has('pig'))return;
    if(!S.seen.has('clown')&&crowd.clowns.some(c=>looksAt([c.x,1.4,c.z],9))){S.seen.add('clown');o.mob?.('carnival-clown',sd)}
    if(!S.seen.has('pig')){const p=toWorld(BOOTHS.pigs,-8,-2.6);if(looksAt([p.x,0.4,p.z],11)){S.seen.add('pig');o.mob?.('racing-pig',sd)}}
  }

  // ---- watching a friend: their camera, wherever it is (their pieces stay on their own screen) --------------------------------------
  const num=v=>+v.toFixed(3),seen={p:new THREE.Vector3(START.x,EYE,START.z),q:new THREE.Quaternion(),mx:0};
  S.snap=()=>({sd,m:ground.moonGone()?1:0,k:num(clock()),x:num(b.x),y:num(b.y),z:num(b.z),yaw:num(S.yaw),pitch:num(S.pitch),mx:below.deep()?3:mx?karting.below()?2:1:0,c:[...cam.position.toArray(),...cam.quaternion.toArray()].map(num)});
  S.apply=q=>{
    if(!Array.isArray(q.c)||q.c.length!==7||!q.c.every(Number.isFinite))return;
    if(Number.isFinite(q.k)){const e=q.k-clock();ahead+=Math.abs(e)>1.5?e:e*0.2}
    seen.mx=q.mx|0;seen.p.fromArray(q.c);seen.q.fromArray(q.c,3).normalize();if(q.m&&!ground.moonGone())ground.shootMoon(S.t<2?1e3:0);S.yaw=+q.yaw||0;S.pitch=+q.pitch||0;b.x=+q.x||0;b.y=+q.y||0;b.z=+q.z||0;
  };
  function watchCam(){const k=cam.position.distanceTo(seen.p)>4?1:0.2;cam.position.lerp(seen.p,k);cam.quaternion.slerp(seen.q,k)}

  // hooks for tools/carnival_test.mjs
  Object.assign(S,{goTo:id=>{Object.assign(b,{...stand(id),y:0});S.yaw=facing(BOOTHS[id]);S.pitch=0},sit,rain,meteorAt:(x,z)=>meteors.send(b,{x,z}),start:startGame,stop:stopGame,film,pies,throwPie,setMoon,open:openPanel,ground,crowd,stages,saveNow:save,put:(x,z,yaw)=>{Object.assign(b,{x,z,y:0});if(yaw!==undefined)S.yaw=yaw}});
  aimCamera(1);cam.position.copy(want.p);cam.quaternion.copy(want.q);
  return S;
}
