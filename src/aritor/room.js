// The visit to Aritor: arriving through the Door Between, walking, the running clock, the Tryst dial and the date, sounds, the Mob Archive, and
// the way back.
// The townspeople's view of the player is people/society.js and what they sell is trade/trade.js, both wired in here. A crawler's first visit
// starts in the threshold (self/), where they say who they are while the city is built behind it; once made (save key SELF_KEY) the visit
// opens on the beach.
// The city itself is city.js; where one may stand is walk.js.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {clamp,smoothstep as ss,TAU} from '../lib/math.js';
import {spotted} from '../room-mobs.js';
import {createStage} from './events/stage.js';
import {announce,hush} from '../wheel-screens.js';
import {createCity,warmCity} from './city.js';
import {loadPlan} from './plan-load.js';
import {createWalk,createRing} from './walk.js';
import {createSeats} from './sit.js';   // sitting
import {createFly} from './fly.js';   // [fly] temporary
import {createAir} from './air.js';
import {createDragonRide,validDragon} from './dragon-ride.js';
import {createMounts,raiseYards} from './mounts/mounts.js';   // animals to buy and ride
import {createFerryRide} from './ferry-ride.js';
import {createCarriageRide} from './carriage-ride.js';
import {createVillageRide} from './village-ride.js';
import {isleOf} from './isles.js';
import {createEvents} from './events/index.js';
import {createTidewalk} from './tidewalk/tidewalk.js';   // Oboras's tide walk
import {createBardShow} from './bardshow/show.js';   // the Bard's first appearance
import {createGado} from './arena/gado.js';   // the mirrors in the lounge
import {createGames} from './arena/games.js';   // the Kirodon in the Barbitseum
import {createThings} from './arena/things.js';
import {createValleyThings} from './arena/valley-things.js';
import {createLeagueThings} from './arena/league-things.js';   // the league between the book's games
import {createBoards} from './arena/league-boards.js';
import {createStageThings} from './arena/stage-things.js';   // the barricades and the timber tower
import {createSeated} from './arena/crowd.js';
import {strengthOf,GORE_KEY} from './arena/script.js';
import {createSchool} from './arena/school.js';   // the Tega School
import {createYard} from './arena/yard.js';
import {join as joinTega} from './arena/school-script.js';
import {CRAWLER_KEY,cleanCrawler} from '../crawler.js';
import {newCrawler} from '../bazaar-rules.js';
import {fireShow} from '../assets/aritor-fireshow.js';
import {createCurios} from './events/curios.js';
import {createWash} from './wash.js';
import {tapsNear} from './nimroot-houses.js';
import {createSociety,SAVE_KEY} from './people/society.js';
import {SAVE_KEY as TALKS_KEY} from './people/talk-book.js';
import {createVisit,jobBoard,loadFolk} from './jobs/visit.js';
import {dateOf} from './agravosk-system.js';
import {createPosters} from './people/posters.js';
import {SAVE_KEY as NEWS_KEY} from './news-book.js';
import {createNature} from './nature.js';   // the journal's Nature chapter
import {NATURE_KEY} from '../journal/nature-data.js';
import {FACES_KEY} from '../journal/faces-data.js';
import {createTrade,validSalt,validDay,SAVE_KEY as TRADE_KEY} from './trade/trade.js';
import {createSkills,SKILLS,headStart,SAVE_KEY as SKILLS_KEY} from './skills.js';
import {createCrime} from './street/crime.js';   // pockets and blows
import {STEALTH} from './street/perks.js';
import {createHunt} from './street/hunt.js';
import {createStreetParty} from './street/party.js';   // the street and the hunt as friends see them
import {createStreetView} from './street/view.js';
import {createTally,SAVE_KEY as STREET_KEY} from './street/rules.js';
import {createVisitBag} from './bag/visit.js';   // the crawler's bag
import {createMade} from './items/visit.js';   // made things: at the keepers, with a job's pay, on the beach
import {createFinds} from './items/finds.js';
import {createCraft} from './craft/craft.js';   // making things at a bench
import {createClock,createCityTime,validTime,visitStart} from './clock.js';
import {cityBook} from './people/book.js';
import {posterFace} from '../art/wanted-poster.js';
import {createThreshold} from './self/threshold.js';
import {SELF_KEY,cleanSelf} from './self/self.js';
import {createBodies} from './self/bodies.js';
import {createFitting} from './self/fitting.js';
import {barberMode} from './self/barber.js';
import {dressingMode} from './self/dressing.js';
import {skyState,skyAtTime,nextHour,HOUR,HOUR_NAMES,MORNING,RATE} from './hours.js';
import {FOREWORD,SEED,WORLD} from './config.js';
import {HARBOR,GATE} from './map.js';
import {toWorld} from './plan.js';
import {CAMERA} from './world.js';

export {warmCity};
// seconds: how often the day is saved and the party told the time
const FERRY_KEY='ariFerry';   // boardings so far
const COACH_KEY='ariCoach';   // carriage rides so far
const EYE=1.6,FIRST_DATE=4.4,STEPS_MAX=1e6,SAVE_EVERY=60,TELL_EVERY=2;
export const validStep=n=>Number.isInteger(n)&&n>=0&&n<STEPS_MAX;
// the arrival looks west along the shore into the sunset, the lake on the right hand and the city behind the left shoulder
const SPAWN_YAW=-1.3,SPAWN_PITCH=0.04;
// how far each of the dial's three rings goes round at every step
const TURN=[TAU/6,TAU*5/12,TAU/4],REST=[0.4,2.3,4.4];

// quiet work waits for idle moments; once somebody stands at a loading screen it stops being polite
let rush=false;
const rest=()=>new Promise(r=>!rush&&window.requestIdleCallback?window.requestIdleCallback(()=>r(),{timeout:120}):setTimeout(r));

export function aritorRoom({group,scene,cam:main,renderer,o,A,finish,onClear,plan,overrides}){
  const prev={bg:scene.background,near:main.near,far:main.far,fov:main.fov};
  scene.background=null;main.fov=CAMERA.fov;main.near=CAMERA.near;main.far=CAMERA.far;
  const quality=o.low?'low':o.ao?'high':'medium';
  const S={yaw:SPAWN_YAW,pitch:SPAWN_PITCH,t:0,in:0,fade:1,blur:0,bloom:0,step:0,was:false,ambience:'aritor-shore',world:null};
  let fly=null;   // [fly]
  let seats=null,aimedSeat=null;   // sitting
  let tide=null,tideStage=null,tideSaid=null,bard=null,bardStage=null,bardSaid=null,games=null,arenaThings=null,mirrors=null,gamesSaid=null,school=null,schoolSaid=null;
  let jobs=null,jobStage=null,sharedJobs=null,events=null,society=null,trade=null,curios=null,curioStage=null,wash=null,nature=null,zoom=1,sharedEv=null,sharedSalt=null,sharedBase=null;
  let crime=null,armed=null;   // the player's hand among the townspeople and the game (street/)
  let streetParty=null;
  let bag=null,sellIn=0,sells='';   // what the crawler wears and carries (bag/), and what the keeper here would do about it
  let made=null,finds=null,namedSaid=[];   // the made things of the day (items/), those on the beach, and the names friends told before there was a city
  let craft=null;const workers=new Map();   // the bench within reach (craft/), and which friends are at one
  let coach=null,long=null;   // the carriages on the ring (carriage-ride.js), and the long way to the village (village-ride.js)
  let mounts=null,yards=null,whistled=false;const riders=new Map();   // one's own mount (mounts/), and what friends said of theirs before there was a city
  let ferry=null,heave=0;   // the lake ferries (ferry-ride.js), and how much the ground underfoot moves
  let fitting=null;   // the fitting mirrors (self/fitting.js)
  let bodies=null;const selves=new Map();   // the players as they made themselves (self/bodies.js), and what the party has said of itself
  let air=null,ride=null,sharedDragon=null,sight3=null;   // the metal dragon (dragon-ride.js) and the camera behind it
  let C=null,walk=null,ring=null,gone=false,entered=false,leaving=0,open=1,shut=0,look=0,dialAt=0,dated='',saidWedan=false,saveIn=SAVE_EVERY,tellIn=0,told=0,bellAt=40,cartAt=0,chirpAt=8,bootAt=0,luteAt=2,laughAt=6,hawkAt=4,harbor=null,spots=null,bells=[];
  const met=new Set(),angle=REST.slice(),last={x:0,z:0};
  // who the crawler is; a first visit, watched by nobody, waits in the threshold until they have said (gate)
  const known=o.load?.(SELF_KEY,null);S.self=(known&&cleanSelf(known))||null;
  let gate=null,veil=0,prime=false,raised=0,freeBodies=null;
  // the city's time (clock.js): a first visit opens on the evening of the 17th, a later one on the morning after the last one ended
  const clock=createClock({load:(k,d)=>o.load?.(k,d),save:(k,v)=>{if(!A.watching)o.save?.(k,v)}});
  const start=visitStart({saved:clock.loadDay(),market:o.load?.(TRADE_KEY,null)?.world?.day,opening:skyState(0).t,morning:MORNING});
  // (wanted: a quarter one of the crawler's jobs waits for, while they turn the dial themselves)
  let wanted;const city_=createCityTime({t:start,sky:skyAtTime,next:t=>nextHour(t,wanted),rate:RATE});
  let sky=city_.state();
  S.time=()=>({t:city_.t,day:Math.floor(city_.t),hour:sky.hour,frac:sky.frac,name:HOUR_NAMES[sky.hour]});
  S.onDay=fn=>city_.onDay(()=>fn(S.time()));
  S.onDay(t=>jobs?.onDay(t.day));
  const save=()=>{if(entered&&!gate&&S.world&&!A.watching){clock.saveDay(city_.t);mounts?.save()}};
  // the moment, and what the city is shown of it
  const look_=()=>{sky=city_.state();sky.step=S.step;sky.jumps=city_.jumps;return sky};
  // show a moment the clock has leapt to
  const leapt=()=>{look_();if(C){C.W.rate=RATE;C.goHour(sky)}};
  const walker=createRoomWalker({o,eye:EYE,x:0,z:0,snap:0.35,
    collide:b=>{if(!walk)return;if(ride?.roof){air.collide(b,last);return}walk.collide(b,last);
      // the door is a door: shut, it is solid
      if(shut>0.5){const d=C.P.place('door'),dx=b.x-d.x,dz=b.z-d.z;if(Math.abs(dx)<0.66&&Math.abs(dz)<0.34){b.z=d.z+(dz<0?-0.34:0.34);last.z=b.z}}
      games?.block(b);school?.block(b);
      const g=walk.ground(b.x,b.z,b.y);if(b.y<g)b.y=g},
    groundAt:(x,z)=>ride?.roof?air.stand(x,z)??air.stand(last.x,last.z)??walk.ground(x,z):walk?walk.ground(x,z,S.walker?.b.y):0,
    speedMul:()=>walk&&!ride?.roof?1-0.42*ss(0,-0.9,walk.ground(walker.b.x,walker.b.z)):1,
    sound:e=>{if(A.watching||!walk)return;if(e.jumped)o.sfx?.('jump');else if(e.landed>0.8||e.step){const b=walker.b;if(C.P.float.at(b.x,b.z)!==null){o.snd(footing(b));return}const h=C.P.heightAt(b.x,b.z),deck=C.P.deckAt(b.x,b.z),sand=h<2.4&&C.P.shoreAt(b.x,b.z)<20;
      o.snd(ride?.roof||deck!==null&&deck>h?'islandStone':h<0.05?'islandWade':sand?'islandSand':'islandStone')}}});
  S.walker=walker;
  // planks and decks, or the soft mat of a farm island
  const footing=b=>{const I=C.P.float.isleAt(b.x,b.z);if(!I||C.P.float.boatAt(b.x,b.z))return 'aritorPlank';const L=isleOf(I),x=b.x-I.x,z=b.z-I.z;return L.deckAt(x,z)!==null||L.toWay(x,z)<1?'aritorPlank':'islandSand'};
  const eye=main.clone();   // the camera is shared with every other room, so what is drawn before anyone walks in uses this one
  const forward=new THREE.Vector3();
  const pose=cam=>{const b=walker.b;cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    // out on the lake the world leans a little, slowly
    if(heave>0.001){const t=C.P.float.sec;cam.position.y+=heave*0.02*Math.sin(t*0.9);cam.rotation.z=heave*(0.0075*Math.sin(t*0.62)+0.003*Math.sin(t*1.13+1));cam.rotation.x+=heave*0.0045*Math.sin(t*0.47+2)}
    if(coach?.riding>=0)cam.rotation.z=coach.coach.roll;cam.updateMatrixWorld()};
  const put=(x,z,yaw=S.yaw,pitch=S.pitch)=>{seats?.drop();/* sitting */fly?.reset();/* [fly] */ferry?.drop();coach?.drop();mounts?.drop();if(ride)ride.roof=false;Object.assign(walker.b,{x,z,vx:0,vz:0,vy:0});last.x=x;last.z=z;walker.b.y=walk.ground(x,z);S.yaw=yaw;S.pitch=pitch;C.W.post.cut()};

  const city=createCity({renderer,quality,plan,overrides,pause:rest,slice:()=>rush?24:5,progress:(p,l)=>{raised=p;if(entered&&!gate)o.loading?.(p,l)}});
  S.city=city;
  const draw=city.render;
  const raise=async()=>{
    const P=plan||await loadPlan({onProgress:p=>{if(entered&&!gate)o.loading?.(p*0.3,'Laying out the city')}});if(gone)return;
    const door=P.place('door');walk=createWalk(P);yards=raiseYards(P);ring=createRing(P);
    last.x=walker.b.x=door.x;last.z=walker.b.z=door.z-1.8;walker.b.y=walk.ground(door.x,door.z-1.8);pose(eye);
    const jumps=city_.jumps;
    fly=createFly(walk,{x:door.x,z:door.z-1.8});   // [fly]
    air=createAir(P,walk);for(const _ of air.prepare()){await rest();if(gone)return}
    await city.build({eye:eye.position,state:look_()});if(gone||!city.ready)return;
    C=city;const W=C.W;
    dialAt=S.step;for(let i=0;i<3;i++){angle[i]=REST[i]+S.step*TURN[i];C.places.dial.turn(i,angle[i])}
    if(city_.jumps!==jumps)await C.setHour(look_());
    // other visitors are lit by plain lights and drawn over the city
    W.guestScene=scene;group.add(...W.guestLights);W.guests=()=>group.children.some(c=>c.visible&&!c.isLight&&c.type!=='Object3D')||scene.children.some(c=>c!==group&&c.visible);
    // street events and curiosities (events/): the city's own people and material, the room's event messages for the party
    const snd=(n,q)=>o.snd(n,q),stageOf={scene:W.scene,shadowScene:W.shadowScene,materials:C.materials};
    events=createEvents({P,life:C.life,...stageOf,sfx:snd,send:m=>o.roomEvent?.('ev',m),onDeed:d=>society?.deed(d),onStart:(id,x,z)=>society?.news(id,x,z),onNews:(id,x,z,q)=>society?.news(id,x,z,q),onLead:k=>jobs?.lead?.(k)||'',say:(t,s)=>o.say?.(t,s),voice:o.voice&&((t,q)=>o.voice(t,q)),allow:id=>id!=='bard'||!!bard?.seen&&!bard.state});if(sharedEv)events.shared(sharedEv);
    if(!A.watching&&!gate)settle(P,snd);else if(A.watching)streetParty=partyStreet(P,snd);
    // Oboras's tide walk and the tidewalkers on its rocks (tidewalk/): made now, so nothing is left to build when it sets out
    tideStage=createStage(stageOf);
    tide=createTidewalk({P,life:C.life,stage:tideStage,say:(t,s)=>o.say?.(t,s),voice:o.voice&&((t,q)=>o.voice(t,q)),send:m=>o.roomEvent?.('tide',m),
      exchange:o.exchange&&(q=>o.exchange(q)),onVoice:o.onVoice&&(v=>o.onVoice(v)),load:k=>o.load?.(k,null),save:(k,v)=>{if(!A.watching)o.save?.(k,v)},
      deed:d=>society?.deed(d),achieve:id=>o.achieve?.(id),name:()=>S.self?.name||o.load?.('name','')||'',
      peers:()=>[...(o.roomPeers?.()?.values?.()||[])].map(q=>q.pose).filter(q=>Number.isFinite(q?.x+q?.z))});
    if(tideSaid)tide.recv(tideSaid);
    // the Bard's evening in the Public Square (bardshow/), fire and all
    bardStage=createStage(stageOf);const fires=fireShow({quality});W.scene.add(fires.node);
    bard=createBardShow({P,life:C.life,stage:bardStage,show:fires,lamps:W.movingLamps||=[],say:(t,s)=>o.say?.(t,s),voice:o.voice&&((t,q)=>o.voice(t,q)),snd,send:m=>o.roomEvent?.('bard',m),watching:!!A.watching,
      load:k=>o.load?.(k,null),save:(k,v)=>{if(!A.watching)o.save?.(k,v)},give:id=>!!trade?.gift(id),busy:()=>!!tide?.state,
      peers:()=>[...(o.roomPeers?.()?.values?.()||[])].map(q=>q.pose).filter(q=>Number.isFinite(q?.x+q?.z))});
    if(bardSaid)bard.recv(bardSaid);
    // the Kirodon (arena/): its fighters, its crowd and all that is drawn round them
    if(P.arena){arenaThings=createThings({arena:P.arena,materials:C.materials,light:W.light,scene:W.scene,quality,self:()=>S.self,compile:W.compile});
      const seated=createSeated({arena:P.arena,light:W.light,quality});W.scene.add(seated.group);
      games=createGames({P,life:C.life,things:arenaThings,glass:mirrors=createGado({P,W,materials:C.materials,quality}),valleyThings:createValleyThings({arena:P.arena,solid:C.materials.solid,group:arenaThings.group}),leagueThings:createLeagueThings({arena:P.arena,light:W.light,solid:C.materials.solid,group:arenaThings.group}),boards:createBoards({arena:P.arena,light:W.light,solid:C.materials.solid,group:W.scene}),gift:()=>(school?.record||o.load?.('ariTega',null))?.gift,
        law:()=>society?.deed({kind:'lie',to:'captain',text:'{name} laid a private wager in the nobles\' lounge',witnesses:['captain']}),
        stage:createStageThings({arena:P.arena,light:W.light,solid:C.materials.solid,group:arenaThings.group}),letter:()=>(school?.record||o.load?.('ariTega',null))?.letter,seated,say:(t,s)=>o.say?.(t,s),voice:o.voice&&((t,q)=>o.voice(t,q)),snd,send:m=>o.roomEvent?.('games',m),watching:!!A.watching,
        load:k=>o.load?.(k,null),save:(k,v)=>{if(!A.watching)o.save?.(k,v)},purse:()=>trade,achieve:id=>o.achieve?.(id),news:id=>{const [x,z]=P.arena.world(118,-Math.PI/2);society?.news(id,x,z)},gore:()=>!!o.load?.(GORE_KEY,false),
        id:()=>o.roomMe?.()??'me',lead:()=>!o.party?.()||!!o.party().isLead,strength:()=>{const q=strengthOf(bag?.crawler||o.load?.(CRAWLER_KEY,null));q.dmg+=(school?.skill||0)*1.2;return q},terms:()=>school?.terms||{cut:0.4,healer:0},
        put:(x,z,yaw,y)=>{put(x,z,yaw,0);if(y!==undefined)walker.b.y=y},hurt:()=>o.hurtFx?.(),rumble:(...a)=>o.rumble?.(...a),
        jump:leapTo,
        peers:()=>[...(o.roomPeers?.()||[])].filter(([,q])=>q.pose&&performance.now()-q.at<4000).map(([id,{pose:p}])=>({id,x:p[0],y:p[1],z:p[2],yaw:p[3]}))});
      if(gamesSaid)games.recv(gamesSaid)}
    // the Tega School (arena/school.js): the same people at home
    {const H=P.civic?.find(b=>b.id==='tegaschool');if(H)school=createSchool({P,life:C.life,yard:createYard({H,P,materials:C.materials,light:W.light,scene:W.scene}),say:(t,s)=>o.say?.(t,s),voice:o.voice&&((t,q)=>o.voice(t,q)),snd,send:m=>o.roomEvent?.('tega',m),watching:!!A.watching,
      load:k=>o.load?.(k,null),save:(k,v)=>{if(!A.watching)o.save?.(k,v)},achieve:id=>o.achieve?.(id),news:id=>society?.news(id,H.x,H.z),kirodon:()=>games?.record,kind:n=>games?.kindOn(n),games:n=>games?games.gameOn(n):false,next:t=>games?.nextOn(t),crawler:()=>cleanCrawler(bag?.crawler||o.load?.(CRAWLER_KEY,null),{signed:false})||(stranger??=newCrawler(Math.random,{name:'You',job:'brawler'})),
      id:()=>o.roomMe?.()??'me',mine:()=>String(o.roomMe?.()??'me'),lead:()=>!o.party?.()||!!o.party().isLead,put:(x,z,yaw,y)=>{put(x,z,yaw,0);if(y!==undefined)walker.b.y=y},hurt:()=>o.hurtFx?.(),rumble:(...a)=>o.rumble?.(...a),arm:n=>arenaThings?.arm(n),listed:()=>society?.list.person?.id||'',
      enroll:()=>enroll(P),jump:leapTo});
      if(schoolSaid)school?.recv(schoolSaid)}
    mounts=createMounts({P,yards,walk,o,b:walker.b,last,life:C.life,W,...stageOf,snd,say:(t,s)=>o.say?.(t,s),purse:()=>trade,standing:()=>society?.factor??1,willTrade:()=>society?.trades()??true,watching:()=>!!A.watching,
      load:k=>o.load?.(k,null),save:(k,v)=>{if(!A.watching)o.save?.(k,v)},send:m=>o.roomEvent?.('mount',m),achieve:id=>{if(!A.watching)o.achieve?.(id)},cut:()=>C?.W.post.cut()});
    for(const [id,m] of riders)mounts.recv(m,id);riders.clear();mounts.tell();
    curioStage=createStage(stageOf);curios=createCurios({P,stage:curioStage,sfx:snd});wash=createWash({P,scene:C.W.scene,snd});
    air.boats=()=>C.places.afloat();
    ride=createDragonRide({P,walk,air,o,walker,last,...stageOf,...C.materials,snd,send:m=>o.roomEvent?.('dragon',m),cut:()=>C?.W.post.cut()});if(sharedDragon)ride.shared(sharedDragon);
    C.places.door.setOpen(1);C.update(0.016,eye);
    seats=createSeats(P,{walk,homes:C.homes,taken:(x,z)=>C.life.near(x,z,0.42).length>0,afloat:()=>[...ferry?.benches.flat()||[],...coach?.seats()||[]],send:(k,q)=>o.roomEvent?.('seat',q?{x:q.x,z:q.z,...(q.fb&&{fb:q.fb})}:null)});
    P.float.set(city_.t,W.tide||0);ferry=createFerryRide({P,walk,b:walker.b,last,seats,watching:()=>!!A.watching,purse:()=>trade&&{pay:n=>trade.pay(n)},rides:Math.max(0,Math.min(1e6,Math.floor(+o.load?.(FERRY_KEY,0))||0)),
      onRide:n=>{if(!A.watching)o.save?.(FERRY_KEY,n)},say:(text,s)=>o.say?.(text,s),snd,send:q=>o.roomEvent?.('aboard',q)});C.life.seatTaken=seats.reserved;   // sitting
    coach=createCarriageRide({P,walk,b:walker.b,last,seats,watching:()=>!!A.watching,purse:()=>trade&&{pay:n=>trade.pay(n)},rides:Math.max(0,Math.min(1e6,Math.floor(+o.load?.(COACH_KEY,0))||0)),
      onRide:n=>{if(!A.watching)o.save?.(COACH_KEY,n)},say:(text,s)=>o.say?.(text,s),snd,send:q=>o.roomEvent?.('aboard',q)});
    long=createVillageRide({P,coach,ferry,b:walker.b,clock:city_,leap:leapTo,watching:()=>!!A.watching,say:(text,s)=>o.say?.(text,s),snd,key:k=>o.control?.(k)||'',ready:(x,z)=>C.stream.ready(150,x,z),
      others:()=>[...(o.roomPeers?.()||[])].filter(([,q])=>q.pose&&performance.now()-q.at<4000).map(([id])=>id)});
    C.homes.onDoor=(opening,x,y,z)=>o.snd('aritorHouseDoor',{vol:opening?1:0.7});
    await C.warm(eye);if(gone)return;
    // the first picture, drawn once ahead of the arrival (from the threshold, in the frame that covers it: see renderFrame)
    if(gate)prime=true;else firstPicture(W);
    harbor=HARBOR;
    spots=P.places.filter(p=>p.id==='spring'||p.id==='waterfall'||p.id==='barbitseum');
    for(const list of P.props)for(const p of list)if(p.kind==='fountain'||p.kind==='well')spots.push({...p,id:'water'});
    bells=P.places.filter(p=>p.id==='belltower');
    if(!gate)S.in=0;S.world=C;
  };
  function firstPicture(W){W.shadowAll=true;draw(eye,0.016,320,180);W.shadowAll=false;W.post.cut()}
  // the townsfolk, the market and the nature finder, once there is somebody for them to know (never while the threshold is up)
  function settle(P,snd){bodies=createBodies({life:C.life,self:()=>S.self,doing:id=>games?.actOf(id==='me'?o.roomMe?.()??'me':id)||school?.actOf(id)||streetParty?.actOf(id)||(id==='me'?craft?.working:(w=>w&&w.at<45?w:null)(workers.get(String(id))))||null,send:q=>o.roomEvent?.('self',q)});for(const [id,q] of selves)bodies.learn(id,q);bodies.tell();
    society=townsfolk(P,snd);trade=market(P,snd);
    // the barber's glass and the dressing rooms': what is paid for is saved as the threshold saves it, and seen at once, here and by friends
    const till={self:()=>S.self,snd,say:(text,s)=>o.say?.(text,s),purse:()=>trade.account.setil,pay:n=>trade.pay(n),
      commit:self=>{S.self=self;o.save?.(SELF_KEY,self);bodies?.tell()}};
    fitting=createFitting({P,renderer,materials:C.materials,scene:C.W.scene,compile:m=>C.W.compile(m),modes:{barber:barberMode(till),cloth:dressingMode(till)}});
    if(!A.watching){
      made=createMade({trade,load:(k,d)=>o.load?.(k,d),save:(k,v)=>o.save?.(k,v),ask:o.brain?q=>Promise.resolve(o.brain('/forge',q,40000)).catch(()=>null):null,
        tell:q=>{if((o.roomPeers?.()?.size||0)>0)o.roomEvent?.('named',q)},owned:()=>bag?[...bag.gear.pack().keys(),...bag.gear.slots().map(s=>s.id).filter(Boolean)]:[],
        seed:S.self?.seed||0,jobs:()=>Object.keys(jobs?.engine.state.active||{}).map(id=>jobs.engine.job(id)).filter(Boolean)});
      bag=createVisitBag({trade,made,standing:()=>trade.standing(),load:(k,d)=>o.load?.(k,d),save:(k,v)=>o.save?.(k,v),me:()=>({x:walker.b.x,y:walker.b.y,z:walker.b.z})});
      craft=createCraft({P,trade,bag,skills:trade.skills,say:(text,s)=>o.say?.(text,s),snd,tell:act=>{if((o.roomPeers?.()?.size||0)>0)o.roomEvent?.('work',act?{act}:null)}});
      crime=streetHand(P,snd);streetParty=partyStreet(P,snd)}
    jobStage=createStage({scene:C.W.scene,shadowScene:C.W.shadowScene,materials:C.materials});
    jobs=createVisit({P,C,o,A,self:S.self,book,stage:jobStage,made:()=>bag&&made&&{prize:made.prize,seen:made.seen,name:id=>bag.gear.item(id)?.name||'',award:bag.award},society:()=>society,trade:()=>trade,skills:()=>trade?.skills,
      clock:()=>{const day=Math.floor(city_.t),d=dateOf(city_.t);return {hour:sky.hour,day,quarter:d.quarter,turns:S.step}}});
    if(made)namedSaid.splice(0).forEach(made.recv);
    if(made)finds=createFinds({P,places:jobs.engine.places,stage:jobStage,snd});
    if(sharedJobs)jobs.recv(sharedJobs);o.roomEvent?.('market',{salt:trade.salt,day:trade.base})
    nature=createNature({P,trees:C.trees,green:C.trees.green,life:C.life,places:C.places,ferries:C.ferries,load:()=>o.load?.(NATURE_KEY,null),
      save:v=>{if(!A.watching)o.save?.(NATURE_KEY,v)},say:t=>o.say?.(t,3),snd})}
  // through the door of the threshold: the beach, exactly as a crawler already made arrives
  function arrive(){
    freeBodies=gate.dispose({keepBodies:true});gate=S.threshold=null;rush=false;S.walker=walker;S.yaw=SPAWN_YAW;S.pitch=SPAWN_PITCH;S.t=0;S.was=true;S.fade=1;
    main.fov=CAMERA.fov;main.near=CAMERA.near;main.far=CAMERA.far;main.updateProjectionMatrix();
    settle(C.P,(n,q)=>o.snd(n,q));pose(main);C.W.post.cut();
  }
  // the threshold's frame: the player stands there while the city is built; "Step through" opens it, at once or as soon as the city is up
  function waiting(dt,input){
    if(leaving){leaving+=dt;S.fade=ss(0,0.6,leaving);if(leaving>0.65)finish({k:'leave',why:'aritor'});return}
    gate.update(dt,input);S.fade=0;
    if(!gate?.stepped)return;
    if(!S.world){rush=true;gate.waking(raised);return}
    gate.waking(null);S.fade=veil=Math.min(1,veil+dt/0.9);if(veil>=1)arrive();
  }
  if(!S.self&&!A.watching){
    gate=createThreshold({S,renderer,cam:main,o,A,onStep:self=>{S.self=JSON.parse(JSON.stringify(self))},onBack:()=>{leaving=0.001;o.snd('aritorDoor')}});
    S.walker=gate.walker;S.threshold=gate;
    S.ready=gate.ready();
    raise().catch(e=>{console.error('Aritor could not be built',e);if(!gone)finish({k:'leave',why:'aritor'})});
  }else S.ready=raise();
  // gossip and reputation: each visitor's own, kept in their own save
  let book=null;
  // the fighters of the Tega School are in the book like anybody, Ezonai from the day of his first Kirodon
  const enroll=P=>{const q=P.civic?.find(b=>b.id==='tegaschool'),k=(games?.record||o.load?.('ariKirodon',null));if(q&&book)joinTega(book,q.x,q.z,{ezonai:k?.seen!==undefined})};let stranger=null;
  function townsfolk(P,snd){
    // the player's own name: the market's crawler is somebody else
    const plain=o.load?.('name',''),who=(typeof plain==='string'?plain:'').trim().slice(0,16);
    book=cityBook(P);loadFolk(o,book);enroll(P);
    return createSociety({P,life:C.life,book,
      // what the fighters of the Tega School can be asked for besides talk
      more:{topics:id=>school?.topics(id)||[],pick:(id,key)=>school?.pick(id,key)},
      // the day's news as it is told (the market keeps it)
      word:{ask:id=>trade?.word.ask(id)??null,told:(s,id,via)=>trade?.word.told(s,id,via)??'',town:(text,id)=>trade?.word.town(text,id)},saved:o.load?.(SAVE_KEY,null),save:v=>{if(!A.watching)o.save?.(SAVE_KEY,v)},
      talks:o.load?.(TALKS_KEY,null),saveTalks:v=>{if(!A.watching)o.save?.(TALKS_KEY,v)},date:()=>(sky.title||'').split(',')[0],
      faces:o.load?.(FACES_KEY,null),saveFaces:v=>{if(!A.watching)o.save?.(FACES_KEY,v)},
      say:(text,s)=>o.say?.(text,s),snd,pay:n=>!!trade?.pay(n),purse:()=>o.gemCount?.()??0,takeGems:n=>!!o.spendGems?.(n),name:()=>who,self:S.self,
      setil:()=>trade?.account.setil??0,earn:n=>!!trade&&(trade.earn(n),true),today:()=>Math.floor(city_.t),
      // a crawler who has said who they are is drawn on a poster with the face they gave
      face:()=>posterFace({appearance:o.load?.('appearance',0),jacketColor:o.load?.('jacketColor',0),face:S.self?{style:'lifelike',face:S.self.look.face}:o.load?.('face',null)}),
      // open talk, by voice and by the talk button (people/chat.js)
      exchange:o.exchange&&(opts=>o.exchange(opts)),onVoice:o.onVoice&&(voice=>o.onVoice(voice)),
      // the Speak row of the reply list (people/replies.js): one listen
      speakRow:o.speakRow&&(()=>o.speakRow()),listen:()=>o.listenOnce?.(),unlisten:()=>o.cancelListen?.(),
      put:(x,z,yaw)=>put(x,z,yaw,0),adopt:(q,me)=>!!jobs?.takes(q,me),onHeard:k=>jobs?.onHeard(k),speech:(id,line)=>jobs?.speech(id,line),
      // the job board has its own board; the wanted posters go on the others
      posters:createPosters({P:{...P,boards:(P.boards||[]).filter(q=>q!==jobBoard(P))},materials:C.materials,scene:C.W.scene})});
  }
  // the same as friends see it (street/party.js). A visitor who only watches has no hand in the street: they are only shown it
  function partyStreet(P,snd){
    const hunt=crime?hunted:createHunt({fauna:C.life.fauna,tally:createTally({today:()=>Math.floor(city_.t),watching:()=>true})});
    return createStreetParty({life:C.life,hunt,crime,watch:society?.watch,snd,view:crime?streetView:streetSight(),say:(text,s)=>o.say?.(text,s),
      send:q=>{if(!A.watching&&(o.roomPeers?.()?.size||0)>0)o.roomEvent?.('street',q)},me:()=>walker.b,id:()=>o.roomMe?.()??'me',gore:()=>!!o.load?.(GORE_KEY,false),
      peers:()=>[...(o.roomPeers?.()||[])].filter(([,q])=>q.pose&&performance.now()-q.at<4000).map(([id,{pose:p}])=>({id:String(id),x:p[0],y:p[1],z:p[2],yaw:p[3]}))});
  }
  const streetSight=()=>createStreetView({light:C.W.light,scene:C.W.scene,shadowScene:C.W.shadowScene,materials:C.materials,ground:(x,z)=>walk.ground(x,z)});
  let hunted=null,streetView=null;
  // pockets, blows and the hunt (street/): the player's own; what friends are shown of them is above
  function streetHand(P,snd){
    const say=(text,s)=>o.say?.(text,s),skills=trade.skills,xp=(id,n)=>{if(!skills.earn(id,n))return;const r=skills.rank(id),K=SKILLS[id];
      say(K?.street?'Your '+K.name.toLowerCase()+' is better: rank '+r+', '+K.ranks[r]+'. You have learned '+K.shows[r]+'.':'Your '+id+' is better: rank '+r+'.',K?.street?6:4)};
    const tally=createTally({saved:o.load?.(STREET_KEY,null),save:v=>{if(!A.watching)o.save?.(STREET_KEY,v)},today:()=>Math.floor(city_.t)});
    const hunt=hunted=createHunt({fauna:C.life.fauna,tally,say,snd,gift:id=>trade.gift(id),room:()=>trade.account.room(),xp,skill:id=>skills.rank(id),trail:(x,y,z)=>streetView?.mark(x,y,z,!!o.load?.(GORE_KEY,false))});
    const hand=createCrime({P,life:C.life,book,society,hunt,tally,say,snd,xp,skill:id=>skills.rank(id),gift:id=>trade.gift(id),room:()=>trade.account.room(),watching:()=>!!A.watching,
      view:streetView=streetSight(),
      earn:n=>(trade.earn(n),true),setil:()=>trade.account.setil,pay:n=>trade.pay(n),put:(x,z,yaw)=>put(x,z,yaw,0),
      crawler:()=>bag?.gear.crawler||null,weapon:()=>bag?.weapon||null,gore:()=>!!o.load?.(GORE_KEY,false),hurtFx:()=>o.hurtFx?.(),rumble:(...a)=>o.rumble?.(...a)});
    society.street=hand;return hand;
  }
  // the market: the player's own purse, goods and skills, one market for the whole party (the first one's salt and day)
  function market(P,snd){
    const skills=createSkills({saved:o.load?.(SKILLS_KEY,null),save:v=>{if(!A.watching)o.save?.(SKILLS_KEY,v)},head:headStart(S.self)});
    return createTrade({P,life:C.life,saved:o.load?.(TRADE_KEY,null),save:v=>{if(!A.watching)o.save?.(TRADE_KEY,v)},salt:sharedSalt,base:sharedBase,
      sky:Math.floor(city_.t),running:true,skills,clock,
      say:(text,s)=>o.say?.(text,s),snd,purse:()=>o.gemCount?.()??0,takeGems:n=>!!o.spendGems?.(n),giveGems:n=>o.rewardGems?.(n),
      standing:()=>society.factor,willTrade:()=>society.trades(),book,
      news:o.load?.(NEWS_KEY,null),saveNews:v=>{if(!A.watching)o.save?.(NEWS_KEY,v)},materials:C.materials,scene:C.W.scene});
  }
  // a party's market (an older client sends the salt alone)
  const salted=(n,d)=>{if(validSalt(n)){sharedSalt=n;sharedBase=validDay(d)?d:null;trade?.setWorld(n,sharedBase)}};
  S.ready.catch(e=>{console.error('Aritor could not be built',e);if(!gone&&entered)finish({k:'leave',why:'aritor'})});
  S.renderFrame=(w,h)=>{if(gate){if(prime&&S.world){prime=false;firstPicture(S.world.W)}gate.render();return}if(!S.world){renderer.clear();return}const dt=Math.min(0.1,Math.max(0,S.t-(S.drawn??S.t)));S.drawn=S.t;const c=entered?main:eye;c.updateMatrixWorld();S.world.W.post.follow(ride?.moving?ride.matrix:mounts?.behind?mounts.matrix:null,ride?.moving?ride.box:mounts?.behind?mounts.box:undefined);draw(c,dt,w,h)};

  /* ---------- the date and the dial ---------- */
  // the date floats up on arrival and when a new day starts, and once more for the eclipse that has a name
  const floatDate=()=>{const key=sky.title+sky.year,wedan=sky.wedan&&!saidWedan;if(key===dated&&!wedan)return;dated=key;saidWedan=sky.wedan;announce(sky.title,sky.small+'\n'+sky.year,'#c9a24a',{drift:28,hold:2,fade:1.5})};
  // the dial's count has gone on to n: each turn takes the clock to the next named hour (never back)
  const setStep=(n,quiet)=>{
    if(!validStep(n)||n<=S.step)return;const turns=n-S.step;S.step=n;city_.dial(turns);
    if(!S.world){look_();return}
    leapt();if(!quiet&&!gate){o.snd('aritorDial');o.snd('aritorBell',{vol:0.8,n:3})}
  };
  // the crawler turns it
  const turnDial=()=>{
    const n=S.step+1,dark=sky.hour===HOUR.night;wanted=jobs?.engine.waitsFor(dateOf(city_.t).quarter);setStep(n);wanted=undefined;
    const time=()=>o.roomEvent?.('time',{t:+city_.t.toFixed(6),step:n,jump:true}),count=()=>o.roomEvent?.('hour',n);
    // gone to a job's quarter and not the dark hour: the time is told first, so that nobody turns their own dial past it
    if(dark&&sky.hour!==HOUR.eclipse){time();count()}else{count();time()}
  };
  // the clock taken to a moment ahead, for everyone here
  const leapTo=t=>{if(city_.set(t)){leapt();o.roomEvent?.('time',{t:+city_.t.toFixed(6),step:S.step,jump:true})}};
  // somebody else's time (the party's, or the one being watched): catch up to it, or go to it outright
  const follow=(t,step,exact)=>{
    if(validStep(step)&&step>S.step)S.step=step;
    if(city_.follow(t,exact))leapt();
  };

  /* ---------- where you are, for the ear ---------- */
  const near=(p,r)=>Math.hypot(walker.b.x-p.x,walker.b.z-p.z)<r;
  const along=(pts,x,z)=>{let best=1e9;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}return best};
  // under the ground (civic/layout.js P.under): nobody and nothing of the street reaches down there
  const below=()=>{const b=walker.b,u=C.P.under?.(b.x,b.z,b.y);return !!u&&b.y<u.b.top.F-1.2};
  const soundscape=()=>{
    if(below())return 'cavern';
    const b=walker.b,P=C.P,night=sky.night>0.6,shore=P.shoreAt(b.x,b.z),h=P.heightAt(b.x,b.z);
    if(ride?.riding&&ride.mode!=='landed'&&b.y-h>22)return 'aritor-cliff';
    if(ride?.roof)return night?'aritor-city-night':'aritor-city';
    if(P.homeIn)return 'aritor-shop';
    if(P.float.boatAt(b.x,b.z))return 'aritor-harbor';
    const I=P.float.isleAt(b.x,b.z);if(I){const L=isleOf(I),d=L.dist(b.x-I.x,b.z-I.z);return (d>45?'aritor-woods':'aritor-shore')+(night?'-night':'')}
    if(P.civicAt?.(b.x,b.z)?.def.basins)return 'aritor-fountain';   // the restrooms: running water and low talk
    const roof=P.storeAt?.(b.x,b.z);if(roof)return roof.kind==='tavern'?'aritor-tavern':'aritor-shop';
    const spot=spots.find(p=>near(p,p.id==='waterfall'?90:p.id==='barbitseum'?260:p.id==='spring'?30:16));
    if(spot?.id==='waterfall')return 'aritor-falls';
    if(spot&&spot.id!=='barbitseum')return 'aritor-fountain';
    if(shore<70&&along(harbor,b.x,b.z)<190)return 'aritor-harbor';
    // out in the country (country/): the village by its cove, the bare tops, the shore, the woods, and fields everywhere else
    const V=P.country?.village;if(b.x<GATE.x-60||b.z>WORLD.z0+WORLD.size){
      if(V&&near(V,230)&&!night)return shore<90?'aritor-harbor':'aritor-country';
      if(h>170)return 'aritor-cliff';
      if(shore<60&&h<6)return night?'aritor-shore-night':'aritor-shore';
      return (P.coverAt(b.x,b.z)[2]>0.4?'aritor-woods':'aritor-country')+(night?'-night':'')}
    if(h>16&&shore<90)return 'aritor-cliff';
    if(shore<45&&h<5)return night?'aritor-shore-night':'aritor-shore';
    if(P.coverAt(b.x,b.z)[2]>0.4)return night?'aritor-woods-night':'aritor-woods';
    if(spot)return games?.state&&near(spot,130)?'aritor-kirodon':'aritor-arena';
    const district=P.districtAt?.(b.x,b.z);
    if(!night&&P.markets?.some(m=>near(m,Math.max(m.w,m.d)*0.7+8)))return 'aritor-market';
    if(district==='college')return 'aritor-college';
    if(district==='villa')return 'aritor-villa';
    const busy=P.roadAt(b.x,b.z)>150;
    if(!busy&&tapsNear(P,b.x,b.z).some(q=>near(q,2.6)))return 'aritor-fountain';   // a tap running in a quiet street (nimroot-houses.js)
    return night?'aritor-city-night':busy?'aritor-busy':'aritor-city';
  };
  const VOICE={aritorHowl:260,aritorBark:70,aritorDragon:120,aritorBleat:45,aritorBray:90,aritorFlutter:10};   // how far off one is heard (m)
  // bells, carts and the small calls of whatever is close
  const voices=dt=>{
    if(below())return;
    const b=walker.b;
    if((bellAt-=dt)<0){bellAt=45+Math.random()*60;let d=1e9;for(const t of bells)d=Math.min(d,Math.hypot(t.x-b.x,t.z-b.z));if(d<700)o.snd('aritorBell',{vol:ss(700,40,d),n:1+(Math.random()*3|0)})}
    if((cartAt-=dt)<0){cartAt=0.45;let d=30;for(const q of C.life.lists.beasts)if(q.on&&q.moving)d=Math.min(d,Math.hypot(q.x-b.x,q.z-b.z));if(d<30)o.snd('aritorCart',{vol:ss(30,4,d)});
      let h=26,v=0;for(const m of C.life.herd?.mounts||[])if(m.on&&m.v>0.3){const q=Math.hypot(m.x-b.x,m.z-b.z);if(q<h){h=q;v=m.v}}if(h<26)o.snd('aritorTrot',{vol:ss(26,3,h),fast:v>2.2})}
    // the animals' own (fauna/minds.js says when)
    {const F=C.life.fauna?.calls;if(F?.length){for(const q of F){const v=ss(VOICE[q.name]||30,3,Math.hypot(q.x-b.x,q.z-b.z));if(v>.02)o.snd(q.name,{vol:v})}F.length=0}}
    if((chirpAt-=dt)<0){chirpAt=4+Math.random()*9;let d=22;for(const q of C.life.lists.padys)if(q.on)d=Math.min(d,Math.hypot(q.x-b.x,q.z-b.z));if(d<22)o.snd('aritorChirp',{vol:ss(22,4,d)})}
  };
  // what the people nearby are up to: smiths' hammers, the guard's boots, a lute and laughter at a tavern, a hawker's wordless call
  const folk=dt=>{
    if(below())return;
    const b=walker.b,L=C.life.lists,P=C.P,inside=P.storeAt?.(b.x,b.z),far=(q,r)=>{const d=Math.hypot(q.x-b.x,q.z-b.z);return d<r?ss(r,2,d)*(P.storeAt?.(q.x,q.z)===inside?1:0.3):0};
    for(const q of L.hits){const v=far(q,28);if(v)o.snd('aritorAnvil',{vol:v})}
    if((bootAt-=dt)<0){bootAt=0.72;let v=0;for(const g of L.guards)if(g.on&&g.moving)v=Math.max(v,far(g,16));if(v)o.snd('aritorBoots',{vol:v})}
    if((luteAt-=dt)<0){luteAt=2.2;let v=0;for(const q of L.fixed)if(q.shown&&q.clip==='perform')v=Math.max(v,far(q,26));if(v)o.snd('aritorLute',{vol:v})}
    if((laughAt-=dt)<0){laughAt=4+Math.random()*9;let v=0;for(const q of L.fixed)if(q.shown&&q.clip==='drink')v=Math.max(v,far(q,18));if(v)o.snd('aritorLaugh',{vol:v})}
    if((hawkAt-=dt)<0){hawkAt=5+Math.random()*8;if(!inside&&sky.night<0.6){let v=0;for(const m of P.markets||[])v=Math.max(v,far(m,45));if(v)o.snd('aritorHawker',{vol:v})}}
  };
  const SEEN=['aritor-tidewalker','aritor-padayipm','aritor-bruskav','aritor-horse','aritor-skotter','aritor-goat','aritor-dog','aritor-cat','aritor-pig','aritor-donkey','aritor-deer','aritor-rabbit','aritor-dragon','aritor-flomgogem','aritor-treeosk','aritor-vinebug','aritor-skizat','aritor-panther'];
  // the Mob Archive keeps each kind the first time it is seen well
  const sight=()=>{
    if(below())return;
    const b=walker.b,e={x:b.x,y:EYE+b.y,z:b.z},cp=Math.cos(S.pitch),d=forward.set(Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp);
    const see=(id,yes)=>{if(!met.has(id)&&yes()){met.add(id);o.mob?.(id,SEED)}};
    for(const id of SEEN)see(id,()=>C.life.seen(id,e,d));
    // the basodors swim under their boats, where only places.js knows them
    see('aritor-jecooth',()=>(C.ferries?.fish()||[]).some(f=>spotted([e.x,e.y,e.z],[d.x,d.y,d.z],[f.x,f.y,f.z],9,0.9)));
    see('aritor-basodor',()=>[...C.places.beasts||[],...C.ferries?.beasts||[]].some(q=>q?.g.visible&&spotted([e.x,e.y,e.z],[d.x,d.y,d.z],[q.g.matrix.elements[12],q.g.matrix.elements[13]+1,q.g.matrix.elements[14]],70,0.85)));
  };

  const facing=p=>{const dx=p.x-walker.b.x,dz=p.z-walker.b.z,l=Math.hypot(dx,dz)||1;return (dx*Math.sin(S.yaw)-dz*Math.cos(S.yaw))/l>0.45};
  // the dragon, or one's own mount or a stall it is sold from, wants the press
  const mounting=()=>!!ride?.near(S.yaw)||toMount(),toMount=()=>{const a=mounts?.aimed(S.yaw);return !!a&&(!!a.ride||!society?.aimed)};
  const aloft=()=>below()||!!fly?.high(walker.b)||!!ride?.riding||!!ride?.roof||!!mounts?.riding;   // [fly] the door and the dial are out of reach from up there
  const byMount=()=>!!mounts?.aimed(S.yaw)?.ride;   // (a mount called to the door is what the press is for)
  const atDoor=()=>{const d=C.P.place('door');return !aloft()&&!byMount()&&near(d,1.9)&&facing(d)},atDial=()=>{const d=C.P.place('dial');return !aloft()&&!byMount()&&near(d,2.2)&&facing(d)};
  let curious=false;
  // the reply list beside somebody (people/replies.js): arrows and d-pad pick a row, number keys and T act, Q shuts it, a tap chooses
  // (a bout in the Tega School's ring has the same list, arena/bout.js; and so has a window or a table in the Barbitseum, arena/menu.js)
  const lists=()=>school?.bout||(games?.menu?.on?games.menu:null);
  Object.defineProperty(S,'listOpen',{get:()=>!!(lists()||society?.list.id)});
  S.listKey=e=>!!(lists()||society?.list)?.key(e);
  S.everyonePlays=true;S.choose=i=>!!(lists()||society?.list)?.choose(i);
  const nav={up:false,down:false};
  // a ferry's plank within reach, from either end
  const plank=()=>aloft()||leaving?null:ferry?.reach(Math.sin(S.yaw),-Math.cos(S.yaw));
  const carriageAt=()=>aloft()||leaving?null:coach?.aimed(Math.sin(S.yaw),-Math.cos(S.yaw));
  // whether a blow has anything to meet, or a weapon is out (the touch button in game.js)
  Object.defineProperty(S,'canStrike',{get:()=>!!S.bag&&!!crime?.can});
  // the bag, for the screen (game.js) and for whatever reads what is worn; null while there is nobody to carry it
  Object.defineProperty(S,'bag',{get:()=>gate||leaving||!S.world||A.watching?null:bag});
  // whether a whistle would bring anything (the touch button in game.js)
  Object.defineProperty(S,'canCall',{get:()=>!!S.bag&&!!mounts?.owns&&!mounts.riding&&!ride?.riding});
  Object.defineProperty(S,'craft',{get:()=>S.bag&&craft});
  // a bench is worked at when nobody and nothing else before one wants the press
  const atBench=()=>!!craft?.aimed&&!society?.aimed&&!trade?.aimed&&!jobs?.aimed&&!leaving;
  S.aimed=()=>gate?!leaving&&gate.aimed():!!S.world&&!leaving&&(!!aimedSeat/* sitting */||!!tide?.aimed||!!bard?.aimed||!!games?.aimed||!!school?.aimed||!!school?.busy||atDoor()||atDial()||!ride?.riding&&!mounts?.riding&&mounting()||curious||!!wash?.aimed||!!events?.aimed||!!finds?.aimed||!!jobs?.aimed||!!fitting?.aimed||!!trade?.aimed||!!society?.aimed||atBench()||!!plank()||!!carriageAt());
  // whether the reply list has the press (society.js holds): then it picks a row, and sits nobody down, boards nothing and stops nobody
  const listHolds=()=>!!society?.holds({x:walker.b.x,y:walker.b.y,z:walker.b.z,fx:Math.sin(S.yaw),fz:-Math.cos(S.yaw),crouch:(walker.b.crouchBlend||0)>0.5});
  const street=(dt,input,press,hold)=>{
    const b=walker.b,taken=!!fitting?.aimed||!!seats?.seat/* sitting */||atDoor()||atDial()||ride.riding||mounts.riding||mounts.used||mounting()||!hold&&!!carriageAt(),me={x:b.x,y:b.y,z:b.z,yaw:S.yaw,pitch:S.pitch,fx:Math.sin(S.yaw),fz:-Math.cos(S.yaw),press:press&&!taken&&!A.watching&&!leaving};
    const gaming=!!games?.fighting;games?.update(dt,{...me,eye:main.position,press:me.press&&!hold,guard:!!input.alternate},sky,{watching:A.watching,aloft:aloft()||!!leaving});if(games?.used||gaming)me.press=false;
    const bout=lists(),lone=bout?!!input.navUp!==nav.up||!!input.navDown!==nav.down:false;
    if(bout){if(me.press&&!hold){bout.pick();me.press=false}else if(lone)bout.move(input.navUp&&!nav.up?-1:input.navDown&&!nav.down?1:0)}
    school?.update(dt,{...me,eye:main.position,press:me.press&&!hold,guard:!!input.alternate,crouch:(b.crouchBlend||0)>0.5},sky,{watching:A.watching,aloft:aloft()||!!leaving});if(school?.used||school?.busy)me.press=false;
    const seen=curios.update(dt,me,!!input.press&&!A.watching&&!taken&&!hold&&!gaming);curious=seen.aimed;if(seen.used)me.press=false;
    // the basin of a public restroom: a talk already begun and whatever the street wants come first
    wash.update(dt,me,A.watching||!!leaving||taken||hold||seen.aimed||below());if(wash.used)me.press=false;
    const used=me.press,hour=sky.hour;
    events.update(dt,me,hour);
    tide.update(dt,{...me,press:me.press&&!seen.aimed&&!events.aimed&&!events.used},sky,{watching:A.watching,aloft:aloft()||!!leaving});
    bard.update(dt,{...me,press:me.press&&!seen.aimed&&!events.aimed&&!events.used&&!tide.aimed},sky,{watching:A.watching,aloft:aloft()||!!leaving});
    // the price slates, then the townsfolk, get the press only when the door, the dial, a curio and the street event have no use for it
    const busy_=taken||seen.aimed||wash.aimed||events.aimed||events.used||tide.aimed||bard.aimed||bard.used||gaming||!!games?.aimed||!!games?.used||!!school?.aimed||!!school?.used||!!school?.busy,crouch=(b.crouchBlend||0)>0.5;
    // what the lake left on the sand
    if(finds){made.tick(dt,me);if(made.fresh())finds.day(made.salt,made.day,made.state.gone);
      finds.update(dt,{...me,press:me.press&&!busy_},{busy:busy_||hold||!!leaving,aloft:aloft()});
      if(finds.opened){const name=bag?.award(finds.opened.id);made.gone(finds.opened.key);if(name)o.say?.('Under the wet straw: '+name+'. You put it in your bag.',5)}}
    const busy=busy_||!!finds?.aimed||!!finds?.used;
    const at={x:me.x,y:me.y,z:me.z,yaw:me.yaw,pitch:me.pitch,fx:me.fx,fz:me.fz},up=aloft()||!!leaving;
    jobs?.update(dt,{...at,press:used&&!busy},{busy,aloft:up,hold});
    const worked=!!jobs?.used,wanted=busy||!hold&&!!jobs?.aimed;
    trade?.update(dt,{x:me.x,y:me.y,z:me.z,yaw:me.yaw,pitch:me.pitch,press:used&&!busy&&!worked,crouch},{day:Math.floor(sky.t),hour,watching:A.watching,busy:wanted,aloft:aloft()||!!leaving});
    const nu=!!input.navUp,nd=!!input.navDown,step=nu&&!nav.up?-1:nd&&!nav.down?1:0;nav.up=nu;nav.down=nd;
    society?.update(dt,{x:me.x,y:me.y,z:me.z,yaw:me.yaw,fx:me.fx,fz:me.fz,press:used&&!busy&&!worked&&!trade?.used,crouch,
      tap:press&&!A.watching,nav:step,back:!!input.back},{hour,watching:A.watching,aloft:aloft(),leaving:!!leaving,busy:wanted||!!trade?.aimed||!!plank(),quiet:tide.speaking||bard.speaking||events.speaking||!!games?.speaking||!!school?.speaking||!!school?.busy||gaming});
    {// a blow, a pocket under way, and whoever has been struck
      const off=A.watching||!!leaving||aloft()||coach.riding>=0||ferry.aboard>=0;
      if(C.life.fauna)C.life.fauna.hush=crouch&&!mounts.riding?0.42*(1-STEALTH.heard*(trade?.skills.rank('stealth')||0)):false;
      crime?.update(dt,{...at,crouch},{hour,strike:!!input.strike,away:off,able:!seats.seat&&!gaming&&!games?.grip&&!school?.busy&&!school?.grip&&!lists(),jumps:city_.jumps,watching:!!A.watching})
      streetParty?.update(dt)}
    jobs?.after(dt,{...at,press:used&&!busy&&!worked&&!trade?.used&&!society?.aimed},{busy:hold||busy||!!trade?.aimed||!!society?.aimed||!!plank()||!!crime?.reaching({...at,crouch}),aloft:up});
    craft?.update(dt,{...at,press:used&&!busy&&!worked&&!trade?.used&&!society?.aimed&&!jobs?.used},{busy:hold||busy||!!trade?.aimed||!!society?.aimed||!!jobs?.aimed,aloft:up,watching:A.watching});
    // the gadoscope: a narrow view while use is held; looking about stays as it was, only finer
    zoom+=((seen.zoom?0.18:1)-zoom)*(1-Math.exp(-dt*9));const fov=CAMERA.fov*zoom+ride.fov+mounts.fov;if(Math.abs(main.fov-fov)>1e-3){main.fov=fov;main.updateProjectionMatrix()}
  };
  // the player as others see them, whenever the view is from outside
  const people=dt=>{
    if(!bodies)return;bodies.update(dt);const b=walker.b,up=ride.riding,at=seats?.seat,on=mounts.rides();
    S.ownBody=bodies.mine(b,{on:!A.watching&&(up?!ride.saddle:on?mounts.behind:(o.cameraView?.()||'first')!=='first'),yaw:at?at.yaw:on?on.yaw:S.yaw,speed:up||on||fly.mode!=='walk'?0:Math.hypot(b.vx||0,b.vz||0),
      sit:at?(at.h>0.5?'bench':'sit'):on?'ride':null,crouch:(b.crouchBlend||0)>0.5,lean:up?q=>ride.leanOf(undefined,q):null,far:up,t:S.t});
  };
  S.update=(dt,input)=>{
    if(!entered){entered=true;if(!gate){rush=true;main.fov=CAMERA.fov;main.near=CAMERA.near;main.far=CAMERA.far;main.updateProjectionMatrix()}}
    if(gate){waiting(dt,input);return}
    if(!S.world)return;S.t+=dt;const b=walker.b;
    // the clock runs; the party hears it, and the day is kept now and then
    city_.tick(dt);look_();C.W.rate=RATE;C.setTime(sky);
    if(!A.watching){
      if((saveIn-=dt)<=0){saveIn=SAVE_EVERY;save()}
      if((tellIn-=dt)<=0){tellIn=TELL_EVERY;o.roomEvent?.('time',{t:+city_.t.toFixed(6),step:S.step})}
    }
    air.tide=C.W.tide||0;
    // what floats is where the clock says, and whoever stands on a ferry goes with it
    C.P.float.set(city_.t,air.tide);if(!ride.riding&&!ride.roof)ferry.carry(S);
    C.post?.update(dt,city_.t,main.position);   // the post dragons (post/)
    // and the carriages stop for whoever is in the road
    C.P.coaches.set(city_.t,dt,{eye:main.position,jumps:city_.jumps,people:[...C.life.standing(),...(ride.riding||seats.seat?[]:[mounts.riding?{x:b.x,z:b.z,more:1.3}:b]),...(mounts.road?[mounts.road]:[]),...[...(o.roomPeers?.()?.values?.()||[])].map(q=>q.pose).filter(q=>Number.isFinite(q?.x+q?.z))]});coach.carry(S);
    if(A.watching&&(S.fb||S.cb)){const p=S.fb?ferry.apply(S.fb):coach.apply(S.cb);if(p){Object.assign(b,p);last.x=b.x;last.z=b.z}}
    if(A.watching){fly.reset();/* [fly] */ride.update(dt,S,input,false,true);mounts.update(dt,S,input,false,true)}
    let pressed=false,hold=false;
    if(!A.watching){
      let press=!!input.press&&!S.was;S.was=!!input.press;pressed=press;
      // sitting: moving or pressing gets you up; a press that nothing else wants sits you down (in a carriage it asks to get down)
      hold=listHolds();
      // the slate of a fitting mirror takes the press, standing or seated before it
      if(press&&!hold&&!leaving&&fitting?.press()){society?.list.close();press=pressed=false}
      if(coach.riding>=0){coach.input(press&&!hold,Math.hypot(input.mx||0,input.my||0)>0.35||!!input.jump);if(!hold)press=pressed=false}
      else if(seats.seat){if(press||Math.hypot(input.mx||0,input.my||0)>0.35||input.jump){seats.stand(b);last.x=b.x;last.z=b.z;walker.pj=!!input.jump;o.snd('cabinCreak',{v:0.25})}press=pressed=false}
      const free=!seats.seat&&!hold&&!leaving&&!aloft()&&!atDoor()&&!atDial()&&!mounting()&&!curious&&!fitting?.aimed&&!wash?.aimed&&!events?.aimed&&!tide?.aimed&&!bard?.aimed&&!games?.aimed&&!games?.fighting&&!school?.aimed&&!school?.busy&&!finds?.aimed&&!jobs?.aimed&&!trade?.aimed&&!society?.aimed&&!atBench()&&!carriageAt();
      aimedSeat=(free||below()&&!hold&&!seats.seat&&!leaving)&&b.y<walk.ground(b.x,b.z,b.y)+0.2?seats.near(b.x,b.z,Math.sin(S.yaw),-Math.cos(S.yaw),S.pitch,below()||C.P.civicAt(b.x,b.z)||C.P.arena?.inStands(b.x,b.z,b.y)?b.y:undefined):null;
      if(press&&aimedSeat&&seats.sit(aimedSeat,b)){society?.list.close();press=pressed=false;aimedSeat=null;o.snd('cabinCreak',{v:0.35})}
      if(press&&!hold&&!leaving&&!atDoor()&&!atDial()&&!mounting()&&!aloft()&&!seats.seat&&coach.press(Math.sin(S.yaw),-Math.cos(S.yaw))){society?.list.close();press=pressed=false;aimedSeat=null}
      if(!leaving){lookStep(S,dt,(input.lx||0)*zoom,(input.ly||0)*zoom,MOVE.roomPitch);
        // [fly] flying or falling takes the body over from the walker, which then must not snap back to where it was
        const calls=!!input.mount&&!whistled;whistled=!!input.mount;if(calls&&!hold&&!seats.seat&&!ride.riding&&!below())mounts.call(S);
        if(seats.seat){ride.update(dt,S,input,false,false);mounts.update(dt,S,input,false,true);walker.pj=!!input.jump;walker.ev=null}   // sitting
        else if(games?.carry(dt,b,S,input)){last.x=b.x;last.z=b.z;walker.pj=!!input.jump;walker.ev=null}   // on a skizat (arena/valley.js)
        else if(!ride.riding&&mounts.update(dt,S,input,press&&!hold&&!atDoor()&&!atDial()&&!ride.near(S.yaw)&&!ride.roof&&!below()&&(mounts.riding||toMount()),false)){ride.update(dt,S,input,false,false);ride.label='';pressed=false;walker.pj=!!input.jump;walker.ev=null}   // on one's own mount (mounts/)
        else if(ride.update(dt,S,input,press&&!hold&&!atDoor()&&!atDial(),false)){pressed=false;walker.pj=!!input.jump;walker.ev=null}
        else if(!below()&&fly.step(dt,b,input,S.yaw,C.W.tide||0)){ride.roof=false;last.x=b.x;last.z=b.z;walker.pj=!!input.jump;walker.ev=null}else walker.step(dt,input,S.yaw)}
      if(press&&!leaving&&free&&!aimedSeat){const r=plank();if(r){ferry.step(r);society?.list.close();press=pressed=false}}
      if(press&&!hold&&!leaving){
        if(atDoor()){leaving=0.001;o.snd('aritorDoor');save()}
        else if(atDial()&&!C.W.changing())turnDial();
      }
      if(leaving){leaving+=dt;S.fade=ss(0.35,1.0,leaving);if(leaving>1.05){finish({k:'leave',why:'aritor'});return}}
    }
    coach.settle(dt);ferry.settle(dt);{const on=ferry.aboard>=0?1:C.P.float.isleAt(b.x,b.z)&&C.P.float.at(b.x,b.z)!==null?0.45*clamp(60/C.P.float.isleAt(b.x,b.z).r,0.25,1):0;heave+=(on-heave)*(1-Math.exp(-dt*1.6))}
    if(!leaving)S.fade=1-ss(0,2.6,S.t);
    // first the line, while the dark lifts; then the day
    if(!told){told=1;announce('',FOREWORD,'#8a63c8',{drift:16,hold:2.4,fade:1.2})}
    else if(told===1&&S.t>FIRST_DATE){told=2;floatDate()}
    else if(told>1)floatDate();
    // the door swings shut behind you, and opens again when you go
    const d=C.P.place('door'),clear=Math.hypot(b.x-d.x,b.z-d.z)>1.25;
    const was=open;open=clamp(open+(leaving?dt/0.8:clear&&S.t>1.2?-dt/1.6:0),0,1);shut=1-open;C.places.door.setOpen(open*open*(3-2*open));
    if(was>0&&open===0)o.snd('islandLatch');
    // the dial's rings creep round to their places
    if(dialAt!==S.step){dialAt+=(S.step-dialAt)*(1-Math.exp(-dt*2.6));if(Math.abs(S.step-dialAt)<0.002)dialAt=S.step;for(let i=0;i<3;i++)C.places.dial.turn(i,REST[i]+dialAt*TURN[i])}
    pose(main);seats.update(dt);if(A.watching){S.low=clamp((S.low||0)+(S.st?dt:-dt)*2,0,1);main.position.y-=(EYE-1.15)*S.low}if(seats.view(main.position)||S.low)main.updateMatrixWorld();   // sitting
    if(fitting){const cp=Math.cos(S.pitch),e=main.position;fitting.update(dt,{x:b.x,z:b.z,eye:[e.x,e.y,e.z],dir:[Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp],watching:!!A.watching,busy:hold||atDoor()||atDial()||!!society?.list.id,aloft:aloft()||!!leaving})}
    ride.draw(dt,main.position);mounts.draw(dt,main.position);sight3=ride.camera(dt,S,main)||mounts.camera(dt,S,main);street(dt,input,pressed,hold);if(!leaving&&society)S.fade=Math.max(S.fade,society.fade);if(!leaving&&games)S.fade=Math.max(S.fade,games.fade,games.gloom,games.flood*0.72*(0.8+0.2*Math.sin(S.t*9)));   // (every soul at once)
    if(!leaving&&school)S.fade=Math.max(S.fade,school.fade);
    if(!leaving&&crime)S.fade=Math.max(S.fade,crime.fade);
    if(!leaving&&long){long.update(dt,!!input.alternate&&!hold);S.fade=Math.max(S.fade,long.fade)}
    if(arenaThings){const g=(o.cameraView?.()||'first')==='first'&&!sight3&&(games?.grip||school?.grip||crime?.grip);
      // (the street's own weapon goes in the hand as it comes out; the games and the school set theirs)
      const mine=!games?.grip&&!school?.grip&&(crime?.grip||crime?.can)?crime.arm:null;if(mine&&mine!==armed)arenaThings.arm(mine);armed=mine;
      arenaThings.hold(main,{on:!!g,...g,walk:b.bob||0});arenaThings.update(dt,sight3?.position||main.position)}people(dt);C.update(dt,sight3||main);
    if((look-=dt)<0){look=0.25;S.ambience=soundscape();
      if(!A.watching&&!leaving){const e=(sight3||main).matrixWorld.elements;nature?.check(0.25,e[12],e[13],e[14],-e[8],-e[9],-e[10]);sight();if(!ring.done&&!below()&&b.y<=walk.ground(b.x,b.z)+0.5&&ring.visit(b.x,b.z))o.achieve?.('aritorRing')}}
    voices(dt);folk(dt);
    if((sellIn-=dt)<=0){sellIn=0.4;const k=S.bag&&!ride.riding&&!mounts.riding&&bag.keeper();const out=!!k&&bag.wares().length>0,buys=!!k&&bag.buys(k);sells=out&&buys?'Buy and sell: ':out?'Look over the wares: ':buys?'Sell in bulk: ':''}
    const spar=!A.watching&&lists(),under=words(!A.watching&&!!(spar||society?.list.id));
    if(A.watching||!(spar?spar.draw(o,under):society?.list.draw(o,under)))o.hud(under);
  };
  // on the screen: what a press would do just now, and which keys open the journal and its map. Doors keep their secrets, but nobody should have
  // to guess how to say hello or where the map is (docs/aritor.md "On the screen")
  // While the reply list is open it has the screen: nobody is offered a word, and anything else on offer is a small line with it
  const words=open=>{
    if(A.watching)return '<small>'+(A.label||'')+'</small>';
    if(leaving)return '';
    const key=id=>o.control?.(id)||'',press=t=>t&&key('press')+' '+t,deal=sells&&!open?sells+key('bag'):'',first=ride.label||(mounts.riding||toMount()?mounts.label:'')||(coach.riding>=0&&long?.label(null,null)||'')||crime?.label||press(fitting?.label||tide?.label||bard?.label||games?.label||school?.label||events?.label||wash?.label||(finds?.aimed?'open':'')||jobs?.label()||(atBench()&&!open?craft.label:'')||(aimedSeat?'sit':open?'':society?.offer))||(open||aloft()?'':long?.label(carriageAt(),plank())||'');   // sitting; and the way to the village
    const label=[first,ride.riding||mounts.riding?'':deal,open||aloft()?'':long?.nap()].filter(Boolean).join(' · ');
    const extra=(mounts.owns&&!mounts.riding?` <b>${key('mount')}</b> call mount`:'')+(crime?.can?` <b>${key('strike')}</b> strike`:'');
    const by=o.inputDevice?.(),keys=by==='touch'||by==='controller'&&o.archiving?.()?'':by==='controller'?`<b>${key('bag')}</b> bag <b>${key('pause')}</b> journal and map${extra}`:`<b>${key('bag')}</b> bag <b>${key('journal')}</b> journal <b>${key('journalMapKey')}</b> map${extra}`;
    const eyed=!open&&crime?.seen?' <small>'+crime.seen+'</small>':'';   // (creeping: does anybody see)
    const G=games?.hud,bout=G?'<span class="ari-bout">'+(G.hp!==undefined?'<i class="ari-life'+(G.hurt>0.4?' hit':'')+'"><u style="width:'+Math.round(G.hp*100)+'%"></u></i>':'')+(G.head||'<b>'+G.standing+'</b> standing'+(G.over||G.t<0?'':' · <b>'+Math.max(0,G.standing-G.left)+'</b> to go'))+(G.points!==undefined&&!G.verbs?' · <b>'+G.points+'</b> '+(G.points===1?'point':'points'):'')+(G.hp!==undefined&&G.t>0&&!G.over&&!games.riding?'<br><b>'+key('press')+'</b> '+(G.verbs?.[0]||'strike')+' · <b>'+key('alternate')+'</b> '+(G.verbs?.[1]||'block'):'')+(G.marked?'<br><em>The red light is on you</em>':'')+(G.goal?'<br><em class="ari-goal">'+G.goal+'</em>':'')+'</span>':'';
    const tip=school?.hud?.hint;if(tip&&!G)return '<span class="ari-bout">'+tip+(school.training?'<br><b>'+key('press')+'</b> strike · <b>'+key('alternate')+'</b> guard · <b>'+key('crouch')+'</b> crouch':'')+'</span>'+(label&&!open?'<span class="ari-prompt">'+label+'</span>':'');
    if(G)return bout+(label&&!open?'<span class="ari-prompt">'+label+'</span>':'');
    const H=!open&&crime?.hud;if(H)return '<span class="ari-bout"><i class="ari-life'+(H.hurt?' hit':'')+'"><u style="width:'+Math.round(H.hp*100)+'%"></u></i><br><b>'+key('strike')+'</b> strike</span>'+(label?'<span class="ari-prompt">'+label+eyed+'</span>':eyed);
    return (label?open?'<small>'+label+'</small>':'<span class="ari-prompt">'+label+eyed+'</span>':eyed)+(keys?'<span class="ari-keys">'+keys+'</span>':'');
  };
  // the time is everyone's (docs/multiplayer.md): the leader tells it every couple of seconds, whoever turns the dial tells where it leapt. An
  // older client only knows the dial's count.
  S.partyInput=(kind,data,id)=>{
    if(kind==='hour'&&validStep(data))setStep(data);
    else if(kind==='time'&&validTime(data?.t)){follow(data.t,data.step,data.jump===true||!city_.joined);city_.joined=true}   // (two who walk in together: the first word of the leader's time is gone to outright, as a late comer's is)
    else if(kind==='ev')events?.recv(data);else if(kind==='tide'){if(tide)tide.recv(data);else if(data?.op==='state')tideSaid=data}else if(kind==='bard'){if(bard)bard.recv(data);else if(data?.op==='state')bardSaid=data}else if(kind==='games'){if(games)games.recv(data,id);else if(data?.op==='state')gamesSaid=data}else if(kind==='tega'){if(school)school.recv(data,id);else if(data?.op==='duel')schoolSaid=data}else if(kind==='dragon')ride?.recv(data,id);else if(kind==='mount'){if(mounts)mounts.recv(data,id);else if(riders.size<24)riders.set(String(id),data)}else if(kind==='street')streetParty?.recv(id,data);else if(kind==='market')salted(data?.salt,data?.day);else if(kind==='jobs'){if(jobs)jobs.recv(data);else sharedJobs=data}else if(kind==='quest')jobs?.recvPlaces(id,data);else if(kind==='named'){if(made)made.recv(data);else namedSaid.push(data)}else if(kind==='self')known_(id,data);else if(kind==='work'){if(data?.act==='hammer'||data?.act==='mend')workers.set(String(id),{act:data.act,from:S.t,arm:null,get at(){return S.t-this.from}});else workers.delete(String(id))}else if(kind==='seat')seats?.remote(id,data)/* sitting */;else if(kind==='aboard'){ferry?.recv(id,data);coach?.recv(id,data)}};
  // somebody aboard a ferry is where the ferry is, not where they were when they last said
  S.peerPlace=id=>{const on=!gate&&mounts?.peer(id);if(on)return on;const p=!gate&&(ferry?.peer(id)||coach?.peer(id));return p?{x:p.x,y:p.y,z:p.z,step:p.moving,crouch:seats?.takenBy(p.x,p.z)?1:0}:null};
  S.peerCrouchAt=(x,z)=>seats?.takenBy(x,z)?1:0;   // sitting: others on a seat are shown bent down on it
  S.partyApply=q=>{salted(q?.market,q?.marketDay);for(const [id,v] of Object.entries(q?.selves||{}))known_(id,v);if(q?.jobs){if(jobs)jobs.recv(q.jobs);else sharedJobs=q.jobs}if(Array.isArray(q?.named)){if(made)q.named.forEach(made.recv);else namedSaid=q.named.slice(0,24)}if(q?.dragon){sharedDragon=q.dragon;ride?.shared(q.dragon)}if(q?.ev){sharedEv=q.ev;events?.shared(q.ev)}
    if(q?.tide){if(tide)tide.recv(q.tide);else tideSaid=q.tide}if(q?.bard){if(bard)bard.recv(q.bard);else bardSaid=q.bard}if(q?.games){if(games)games.recv(q.games);else gamesSaid=q.games}if(q?.tega){if(school)school.recv(q.tega);else schoolSaid=q.tega}
    // the first word of the party's time is taken as it is; a later one (old news, after a change of leader) can only move the clock on
    if(validTime(q?.t)){follow(q.t,q.step,!city_.joined);city_.joined=true}else if(validStep(q?.step))setStep(q.step,!S.world)};
  const known_=(id,q)=>{if(String(id)===String(o.roomMe?.()))return;selves.set(String(id),q);if(selves.size>24)selves.delete(selves.keys().next().value);bodies?.learn(id,q)};
  // where the player is, for the journal's map (read only)
  S.journalMap=()=>C&&!gate&&!A.watching?{id:C.P.country&&(walker.b.x<GATE.x-850||walker.b.z>WORLD.z0+WORLD.size+200)?'setil':'aritor',x:walker.b.x,z:walker.b.z,yaw:S.yaw,plan:C.P,mount:mounts?.where()||null}:null;   // (well out in the country: the island's own sheet)
  const finger=new THREE.Vector3();
  S.tap=(nx,ny,camera)=>{
    if(gate)return !leaving&&gate.tap(nx,ny,camera);
    if(!fitting||leaving||A.watching)return false;
    const cam=camera||main,e=cam.position;finger.set(nx,ny,0.5).unproject(cam).sub(e).normalize();return fitting.tap([e.x,e.y,e.z],[finger.x,finger.y,finger.z]);
  };
  // (a player still in the threshold is, to everyone else, standing by the door)
  S.snap=()=>gate?S.world&&{x:+S.world.P.place('door').x.toFixed(2),z:+(S.world.P.place('door').z-1.8).toFixed(2),y:+walk.ground(S.world.P.place('door').x,S.world.P.place('door').z-1.8).toFixed(2),a:SPAWN_YAW,p:0,h:S.step,ct:+city_.t.toFixed(5),sd:SEED}:({x:+walker.b.x.toFixed(2),z:+walker.b.z.toFixed(2),y:+walker.b.y.toFixed(2),a:+S.yaw.toFixed(3),p:+S.pitch.toFixed(3),h:S.step,ct:+city_.t.toFixed(5),st:seats?.seat?1:undefined,/* sitting */sd:SEED,dr:ride?.snap()||undefined,mt:mounts?.snap()||undefined,fb:ferry?.snap(),cb:coach?.snap()});
  // the view while riding: from behind and above, or from the saddle (rooms.js asks; undefined leaves the player's own choice of view alone)
  S.placeCamera=cam=>{if(gate)return false;if(!ride?.riding&&!mounts?.riding||A.watching)return undefined;if(!sight3)return false;cam.position.copy(sight3.position);cam.quaternion.copy(sight3.quaternion);cam.updateMatrixWorld();return true};
  S.cycleView=()=>ride?.toggleView()||mounts?.toggleView()||'';
  S.peerShown=(id,avatar)=>{if(gate)return false;ride?.seatPeer(id,avatar);return true};
  S.poseAvatar=(avatar,id)=>{
    // (a friend this near is not drawn: they stand where you do)
    if(id!==undefined&&avatar.visible&&bodies?.friend(id,avatar,q=>ride?.leanOf(id,q),S.t,mounts?.rides(id)))avatar.visible=false;
    ride?.poseAvatar(avatar,id)};
  S.apply=q=>{for(const k of ['x','z','y','a','p'])if(!Number.isFinite(q[k]))return;if(Math.abs(q.x)>24000||Math.abs(q.z)>24000)return;walker.watch(0.1,q.x,q.z,clamp(q.y,-3,700));S.yaw=q.a;S.pitch=clamp(q.p,-1.3,1.3);S.st=!!q.st;/* sitting */last.x=walker.b.x;last.z=walker.b.z;if(validTime(q.ct))follow(q.ct,q.h,true);else setStep(q.h,true);S.fb=ferry?.apply(q.fb)?q.fb:null;S.cb=coach?.apply(q.cb)?q.cb:null;ride?.apply(q.dr);mounts?.apply(q.mt)};
  S.test={get fitting(){return fitting},get seats(){return seats},/* sitting */event:id=>events?.direct(sky.hour,id),get sky(){return sky},get tide(){return tide},get bard(){return bard},get games(){return games},get school(){return school},time:t=>{if(city_.set(t))leapt()},save,get events(){return events},get society(){return society},get jobs(){return jobs},get trade(){return trade},get crime(){return crime},get made(){return made},get craft(){return craft},get workers(){return workers},get finds(){return finds},step:n=>setStep(n),put:(x,z,yaw,pitch)=>put(x,z,yaw,pitch),at:(id,dx=0,dz=0)=>{const p=C.P.place(id),[x,z]=toWorld(p,dx,dz);return {x,z}},get walk(){return walk},get air(){return air},get ride(){return ride},get mounts(){return mounts},get ferry(){return ferry},get coach(){return coach},get ring(){return ring},met};
  onClear(()=>{save();gone=true;rush=false;hush();fitting?.dispose();fitting=null;gate?.dispose();gate=null;freeBodies?.();freeBodies=null;events?.dispose();tide?.dispose();tideStage?.dispose();bard?.dispose();bardStage?.dispose();school?.dispose();games?.dispose();mirrors?.dispose();games=arenaThings=mirrors=null;jobs?.dispose();jobStage?.dispose();jobs=jobStage=null;finds?.dispose();finds=null;made?.dispose();made=null;trade?.dispose();bag=null;streetParty?.dispose();streetParty=null;crime?.dispose();crime=null;society?.dispose();bodies?.dispose();bodies=null;curios?.dispose();wash?.dispose();wash=null;ride?.dispose();if(mounts)mounts.dispose();else yards?.dispose();mounts=yards=null;ride=sight3=ferry=coach=null;curioStage?.dispose();events=society=trade=curios=curioStage=tide=tideStage=bard=bardStage=null;city.dispose();S.world=C=null;scene.background=prev.bg;if(entered){main.near=prev.near;main.far=prev.far;main.fov=prev.fov}});
  return S;
}
