// A strange door into a dusty street in a busy desert market. A warning says this is a side quest that could take a while.
// Everything from the old tabletop app lives here for now: the crawler registry (a character sheet), the job board (quests),
// two merchants who remember you (chat, haggle with a Charisma roll, and a secret), a loot box stall (Dirt, Copper, Silver, Gold),
// a pit for turn-based bouts, and Vernon's Library, where spell tomes teach spells to cast in the pit (mana and mastery, as in the app).
// By the caravan yard's fire, the Storyteller has the Dungeon AI make an episode from a prompt (src/market-episodes.js): new people in the yard,
// treasures, a villain for the pit, a quest, and a place the Room Builder builds, reached through the blue tent.
// The town: the long street from the door, the plaza with the well and the pit, an alley west to the library square, an alley east to the
// oasis garden, and the open gate south onto the caravan yard.
// Gossip (src/gossip.js, src/market-gossip.js): everyone here has a profile that grows as you meet them, a web of ties to the
// others, and news they pass along it; leads in that news tell you about the board's jobs and how to finish them.
// Reputation (src/reputation.js, src/market-reputation.js): stealing and hurting lower it, charity and jobs raise it; the Market
// Watch (src/market-watch.js) puts up posters and walks after a wanted crawler.
// The rules are src/bazaar-rules.js; the models are src/assets/market.js; this file places and drives them.
// Each visitor runs their own copy of the street (the crawler is theirs and saved with the game); friends invited in walk it too.
import {MARKET_LOOKS,episodeLooks} from './market-looks.js';
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {mulberry32,hashStr} from './lib/rng.js';
import {clamp} from './lib/math.js';
import * as mats from './lib/materials.js';
import {batch} from './lib/batch.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ASSETS} from './assets/index.js';
import {speak,stopSpeaker,droidSay} from './npc-voice.js';
import {createExchange,cleanWords,suggest,mergeChoices,greeting,EARSHOT_FT,WORDS_MAX} from './conversation.js';
import {personaFor} from './market-talk.js';
import {CRAWLER_KEY,cleanCrawler} from './crawler.js';
import {wareOf} from './aritor/bag/wares.js';
import {isMade} from './aritor/items/make.js';
import {readWords} from './aritor/items/words.js';
import {DEFAULT_LANGUAGE,DEAD,LANGUAGE_TOMES,DEAD_QUESTIONS,languageName,languageOf,cleanPicks,cyclePick,crawlerLanguages,
  knowsTome,learnTome,presetLine,splitLine,seen,heardAs as soundOf,isGesture,isReal,LANGUAGES} from './market-languages.js';
import {STATS,RACES,JOBS,raceOf,jobOf,mod,fmtMod,randomName,newCrawler,POINTS_MAX,pointsLeft,shiftPoint,baseFromPoints,stat,maxHp,armorClass,gainXp,LEVEL_XP,MAX_LEVEL,
  BOXES,boxPrice,waitLeft,takeLoot,startOver,settleQuests,BEAST_GEMS_A_VISIT,itemOf,rollLoot,stowItem,MERCHANTS,feelingOf,talk,QUESTS,questOf,questState,takeQuest,completeQuest,payQuest,
  allQuests,useQuests,questEvent,claimReward,stepsDone,rewardsClaimed,
  startBout,boutAction,d20,statMod,nudgeFeeling,PERSONAS,BACKSTORY_QUESTIONS,cycleStory,writeStory,TALK_TOPICS,npcAsk,cleanLine,npcHeard,npcFallback,personLanguages,talkLanguage,peekLanguage,talkMemory,warmTo,moodOf,
  SPELLS,spellOf,knowsSpell,maxMana,manaCost,masteryOf,castsToNext,learnSpell,STAT_NAMES,PIT_FIGHTS,gearOf,spellFor,wearItem,takeOff,cleanGear,abilitiesOf,weaponOf,armorWorn} from './bazaar-rules.js';
import {MEDITATING_TEXT,MILESTONES,upgradeKind,upgradeProgress,upgradeNext,meditate,offerTrees,pickTree,claimStep,describeUpgradeEffect,describeDrawback} from './market-forge.js';
import {discover,discoveryOf,SEEN,KNOWN,allMobs,allFights,useEpisode,diceText,lootingLevel,lootsToNextLevel,allItems,allSpells,allAbilities,abilityOf,itemBonus,itemLines,spellLines,describeEffect,usesText,slotName,EQUIP_SLOTS,useLibrary} from './market-library.js';
import {makeEpisode,planEpisode,revisePlan,cleanPlan,PLAN_STEPS,cleanEpisode,episodeLibrary,EPISODE_STEPS,MAX_PROMPT,FIGHT_ID,PLACE_ID,marketSummary,narrate} from './market-episodes.js';
import {placeSpec,SKIES,SIZES,CREATURES} from './market-places.js';
import {gossipWeb,cleanGossip,webSvg} from './gossip.js';
import {reputation,cleanReputation,reputationView,tierOf,TIERS,priceFactor,firstFeeling,willTrade,CRIME_NAMES} from './reputation.js';
import {marketRepBook,forgetCrawler} from './market-reputation.js';
import {buildPost,clearLine,guardMinds,wantedPosters,arm,GUARD_LOOK,POST,POST_DESK,SET_DOWN,ROUND as PATROL} from './market-watch.js';
import {posterFace} from './art/wanted-poster.js';
import {marketBook,addCast,dropCast,lampRumor,knownPerson} from './market-gossip.js';
import {createSky} from './market-skies.js';
import {createRoomBuild} from './room-builder/build.js';
import {bump as count,bumpIn as countIn,walked,TILES,tileValue,playStyleTags,PLAY_STYLE_RULES,sourceLine,d20Average} from './market-stats.js';
import {SKILLS,MARKET_USE,MAX_SKILL_RANK,SKILL_XP_PER_TRADE,SPEND_STEP,xpForRank,skillXp,skillRank,skillXpToSpend,xpToNextRank,earnSkillXp,spendSkillXp,haggleSkillBonus,
  PROFICIENCY_TYPES,weaponTypeOf,weaponXp,weaponRank} from './market-skills.js';

const EYE=1.6,HW=4.5,RAD=0.3;
// where the player may walk (x0,x1,z0,z1): the street, the plaza, the street to the gate, the alleys, the library square, the oasis garden,
// the gate's passage and the caravan yard. Every building stands outside these.
// Where two meet they overlap by more than a body's width, so a slow walker never stalls on the seam between them.
const WALK=[[-HW,HW,-22.8,0.95],[-11,11,-40,-22],[-HW,HW,-54,-39.2],
  [-25,-10.2,-33,-29],[-37.6,-24,-38,-24],[10.2,25,-33,-29],[24,40,-40,-20],
  [-4.2,4.2,-58,-53],[-16,16,-76,-57]];
// named parts of the town, said once a visit when you first walk in
const AREAS=[{name:'Vernon\'s Library',r:[-38,-24,-38,-24]},{name:'The oasis garden',r:[24,40,-40,-20]},{name:'The caravan yard',r:[-16,16,-76,-57.6]},
  {name:'The plaza',r:[-11,11,-40,-22]}];
const POOL={x:32,z:-30,r:4.2};                     // the oasis pool
const HEAR=8,LINE_MAX=300,NAME_MAX=40;   // how far market talk carries (meters), and the longest line and name shared with the room
const cut=(s,n=LINE_MAX)=>String(s??'').slice(0,n);
const LANG_IDS=new Set(LANGUAGES.map(l=>l.id));
// a shared line of market talk: [who ('n' the speaker, 'c' the crawler), station, language, text, act, meaning, crawler name]
export function validSay(d){
  return Array.isArray(d)&&d.length===7&&d.every(x=>typeof x==='string')&&(d[0]==='n'||d[0]==='c')&&/^[a-z]{2,12}$/.test(d[1])&&LANG_IDS.has(d[2])&&
    d[3].length<=LINE_MAX&&d[4].length<=LINE_MAX&&d[5].length<=LINE_MAX&&d[6].length<=NAME_MAX;
}
const LIB={x:-38,z:-31};                           // the library's front door, on the west side of its square
const CARAVAN_SAYS=['Three weeks across the dunes, and the first thing anyone asks is whether we brought dates. We did.',
  'Mind the camels. The grey one bites, and the brown one laughs when he does.',
  'The market was in a different valley last time we came. The road still found it. Roads always do.',
  'Water at the oasis, books at the library, trouble at the pit. That is the whole town, friend.'];
const PIT={x:6.5,z:-31,r:3.6,gap:0.42};          // the fighting ring; its gap faces the well (-x)
const WELL={x:0,z:-31,r:1.15};
const DOOR={x:0,z:1.2};
const STALL_MERCHANTS=['ossi','teb','ketch'];
const reputationLabel=s=>TIERS.find(t=>t.id===tierOf(s)).label;
const BOWL={x:-1.75,z:-29.6};                     // the alms bowl by the well
const AGAIN=10*60*1000;                           // the same person can be given to, haggled with or troubled once in this long
// what people say as you pass, by the crawler's tier
const REMARKS={hated:['Keep your hands where I can see them.','Not near my stall.'],
  disliked:['I have heard about you.','Watch your purses, that one is about.'],
  liked:['Good to see you, friend.','Ah, I hear you are all right.'],
  respected:['That is the one I was telling you about. Good folk.','Always a pleasure to see you.'],
  beloved:['There they are! The market is lucky to have you.','Sit a while, friend. Everyone speaks well of you.']};
const SAND=[0xd9b98a,0xcfa673,0xe3c79a,0xc49a6c,0xdcc0a0,0xb88a5a,0xe8d2ae];
const SAVE_KEY='bazaar';
// text only, never inside an attribute: & < > alone, so the HUD's markup reads back the same and is not rebuilt every frame
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
// nearest point inside the walkable rectangles (shrunk by the body radius)
function insideWalk(x,z){
  let best=null,bd=1e9;
  for(const [x0,x1,z0,z1] of WALK){
    const px=clamp(x,x0+RAD,x1-RAD),pz=clamp(z,z0+RAD,z1-RAD),d=(px-x)**2+(pz-z)**2;
    if(d<bd){bd=d;best=[px,pz]}
    if(d===0)break;
  }
  return best;
}
const pushCircle=(b,cx,cz,r)=>{const dx=b.x-cx,dz=b.z-cz,d=Math.hypot(dx,dz);if(d<r&&d>1e-6){b.x=cx+dx/d*r;b.z=cz+dz/d*r}};
const pushBox=(b,[x0,x1,z0,z1])=>{
  if(b.x<x0-RAD||b.x>x1+RAD||b.z<z0-RAD||b.z>z1+RAD)return;
  const opts=[[x0-RAD-b.x,0],[x1+RAD-b.x,0],[0,z0-RAD-b.z],[0,z1+RAD-b.z]];
  let m=opts[0];for(const q of opts)if(Math.abs(q[0]+q[1])<Math.abs(m[0]+m[1]))m=q;
  b.x+=m[0];b.z+=m[1];
};
const inPitGap=a=>Math.abs(Math.atan2(Math.sin(a-Math.PI),Math.cos(a-Math.PI)))<PIT.gap;

export function bazaarRoom({group,scene,cam,renderer=null,o,A,finish,onClear,seed=7}){
  const rnd=mulberry32((seed>>>0)||7);
  const dice=mulberry32(((Math.random()*4294967296)>>>0)^seed);   // the rolls themselves are never the same twice
  cam.fov=72;cam.near=0.06;cam.far=260;
  const prevBg=scene.background;
  const skyCol=new THREE.Color(0xf0d5a6),HAZE=0xeccfa0;
  scene.background=skyCol;scene.fog=new THREE.Fog(HAZE,40,175);
  const owned=[];   // textures and geometry made here, freed when the room closes
  const hemi=new THREE.HemisphereLight(0xdfeeff,0xa8804e,0.95);group.add(hemi);
  const SUN_OFF=new THREE.Vector3(-30,60,18);
  const sun=new THREE.DirectionalLight(0xfff0d0,2.5);sun.position.copy(SUN_OFF);group.add(sun,sun.target);
  // sun shadows only where the game already turned shadows on (quality Medium and up); the shadow box follows the player
  const shadows=!!renderer?.shadowMap?.enabled;
  if(shadows){
    sun.castShadow=true;const sc=sun.shadow.camera;sc.left=-34;sc.right=34;sc.top=34;sc.bottom=-34;sc.near=4;sc.far=150;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.05;
  }
  const sunDisc=new THREE.Mesh(new THREE.SphereGeometry(5,18,12),mats.glow({color:new THREE.Color(3,2.6,1.9),fog:false}));
  sunDisc.position.set(-60,120,36);group.add(sunDisc);
  // the sky: a dome from a hazy sand-gold at the horizon (the fog's color, so the dunes melt into it) to a deep clear blue overhead
  const skyTex=canvasTex(8,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#3f78b8');g.addColorStop(0.28,'#7fa9d4');g.addColorStop(0.44,'#cbd3c6');g.addColorStop(0.5,'#eccfa0');g.addColorStop(1,'#e3c08c');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });owned.push(skyTex);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(230,32,18),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,fog:false,depthWrite:false}));
  dome.renderOrder=-1;owned.push(dome.geometry,dome.material);group.add(dome);
  // a few thin clouds
  const cloudTex=canvasTex(256,128,(c,w,h)=>{const r=mulberry32(5);for(let i=0;i<40;i++){const x=w*0.15+r()*w*0.7,y=h*0.35+r()*h*0.3,rr=10+r()*26;
    const g=c.createRadialGradient(x,y,0,x,y,rr);g.addColorStop(0,'rgba(255,250,240,0.32)');g.addColorStop(1,'rgba(255,250,240,0)');c.fillStyle=g;c.fillRect(x-rr,y-rr,rr*2,rr*2)}});
  owned.push(cloudTex);
  const clouds=new THREE.Group();
  for(let i=0;i<7;i++){const a=rnd()*Math.PI*2,d=120+rnd()*60;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(70+rnd()*50,22+rnd()*10),new THREE.MeshBasicMaterial({map:cloudTex,transparent:true,depthWrite:false,fog:false}));
    m.position.set(Math.cos(a)*d,70+rnd()*30,Math.sin(a)*d);m.lookAt(0,m.position.y*0.2,0);owned.push(m.geometry,m.material);clouds.add(m)}
  group.add(clouds);

  /* ---------- ground ---------- */
  const sandTex=canvasTex(512,512,(c,w,h)=>{
    c.fillStyle='#d8b98a';c.fillRect(0,0,w,h);
    const r=mulberry32(11);
    for(let i=0;i<9000;i++){const v=r();c.fillStyle=v<0.5?'rgba(160,120,70,0.16)':'rgba(255,240,210,0.18)';c.fillRect(r()*w,r()*h,1+r()*2,1+r()*2)}
    c.strokeStyle='rgba(140,100,60,0.12)';c.lineWidth=3;
    for(let i=0;i<40;i++){c.beginPath();const y=r()*h;c.moveTo(0,y);c.bezierCurveTo(w*0.3,y+r()*20-10,w*0.6,y+r()*20-10,w,y);c.stroke()}
  });owned.push(sandTex);
  sandTex.wrapS=sandTex.wrapT=THREE.RepeatWrapping;sandTex.repeat.set(36,36);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(320,320),new THREE.MeshStandardMaterial({map:sandTex,roughness:1,color:0xffffff}));
  ground.rotation.x=-Math.PI/2;ground.position.z=-20;ground.receiveShadow=true;owned.push(ground.geometry,ground.material);group.add(ground);
  // texture coordinates from world position (1 unit = 1/size of the texture), so merged boxes of any size share one even texture
  function worldUv(mesh,size){
    const g=mesh.geometry,P=g.attributes.position,N=g.attributes.normal,uv=g.attributes.uv;
    for(let i=0;i<P.count;i++){
      const x=P.getX(i),y=P.getY(i),z=P.getZ(i),ax=Math.abs(N.getX(i)),ay=Math.abs(N.getY(i)),az=Math.abs(N.getZ(i));
      if(ay>=ax&&ay>=az)uv.setXY(i,x/size,z/size);else if(ax>=az)uv.setXY(i,z/size,y/size);else uv.setXY(i,x/size,y/size);
    }
    uv.needsUpdate=true;return mesh;
  }
  // limewashed mud plaster: soft blotches, a few cracks and the odd patch of brick showing through
  const plasterTex=canvasTex(512,512,(c,w,h)=>{
    c.fillStyle='#f2ece2';c.fillRect(0,0,w,h);
    const r=mulberry32(23);
    for(let i=0;i<260;i++){const x=r()*w,y=r()*h,rr=8+r()*40,g=c.createRadialGradient(x,y,0,x,y,rr);
      const t=r()<0.5?'150,120,90':'255,250,240';g.addColorStop(0,'rgba('+t+','+(0.05+r()*0.08)+')');g.addColorStop(1,'rgba('+t+',0)');c.fillStyle=g;c.fillRect(x-rr,y-rr,rr*2,rr*2)}
    for(let i=0;i<5000;i++){c.fillStyle=r()<0.5?'rgba(110,80,50,0.07)':'rgba(255,255,255,0.08)';c.fillRect(r()*w,r()*h,1+r()*2,1)}
    for(let k=0;k<5;k++){const x0=r()*w,y0=r()*h;c.fillStyle='rgba(150,90,60,0.22)';
      for(let j=0;j<4;j++)for(let i=0;i<3;i++)c.fillRect(x0+i*26+(j%2)*13,y0+j*12,24,10)}
    c.strokeStyle='rgba(90,60,40,0.22)';c.lineWidth=1.2;
    for(let i=0;i<14;i++){let x=r()*w,y=r()*h;c.beginPath();c.moveTo(x,y);for(let j=0;j<6;j++){x+=r()*16-8;y+=6+r()*10;c.lineTo(x,y)}c.stroke()}
  });owned.push(plasterTex);
  plasterTex.wrapS=plasterTex.wrapT=THREE.RepeatWrapping;
  // worn paving stones for the streets, the plaza, the alleys and the library square
  const paveTex=canvasTex(512,512,(c,w,h)=>{
    c.fillStyle='#8f7a60';c.fillRect(0,0,w,h);
    const r=mulberry32(31),N=8,s=w/N;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const off=(j%2)*s/2,x=i*s+off+r()*4,y=j*s+r()*4,ww=s-6-r()*5,hh=s-6-r()*5,v=170+r()*45|0;
      c.fillStyle='rgb('+v+','+(v-18|0)+','+(v-42|0)+')';c.beginPath();c.roundRect?.(x,y,ww,hh,8);if(!c.roundRect)c.rect(x,y,ww,hh);c.fill();
      if(x+ww>w){c.beginPath();c.roundRect?.(x-w,y,ww,hh,8);if(!c.roundRect)c.rect(x-w,y,ww,hh);c.fill()}
      for(let k=0;k<30;k++){c.fillStyle='rgba(80,60,40,'+(r()*0.12)+')';c.fillRect(x+r()*ww,y+r()*hh,2,2)}
    }
    c.fillStyle='rgba(210,180,130,0.28)';for(let i=0;i<500;i++)c.fillRect(r()*w,r()*h,2+r()*5,1+r()*2);   // drifted sand
  });owned.push(paveTex);
  paveTex.wrapS=paveTex.wrapT=THREE.RepeatWrapping;
  const pave=batch(mats.painted({roughness:0.95}));
  for(const [x0,x1,z0,z1,c] of[[-HW-0.3,HW+0.3,-55,1.3,0xffffff],[-11,11,-40,-22,0xf4ece0],[-24.3,-10.9,-33.2,-28.8,0xf8f0e4],[-38,-24,-38,-24,0xe8e2da],
    [10.9,24.3,-33.2,-28.8,0xf8f0e4],[-4.5,4.5,-57.6,-53.4,0xffffff],[24,27,-31.4,-28.6,0xeee4d4]])
    pave.box(c,(x0+x1)/2,0.01,(z0+z1)/2,x1-x0,0.02,z1-z0);
  const paveMesh=worldUv(pave.mesh(new THREE.MeshStandardMaterial({vertexColors:true,map:paveTex,roughness:0.95})),3.2);
  paveMesh.receiveShadow=true;owned.push(paveMesh.geometry,paveMesh.material);group.add(paveMesh);
  // the pit keeps its sand floor
  const pitSand=new THREE.Mesh(new THREE.CircleGeometry(PIT.r+0.25,40),new THREE.MeshStandardMaterial({map:sandTex,roughness:1,polygonOffset:true,polygonOffsetFactor:-2}));
  pitSand.rotation.x=-Math.PI/2;pitSand.position.set(PIT.x,0.024,PIT.z);pitSand.receiveShadow=true;owned.push(pitSand.geometry,pitSand.material);group.add(pitSand);

  /* ---------- the buildings: one merged mesh of mud-brick blocks ---------- */
  const town=batch(mats.painted({roughness:0.95}));
  const cloth=batch(mats.painted({roughness:0.9,side:THREE.DoubleSide}));
  const CLOTH=[0xb5442e,0x2a6fa8,0xe2b23c,0x7b3f8c,0x5f7d4e,0xf0e2c4];
  const SHUTTER=[0x2f5d7a,0x3f6b4a,0x6a4a2a,0x2a7a7a,0x8a3a2a];
  const shade=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();
  const tilt=(ax,a)=>new THREE.Quaternion().setFromAxisAngle(ax==='x'?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1),a);
  // a block from x0..x1, z0..z1, height h; face is the side that looks onto the street: 'px','nx','pz','nz'
  function block(x0,x1,z0,z1,h,face){
    const col=SAND[Math.floor(rnd()*SAND.length)],cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0;
    town.box(col,cx,h/2,cz,w,h,d);
    town.box(shade(col,0.86),cx,h+0.18,cz,w+0.12,0.36,d+0.12);                    // parapet
    town.box(shade(col,0.8),cx,0.2,cz,w+0.1,0.4,d+0.1);                          // a darker footing where the sand splashes
    if(rnd()<0.22&&w>3&&d>3)town.ellipsoid(shade(col,1.04),cx,h,cz,Math.min(w,d)*0.32,Math.min(w,d)*0.3,Math.min(w,d)*0.32);
    else if(rnd()<0.45){                                                                 // clutter on the flat roof
      const rx=cx+(rnd()-0.5)*w*0.5,rz=cz+(rnd()-0.5)*d*0.5;
      if(rnd()<0.5){town.ellipsoid(0xa0603a,rx,h+0.45,rz,0.32,0.45,0.32);town.ellipsoid(0x8a4e2e,rx+0.6,h+0.35,rz,0.26,0.35,0.26)}
      else{town.box(0x7a5a38,rx,h+0.3,rz,0.7,0.6,0.7);cloth.pipe(0x4a3a2a,[cx-w*0.4,h+1.3,cz],[cx+w*0.4,h+1.3,cz],0.012);
        for(let i=0;i<3;i++)cloth.box(CLOTH[Math.floor(rnd()*CLOTH.length)],cx-w*0.3+i*w*0.3,h+0.95,cz,0.5,0.7,0.02)}
    }
    const along=face==='px'||face==='nx'?d:w,nf=face==='px'?[x1,0]:face==='nx'?[x0,0]:face==='pz'?[0,z1]:[0,z0];
    const out=face==='px'||face==='pz'?1:-1;
    const at=(u,y,depth,sw,sh,c,into=town)=>{   // a box on the street face at offset u along it
      if(face==='px'||face==='nx')into.box(c,nf[0]+out*depth/2,y,cz+u,depth,sh,sw);
      else into.box(c,cx+u,y,nf[1]+out*depth/2,sw,sh,depth);
    };
    const awning=(u,y,sw,c)=>{   // a slanted cloth awning over a doorway
      const a=0.38,len=1.1;
      if(face==='px'||face==='nx')cloth.box(c,nf[0]+out*len*0.5*Math.cos(a),y-len*0.5*Math.sin(a),cz+u,len,0.03,sw,tilt('z',-out*a));
      else cloth.box(c,cx+u,y-len*0.5*Math.sin(a),nf[1]+out*len*0.5*Math.cos(a),sw,0.03,len,tilt('x',out*a));
    };
    const nWin=Math.max(1,Math.floor(along/2.4)),shut=SHUTTER[Math.floor(rnd()*SHUTTER.length)];
    for(let i=0;i<nWin;i++){const u=-along/2+(i+0.5)*along/nWin;
      if(h>4.4){
        at(u,h-1.6,0.06,0.62,0.9,0x2a1e16);at(u,h-2.1,0.14,0.8,0.08,shade(col,0.75));at(u,h-1.1,0.1,0.78,0.1,shade(col,0.82));
        if(rnd()<0.6){at(u-0.48,h-1.6,0.08,0.3,0.9,shut);at(u+0.48,h-1.6,0.08,0.3,0.9,shut)}             // shutters
        else if(rnd()<0.3){at(u,h-2.25,0.6,1.1,0.1,0x5b3f26);for(const k of[-0.5,0,0.5])at(u+k,h-1.95,0.58,0.05,0.5,0x5b3f26)}   // a little balcony
      }
      if(rnd()<0.5){
        const blue=rnd()<0.5;at(u,1.15,0.06,0.9,2.1,blue?0x3a5a78:0x2e2218);at(u,2.28,0.1,1.1,0.14,shade(col,0.7));   // doorway and lintel
        if(rnd()<0.45)awning(u,2.75,1.6,CLOTH[Math.floor(rnd()*CLOTH.length)]);
        else if(rnd()<0.35){at(u+0.75,0.3,0.5,0.4,0.6,0xa0603a);at(u+0.75,0.78,0.5,0.3,0.36,0x4f7a3a)}               // a potted plant
      }
    }
    for(let i=0;i<Math.floor(along/0.9);i++)if(rnd()<0.7)at(-along/2+0.45+i*0.9,h-0.55,0.5,0.1,0.1,0x5b3f26);   // roof beams poking out
  }
  // the street's two sides
  const row=(x0,x1,z0,z1,face)=>{let z=z1;while(z>z0+0.5){const len=Math.min(z-z0,3.5+rnd()*3.5),h=4+rnd()*4.5;block(x0,x1,z-len,z,h,face);z-=len}};
  // the same along x, for the sides of the alleys and squares
  const rowX=(x0,x1,z0,z1,face)=>{let x=x0;while(x<x1-0.5){const len=Math.min(x1-x,3.5+rnd()*3.5),h=4+rnd()*4.5;block(x,x+len,z0,z1,h,face);x+=len}};
  row(-HW-6,-HW,-22,1.3,'px');row(HW,HW+6,-22,1.3,'nx');
  row(-HW-6,-HW,-54,-40,'px');row(HW,HW+6,-54,-40,'nx');
  // the plaza's sides, opened in the middle for the alleys west and east, and its corners
  row(-17,-11,-29,-22,'px');row(-17,-11,-40,-33,'px');row(11,17,-29,-22,'nx');row(11,17,-40,-33,'nx');
  block(-11,-HW,-22,-17,5.5,'nz');block(HW,11,-22,-17,6.5,'nz');
  block(-11,-HW,-45,-40,6,'pz');block(HW,11,-45,-40,5,'pz');
  block(-17,-11,-22,-15,7,'pz');block(11,17,-22,-15,6,'pz');block(-17,-11,-46,-40,6.5,'nz');block(11,17,-46,-40,5.5,'nz');
  // the alleys' sides
  rowX(-24,-17,-29,-21,'nz');rowX(-24,-17,-41,-33,'pz');rowX(17,24,-29,-19.5,'nz');rowX(17,24,-41,-33,'pz');
  // the library square's north and south sides (the library itself is its west side)
  rowX(-38.5,-24,-24,-17,'nz');rowX(-38.5,-24,-45,-38,'pz');
  // the oasis garden's houses on three sides
  rowX(24,40.5,-20,-13,'nz');rowX(24,40.5,-47,-40,'pz');row(40,46,-40,-20,'nx');
  // the entrance wall behind the door, and the city gate at the far end
  town.box(SAND[2],0,3.2,1.8,HW*2+0.2,6.4,1.0);
  town.box(0x5b3f26,0,2.45,1.27,1.6,0.16,0.12);                               // lintel over the door
  for(const s of[-1,1]){town.box(SAND[3],s*(HW+1.2),5,-55,2.6,10,2.6);town.box(shade(SAND[3],0.85),s*(HW+1.2),10.2,-55,3,0.4,3);
    for(const k of[-1,1])town.box(shade(SAND[3],0.85),s*(HW+1.2)+k*1.05,10.75,-55,0.5,0.7,3);                       // crenels
    town.box(SAND[3],s*13.5,3.6,-55,13,7.2,1.6);town.box(shade(SAND[3],0.85),s*13.5,7.35,-55,13.2,0.3,1.8);         // the town wall
    for(let i=0;i<6;i++)town.box(shade(SAND[3],0.85),s*(8+i*2.2),7.8,-55,0.9,0.6,1.8);
    // the gate's wooden leaves, swung open against the towers
    town.box(0x5b3f26,s*(HW-0.2),3.1,-56.6,0.16,6.2,2.4);for(let k=0;k<4;k++)town.box(0x3a2a1c,s*(HW-0.32),1+k*1.4,-56.6,0.06,0.12,2.4);
  }
  town.box(SAND[3],0,8.6,-55,HW*2,2.2,1.8);
  town.box(0x2a1e16,0,7.4,-54.08,HW*1.4,0.25,0.05);
  // the caravan yard's low wall
  for(const s of[-1,1]){town.box(SAND[4],s*16.6,1.1,-66.4,0.9,2.2,22.6);for(let z=-57;z>-77;z-=3.2)town.box(shade(SAND[4],0.86),s*16.6,2.35,z,1.0,0.3,1.0)}
  town.box(SAND[4],0,1.1,-77.2,34.1,2.2,0.9);

  /* ---------- Vernon's Library, the west side of its square ---------- */
  {
    const L=0xe6d2ae,T=0xc6a878,x1=LIB.x-0.6;
    town.box(L,-44.3,6,-31,11.4,12,20);town.box(shade(L,0.86),-44.3,12.25,-31,11.8,0.5,20.4);   // its front wall is at x1
    town.ellipsoid(0x5f9aa0,-44.3,12.3,-31,4.2,4.6,4.2);town.box(0xc89a3a,-44.3,17.1,-31,0.2,1.2,0.2);town.ellipsoid(0xc89a3a,-44.3,17.8,-31,0.25,0.25,0.25);   // a teal dome, a gold finial
    // steps, a porch of columns and a deep doorway
    for(let i=0;i<3;i++)town.box(shade(T,1-i*0.05),x1+0.1+(2-i)*0.45,0.12+i*0.24,-31,0.9+i*0.01,0.24,7-i*0.4);
    town.box(T,x1+1.5,0.04,-31,3,0.08,7.4);
    for(const z of[-34,-32.3,-29.7,-28]){town.pipe(0xf0e4cc,[x1+2.4,0,z],[x1+2.4,5.2,z],0.26);town.box(T,x1+2.4,0.15,z,0.8,0.3,0.8);town.box(T,x1+2.4,5.3,z,0.75,0.25,0.75)}
    town.box(shade(L,0.9),x1+1.3,5.65,-31,3,0.5,7.6);town.box(T,x1+1.3,6.0,-31,3.2,0.2,7.8);
    town.box(0x1c140e,x1+0.02,2.1,-31,0.1,4.2,2.6);town.ellipsoid(0x1c140e,x1+0.02,4.2,-31,0.08,0.9,1.3);
    for(const z of[-35.6,-26.4]){town.box(0x2a1e16,x1+0.03,7.6,z,0.08,2.2,1.1);town.ellipsoid(0x2a1e16,x1+0.03,8.7,z,0.07,0.55,0.55)}
    for(let i=0;i<4;i++)town.box(0x5b3f26,x1+0.05,10.6,-34.5+i*2.3,0.12,0.12,1.2);
    // Vernon's desk under the porch, stacked with books
    town.box(0x6a4a2a,-34.8,0.5,-31,0.8,1.0,2.2);town.box(0x4a3220,-34.8,1.03,-31,0.95,0.06,2.35);
    const BOOK=[0x7a2a1c,0x2a4a6a,0x3f6b4a,0x6a4a8a,0xa07a2a,0x2a2a2a];
    for(let i=0;i<9;i++){const n=1+Math.floor(rnd()*4),z=-31.9+i*0.22;for(let k=0;k<n;k++)town.box(BOOK[Math.floor(rnd()*BOOK.length)],-34.9+(rnd()-0.5)*0.15,1.1+k*0.07,z,0.32,0.06,0.18,rnd()*0.4-0.2)}
    // tall shelves either side of the door, seen through the porch
    for(const z of[-33.6,-28.4])for(let k=0;k<4;k++){town.box(0x5b3f26,x1+0.35,0.6+k*1.05,z,0.5,0.06,1.4);for(let i=0;i<7;i++)town.box(BOOK[(i+k)%BOOK.length],x1+0.38,0.85+k*1.05,z-0.6+i*0.19,0.34,0.42,0.14)}
    // a statue of a scribe with a quill in the middle of the square
    town.box(0xcfc2a8,-30,0.5,-31,1.6,1.0,1.6);town.box(0xbcae92,-30,1.05,-31,1.8,0.1,1.8);
    town.pipe(0xe0d4bc,[-30,1.1,-31],[-30,2.6,-31],0.38);town.ellipsoid(0xe0d4bc,-30,2.85,-31,0.3,0.34,0.3);
    town.box(0xe0d4bc,-29.6,2.3,-30.9,0.12,0.9,0.5);town.pipe(0xe0d4bc,[-29.7,2.1,-31.3],[-29.4,3.1,-31.6],0.04);
    // benches and potted palms round the square
    for(const [x,z,a] of[[-33.5,-26,0],[-26.5,-26,0],[-33.5,-36,0],[-26.5,-36,0]]){town.box(0x8a6540,x,0.45,z,2.2,0.12,0.6,a);for(const k of[-0.9,0.9])town.box(0x6a4a2a,x+k,0.22,z,0.14,0.44,0.5)}
  }
  sign('VERNON\'S LIBRARY',6,0.9,LIB.x-0.55,6.55,-31,Math.PI/2,{bg:'#2a3a5a',fg:'#f3d27a'});

  /* ---------- the oasis garden ---------- */
  const garden=batch(mats.painted({roughness:0.9}));
  for(let i=0;i<32;i++){const a=i/32*Math.PI*2;garden.box(i%2?0xcbb894:0xbcab88,POOL.x+Math.cos(a)*(POOL.r+0.25),0.22,POOL.z+Math.sin(a)*(POOL.r+0.25),0.6,0.44,0.95,-a)}
  // grass and reeds by the water
  for(let i=0;i<26;i++){const a=rnd()*Math.PI*2,d=POOL.r+1.0+rnd()*2.2;garden.ellipsoid(rnd()<0.5?0x6f8f3a:0x5a7f34,POOL.x+Math.cos(a)*d,0.02,POOL.z+Math.sin(a)*d,0.8+rnd()*0.9,0.06,0.6+rnd()*0.7,rnd()*3)}
  for(let i=0;i<18;i++){const a=rnd()*Math.PI*2,d=POOL.r+0.65,x=POOL.x+Math.cos(a)*d,z=POOL.z+Math.sin(a)*d;for(let k=0;k<4;k++)garden.pipe(0x7a8a3a,[x+(rnd()-0.5)*0.3,0,z+(rnd()-0.5)*0.3],[x+(rnd()-0.5)*0.5,0.7+rnd()*0.6,z+(rnd()-0.5)*0.5],0.015)}
  // benches facing the water
  for(const [x,z,a] of[[POOL.x,POOL.z-6.2,0],[POOL.x+6.4,POOL.z,Math.PI/2],[POOL.x,POOL.z+6.2,0]]){garden.box(0x8a6540,x,0.45,z,2.2,0.12,0.6,a);garden.box(0x6a4a2a,x,0.22,z,0.4,0.44,0.4,a)}
  // a jar shelf by the alley mouth, where the jars for the water are kept
  garden.box(0x6a4a2a,25,0.7,-27.6,1.8,0.08,0.5);for(let i=0;i<4;i++)garden.ellipsoid(0xa0603a,24.4+i*0.4,0.92,-27.6,0.15,0.22,0.15);
  group.add(garden.mesh());
  const waterTex=canvasTex(256,256,(c,w,h)=>{c.fillStyle='#ffffff';c.fillRect(0,0,w,h);const r=mulberry32(41);
    c.strokeStyle='rgba(120,170,190,0.55)';c.lineWidth=2;for(let i=0;i<60;i++){const x=r()*w,y=r()*h,rr=6+r()*20;c.beginPath();c.ellipse(x,y,rr,rr*0.4,0,0,Math.PI*2);c.stroke()}});
  waterTex.wrapS=waterTex.wrapT=THREE.RepeatWrapping;waterTex.repeat.set(2,2);owned.push(waterTex);
  const water=new THREE.Mesh(new THREE.CircleGeometry(POOL.r,40),new THREE.MeshStandardMaterial({color:0x3f8f9a,map:waterTex,roughness:0.08,metalness:0.35,transparent:true,opacity:0.9}));
  water.rotation.x=-Math.PI/2;water.position.set(POOL.x,0.26,POOL.z);water.receiveShadow=true;owned.push(water.geometry,water.material);group.add(water);
  const poolBed=new THREE.Mesh(new THREE.CircleGeometry(POOL.r,40),new THREE.MeshStandardMaterial({color:0x2a5a5a,roughness:1}));
  poolBed.rotation.x=-Math.PI/2;poolBed.position.set(POOL.x,0.03,POOL.z);owned.push(poolBed.geometry,poolBed.material);group.add(poolBed);

  /* ---------- palms ---------- */
  const palms=batch(mats.painted({roughness:0.9,side:THREE.DoubleSide}));
  const trees=[];   // trunks you bump into
  function palm(x,z,h=5+rnd()*2.5,pot=false){
    const lean=(rnd()-0.5)*0.5,dir=rnd()*Math.PI*2,top=[x+Math.cos(dir)*lean*h*0.25,h,z+Math.sin(dir)*lean*h*0.25];
    if(pot){palms.ellipsoid(0xa0603a,x,0.45,z,0.55,0.55,0.55);palms.box(0x8a4e2e,x,0.85,z,0.9,0.1,0.9)}
    const N=7;let prev=[x,pot?0.8:0,z];
    for(let i=1;i<=N;i++){const t=i/N,b=Math.sin(t*Math.PI*0.5);const p=[x+(top[0]-x)*b,(pot?0.8:0)+(h-(pot?0.8:0))*t,z+(top[2]-z)*b];
      palms.pipe(i%2?0x7a5a3a:0x6a4e32,prev,p,0.17-t*0.06);palms.ellipsoid(0x5f4630,p[0],p[1],p[2],0.18-t*0.05,0.08,0.18-t*0.05);prev=p}
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2+rnd()*0.3,droop=0.35+rnd()*0.4,len=1.9+rnd()*0.7;
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-a,-droop,'YXZ'));
      const v=new THREE.Vector3(len*0.5,0,0).applyQuaternion(q);
      palms.ellipsoid(i%2?0x4f7a34:0x3f6a2c,top[0]+v.x,top[1]+v.y+0.1,top[2]+v.z,len*0.5,0.04,0.36,q)}
    palms.ellipsoid(0x6a4a2a,top[0],top[1]-0.15,top[2],0.3,0.25,0.3);
    trees.push([x,z,pot?0.7:0.4]);
  }
  for(const a of[0.5,1.6,2.6,3.7,4.6,5.6])palm(POOL.x+Math.cos(a)*(POOL.r+2.8),POOL.z+Math.sin(a)*(POOL.r+2.8));
  palm(26,-22.5);palm(38.5,-37.5);palm(38.5,-22.5,6.5);palm(25.5,-37.6,5.5);
  for(const [x,z] of[[-36.8,-25.4],[-25.2,-25.2],[-25.2,-36.8],[-36.8,-36.8]])palm(x,z,3.4,true);
  palm(-10,-26.5,4.2,true);palm(10,-35.5,4.2,true);
  for(const [x,z] of[[-14,-60],[14,-74],[13.5,-58.5],[-14.6,-70.5]])palm(x,z,5+rnd()*2);
  group.add(palms.mesh());

  /* ---------- the caravan yard ---------- */
  const yard=batch(mats.painted({roughness:0.9}));
  const yardSolid=[];   // circles you bump into: tents, camels, the fire
  for(const [x,z,r,c] of[[-10,-65.5,2.6,0xb5442e],[-10.6,-72.6,2.3,0xe2b23c],[11,-69.5,2.7,0x2a6fa8]]){
    yard.cone(c,x,1.7,z,r,3.4,r);yard.cone(shade(c,0.75),x,3.55,z,r*0.18,0.5,r*0.18);yard.pipe(0x5b3f26,[x,3.3,z],[x,4.3,z],0.05);
    yard.cone(0xf0e2c4,x,0.55,z,r*1.0,1.1,r*1.0);                                        // a pale skirt round the bottom
    const a=Math.atan2(-67-z,-x),dx=Math.cos(a),dz=Math.sin(a);yard.box(0x1c140e,x+dx*r*0.72,0.7,z+dz*r*0.72,0.9,1.4,0.9,-a);   // the flap, toward the fire
    yardSolid.push([x,z,r+0.15]);
  }
  // the camels kneel where the old ones stood (src/assets/market.js builds them; the animals block further down moves them)
  for(const [x,z] of[[6.5,-64],[9.8,-64.6],[-4.2,-73.6]])yardSolid.push([x,z,1.3]);
  // the campfire in the middle
  const FIRE={x:0,z:-67};
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;yard.ellipsoid(0x8a8070,FIRE.x+Math.cos(a)*0.85,0.12,FIRE.z+Math.sin(a)*0.85,0.22,0.16,0.2)}
  for(let i=0;i<4;i++){const a=i*0.8;yard.pipe(0x4a3220,[FIRE.x+Math.cos(a)*0.55,0.12,FIRE.z+Math.sin(a)*0.55],[FIRE.x-Math.cos(a)*0.55,0.2,FIRE.z-Math.sin(a)*0.55],0.07)}
  for(const [x,z] of[[-2.2,-67.4],[2.1,-66.4],[0.2,-69.3]])yard.box(0x8a6540,x,0.25,z,1.4,0.5,0.4,Math.atan2(x-FIRE.x,z-FIRE.z));   // log seats
  yardSolid.push([FIRE.x,FIRE.z,1.1]);
  // sacks and a hitching rail
  for(let i=0;i<6;i++)yard.ellipsoid(0xc8b48a,-13.4+(i%3)*0.6,0.35,-58.6-Math.floor(i/3)*0.6,0.32,0.38,0.3,rnd());
  yard.pipe(0x5b3f26,[5,1.0,-62.3],[12,1.0,-62.3],0.05);for(const x of[5,8.5,12])yard.pipe(0x5b3f26,[x,0,-62.3],[x,1.1,-62.3],0.07);
  group.add(yard.mesh());
  const flames=batch(mats.glow({vertexColors:true}));
  flames.cone(0xff8a2a,FIRE.x,0.55,FIRE.z,0.38,0.9,0.38);flames.cone(0xffc860,FIRE.x+0.1,0.5,FIRE.z-0.08,0.22,0.65,0.22,0.6);
  const flameMesh=flames.mesh();group.add(flameMesh);
  const fireLight=new THREE.PointLight(0xff9a4a,6,9,1.6);fireLight.position.set(FIRE.x,1.1,FIRE.z);group.add(fireLight);

  /* ---------- the animals: camels in the yard, donkeys at the rail, sheep in the oasis garden ---------- */
  // their own random numbers, so adding them leaves the rest of the town where it was
  const zr=mulberry32(((seed>>>0)^0x5eed)||9);
  const beasts=[];   // {m,x,z,face,rest,graze,look,want:{rest,graze},tm,still}
  function beast(id,o,x,z,face,want={}){
    const m=ASSETS[id].build(o);m.position.set(x,0,z);m.rotation.y=face;group.add(m);
    const a={id,m,x,z,face,speed:0,rest:want.rest||0,graze:want.graze||0,look:0,want:{rest:want.rest||0,graze:want.graze||0},tm:4+zr()*10,ph:zr()*20,still:true};
    beasts.push(a);return a;
  }
  // three camels: one on its feet chewing, two lying down; now and then one gets up or kneels again
  beast('camel',{seed:3,packs:true},6.5,-64,1.2);
  beast('camel',{seed:7,blanket:0x2a6fa8},9.8,-64.6,1.6,{rest:1});
  beast('camel',MARKET_LOOKS.barley,-4.2,-73.6,-0.4,{rest:1});
  // two donkeys tied at the hitching rail, heads over it, with hay to nibble on the far side
  const hay=batch(mats.painted({roughness:1}));
  for(const x of[6.3,10.8]){hay.ellipsoid(0xd8c070,x,0.1,-63.0,0.45,0.18,0.35);hay.ellipsoid(0xc8b060,x+0.15,0.16,-62.95,0.25,0.12,0.2)}
  group.add(hay.mesh());
  beast('donkey',{seed:2,packs:true},6.3,-61.25,Math.PI,{graze:1});
  beast('donkey',{seed:5},10.8,-61.25,Math.PI);
  yardSolid.push([6.3,-61.0,0.6],[10.8,-61.0,0.6]);
  // a small flock that wanders round the oasis grass and keeps out of your way
  const herd=[];
  for(let i=0;i<6;i++){
    const a=zr()*Math.PI*2,d=POOL.r+1.4+zr()*1.6;
    const h=beast('sheep',{seed:i*7+3},POOL.x+Math.cos(a)*d,POOL.z+Math.sin(a)*d,zr()*Math.PI*2,{graze:1});
    h.still=false;h.mode='graze';h.tx=h.x;h.tz=h.z;herd.push(h);
  }
  function herdTarget(h,awayX,awayZ){
    // somewhere on the grass ring round the pool; away from a point when one is given
    for(let k=0;k<8;k++){
      let a=zr()*Math.PI*2;if(awayX!==undefined)a=Math.atan2(h.z-awayZ,h.x-awayX)+(zr()-0.5)*1.4;
      const ca=Math.atan2(h.z-POOL.z,h.x-POOL.x),d=POOL.r+1.2+zr()*2.2;
      const x=awayX!==undefined?h.x+Math.cos(a)*2.5:POOL.x+Math.cos(ca+(zr()-0.5)*1.6)*d,z=awayX!==undefined?h.z+Math.sin(a)*2.5:POOL.z+Math.sin(ca+(zr()-0.5)*1.6)*d;
      const q={x,z};bump(q,0.4);const w=insideWalk(q.x,q.z);
      if(Math.hypot(w[0]-POOL.x,w[1]-POOL.z)>POOL.r+0.9){h.tx=w[0];h.tz=w[1];return}
    }
    h.tx=h.x;h.tz=h.z;
  }
  function stepBeasts(dt,px,pz){
    for(const a of beasts){
      a.tm-=dt;
      // out of sight behind the walls past 40 m: not drawn, and only the sheep keep wandering
      a.m.visible=Math.hypot(a.x-px,a.z-pz)<40;
      if(!a.m.visible&&a.still)continue;
      if(a.still){
        // camels and donkeys stay put: they get up, lie down, nibble and look about
        if(a.tm<=0){a.tm=8+zr()*16;const r=zr();
          if(a.id==='camel')a.want={rest:r<0.55?1:0,graze:0};
          else a.want={rest:0,graze:r<0.55?1:0}}
      }else{
        const fd=Math.hypot(a.x-px,a.z-pz);
        if(fd<1.7&&a.mode!=='flee'){a.mode='flee';a.tm=2.5;herdTarget(a,px,pz)}
        if(a.tm<=0){const r=zr();
          if(a.mode==='flee'||r<0.45){a.mode='graze';a.tm=4+zr()*6}
          else if(r<0.85){a.mode='wander';a.tm=9;herdTarget(a)}
          else{a.mode='rest';a.tm=10+zr()*10}}
        const going=a.mode==='wander'||a.mode==='flee';
        a.want={rest:a.mode==='rest'?1:0,graze:a.mode==='graze'?1:0};
        let want=0;
        if(going){const dx=a.tx-a.x,dz=a.tz-a.z,d=Math.hypot(dx,dz);
          if(d<0.3){a.mode='graze';a.tm=3+zr()*5}
          else{const v=a.mode==='flee'?1.5:0.55;want=a.mode==='flee'?1:0.5;
            a.x+=dx/d*v*dt*Math.min(1,a.speed*2+0.2);a.z+=dz/d*v*dt*Math.min(1,a.speed*2+0.2);
            const df=Math.atan2(Math.sin(Math.atan2(dx,dz)-a.face),Math.cos(Math.atan2(dx,dz)-a.face));a.face+=df*Math.min(1,dt*5)}}
        a.speed+=(want-a.speed)*Math.min(1,dt*4);
        // keep out of the pool, the benches and people, each other and you
        const b={x:a.x,z:a.z};pushCircle(b,POOL.x,POOL.z,POOL.r+0.75);bump(b,0.3);pushCircle(b,px,pz,0.8);
        for(const o2 of herd)if(o2!==a)pushCircle(b,o2.x,o2.z,0.75);
        const q=insideWalk(b.x,b.z);a.x=q[0];a.z=q[1];
        a.m.position.set(a.x,0,a.z);a.m.rotation.y=a.face;
      }
      // ease toward what it wants to be doing; a camel takes its time getting up
      const k=Math.min(1,dt*(a.id==='camel'?0.7:a.id==='sheep'?2:1.5));
      a.rest+=(a.want.rest-a.rest)*k;a.graze+=(a.want.graze*(1-a.rest)-a.graze)*Math.min(1,dt*1.5);
      a.look=Math.sin(S.t*0.23+a.ph)*0.8*(1-a.graze);
      if(a.m.visible)a.m.userData.pose(S.t+a.ph,{speed:a.speed,graze:a.graze,rest:a.rest,look:a.look});
    }
  }

  /* ---------- cacti: a few round the town's open corners, and tall saguaros out on the sand ---------- */
  // they never move, so they are merged into one mesh once they are all placed
  const cactusSolid=[],cactusGeo=[];
  function cactus(kind,x,z,o={},solid=true){
    const m=ASSETS['desert-cactus'].build({variant:['saguaro','barrel','pear','organ'].indexOf(kind),seed:Math.floor(zr()*1000),...o});
    m.position.set(x,0,z);m.rotation.y=zr()*Math.PI*2;m.updateMatrix();
    cactusGeo.push(m.geometry.applyMatrix4(m.matrix));if(!cactusGeo.mat)cactusGeo.mat=m.material;
    if(solid)cactusSolid.push([x,z,kind==='saguaro'?0.35:kind==='organ'?0.45:0.5]);
  }
  cactus('barrel',39.2,-39.2);cactus('pear',24.8,-39.2);cactus('barrel',39.3,-20.8,{flowers:true});   // the oasis garden's corners
  cactus('organ',15.3,-62.4);cactus('pear',-15.3,-62.6);cactus('saguaro',-15.1,-75.3,{height:3.6});cactus('barrel',15.2,-75.4);   // the caravan yard
  cactus('barrel',-3.8,-55.6,{height:0.6});cactus('barrel',3.8,-55.4,{height:0.55});   // either side of the street to the gate
  for(let i=0;i<10;i++){   // out past the walls, where you see them over the roofs
    const a=zr()*Math.PI*2,d=70+zr()*35,x=Math.cos(a)*d,z=-35+Math.sin(a)*d*0.9;
    cactus(zr()<0.75?'saguaro':'organ',x,z,{height:4+zr()*3,flowers:false},false);
  }
  const cactusMesh=new THREE.Mesh(mergeGeometries(cactusGeo),cactusGeo.mat);group.add(cactusMesh);owned.push(cactusMesh.geometry);
  for(const g of cactusGeo)g.dispose();

  // dunes far off, past the roofs
  const dunes=batch(mats.painted({roughness:1}));
  for(let i=0;i<30;i++){const a=rnd()*Math.PI*2,d=95+rnd()*70,s=20+rnd()*30;dunes.ellipsoid(SAND[Math.floor(rnd()*SAND.length)],Math.cos(a)*d,-2,-25+Math.sin(a)*d,s,6+rnd()*9,s*0.7,rnd()*3)}
  const townMesh=worldUv(town.mesh(mats.painted({roughness:0.95,map:plasterTex,unique:true})),4.5);
  owned.push(townMesh.material);
  const duneMesh=dunes.mesh();
  group.add(townMesh,duneMesh);
  // cloth strung across the street, and a few hanging lanterns
  for(const z of[-2.5,-9,-15.5,-44,-50]){
    const c=CLOTH[Math.floor(rnd()*CLOTH.length)],y=4.4+rnd()*0.8,N=8;
    for(let i=0;i<N;i++){const x=-HW+(i+0.5)*HW*2/N,sag=Math.sin((i+0.5)/N*Math.PI)*0.5;cloth.box(i%2?c:CLOTH[5],x,y-sag,z,HW*2/N+0.02,0.03,1.4)}
  }
  // bunting across the alleys and over the library square
  for(const [x0,x1,z,y] of[[-23,-12,-31,4.6],[12,23,-31,4.8],[-37.5,-24.5,-27.5,5.6],[-37.5,-24.5,-34.5,5.6]]){
    const N=Math.round((x1-x0)/0.8);cloth.pipe(0x4a3a2a,[x0,y,z],[x1,y,z],0.01);
    for(let i=0;i<N;i++){const x=x0+(i+0.5)*(x1-x0)/N,sag=Math.sin((i+0.5)/N*Math.PI)*0.6;cloth.cone(CLOTH[i%CLOTH.length],x,y-sag-0.22,z,0.2,-0.4,0.02,Math.PI/2)}
  }
  const LANTERNS=[[-2.6,-6],[2.6,-12.5],[-2.6,-19],[2.2,-42],[-2.2,-47.5],[-17.5,-31],[17.5,-31],[-31,-27.5],[-31,-34.5]];
  for(const [x,z] of LANTERNS){
    cloth.pipe(0x3a2a1c,[x,5.6,z],[x,4.2,z],0.012);cloth.ellipsoid(0xc89a3a,x,4.05,z,0.12,0.16,0.12);
  }
  group.add(cloth.mesh());
  const lanternGlow=batch(mats.glow({vertexColors:true}));
  for(const [x,z] of LANTERNS)lanternGlow.ellipsoid(0xffb860,x,4.02,z,0.07,0.09,0.07);
  group.add(lanternGlow.mesh());

  /* ---------- the door home ---------- */
  const doorLeaf=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.3,0.08),mats.wood({color:0x2f5d7a,roughness:0.75}));
  doorLeaf.position.set(DOOR.x,1.15,1.28);group.add(doorLeaf);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),mats.metal({color:0xc89a3a}));knob.position.set(0.42,1.1,1.22);group.add(knob);

  /* ---------- signs ---------- */
  function sign(text,w,h,x,y,z,ry,{bg='#5b3f26',fg='#f6e6c4',font='bold 64px Georgia'}={}){
    const t=canvasTex(512,Math.round(512*h/w),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle='rgba(0,0,0,0.35)';c.lineWidth=10;c.strokeRect(5,5,W-10,H-10);
      c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=font;let fs=parseInt(font.match(/(\d+)px/)[1]);
      while(c.measureText(text).width>W-40&&fs>14){fs-=2;c.font=font.replace(/\d+px/,fs+'px')}c.fillText(text,W/2,H/2+2)});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,roughness:0.85}));
    m.position.set(x,y,z);m.rotation.y=ry;group.add(m);owned.push(t,m.geometry,m.material);return m;
  }

  /* ---------- stalls and the people behind them ---------- */
  const stalls=[];   // collision boxes
  function stall(side,z,goods,width=2.6){
    const m=ASSETS['market-stall'].build({seed:Math.floor(rnd()*1000),goods,width});
    const x=side*3.62;m.position.set(x,0,z);m.rotation.y=side<0?Math.PI/2:-Math.PI/2;group.add(m);
    stalls.push([x-0.62,x+0.62,z-width/2,z+width/2]);
    return {x,z,side};
  }
  // a stall anywhere, turned by ry (a quarter turn at a time); its front faces (sin ry, cos ry)
  function stallAt(x,z,ry,goods,width=2.6){
    const m=ASSETS['market-stall'].build({seed:Math.floor(rnd()*1000),goods,width});m.position.set(x,0,z);m.rotation.y=ry;group.add(m);
    const across=Math.abs(Math.sin(ry))>0.5;
    stalls.push(across?[x-0.62,x+0.62,z-width/2,z+width/2]:[x-width/2,x+width/2,z-0.62,z+0.62]);
    return {x,z,ry};
  }
  const folk=[];
  function person(opt,x,z,face){
    const g=ASSETS[opt.model||'market-person'].build(opt);g.position.set(x,0,z);g.rotation.y=face;group.add(g);
    const p={g,x,z,face,face0:face,talk:0,attack:0,armUp:0,speed:0,...opt};folk.push(p);return p;
  }
  const regStall=stall(-1,-4,'ledger',2.2);
  const scribe=person({seed:3,robe:0x3d5a80,wrap:0xf3ecdc,beard:true},-4.35,-4,Math.PI/2);
  sign('CRAWLER REGISTRY',2.2,0.42,-2.72,2.9,-4,Math.PI/2);
  const rugStall=stall(1,-8,'rug',2.8);const pib=person(MARKET_LOOKS.pib,4.35,-8,-Math.PI/2);
  const spice=stall(-1,-11,'spice',2.8);
  // Ossi and Teb are the first people on the shared 3D bodies (the trial before the rest of the market moves over)
  const ossi=person(MARKET_LOOKS.ossi,-4.35,-11,Math.PI/2);
  sign('OSSI\'S SPICES',2.4,0.42,-2.72,2.9,-11,Math.PI/2,{bg:'#7a2a1c'});
  const lamps=stall(1,-15,'lamp',2.8);
  const teb=person(MARKET_LOOKS.teb,4.35,-15,-Math.PI/2);
  sign('TEB\'S LAMPS',2.4,0.42,2.72,2.9,-15,-Math.PI/2,{bg:'#2a4a6a'});
  const boxStall=stall(-1,-18.4,'none',2.6);
  const ketch=person(MARKET_LOOKS.ketch,-4.35,-18.4,Math.PI/2);
  sign('LOOT BOXES',2.2,0.42,-2.72,2.9,-18.4,Math.PI/2,{bg:'#3a2a10',fg:'#ffd75a'});
  stall(1,-20.5,'pots',2.2);const grukka=person(MARKET_LOOKS.grukka,4.35,-20.5,-Math.PI/2);
  stall(-1,-44,'pots',2.6);const purrline=person(MARKET_LOOKS.purrline,-4.35,-44,Math.PI/2);
  stall(1,-48,'spice',2.6);const ammet=person(MARKET_LOOKS.ammet,4.35,-48,-Math.PI/2);
  // traders in the caravan yard, just inside the gate, and folk resting around the town
  stallAt(-8,-60,0,'rug',2.8);const rosa=person(MARKET_LOOKS.rosa,-8,-60.75,0);
  stallAt(8.2,-60,0,'pots',2.4);const tally=person(MARKET_LOOKS.tally,8.2,-60.75,0);
  const idle=[];const stand=(...a)=>{const p=person(...a);idle.push([p.x,p.z,0.38]);return p};
  const caravaner=stand({seed:66,robe:0x6a3a2a,wrap:0xd6452b,beard:true,scale:1.04},-1.8,-65.3,2.6);
  stand({seed:67,robe:0x3f6b4a,wrap:0xf3ecdc},1.9,-68.9,-0.5);
  const hush=stand(MARKET_LOOKS.hush,POOL.x-1.6,POOL.z-6.95,0);
  stand({seed:72,robe:0x2a4a6a,wrap:0xf5f1e6},POOL.x+1.2,POOL.z+7.1,Math.PI);
  const quillon=stand(MARKET_LOOKS.quillon,-26.5,-26.9,Math.PI);
  // Vernon, behind his desk under the library's porch
  const vernon=person(MARKET_LOOKS.vernon,-35.7,-31,Math.PI/2);
  // Sir Pellam's stone coffin, at the south side of the library square (he answers only in Dead)
  const tomb=batch(mats.painted({roughness:0.95}));
  tomb.box(0x8a8270,-30,0.32,-36.6,1.9,0.64,0.72);tomb.box(0x9a927e,-30,0.7,-36.6,2.04,0.12,0.84);tomb.box(0x7a725e,-30,0.8,-36.6,1.5,0.08,0.4);
  tomb.box(0x6a624e,-30,0.4,-36.22,0.6,0.22,0.03);group.add(tomb.mesh());
  // the Market Watch: the captain at her post, and Dorrin walking his round (src/market-watch.js)
  buildPost(group,sign);
  const sabra=person(GUARD_LOOK.sabra,POST.x,POST.z,Math.PI);sabra.guard=true;arm(sabra);
  const dorrin=person(GUARD_LOOK.dorrin,PATROL[0][0],PATROL[0][1],Math.PI);dorrin.guard=true;arm(dorrin);
  const bowl=ASSETS['alms-bowl'].build();bowl.position.set(BOWL.x,0,BOWL.z);group.add(bowl);
  // the loot boxes on Ketch's counter, one per tier
  const lootBoxes=BOXES.map((bx,i)=>{
    const m=ASSETS['loot-box'].build({variant:i});m.position.set(-3.4,0.96,-18.4-0.9+i*0.6);m.rotation.y=Math.PI/2;group.add(m);
    return {m,open:0,t:0};
  });
  // the job board on the wall across from the registry
  const boardFrame=batch(mats.painted({roughness:0.85}));
  boardFrame.box(0x5b3f26,HW-0.04,1.75,-3.6,0.08,1.98,2.1);
  group.add(boardFrame.mesh());
  let boardTex=null;const boardFace=new THREE.Mesh(new THREE.PlaneGeometry(1.9,1.78),new THREE.MeshStandardMaterial({roughness:0.9}));
  boardFace.position.set(HW-0.09,1.75,-3.6);boardFace.rotation.y=-Math.PI/2;group.add(boardFace);
  // the board has room for six notes: open jobs first, then the paid ones
  const boardQuests=c=>{const all=[...allQuests().filter(q=>q.id==='ep-quest'),...allQuests().filter(q=>q.id!=='ep-quest')];return [...all.filter(q=>questState(c,q.id)!=='paid'),...all.filter(q=>questState(c,q.id)==='paid')].slice(0,6)};
  function drawBoard(){
    const c=D.crawler,old=boardTex;
    boardTex=canvasTex(512,480,(x,W,H)=>{
      x.fillStyle='#8a6540';x.fillRect(0,0,W,H);x.fillStyle='#f6e6c4';x.font='bold 46px Georgia';x.textAlign='center';x.fillText('JOBS',W/2,50);
      boardQuests(c).forEach((q,i)=>{const px=24+(i%2)*244,py=78+Math.floor(i/2)*134,st=questState(c,q.id);
        x.save();x.translate(px+110,py+60);x.rotate((i%3-1)*0.03);x.fillStyle=st==='paid'?'#cdbf9e':'#f3ead6';x.fillRect(-110,-58,220,118);
        x.fillStyle='#b5442e';x.beginPath();x.arc(0,-50,6,0,7);x.fill();
        x.fillStyle='#2a1c10';x.font='bold 22px Georgia';x.fillText(q.name,0,-18);x.font='18px Georgia';x.fillText(q.gems+' gems · '+q.xp+' XP',0,14);
        x.font='italic 18px Georgia';x.fillStyle=st==='paid'?'#6a5a40':st==='done'?'#2a6a2a':'#6a3a1a';x.fillText(st==='paid'?'Paid':st==='done'?'Done! Collect it':st==='taken'?'Taken':'',0,42);x.restore()});
    });
    boardFace.material.map=boardTex;boardFace.material.needsUpdate=true;old?.dispose();
  }
  // the plaza: a well, the pit with its fighter, crates
  const well=ASSETS['market-well'].build();well.position.set(WELL.x,0,WELL.z);group.add(well);
  const ring=ASSETS['rope-ring'].build({r:PIT.r,gap:PIT.gap,gapAt:Math.PI});ring.position.set(PIT.x,0,PIT.z);group.add(ring);
  const gravel=person(MARKET_LOOKS.gravel,PIT.x+0.9,PIT.z,-Math.PI/2);
  const pitPost=batch(mats.painted({roughness:0.9}));pitPost.pipe(0x5b3f26,[PIT.x-PIT.r-0.4,0,PIT.z+1.4],[PIT.x-PIT.r-0.4,2.3,PIT.z+1.4],0.07);group.add(pitPost.mesh());
  sign('THE PIT',1.3,0.5,PIT.x-PIT.r-0.47,2.05,PIT.z+1.4,-Math.PI/2,{bg:'#3a1a10',fg:'#f6c46a'});
  const crates=[[-9.6,-23.4],[9.6,-38.6],[-3.3,-53.2],[3.4,-53.3],[-9.8,-38.4],[2.2,-23.2],[-14.2,-74.8],[13,-75],[-25.4,-34.6],[38.6,-38.6]];
  const crateBoxes=[];
  crates.forEach(([x,z],i)=>{const m=ASSETS['crate-pile'].build({seed:i*7+3});m.position.set(x,0,z);group.add(m);crateBoxes.push([x-0.75,x+0.75,z-0.6,z+0.6])});
  // the brass lamp, tucked behind one of the crate piles (seeded per door)
  const LAMP_SPOTS=[[-10.5,-22.6],[10.5,-39.4],[-3.9,-53.7],[2.2,-22.45],[-37.3,-24.5],[39.4,-21.2],[-15.3,-75.4],[25,-39.4],[-24.6,-35.6]];
  const lampSpot=LAMP_SPOTS[Math.floor(rnd()*LAMP_SPOTS.length)];
  const lamp=ASSETS['brass-lamp'].build();lamp.position.set(lampSpot[0],0,lampSpot[1]);group.add(lamp);

  /* ---------- the crowd ---------- */
  const NAV=[[-1.6,-1.5],[1.6,-3],[-1.4,-7],[1.5,-10],[-1.4,-13.5],[1.6,-17],[0,-21],[-4,-24.5],[-6.5,-29],[-4.5,-35.5],[0,-37.5],[2.4,-37],
    [-2.6,-27],[0.5,-24.5],[2.6,-25.5],[-8,-33],[-1.5,-43],[1.5,-47.5],[0,-52],[-1.2,-50],
    [-14,-31],[-20,-30.5],[-27,-28.5],[-33,-28.5],[-30,-35],[-27.5,-34.5],[-33.5,-33.5],
    [14,-31],[20,-31.5],[26,-30.8],[26.5,-22.4],[35,-21.8],[37.5,-31.5],[35.5,-37.8],[27.5,-37.6],[31,-21.6],
    [0,-55.5],[-2.5,-60],[3.5,-61.5],[-6,-63.5],[3.6,-72.6],[8.5,-74],[-11.5,-61.8],[13.6,-73.5],[-5.5,-69]];
  const walkers=[];
  for(let i=0;i<22;i++){
    const n=NAV[Math.floor(rnd()*NAV.length)];
    const p=person({seed:100+i*13},n[0]+(rnd()-0.5),n[1]+(rnd()-0.5),rnd()*6.28);
    p.walk={tx:n[0],tz:n[1],pace:1.0+rnd()*0.5,wait:rnd()*3};
    walkers.push(p);
  }
  // the things you bump into beyond the stalls: circles [x,z,r] and boxes [x0,x1,z0,z1]
  const solidC=[...idle,[vernon.x,vernon.z,0.38],[sabra.x,sabra.z,0.38],[BOWL.x,BOWL.z,0.32],[WELL.x,WELL.z,WELL.r],[POOL.x,POOL.z,POOL.r+0.5],[-30,-31,1.15],...trees,...yardSolid,...cactusSolid,
    ...[-34,-32.3,-29.7,-28].map(z=>[LIB.x+1.8,z,0.4])];
  const solidB=[POST_DESK,[-35.25,-34.35,-32.2,-29.8],[24.1,25.9,-27.85,-27.35],
    ...[[-33.5,-26],[-26.5,-26],[-33.5,-36],[-26.5,-36]].map(([x,z])=>[x-1.1,x+1.1,z-0.3,z+0.3]),
    [POOL.x-1.1,POOL.x+1.1,POOL.z-6.5,POOL.z-5.9],[POOL.x+6.1,POOL.x+6.7,POOL.z-1.1,POOL.z+1.1],[POOL.x-1.1,POOL.x+1.1,POOL.z+5.9,POOL.z+6.5],
    [-14,-12.4,-59.2,-57.9],[4.9,12.1,-62.4,-62.2],[-31.05,-28.95,-37.05,-36.15]];
  function bump(b,pad){for(const [x,z,r] of solidC)pushCircle(b,x,z,r+pad);for(const q of solidB)pushBox(b,q)}
  function stepWalker(p,dt,others){
    const w=p.walk;
    if(w.wait>0){w.wait-=dt;p.speed=Math.max(0,p.speed-dt*3);}
    else{
      const dx=w.tx-p.x,dz=w.tz-p.z,d=Math.hypot(dx,dz);
      // walking straight at a spot can pin someone behind a camel or a rail: after three seconds without getting closer, pick another
      if(d<(w.best??1e9)-0.2){w.best=d;w.stall=0}else w.stall=(w.stall||0)+dt;
      if(d<0.35||w.stall>3){w.best=undefined;w.stall=0;
        const near=NAV.filter(q=>{const e=Math.hypot(q[0]-p.x,q[1]-p.z);return e>1&&e<11});
        const q=near.length?near[Math.floor(rnd()*near.length)]:NAV[Math.floor(rnd()*NAV.length)];
        w.tx=q[0]+(rnd()-0.5)*0.8;w.tz=q[1]+(rnd()-0.5)*0.8;w.wait=rnd()<0.35?1+rnd()*4:0;
      }else{
        let vx=dx/d*w.pace,vz=dz/d*w.pace;
        // step around players and each other
        for(const [ox,oz] of others){const ex=p.x-ox,ez=p.z-oz,e=Math.hypot(ex,ez);if(e<1.1&&e>1e-3){const k=(1.1-e)*2.2;vx+=ex/e*k;vz+=ez/e*k}}
        p.x+=vx*dt;p.z+=vz*dt;
        const want=Math.atan2(vx,vz);let df=want-p.face;df=Math.atan2(Math.sin(df),Math.cos(df));p.face+=df*Math.min(1,dt*6);
        p.speed=Math.min(1,p.speed+dt*3);
      }
    }
    const b={x:p.x,z:p.z};pushCircle(b,PIT.x,PIT.z,PIT.r+0.45);bump(b,0.35);
    for(const s of stalls)pushBox(b,s);
    const q=insideWalk(b.x,b.z);p.x=q[0];p.z=q[1];
  }
  // the Watch's guards keep out of the same things, and the posters wait hidden on their walls (src/market-watch.js)
  const guards=guardMinds({sabra,dorrin,rng:dice,walk:WALK,boxes:[...stalls,...crateBoxes,POST_DESK],scale:EYE/MOVE.eye,
    say:l=>say(l,3.5),caught:()=>caught(),
    solve:b=>{pushCircle(b,PIT.x,PIT.z,PIT.r+0.45);for(const q of[...stalls,...crateBoxes])pushBox(b,q);bump(b,0.3);const r=insideWalk(b.x,b.z);b.x=r[0];b.z=r[1]}});
  const posters=wantedPosters(group,owned);

  /* ---------- dust in the air ---------- */
  const DN=260,dpos=new Float32Array(DN*3);
  for(let i=0;i<DN;i++){dpos[i*3]=(rnd()-0.5)*16;dpos[i*3+1]=rnd()*5;dpos[i*3+2]=(rnd()-0.5)*16}
  const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dpos,3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xfff0d0,size:0.035,transparent:true,opacity:0.55,depthWrite:false}));
  group.add(dust);

  /* ---------- saved state: the crawler and their standing in the market ---------- */
  let D=o.load?.(SAVE_KEY,null);
  if(!D||typeof D!=='object'||D.v!==1||!D.crawler||typeof D.crawler!=='object')D={v:1,crawler:newCrawler(dice),discount:0};
  // entries added to the libraries later (src/market-library.js) are kept with the market's save
  if(!D.library||typeof D.library!=='object')D.library={};
  useLibrary(D.library);readWords(k=>o.load?.(k,null));   // (and the names of what Ari's makers made: src/aritor/items/)
  useQuests(D.quests);
  D.discount=clamp(D.discount|0,0,3);
  // the crawler is also kept under 'crawler' (src/crawler.js), ready for when the rest of the game uses it; that copy wins over this room's
  const shared=cleanCrawler(o.load?.(CRAWLER_KEY,null),{signed:false});
  if(shared)D.crawler=shared;
  const C=D.crawler;
  if(!C.made&&!C.points){C.points=Object.fromEntries(STATS.map(s=>[s,2]));C.base=baseFromPoints(C.points);delete C.rerolls}   // an unsigned page from before ability points
  const save=()=>{if(A.watching)return;o.save?.(SAVE_KEY,D);o.save?.(CRAWLER_KEY,C)};
  // this street may have been built some time before anybody walked in (docs/strange-doors.md "Preloading"), and the crawler has been elsewhere since:
  // what they wear and carry is as Aritor left it (src/aritor/bag/gear.js)
  function freshCrawler(){const q=cleanCrawler(o.load?.(CRAWLER_KEY,null),{signed:false});if(q&&(q.name===C.name||!C.made)){C.gear=q.gear||{};C.pack=Array.isArray(q.pack)?q.pack:[];C.stats=q.stats??C.stats}}
  let GW=null;   // the market's gossip (set up once the stations and any episode are in place)
  let REP=null,repBook=null;   // and its reputation, right after
  // gifts, haggles and trouble: when each person was last given to, haggled with, stolen from or roughed up (ms)
  D.trouble=Object.fromEntries(Object.entries(D.trouble&&typeof D.trouble==='object'?D.trouble:{}).filter(([id,v])=>STALL_MERCHANTS.includes(id)&&v&&typeof v==='object')
    .map(([id,v])=>[id,Object.fromEntries(['gift','steal','rough','haggle'].filter(k=>Number.isFinite(v[k])).map(k=>[k,v[k]]))]));
  drawBoard();

  /* ---------- the stations ---------- */
  const S={yaw:0,pitch:0,t:0,since:0,remarkAt:10,in:0,fade:0,seed,bloom:0.35,everyonePlays:true,warn:true,station:null,sel:0,line:'',sub:'',bout:null,talk:false,typing:false,asking:null,visit:{},beastGems:0,lastHud:'',focusSay:false,carry:false,lampHome:false,jar:false,spellMenu:false,seen:new Set(),got:new Set(),edge:{}};
  const walker=createRoomWalker({o,eye:EYE,x:0,z:-0.5,collide:b=>{
    if(S.inPlace&&EP.build){placeCollide(b);return}   // inside an episode's place, out in the dunes
    const q=insideWalk(b.x,b.z);b.x=q[0];b.z=q[1];
    for(const s of stalls)pushBox(b,s);
    for(const c of crateBoxes)pushBox(b,c);
    bump(b,RAD);
    const dx=b.x-PIT.x,dz=b.z-PIT.z,d=Math.hypot(dx,dz),a=Math.atan2(dz,dx);
    if(Math.abs(d-PIT.r)<RAD+0.08&&!inPitGap(a)&&d>1e-3){const t=d<PIT.r?PIT.r-RAD-0.08:PIT.r+RAD+0.08;b.x=PIT.x+dx/d*t;b.z=PIT.z+dz/d*t}
    pushCircle(b,gravel.x,gravel.z,0.55);
    const r=insideWalk(b.x,b.z);b.x=r[0];b.z=r[1];
  }});
  S.walker=walker;
  const spawn={x:0,z:-0.5};

  const say=(t,s=3)=>o.say?.(t,s);
  const level=()=>C.level;
  function addXp(n){const up=gainXp(C,n);if(up){o.snd('levelUp');say(C.name+' reached level '+C.level+'! Skill XP to spend at the registry.',3.5)}return up}
  // a purchase trains Barter, as buying and selling does in the DnD app
  function bartered(){const up=earnSkillXp(C,'barter',SKILL_XP_PER_TRADE);if(up)say(C.name+' reached Barter rank '+up+'!',3)}
  function reward(gems,xp,why){
    if(gems>0){o.rewardGems?.(gems);o.snd('gem');count(C,'gemsEarned',gems)}
    if(xp)addXp(xp);
    S.sub=(why?why+' ':'')+(gems?'+'+gems+' gem'+(gems>1?'s':'')+(xp?', ':''):'')+(xp?'+'+xp+' XP':'');
  }
  // something happened that a quest step may be waiting for (src/bazaar-rules.js questEvent)
  function quest(ev){
    const got=questEvent(C,ev);if(!got.length)return 0;
    const done=got.filter(g=>g.done);
    if(done.length){o.snd('ding');say('Job done: '+done.map(g=>g.quest.name).join(', ')+'. Collect it at the board.',3.5)}
    else{o.snd('key');say('Job step done: '+got.map(g=>g.step.text).join(', ')+'.',2.5)}
    drawBoard();save();
    // the episode's own job moves the story on: the narrator says what happened and where to go next
    const mine=got.filter(g=>g.quest.id==='ep-quest');
    if(mine.length)narrateNow(mine.some(g=>g.done)?'done':'step',{step:mine[mine.length-1].step.id});
    return mine.length;
  }
  const signed=()=>C.made;
  const purse=()=>o.gemCount?.()??0;

  // A panel is {title, who?, line?, body, rows:[{label, act, left?, right?, off?}]}; rows are walked with the nav keys, chosen with Use.
  const STATIONS={
    registry:{x:-2.45,z:-4,r:1.7,at:[-3.6,1.1,-4],who:scribe,voice:'bazaar_scribe',panel:registryPanel},
    board:{x:3.45,z:-3.6,r:1.7,at:[HW,1.75,-3.6],panel:boardPanel},
    ossi:{x:-2.45,z:-11,r:1.7,at:[-3.9,1.4,-11],who:ossi,voice:'bazaar_ossi',pid:'ossi',panel:()=>merchantPanel('ossi')},
    teb:{x:2.45,z:-15,r:1.7,at:[3.9,1.4,-15],who:teb,voice:'bazaar_teb',pid:'teb',panel:()=>merchantPanel('teb')},
    boxes:{x:-2.45,z:-18.4,r:1.7,at:[-3.6,1.1,-18.4],who:ketch,voice:'bazaar_ketch',pid:'ketch',panel:boxPanel},
    pit:{x:PIT.x-0.4,z:PIT.z,r:2.2,at:[gravel.x,1.4,gravel.z],who:gravel,voice:'bazaar_gravel',pid:'gravel',panel:pitPanel,inside:true},
    library:{x:-33.4,z:-31,r:1.9,at:[vernon.x,1.4,vernon.z],who:vernon,voice:'bazaar_vernon',pid:'vernon',panel:libraryPanel},
    // folk with languages of their own: going up to them goes straight to talking
    pib:{x:2.45,z:-8,r:1.7,at:[3.9,1.2,-8],who:pib,voice:'bazaar_pib',pid:'pib',talkOnly:true},
    grukka:{x:2.45,z:-20.5,r:1.7,at:[3.9,1.5,-20.5],who:grukka,voice:'bazaar_grukka',pid:'grukka',talkOnly:true},
    purrline:{x:-2.45,z:-44,r:1.7,at:[-3.9,1.4,-44],who:purrline,voice:'bazaar_purrline',pid:'purrline',talkOnly:true},
    ammet:{x:2.45,z:-48,r:1.7,at:[3.9,1.4,-48],who:ammet,voice:'bazaar_ammet',pid:'ammet',talkOnly:true},
    rosa:{x:-8,z:-58.7,r:1.7,at:[-8,1.4,-60.75],who:rosa,voice:'bazaar_rosa',pid:'rosa',talkOnly:true},
    tally:{x:8.2,z:-58.7,r:1.7,at:[8.2,1.4,-60.75],who:tally,voice:'bazaar_tally',pid:'tally',talkOnly:true},
    quillon:{x:quillon.x,z:quillon.z-1.1,r:1.9,at:[quillon.x,1.3,quillon.z],who:quillon,voice:'bazaar_quillon',pid:'quillon',talkOnly:true},
    hush:{x:hush.x,z:hush.z+1.1,r:1.9,at:[hush.x,1.4,hush.z],who:hush,voice:'bazaar_hush',pid:'hush',talkOnly:true},
    barley:{x:-5,z:-70.6,r:1.9,at:[-4.84,2.5,-72.08],voice:'bazaar_barley',pid:'barley',talkOnly:true},
    palm:{x:27.2,z:-32.6,r:1.9,at:[26.06,2.2,-33.7],voice:'bazaar_palm',pid:'palm',talkOnly:true},
    pellam:{x:-30,z:-35.2,r:1.6,at:[-30,0.8,-36.6],voice:'bazaar_pellam',pid:'pellam',talkOnly:true},
    sabra:{x:POST.x,z:-25.3,r:1.8,at:[sabra.x,1.4,sabra.z],who:sabra,voice:'bazaar_sabra',pid:'sabra',panel:watchPanel},
    // Dorrin walks, so where to stand to talk with him moves with him
    dorrin:{get x(){return dorrin.x},get z(){return dorrin.z},r:2,get at(){return [dorrin.x,1.4,dorrin.z]},who:dorrin,voice:'bazaar_dorrin',pid:'dorrin',talkOnly:true,patrol:true},
    alms:{x:BOWL.x,z:BOWL.z+0.6,r:1.5,at:[BOWL.x,0.6,BOWL.z],panel:almsPanel},
    // the caravan master by the fire tells stories, and the caravans bring them to the market (src/market-episodes.js)
    story:{x:caravaner.x+Math.sin(caravaner.face)*1.1,z:caravaner.z+Math.cos(caravaner.face)*1.1,r:1.9,at:[caravaner.x,1.5,caravaner.z],who:caravaner,voice:'bazaar_caravaner',panel:storyPanel},
  };
  // two languages besides Worldspeech, picked at the registry as in the DnD app's character creation
  const langRows=()=>[0,1].map(slot=>({label:'Language '+(slot+1)+': ◀ '+languageName(cleanPicks(C.languages)[slot])+' ▶',lang:cleanPicks(C.languages)[slot],
    left:()=>{cyclePick(C,slot,-1);o.snd('key');save()},right:()=>{cyclePick(C,slot,1);o.snd('key');save()}}));
  const langInfo=row=>row?.lang?'<br><small>'+esc(languageName(row.lang))+': '+esc(languageOf(row.lang).description)+'</small>':'';
  const CREATOR_STEPS=['Who you are','Your trade','Ability points','Languages','Your story','Sign'];
  /* ---------- episodes: a story the Storyteller makes from a prompt (src/market-episodes.js) ---------- */
  // The caravan master by the fire takes a prompt and the Dungeon AI makes an episode with its tools, one at a time: the characters, who
  // come in with the next caravan and stand in the yard; the treasures and the villain, which join the libraries and the pit; the quest,
  // which the Storyteller hands you; and the place, which the Room Builder builds far out in the dunes, reached through the blue tent.
  // Only one episode at a time; a new one ends the old one. Market only, like everything else here.
  const EP_SPOTS=[[4.3,-71.6],[-5.7,-62.6],[6.2,-74.2]],PLACE={x:600,z:0},TENT={x:11,z:-69.5,r:2.7};
  const EP={ep:null,npcs:[],build:null,making:null,planning:null,plan:null};
  const STORY_IDEAS=['a ghost haunting the old tomb under the library','a caravan that went missing on the dune road','a giant sand worm shaking the market at night',
    'a thief stealing gems with sticky paws','the oasis spring has turned to salt'];
  const epQuestState=()=>questState(C,'ep-quest');
  /* ---------- the narrator: reads the episode's script as you play it (src/market-episodes.js narrate) ---------- */
  // At each moment of the story (the caravan arriving, each step of the job, walking into the place, the villain in the pit, losing,
  // the end) the narrator says what the script has for it, in the Dungeon AI's own words for what you just did when it answers within
  // a few seconds, and in the script's words when it does not. It always ends with where to go next. When you wander a minute without
  // moving the story on, it steers you; and you can ask it from the Storyteller or the Quests page on your phone. It can be turned off.
  const NARR_VOICE='bazaar_narrator',STUCK_AFTER=60,NUDGE_EVERY=80,MAX_NUDGES=4;
  const N={line:'',from:'',until:0,ticket:0,recent:[],progress:0,nudged:-1e9,nudges:0};
  const narratorOn=()=>D.narrator!==false;
  const epNext=()=>{const q=questOf('ep-quest');if(!q)return null;const d=stepsDone(C,q.id);return q.steps.find(x=>!d.includes(x.id))||null};
  const epLast=()=>{const q=questOf('ep-quest');if(!q)return null;const d=stepsDone(C,q.id);return [...q.steps].reverse().find(x=>d.includes(x.id))?.id||null};
  // the crawler, in a line, for the narrator
  function playerLine(){
    const b=walker.b,area=S.inPlace?EP.ep.room.short:AREAS.find(a=>b.x>a.r[0]&&b.x<a.r[1]&&b.z>a.r[2]&&b.z<a.r[3])?.name||'the market street';
    return (C.name||'the crawler')+', a level '+(C.level|0||1)+' '+raceOf(C.race).name+' '+jobOf(C.job).name+', now in '+area.toLowerCase()+
      (S.bout&&!S.bout.over?', fighting in the pit':'')+'; '+Math.round(S.t-N.progress)+' seconds since the story last moved';
  }
  const narratorAsk=q=>Promise.resolve(o.brain?.('/forge',q,9000)).catch(()=>null);
  // kind: arrive, step, enter, fight, lost, done, stuck or ask; resolves to the line said, or '' when the narrator is off
  function narrateNow(kind,extra={}){
    if(!EP.ep||!narratorOn()||A.watching||!C.made)return Promise.resolve('');
    const t=++N.ticket,ep=EP.ep;
    if(kind!=='stuck'&&kind!=='ask'){N.progress=S.t;N.nudges=0}
    return narrate(ep,{kind,next:epNext(),last:epLast(),...extra},{ask:o.brain?narratorAsk:null,player:playerLine(),recent:N.recent}).then(r=>{
      if(t!==N.ticket||EP.ep!==ep||!r.line)return '';
      N.line=r.line;N.from=r.from;N.until=S.t+Math.max(7,r.line.length/13);
      N.recent.push(r.line);if(N.recent.length>6)N.recent.shift();
      speak(r.line,{speaker:NARR_VOICE});
      return r.line;
    });
  }
  // a minute without the story moving, and nothing else going on: the narrator steers you to the next step
  function stepNarrator(){
    if(!EP.ep||!narratorOn()||!C.made||epQuestState()!=='taken'||S.station||S.warn||(S.bout&&!S.bout.over))return;
    if(S.t-N.progress<STUCK_AFTER||S.t-N.nudged<NUDGE_EVERY||N.nudges>=MAX_NUDGES)return;
    N.nudged=S.t;N.nudges++;narrateNow('stuck');
  }
  function endEpisode(fresh){
    dropChat();S.ex?.cancel();
    // the cast leaves the gossip web too; a new story's cast starts with clean profiles (the ids are reused)
    if(GW){const ids=EP.npcs.map(n=>n.id);dropCast(GW.book,ids);if(fresh)GW.drop(ids)}
    for(const n of EP.npcs){n.p.g.removeFromParent();folk.splice(folk.indexOf(n.p),1);const k=solidC.indexOf(n.solid);if(k>=0)solidC.splice(k,1);delete STATIONS[n.id];delete PERSONAS[n.id];
      if(repBook)delete repBook.people[n.id];
      // a new story's cast is new people, so what was thought of the old ones goes with them
      if(fresh&&D.rep){for(const k of['score','fac','bounty'])delete D.rep[k]?.[n.id];for(const d of D.rep.deeds||[])if(d.to===n.id)d.to=''}}
    EP.npcs=[];
    disposePlace();
    if(fresh){for(const id of ['ep1','ep2','ep3'])delete C.npc?.[id];for(const k of ['quests','questSteps','questClaims'])delete C[k]?.['ep-quest']}
    EP.ep=null;useEpisode(null);useQuests(D.quests);
  }
  function startEpisode(ep,fresh){
    endEpisode(fresh);
    EP.ep=ep;useEpisode(episodeLibrary(ep));useQuests([...(Array.isArray(D.quests)?D.quests:[]),ep.quest]);
    const looks=episodeLooks(ep.seed,ep.npcs.length);
    ep.npcs.forEach((P,i)=>{
      const [x,z]=EP_SPOTS[i],face=Math.atan2(FIRE.x-x,FIRE.z-z),id=P.id;
      const p=person(looks[i],x,z,face);
      const solid=[x,z,0.38];solidC.push(solid);
      PERSONAS[id]={...P,episode:true};
      STATIONS[id]={x:x+Math.sin(face)*1.1,z:z+Math.cos(face)*1.1,r:1.8,at:[x,1.4,z],who:p,voice:'bazaar_ep_'+P.name.toLowerCase().replace(/[^a-z]+/g,'_'),pid:id,talkOnly:true,episode:true};
      EP.npcs.push({id,p,solid});
    });
    if(GW&&!A.watching)GW.seed(addCast(GW.book,ep.npcs,ep));
    if(repBook)for(const P of ep.npcs)repBook.people[P.id]={name:P.name,base:0};
    if(fresh){takeQuest(C,'ep-quest');discover(C,'mobs',ep.mob.id,SEEN);for(const it of ep.items)discover(C,'items',it.id,SEEN)}
    drawBoard();
    N.progress=S.t;N.nudges=0;N.line='';
    if(fresh)narrateNow('arrive');
  }
  const forgeAsk=q=>Promise.resolve(o.brain?.('/forge',q,60000)).catch(()=>null);
  const marketNow=()=>marketSummary(Object.values(PERSONAS).filter(P=>!P.episode).map(P=>P.name));
  // make the whole episode now, from a prompt or from a plan agreed in plan mode
  function makeStory(prompt,plan=null){
    if(EP.making||EP.planning)return;
    const text=String(prompt||plan?.idea||'').replace(/\s+/g,' ').trim().slice(0,MAX_PROMPT)||STORY_IDEAS[Math.floor(Math.random()*STORY_IDEAS.length)];
    endEpisode(true);D.episode=null;
    if(plan){EP.plan=null;D.plan=null}
    save();
    EP.making={step:plan?2:0,text};o.snd('shardHum');S.sub='';
    makeEpisode(text,{ask:forgeAsk,crawler:C,market:marketNow(),plan,fabricator:!!o.fabricatorReady?.(),onStep:i=>{if(EP.making)EP.making.step=i}}).then(ep=>{
      EP.making=null;if(A.watching)return;
      D.episode=ep;startEpisode(ep,true);save();o.snd('ding');
      const ai=Object.values(ep.from).filter(v=>v==='ai').length;
      S.sub=ai?'':'The Dungeon AI was quiet, so the caravan master told it from memory.';
      say('A caravan rolls in: '+ep.title+'.',3.5);
    }).catch(()=>{EP.making=null;S.sub='The story got lost in the sand. Try again?'});
  }
  // plan mode: the premise and outline first, changed in the player's own words until it is right, then built
  function startPlan(idea,take=0){
    if(EP.making||EP.planning)return;
    const text=String(idea||'').replace(/\s+/g,' ').trim().slice(0,MAX_PROMPT)||STORY_IDEAS[Math.floor(Math.random()*STORY_IDEAS.length)];
    EP.planning={step:0,text,steps:PLAN_STEPS};S.sub='';o.snd('shardHum');
    planEpisode(text,{ask:forgeAsk,crawler:C,market:marketNow(),take,onStep:i=>{if(EP.planning)EP.planning.step=i}}).then(p=>{
      EP.planning=null;if(A.watching)return;EP.plan=p;D.plan=p;save();o.snd('ding');
      S.sub=Object.values(p.from).includes('ai')?'':'The Dungeon AI was quiet, so this plan is one of the caravan master\'s old stories.';
    }).catch(()=>{EP.planning=null;S.sub='The plan got lost in the sand. Try again?'});
  }
  function changePlan(words){
    if(!EP.plan||EP.planning||!words)return;
    EP.planning={step:0,text:words,steps:['Rewriting the plan']};S.sub='';o.snd('key');
    revisePlan(EP.plan,words,{ask:forgeAsk,market:marketNow()}).then(p=>{
      EP.planning=null;if(A.watching)return;
      if(p){EP.plan=p;D.plan=p;save();o.snd('ding');S.sub=esc(p.changed)}
      else S.sub='The Dungeon AI is quiet, so the plan can\'t change that way right now. Words about the sky or the size still work, like "at night" or "huge".';
    }).catch(()=>{EP.planning=null;S.sub='The change got lost in the sand. Try again?'});
  }
  function planBody(p){
    const P=p.premise,O=p.outline,line=(k,v)=>'<br><small><b>'+k+':</b> '+v+'</small>';
    return '<b>'+esc(O.title)+'</b> <small>('+esc(P.tone)+')</small><br>'+esc(P.pitch)+
      line('Setting',esc(P.setting))+line('The people',O.characters.map(c=>esc(c.name)+', '+esc(c.role)).join('; '))+
      line('The villain',esc(O.villain.name)+(O.villain.many?' (a pack)':'')+', '+esc(O.villain.description))+
      line('Treasures',O.treasures.map(t=>esc(t.name)+' ('+t.kind+')').join(', '))+
      line('The place',(P.size?esc(SIZES[P.size].name):'Any size')+', '+(P.sky?esc(SKIES[P.sky].name).toLowerCase():'any sky')+'. '+esc(O.place))+
      line('The story',P.beats.map((b,i)=>(i+1)+'. '+esc(b)).join(' '))+line('Twist',esc(P.twist))+line('The job',esc(O.quest.name)+': '+esc(O.quest.goal));
  }
  // The place: built the first time you walk in, far out in the dunes, from the place tool's plan (src/market-places.js): the Room
  // Builder makes the room and its catalog props, the mob catalog's creatures wander it, the Fabricator builds its custom props from
  // their descriptions (they arrive as they are finished), and its sky template replaces the market's sky while you are inside.
  const MARKET_LIGHT={sun:sun.intensity,sunColor:sun.color.getHex(),hemi:hemi.intensity};
  function buildPlace(ep){
    const spec=placeSpec(ep.place,ep.room.text,ep.room.seed);
    const B=createRoomBuild(spec);B.group.position.set(PLACE.x,0,PLACE.z);group.add(B.group);
    const r=mulberry32(ep.room.seed^0xc4ea);
    const P={build:B,spec,sky:createSky(ep.place.sky,ep.room.seed),creatures:[],fab:[],fabNote:'',done:false,rng:r};
    if(P.sky){P.sky.mesh.visible=false;group.add(P.sky.mesh)}
    const info=B.info,round=info.shape==='round';
    // a free spot on the floor, in the room's own coordinates
    P.spot=(rad)=>{
      for(let i=0;i<60;i++){
        let x,z;
        if(round){const a=r()*Math.PI*2,d=Math.sqrt(r())*(info.w/2-0.8-rad);x=Math.cos(a)*d;z=Math.sin(a)*d}
        else{x=(r()*2-1)*(info.w/2-0.8-rad);z=(r()*2-1)*(info.d/2-0.8-rad)}
        if(Math.hypot(x-info.spawn.x,z-info.spawn.z)<2+rad||Math.hypot(x-info.exit.x,z-info.exit.z)<1.6+rad)continue;
        if(info.colliders.some(c=>c.r!==undefined?Math.hypot(x-c.x,z-c.z)<c.r+rad:Math.abs(x-c.x)<c.hw+rad&&Math.abs(z-c.z)<c.hd+rad))continue;
        return {x,z};
      }
      return null;
    };
    (async()=>{
      for(const p of B.phases)await p.run();
      if(EP.build!==P)return;
      // the mob catalog's creatures, wandering
      for(const c of ep.place.creatures){
        const def=CREATURES[c.id];if(!def||!ASSETS[c.id])continue;
        for(let k=0;k<c.count;k++){
          let m;try{m=ASSETS[c.id].build({variant:k%2,seed:ep.room.seed+k})}catch{continue}
          if(!m||!m.isObject3D)continue;
          const at=P.spot(def.r);if(!at)break;
          m.scale.multiplyScalar(def.scale);
          const y=def.move==='fly'?1.6+r()*2:def.move==='float'?1+r()*1.6:0;
          m.position.set(at.x,y,at.z);B.group.add(m);
          P.creatures.push({m,def,x:at.x,z:at.z,y,tx:at.x,tz:at.z,wait:r()*3,ph:r()*10,speed:0,face:r()*6.28,pose:typeof m.userData.pose==='function'});
        }
      }
      P.done=true;
      // the Fabricator's custom props, as each one is finished
      if(!ep.place.fabricate.length)return;
      if(!o.fabricateProp){P.fabNote='The custom props need the Fabricator, which this game can\'t reach here.';return}
      for(const f of ep.place.fabricate){
        for(let k=0;k<f.count;k++){
          let got;try{got=await o.fabricateProp(f.prompt)}catch(e){P.fabNote='The Fabricator could not build "'+f.prompt+'": '+(e?.message||'it was unavailable')+'.';break}
          if(EP.build!==P||!got?.mesh)return;
          const mesh=got.mesh,s=got.scale||1;mesh.scale.setScalar(s);
          const box=new THREE.Box3().setFromObject(mesh),size=box.getSize(new THREE.Vector3());
          const rad=Math.max(0.3,Math.max(size.x,size.z)/2),at=P.spot(rad);if(!at)break;
          mesh.position.set(at.x,-box.min.y,at.z);mesh.rotation.y=r()*Math.PI*2;B.group.add(mesh);
          info.colliders.push({x:at.x,z:at.z,r:rad*0.8});P.fab.push({mesh,prompt:f.prompt});
          if(S.inPlace)say('The Fabricator finished '+f.prompt+'.',2.5);
        }
      }
    })();
    return P;
  }
  function skyIn(){
    const P=EP.build,T=SKIES[EP.ep.place.sky];
    dome.visible=clouds.visible=sunDisc.visible=false;if(P.sky)P.sky.mesh.visible=true;
    S.marketFog=scene.fog;S.marketBg=scene.background;
    scene.fog=new THREE.Fog(T.fog.color,T.fog.near,T.fog.far);scene.background=new THREE.Color(T.roof?T.fog.color:T.horizon);
    sun.intensity=T.light.sun;sun.color.setHex(T.light.sunColor);hemi.intensity=MARKET_LIGHT.hemi*T.light.ambient;
  }
  function skyOut(){
    dome.visible=clouds.visible=sunDisc.visible=true;if(EP.build?.sky)EP.build.sky.mesh.visible=false;
    if(S.marketFog!==undefined){scene.fog=S.marketFog;scene.background=S.marketBg}
    sun.intensity=MARKET_LIGHT.sun;sun.color.setHex(MARKET_LIGHT.sunColor);hemi.intensity=MARKET_LIGHT.hemi;
  }
  function stepPlace(dt){
    const P=EP.build;if(!P)return;
    P.build.update(S.t);
    if(!S.inPlace)return;
    const b=walker.b;
    if(P.sky){P.sky.mesh.position.set(b.x,0,b.z);const f=P.sky.update(S.t,dt);sun.intensity=SKIES[EP.ep.place.sky].light.sun+f*3}
    const info=P.build.info,lx=b.x-PLACE.x,lz=b.z-PLACE.z;
    for(const c of P.creatures){
      const walk=c.def.move==='walk';
      if(c.wait>0){c.wait-=dt;c.speed=Math.max(0,c.speed-dt*2)}
      else{
        const dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);
        if(d<0.3){const at=P.spot(c.def.r);if(at){c.tx=at.x;c.tz=at.z}c.wait=walk?1+P.rng()*4:0}
        else{const v=(walk?0.9:1.6)*Math.min(1,d);c.x+=dx/d*v*dt;c.z+=dz/d*v*dt;
          const want=Math.atan2(dx,dz);let df=want-c.face;df=Math.atan2(Math.sin(df),Math.cos(df));c.face+=df*Math.min(1,dt*4);c.speed=Math.min(1,c.speed+dt*2)}
      }
      // walkers keep out of your way
      if(walk){const ex=c.x-lx,ez=c.z-lz,e=Math.hypot(ex,ez),lim=c.def.r+0.45;if(e<lim&&e>1e-3){c.x=lx+ex/e*lim;c.z=lz+ez/e*lim}}
      const bob=walk?0:Math.sin(S.t*1.3+c.ph)*0.25;
      c.m.position.set(c.x,c.y+bob,c.z);c.m.rotation.y=c.face;
      if(c.pose)try{c.m.userData.pose(S.t+c.ph,{phase:S.t+c.ph,speed:c.speed,pace:c.speed,flap:1,awake:1})}catch{c.pose=false}
    }
    void info;
  }
  function enterPlace(){
    const ep=EP.ep;if(!ep)return;
    EP.build??=buildPlace(ep);
    close();S.inPlace=true;const sp=EP.build.build.info.spawn;walker.b.x=PLACE.x+sp.x;walker.b.z=PLACE.z+sp.z;S.yaw=sp.yaw;
    skyIn();
    o.snd('door');say((ep.place.description||ep.room.short[0].toUpperCase()+ep.room.short.slice(1)+'.')+' Tracks of '+ep.mob.name+' lead back toward the pit.',4.5);
    if(!(C.made&&quest({kind:'visit',where:PLACE_ID})))narrateNow('enter');
    discover(C,'mobs',ep.mob.id,SEEN);save();
  }
  function leavePlace(){S.inPlace=false;S.since=S.t;skyOut();walker.b.x=TENT.x-3.6;walker.b.z=TENT.z+0.6;S.yaw=-Math.PI/2;o.snd('door')}
  function disposePlace(){const P=EP.build;if(!P)return;if(S.inPlace)leavePlace();P.build.dispose();for(const f of P.fab)f.mesh.geometry.dispose();if(P.sky){P.sky.mesh.removeFromParent();P.sky.dispose()}EP.build=null}
  function placeCollide(b){
    const info=EP.build.build.info,R=info.shape==='round'?info.w/2:0,x=b.x-PLACE.x,z=b.z-PLACE.z,q={x,z},m=0.4;
    if(R){const d=Math.hypot(q.x,q.z),lim=R-m;if(d>lim){q.x*=lim/d;q.z*=lim/d}}
    else{q.x=clamp(q.x,-info.w/2+m,info.w/2-m);q.z=clamp(q.z,-info.d/2+m,info.d/2-m)}
    for(const c of info.colliders){
      if(c.r!==undefined)pushCircle(q,c.x,c.z,c.r+0.3);
      else{const dx=q.x-c.x,dz=q.z-c.z,px=c.hw+0.3-Math.abs(dx),pz=c.hd+0.3-Math.abs(dz);if(px>0&&pz>0){if(px<pz)q.x+=Math.sign(dx||1)*px;else q.z+=Math.sign(dz||1)*pz}}
    }
    b.x=q.x+PLACE.x;b.z=q.z+PLACE.z;
  }
  const nearExit=b=>EP.build&&Math.hypot(b.x-PLACE.x-EP.build.build.info.exit.x,b.z-PLACE.z-EP.build.build.info.exit.z)<1.6;
  // the episode's script, as the Storyteller shows it: the opening, each step's moment and where it sends you, losing, and the end
  function scriptBody(ep){
    const sc=ep.script,q=questOf('ep-quest'),line=(k,v)=>'<br><small><b>'+k+':</b> '+v+'</small>';
    return '<b>'+esc(ep.title)+'</b>'+line('Opening',esc(sc.intro)+' <i>'+esc(sc.start)+'</i>')+
      sc.scenes.map((x,i)=>line((i+1)+'. '+esc(q?.steps.find(y=>y.id===x.step)?.text||'A step'),esc(x.narrate)+(x.direct?' <i>'+esc(x.direct)+'</i>':''))).join('')+
      line('If you lose in the pit',esc(sc.lose))+line('The end',esc(sc.outro))+
      '<br><small>'+(ep.from.script==='ai'?'The Dungeon AI wrote this script, and says it in its own words as you play.':'The caravan master wrote this script from the story. With the Dungeon AI on, the narrator says it in its own words.')+'</small>';
  }
  function storyPanel(){
    const title='The Storyteller',who='the caravan master';
    if(!signed())return {title,who,line:'"Stories are for crawlers with names. Sign at the registry, then come sit by the fire."',rows:[{label:'Step back',act:close}]};
    const busy=EP.making||EP.planning;
    if(busy){const steps=EP.making?EPISODE_STEPS:EP.planning.steps;
      return {title,who,line:EP.making?'"Give me a moment. The good ones take a while to remember."':'"Let me think that through."',
        body:steps.map((t,i)=>(i<busy.step?'✓ ':i===busy.step?'… ':'○ ')+esc(t)).join('<br>')+'<br><small>The Dungeon AI is working on: '+esc(busy.text)+'</small>',
        rows:[{label:'Step back (it keeps going)',act:close}]}}
    // a typed line goes to whichever of these asked for it
    const typing=S.typing&&['episode','plan','revise'].includes(S.writing)?S.writing:null;
    const box=hint=>'<input id="bzSay" class="bz-say" type="text" maxlength="'+MAX_PROMPT+'" autocomplete="off" spellcheck="false" placeholder="'+hint+'">';
    const input=typing==='episode'?box('What should the story be about? Press Enter'):typing==='plan'?box('Your idea, in a few words. Press Enter'):typing==='revise'?box('What should change? Press Enter'):'';
    const typeRow=(kind,label,send)=>({label:typing===kind?send:label,act:()=>{if(typing===kind)sendTyped();else{S.writing=kind;S.typing=true;S.focusSay=true}}});
    const quick=typeRow('episode','Tell me a story about…','Tell it'),plan=typeRow('plan','Plan one with me…','Start planning');
    const surprise={label:'Surprise me',act:()=>makeStory('')};
    // plan mode: the plan, and ways to change it
    if(EP.plan){
      const p=EP.plan;
      return {title,who:'planning an episode',line:'"Here is how I see it. Tell me what to change, or say the word and I\'ll send for the caravan."',
        body:planBody(p)+input,rows:[
          {label:'Build this episode',act:()=>makeStory(null,p)},
          typeRow('revise','Change something…','Send the change'),
          {label:'A different take',act:()=>startPlan(p.idea,(p.take|0)+1)},
          {label:'Drop the plan',act:()=>{EP.plan=null;D.plan=null;S.sub='';save()}},
          {label:'Step back',act:close}]};
    }
    const ep=EP.ep;
    if(!ep)return {title,who,line:'"Every caravan brings a story. Tell me what kind you want, and the next one will bring it to the market."',
      body:input+'<small>Tell me, and the Dungeon AI makes it all at once. Plan it with me, and you see the plan first and change what you like.</small>',rows:[quick,plan,surprise,{label:'Step back',act:close}]};
    const q=questOf('ep-quest'),st=epQuestState();
    const fab=ep.place.fabricate.map(f=>esc(f.prompt)).join(', ');
    const body='<b>'+esc(ep.title)+'</b><br>'+esc(ep.hook)+'<br><small>In the yard: '+ep.npcs.map(n=>esc(n.name)+', '+esc(n.role)).join('; ')+'</small>'+
      '<br><small>The place: '+esc(ep.room.size)+', '+esc(ep.room.sky).toLowerCase()+(fab?'; the Fabricator builds '+fab:'')+'</small>'+
      (EP.build?.fabNote?'<br><small>'+esc(EP.build.fabNote)+'</small>':'')+
      (q?'<br>'+q.steps.map(x=>(stepsDone(C,q.id).includes(x.id)?'✓ ':'○ ')+esc(x.text)).join('<br>'):'')+
      (S.confirmNew?'<br><small>A new story ends this one, and its people, treasures and place go with the caravan.</small>':'')+input;
    if(S.scriptView)return {title,who:'the script of '+ep.title,line:'"Every story needs a voice. This is what mine will say."',body:scriptBody(ep),
      rows:[{label:'Back to the story',act:()=>{S.scriptView=false}},{label:'Step back',act:close}]};
    const rows=[];
    if(st===undefined&&q)rows.push({label:'Take the job',act:()=>{takeQuest(C,'ep-quest');o.snd('key');save();drawBoard()}});
    rows.push({label:'Go to '+esc(ep.room.short)+' (the blue tent)',act:enterPlace});
    if(st==='taken')rows.push({label:'What should I do next?',act:()=>{if(!narratorOn())S.sub='The narrator is off. Turn it on below.';else narrateNow('ask')}});
    rows.push({label:'Read the script',act:()=>{S.scriptView=true}});
    rows.push({label:'Narrator: '+(narratorOn()?'on':'off'),act:()=>{D.narrator=!narratorOn();N.line='';o.snd('key');save()}});
    if(S.confirmNew)rows.push(quick,plan,surprise,{label:'Keep this story',act:()=>{S.confirmNew=false;S.writing=null;S.typing=false}});
    else rows.push({label:'Start a new story…',act:()=>{S.confirmNew=true;o.snd('key')}});
    rows.push({label:'Step back',act:close});
    return {title,who,line:st==='paid'?'"That one is told. Want another?"':'"'+ep.title+'. Go on, the story will not finish itself."',body,rows};
  }
  {const p=cleanPlan(D.plan);EP.plan=p;if(!p)D.plan=null}
  {const ep=cleanEpisode(D.episode);if(ep)startEpisode(ep,false);else D.episode=null}
  if(!A.watching&&settleQuests(C).length)drawBoard();   // (kept with the next save: a room being built writes nothing)
  /* ---------- Gossip (src/gossip.js; the market's book is src/market-gossip.js) ---------- */
  // Everyone here has a profile that grows each visit you talk with them (a line of their story, a tie, then their nature),
  // and a web of ties to the others. What they see and what you tell them passes along those ties a round at a time: one
  // round every GOSSIP_ROUND seconds while you are here, and a few to catch up for the time you were away. Each one's nature
  // (talker or shy, tight-lipped, memory, wits, charm) decides how much they pass on, fish out of others and keep.
  // Leads in the news tell you about the board's jobs and how to finish them. It all saves with the market (D.gossip).
  const GOSSIP_ROUND=40;
  {
    const book=marketBook(Object.fromEntries(Object.entries(PERSONAS).filter(([,P])=>!P.episode)));
    const cast=EP.ep?addCast(book,EP.ep.npcs,EP.ep):[];
    D.gossip=cleanGossip(D.gossip,book);
    GW=gossipWeb(book,D.gossip,{rng:dice,crawler:()=>C.name,
      skip:it=>it.lead&&it.q&&questState(C,it.q)==='paid'});   // a lead for a job already paid is old news
    if(!A.watching){
      GW.seed(book.rumors);GW.seed(cast);
      // the brass lamp: whoever stands nearest its hiding spot saw it set down; older sightings no longer hold
      const i=LAMP_SPOTS.indexOf(lampSpot),r=lampRumor(i);
      GW.forget(k=>!k.startsWith('lead-lamp-spot-')||k===r.key);
      const near=nearestPerson(lampSpot[0],lampSpot[1]);if(near)GW.learn(near,r);
    }
    repBook=marketRepBook(Object.fromEntries(Object.keys(book.people).map(id=>[id,PERSONAS[id]])));
    D.rep=cleanReputation(D.rep,repBook);
    REP=reputation(repBook,D.rep,{rng:dice,web:GW,name:id=>id==='crawler'?C.name:GW.nameOf(id)});
  }
  function nearestPerson(x,z){
    let best=null,bd=Infinity;
    for(const st of Object.values(STATIONS)){if(!st.pid||st.episode||st.patrol)continue;const d=Math.hypot(st.at[0]-x,st.at[2]-z);if(d<bd){bd=d;best=st.pid}}
    return best;
  }
  // someone saw something: they know it first hand, and it starts going round. Deeds that count for or against the crawler go
  // through deed() below instead; either way, kind or unkind news (tone) nudges how the people who hear it feel about you.
  function witness(id,text,{key=''}={}){
    if(!GW||A.watching||!PERSONAS[id])return;
    GW.learn(id,{key:key||text.toLowerCase(),text,about:'crawler'});save();
  }
  function gossiped(list){
    for(const {to,n} of list){const it=D.gossip.news[n],P=PERSONAS[to];
      if(it?.a==='crawler'&&it.tone&&P)nudgeFeeling(C,P.merchant||to,it.tone)}
  }
  const shortOf=pid=>GW?GW.shortOf(pid):PERSONAS[pid]?.name||'';

  /* ---------- Reputation: deeds, what a score changes, and the Watch (src/reputation.js, src/market-watch.js) ---------- */
  const records=()=>!!REP&&!A.watching&&C.made;
  const myScore=()=>records()?REP.score('crawler'):0;
  const myWanted=()=>records()?REP.wanted('crawler'):0;
  const mine=()=>({level:myWanted(),bounty:records()?REP.bounty('crawler'):0});
  const WANTED_NEWS=['The Watch has lost interest in you.','The Market Watch is keeping an eye on you.',
    'You are wanted by the Market Watch. Your face is going up on the walls.','You are an enemy of the state. Every wall in the market knows it.'];
  let lastLaw=mine();
  // say what changed: a crime worked out or booked, or the wanted level
  function lawNews(found=[]){
    const now=mine(),out=[];
    for(const d of found)if(d.by==='crawler'){
      out.push(shortOf(d.to)+' worked out it was you.');
      if(STALL_MERCHANTS.includes(d.to))sour(d.to,3);
    }
    if(now.level!==lastLaw.level)out.push(WANTED_NEWS[now.level]);
    else if(now.bounty>lastLaw.bounty)out.push('The Watch has heard. Your bounty is '+now.bounty+' gems.');
    lastLaw=now;
    if(out.length)say(out.join(' '),4);
    posterState();
  }
  function posterState(){
    const {level,bounty}=mine();
    posters.show(level<2?null:{face:posterFace({appearance:o.load?.('appearance',0),jacketColor:o.load?.('jacketColor',0),face:o.load?.('face',null)}),
      name:C.name,crimes:REP.crimesOf('crawler').map(k=>CRIME_NAMES[k]),bounty,enemy:level>=3});
  }
  // something the crawler did; nothing is recorded while watching or before signing the registry
  function deed(d){
    if(!records())return null;
    const r=REP.deed(d);lawNews();save();return r;
  }
  // a new name in the registry: the market's news about the old one, their standing and their bounty end with their page
  function forgetOldCrawler(){
    if(GW){const old=new Set(Object.values(D.gossip.news).filter(n=>n.a==='crawler').map(n=>n.k));GW.forget(k=>!old.has(k))}
    forgetCrawler(D.rep);guards.end();lastLaw=mine();posterState();
  }
  // gossip has gone round n times: reputation goes round as often
  function lawRounds(n){if(!records())return;lawNews(REP.tick(n).found)}
  function sour(pid,n){C.npc??={};const m=C.npc[pid]??={feel:0,met:0,haggled:0,secret:false};m.feel=Math.max(-5,Math.min(5,(m.feel|0)-n))}
  // everyone with a name, where they are now (some stations are not named for their person: 'boxes' is Ketch's)
  const stationOf=pid=>Object.values(STATIONS).find(st=>st.pid===pid);
  const whereIs=pid=>{const st=stationOf(pid);return st.who?[st.who.x,st.who.z]:[st.at[0],st.at[2]]};
  const away=(pid,x,z)=>{const [px,pz]=whereIs(pid);return Math.hypot(px-x,pz-z)};
  const whoIsNear=(x,z,r)=>Object.values(STATIONS).filter(st=>st.pid&&st.pid!=='pellam').map(st=>st.pid).filter(id=>away(id,x,z)<=r);
  const closest=(x,z)=>whoIsNear(x,z,Infinity).sort((a,b)=>away(a,x,z)-away(b,x,z))[0]||'';
  // prices go by the crawler's standing; a hated one gets no trade
  const trades=()=>willTrade(myScore());
  const standingTag=(cost,base)=>cost<base?' (friend\'s price)':cost>base?' (they don\'t trust you)':'';
  function priced(base){
    const cost=Math.max(1,Math.round(base*priceFactor(myScore())));
    return {cost,tag:standingTag(cost,base)};
  }
  const NO_TRADE='"I don\'t sell to your kind of trouble."';
  const JOB_FOR={lamp:'teb',pit:'gravel',oasis:'gravel',haggle:'ossi',spell:'vernon'};

  /* ---------- gifts and trouble at the stalls ---------- */
  const rigged=[];   // fixed d20s for the walk test
  const d20For=s=>rigged.length?rigged.shift():d20(dice,C,s);
  const lately=(id,k)=>Date.now()-(D.trouble[id]?.[k]||0)<AGAIN||!!S.visit[id]?.[k];
  const did=(id,k)=>{(D.trouble[id]??={})[k]=Date.now();(S.visit[id]??={})[k]=1};
  const haggleWait=id=>waitLeft(D.trouble[id]?.haggle,Date.now(),AGAIN);
  // people within r of a stallholder, the walking crowd too (to watch is enough), at most 4
  const eyes=(id,r)=>{const p=stationOf(id).who;return Math.min(4,folk.filter(f=>f!==p&&Math.hypot(f.x-p.x,f.z-p.z)<=r).length)};
  const witnessesAt=(id,r)=>{const p=stationOf(id).who;return [id,...whoIsNear(p.x,p.z,r).filter(w=>w!==id)]};
  const rolled=(r,m,dc)=>'You roll '+r+' '+fmtMod(m)+' = '+(r+m)+' against '+dc+'. ';
  function giveGift(id){
    if(lately(id,'gift')){S.sub='You have given enough for now.';return}
    if(!o.spendGems?.(1)){S.sub='You do not have a gem to give.';o.snd('key');return}
    did(id,'gift');count(C,'gemsSpent',1);o.snd('gem');
    C.npc??={};const m=C.npc[id]??={feel:0,met:0,haggled:0,secret:false};m.feel=Math.min(5,(m.feel|0)+1);
    merchantSays(id,id==='ketch'?'"Why, thank you, dear. That is kindly done."':id==='teb'?'"For me? Oh. The lamps and I thank you."':'"A present! I will tell absolutely everyone."');
    deed({kind:'charity',to:id,text:C.name+' gave '+shortOf(id)+' a gift',witnesses:witnessesAt(id,6)});
  }
  function steal(id){
    if(lately(id,'steal'))return;did(id,'steal');
    const near=eyes(id,5),dc=10+(GW?GW.traits(id).wits:3)+near,m=statMod(C,'DEX'),r=d20For('DEX');
    if(r+m>=dc){
      const gems=1+Math.floor(dice()*3);o.rewardGems?.(gems);o.snd('gem');
      S.sub=rolled(r,m,dc)+'You slip '+gems+' gem'+(gems>1?'s':'')+' away. Nobody seems to notice.';
      deed({kind:'steal',to:id,text:C.name+' stole from '+shortOf(id)});
    }else{
      o.snd('key');sour(id,3);S.sub=rolled(r,m,dc)+'You are caught with your hand out. You get nothing.';
      merchantSays(id,id==='ketch'?'"Take your fingers out of my things, dear. Now."':id==='teb'?'"Oh. Oh, no. I saw that."':'"Thief! Do not think I will forget that!"');
      deed({kind:'steal',to:id,text:C.name+' tried to steal from '+shortOf(id),witnesses:witnessesAt(id,6)});
    }
    S.trouble='';save();
  }
  function roughUp(id){
    if(lately(id,'rough'))return;did(id,'rough');
    const dc=11+eyes(id,5),m=statMod(C,'STR'),r=d20For('STR'),p=stationOf(id).who;
    p.talk=0;sour(id,4);
    if(r+m>=dc){
      const gems=2+Math.floor(dice()*3);o.rewardGems?.(gems);o.snd('gem');
      S.sub=rolled(r,m,dc)+shortOf(id)+' hands over '+gems+' gems. Everyone saw.';
      merchantSays(id,'"Take it, then. Take it and go."');
      deed({kind:'rob',to:id,text:C.name+' robbed '+shortOf(id),witnesses:witnessesAt(id,8)});
    }else{
      o.snd('key');S.sub=rolled(r,m,dc)+shortOf(id)+' shakes you off and shouts. You get nothing.';
      merchantSays(id,'"Get your hands off me! Watch! Somebody!"');
      deed({kind:'hurt',to:id,text:C.name+' shoved '+shortOf(id)+' around',witnesses:witnessesAt(id,8)});
    }
    S.trouble='';save();
  }
  // the rows a stall adds, and the submenu that takes the panel over
  function stallRows(id){
    if(!records())return [];
    return [{label:'Give a gift (1 gem)'+(lately(id,'gift')?' (not again so soon)':''),off:lately(id,'gift')||purse()<1,act:()=>giveGift(id)},
      {label:'Make trouble…',act:()=>{S.trouble=id;S.sel=0;S.sub=''}}];
  }
  function troublePanel(id){
    const later=k=>lately(id,k)?' (not again so soon)':'';
    return {title:'Make trouble',who:shortOf(id),line:S.line,body:'<small>Stealing and hurting are remembered. If the Watch hears of it, there is a price on your head.</small>',rows:[
      {label:'Steal something (Dexterity '+fmtMod(statMod(C,'DEX'))+')'+later('steal'),off:lately(id,'steal'),act:()=>steal(id)},
      {label:'Rough them up (Strength '+fmtMod(statMod(C,'STR'))+')'+later('rough'),off:lately(id,'rough'),act:()=>roughUp(id)},
      {label:'Back',act:()=>{S.trouble='';S.sel=0}}]};
  }

  /* ---------- the alms bowl and the captain ---------- */
  function alms(n){
    if(!o.spendGems?.(n)){S.sub='You do not have '+n+' gems.';o.snd('key');return}
    count(C,'gemsSpent',n);o.snd('gem');
    const seen=closest(BOWL.x,BOWL.z),witnesses=seen?[seen]:[];
    deed({kind:'charity',text:C.name+' gave to the alms bowl',witnesses});
    if(n>=3)deed({kind:'help',text:C.name+' filled the alms bowl for the hungry',witnesses});
    S.sub=(n>1?'Three gems':'One gem')+' for whoever needs it.'+(seen?' '+esc(shortOf(seen))+' sees you.':'');save();
  }
  function almsPanel(){
    return {title:'Alms bowl',line:'',body:'<small>A brass bowl by the well. Whoever is hungry takes what they need.</small>',rows:[
      ...(records()?[1,3].map(n=>({label:'Give '+n+' gem'+(n>1?'s':''),off:purse()<n,act:()=>alms(n)})):[]),
      {label:'Step back',act:close}]};
  }
  function pay(){
    const owed=REP.bounty('crawler');if(!owed)return false;
    if(!o.spendGems?.(owed)){S.sub='You do not have '+owed+' gems.';o.snd('key');return false}
    count(C,'gemsSpent',owed);REP.payFine('crawler');o.snd('seal');return true;
  }
  function watchPanel(){
    const rows=[{label:'Talk…',act:startTalk}];
    if(records()){
      const bounty=REP.bounty('crawler'),score=REP.score('crawler');
      rows.push({label:'Ask what the Watch knows about you',act:()=>{
        const level=REP.wanted('crawler'),crimes=REP.crimesOf('crawler').map(k=>CRIME_NAMES[k]);
        S.line=level?'"Let us see. Yes, there you are."':'"Nothing against your name, crawler. Keep it that way."';S.voiced='';
        S.sub=esc(['Nothing outstanding','Watched','Wanted','Enemy of the state'][level]+'. Bounty: '+bounty+' gems.'+(crimes.length?' On the ledger: '+crimes.join(', ')+'.':''));
      }});
      if(bounty)rows.push({label:'Pay the fine ('+bounty+' gem'+(bounty>1?'s':'')+')',off:purse()<bounty,act:()=>{
        if(!pay())return;S.line='"Paid. I cross the line out, and it is over."';S.voiced='';guards.end();lawNews();save()}});
      else if(score<0)rows.push({label:'Make amends (3 gems)',off:purse()<3,act:()=>{
        if(!o.spendGems?.(3))return;count(C,'gemsSpent',3);o.snd('seal');S.line='"A good start. The ledger notices."';S.voiced='';
        deed({kind:'amends',to:'sabra',text:C.name+' made amends with the Watch',witnesses:['sabra']})}});
    }
    rows.push({label:'Goodbye',act:close});
    return {title:'Captain Sabra',who:'the Market Watch',line:S.line||'"Crawler. Anything to report, or only to confess?"',body:'',rows};
  }
  // Dorrin has held on long enough: the fine comes out of the purse (never below nothing), and you are set down by the post
  function caught(){
    const owed=REP.bounty('crawler'),took=Math.min(owed,purse());
    if(took&&o.spendGems?.(took))count(C,'gemsSpent',took);
    REP.payFine('crawler');close();
    walker.b.x=SET_DOWN.x;walker.b.z=SET_DOWN.z;walker.b.vx=walker.b.vz=0;S.yaw=Math.atan2(POST.x-SET_DOWN.x,-(POST.z-SET_DOWN.z));
    o.snd('seal');lastLaw=mine();posterState();
    say((took<owed?'Caught. Dorrin takes all you have, '+took+' gem'+(took===1?'':'s')+', and calls it settled.':'Caught. Dorrin takes '+took+' gem'+(took===1?'':'s')+' for your fine.')+' He walks you to the Watch post.',5);
    save();
  }
  // now and then someone you pass has something to say about you
  function remarks(moved){
    if(!records()||S.ex?.busy||S.station||S.inPlace||!moved||S.t<S.remarkAt)return;
    S.remarkAt=S.t+5;
    const tier=tierOf(myScore()),lines=REMARKS[tier];if(!lines)return;
    const b=walker.b,near=whoIsNear(b.x,b.z,3.5).filter(id=>personLanguages(id).includes(DEFAULT_LANGUAGE)&&!['sabra','dorrin'].includes(id));
    if(!near.length||dice()>0.4)return;
    S.remarkAt=S.t+60;say(shortOf(near[0])+': "'+lines[Math.floor(dice()*lines.length)]+'"',3.5);
  }
  // the crawler heard a piece of news: what it shows them, and any job it is a lead for
  function heardNews(pid,news){
    const it=news.item,notes=[];
    if(news.tie)notes.push('Now you know: '+GW.tieLine(news.tie,pid)+'.');
    if(it.lead&&it.q){const st=questState(C,it.q),q=questOf(it.q);
      if(st===undefined&&q)notes.push('There is a job about this on the board.');
      else if(st==='taken'&&q)notes.push('A lead for '+q.name+'. It is in Quests on your P.H.O.N.E.')}
    S.sub=notes.map(esc).join(' ');
    if(C.made)quest({kind:'hear',what:it.k});
    save();
  }
  const dots=n=>'●'.repeat(n)+'○'.repeat(5-n);
  const standingText=s=>reputationLabel(s)+' ('+(s>0?'+':'')+s+')';
  // the crawler's own standing and each faction's view, for the People page
  function standingHtml(){
    if(!records())return '';
    const v=reputationView(D.rep,repBook,{name:C.name}),b=REP.bounty('crawler'),level=REP.wanted('crawler');
    return '<p><b>Your standing:</b> '+esc(standingText(v.standing.score))+'<br><small>'+
      esc((level?['','Watched','Wanted','Enemy of the state'][level]:'Not wanted')+' · Bounty: '+b+' gem'+(b===1?'':'s'))+'</small></p><ul>'+
      v.factions.map(f=>'<li><div><strong>'+esc(f.name)+'</strong><small>'+esc(standingText(f.score))+(f.note?' · '+esc(f.note):'')+'</small></div></li>').join('')+'</ul>';
  }
  // a profile as the crawler knows it, with the part of the web around them
  function profileHtml(pid,{web=true}={}){
    const k=knownPerson(GW,C,pid);if(!k)return '';
    const p=k.profile,told=k.learned;
    const theirs=REP&&p.met?REP.standing(pid).score:null;
    return '<span class="bz-profile"><small><b>'+esc(p.name)+'</b>, '+esc(p.role)+(p.met?' · met '+p.met+' time'+(p.met===1?'':'s'):' · not met yet')+'</small>'+
      (theirs===null?'':'<br><small>Standing: '+esc(standingText(theirs))+'</small>')+
      (told.length?'<br><small>'+told.map(esc).join(' ')+'</small>':'')+
      (p.traits.length?'<br><small>'+p.traits.map(t=>esc(t.name)+' '+dots(t.score)).join(' · ')+'</small>':'')+
      (k.secret?'<br><small>Their secret: '+esc(k.secret)+'</small>':'')+
      (p.ties.length?'<br><small>'+p.ties.map(t=>esc(t.line)).join(' · ')+'</small>':'')+
      (p.more?'<br><small>More to learn as you get to know them.</small>':'')+
      (web?webSvg(GW.web(),{center:pid,size:180}):'')+'</span>';
  }
  posterState();   // a crawler who came back wanted finds the posters still up
  /* ---------- the Crawler app on the P.H.O.N.E.: the crawler's sheet, gear, spells, abilities, skills, stats and the libraries ---------- */
  // Market only: the room gives the phone this app while you are in the market (o.phoneApp), and takes it back when you leave.
  const STAT_PAGES=['Overview','Standout moments','Attacks and spells','Fighting','Talking and trading','Dice','Play style'];
  const RANGED=['aimed'];
  const sv=k=>Math.floor(+C.stats?.[k]||0);
  const pair=(a,b)=>'<small>'+a+'</small> <b>'+b+'</b>';
  const APP_PAGES=[['sheet','Sheet'],['quests','Quests'],['people','People'],['gear','Gear'],['upgrades','Upgrades'],['spells','Spells'],['abilities','Abilities'],['skills','Skills'],['stats','Stats'],['library','Library']];
  const KIND_NOTE={roll:'Roll skill: each passed check earns 5 skill XP.',knowledge:'Knowledge: grows only from skill XP you spend.',trade:'Trade: earns skill XP as you buy.'};
  const PA={page:'sheet',skill:0,stat:0,lib:'items',show:null,note:''};
  const btn=(act,label,{on=false,off=false}={})=>'<button type="button" data-act="'+esc(act)+'"'+(on?' aria-pressed="true"':'')+(off?' disabled':'')+'>'+label+'</button>';
  const lines=list=>list.map(l=>'<small>'+esc(l)+'</small>').join('');
  function statsBody(page){
    const st=C.stats||{};
    if(page===0)return TILES.map(([k,label])=>pair(esc(label),tileValue(C,k).toLocaleString())).join(' · ');
    if(page===1){const m=st.moments||[];
      return m.length?m.map(x=>esc(x.text)+' <small>'+new Date(x.at).toLocaleDateString()+'</small>').join('<br>'):'<small>None yet. Final blows, natural 20s, level ups, won haggles and finished quests land here.</small>'}
    if(page===2){
      const out=[];
      for(const kind of ['attacks','spells','items'])for(const x of Object.values(st[kind]||{})){const l=sourceLine(x,kind);if(l)out.push('<b>'+esc(x.name||'?')+'</b> <small>'+esc(l)+'</small>')}
      return out.length?out.join('<br>'):'<small>Nothing yet. Attacks, hits and kills with each move and spell, and what your gear does, show here.</small>'}
    if(page===3){const f=sv('combatsFought'),top=Object.entries(st.killsByMob||{}).sort((a,b)=>b[1]-a[1]);
      return [pair('Bouts survived',f?sv('combatsSurvived')+' of '+f:'–'),pair('Rounds fought',sv('roundsFought')),pair('Turns taken',sv('turnsTaken')),
        pair('Knocked to 0 HP',sv('zeroHPDrops')),pair('Healing received',sv('healingReceived'))].join(' · ')+
        (top.length?'<br><small>Most beaten: '+top.map(([w,k])=>esc(w)+' ×'+k).join(', ')+'</small>':'')}
    if(page===4){const boxes=Object.entries(st.lootBoxesByTier||{}).filter(([,k])=>k>0);
      return [pair('Lines to people',sv('npcLines')),pair('Typed lines',sv('typedLines')),pair('Haggles won',sv('haggles')?sv('haggleWins')+' of '+sv('haggles'):'–'),
        pair('Gems earned',sv('gemsEarned')),pair('Gems spent',sv('gemsSpent')),pair('Spells and tomes bought',sv('itemsBought')),
        pair('Gear swaps',sv('gearSwaps')),pair('Quests finished',sv('questsFinished'))].join(' · ')+
        '<br><small>Loot boxes opened: '+(boxes.length?boxes.map(([t,k])=>esc(t)+' ×'+k).join(', '):'none yet')+'</small>'}
    if(page===5){const by=Object.entries(st.rollsByAbility||{}).sort((a,b)=>b[1]-a[1]);
      return [pair('d20 rolls',sv('d20Rolls')),pair('Average d20',sv('d20Rolls')?d20Average(C):'–'),pair('Natural 20s',sv('nat20s')),pair('Natural 1s',sv('nat1s')),
        pair('Rolled with disadvantage',sv('disadvantageRolls')),pair('Checks passed',sv('checksPassed')+' of '+(sv('checksPassed')+sv('checksFailed')))].join(' · ')+
        (by.length?'<br><small>Rolls by stat: '+by.map(([k,v])=>esc(k.toUpperCase())+' '+v).join(', ')+'</small>':'')}
    const tags=playStyleTags(C,[],RANGED);
    return (tags.length?tags.map(t=>'<b>'+esc(t)+'</b> <small>'+esc(PLAY_STYLE_RULES[t])+'</small>').join('<br>'):'<small>No clear style yet. Tags appear as you play.</small>')+
      '<br><small>How the game reads your play, from the DnD app. Upgrades will use it once they come to the market. Tags that compare you with a party need more than one crawler.</small>';
  }
  function itemCard(it,acts=''){return '<li><div><strong>'+esc(it.name)+'</strong><small>'+esc(it.rarity)+' · '+esc(slotName(it.equipSlot))+(it.upgrades?' · upgraded: '+esc(it.upgrades.join(', ')):'')+'</small>'+
    lines(itemLines(it))+lines((it.onHit||[]).map(describeUpgradeEffect))+lines((it.actions||[]).map(describeUpgradeEffect))+lines(it.strange||[])+(it.cost?.hp?'<small>Costs '+it.cost.hp+' HP each swing</small>':'')+
    '<small><i>'+esc(it.description)+'</i></small></div>'+acts+'</li>'}
  // upgrades (src/market-forge.js): items and spells earn upgrade XP from use; at each milestone the Dungeon AI offers three trees
  function upgradePage(){
    const keys=[...Object.values(C.gear||{}).map(id=>'item:'+id),...Object.keys(C.spells||{}).map(id=>'spell:'+id)].filter((k,i,a)=>a.indexOf(k)===i)
      .filter(k=>{const [t,id]=k.split(':');return upgradeKind(t==='spell'?spellOf(id):itemOf(id))!=='none'});
    if(!keys.length)return '<p>Wear a weapon, armor or a ring, or learn a spell. They earn upgrade XP as you use them, and at '+MILESTONES[0]+' XP the Dungeon AI offers you upgrades.</p>';
    return '<small>Weapons earn XP from damage and kills, armor from damage it soaks, rings and gear from rolls they boost, spells from casts, damage, healing and effects.</small><ul>'+keys.map(k=>{
      const [t,id]=k.split(':'),cur=t==='spell'?spellFor(C,id):gearOf(C,id),pr=upgradeProgress(C,k),next=upgradeNext(C,k),p=C.upgrades?.[k];
      let body='<small>'+pr.xp+' upgrade XP · tier '+pr.tier+(pr.next?' · next at '+pr.next:'')+' · '+pr.claimed+' upgrade'+(pr.claimed===1?'':'s')+'</small>'+
        (p?.steps||[]).map(st=>'<small>✓ '+esc(st.name)+': '+esc(st.effects.map(describeUpgradeEffect).join('; '))+(st.drawback?' · cursed: '+esc(describeDrawback(st.drawback)):'')+'</small>').join('');
      if(PA.meditating===k)body+='<p>'+esc(MEDITATING_TEXT)+'</p>';
      else if(next==='meditate')body+='<div class="phone-controls">'+btn('meditate:'+k,'Ask the Dungeon AI')+'</div>';
      else if(next==='pick')body+=p.trees.map((tr,i)=>'<h4>'+esc(tr.name)+'</h4>'+(tr.pitch?'<small><i>'+esc(tr.pitch)+'</i></small>':'')+
        tr.steps.map((st,j)=>'<small>'+(j+1)+'. '+esc(st.name)+': '+esc(st.effects.map(describeUpgradeEffect).join('; '))+(st.drawback?' · cursed: '+esc(describeDrawback(st.drawback)):'')+'</small>').join('')+
        '<div class="phone-controls">'+btn('tree:'+k+':'+i,'Pick '+esc(tr.name))+'</div>').join('');
      else if(next==='claim'){const tr=p.trees[p.pick],st=tr.steps[p.steps.length-p.at];
        body+='<small>Next on '+esc(tr.name)+': '+esc(st.name)+' ('+esc(st.effects.map(describeUpgradeEffect).join('; '))+(st.drawback?'; cursed: '+esc(describeDrawback(st.drawback)):'')+')</small><div class="phone-controls">'+btn('claim-up:'+k,'Claim '+esc(st.name))+'</div>'}
      return '<li><div><strong>'+esc(cur.name)+'</strong>'+body+'</div></li>'}).join('')+'</ul>';
  }
  function appPage(){
    const p=PA.page;
    if(p==='sheet'){
      const r=raceOf(C.race),j=jobOf(C.job),next=C.level<MAX_LEVEL?LEVEL_XP[C.level]:null;
      return '<div class="phone-heading"><div><h3>'+esc(C.name)+'</h3><small>Level '+C.level+' '+esc(r.name)+' '+esc(j.name)+' · '+C.xp+(next?' / '+next:'')+' XP</small></div></div>'+
        '<ul>'+STATS.map(st=>'<li><span>'+STAT_NAMES[st]+'</span><b>'+stat(C,st)+' ('+fmtMod(mod(stat(C,st)))+')</b></li>').join('')+
        '<li><span>Hit points</span><b>'+maxHp(C)+'</b></li><li><span>Mana</span><b>'+maxMana(C)+'</b></li><li><span>Armor</span><b>'+armorClass(C)+'</b></li>'+
        '<li><span>Bouts</span><b>'+(C.bouts?.won|0)+' won, '+(C.bouts?.lost|0)+' lost</b></li>'+
        '<li><span>Skill XP to spend</span><b>'+skillXpToSpend(C)+'</b></li></ul>'+
        '<small>Languages: '+esc(crawlerLanguages(C).map(languageName).join(', '))+'</small>'+
        (C.backstory&&Object.keys(C.backstory).length?'<h4>Story</h4>'+BACKSTORY_QUESTIONS.filter(q=>C.backstory[q.key]).map(q=>'<small>'+esc(q.label)+': '+esc(C.backstory[q.key])+'</small>').join(''):'');
    }
    if(p==='quests'){
      const mine=allQuests().filter(q=>questState(C,q.id));
      if(!mine.length)return '<p>No jobs yet. Take one from the board across from the registry.</p>';
      const ask=EP.ep&&epQuestState()==='taken'&&narratorOn()?'<div class="phone-controls"><small>'+esc(EP.ep.title)+'</small>'+btn('narrator','Ask the narrator what to do')+'</div>':'';
      return '<ul>'+mine.map(q=>{const st=questState(C,q.id),ready=st==='done'||st==='paid';
        return '<li><div><strong>'+esc(q.name)+'</strong><small>'+(st==='paid'?'Paid':st==='done'?'Done: collect '+q.gems+' gems and '+q.xp+' XP at the board':'In progress')+'</small>'+
          q.steps.map(x=>'<small>'+(stepsDone(C,q.id).includes(x.id)?'✓ ':'○ ')+esc(x.text)+'</small>').join('')+
          (GW&&st==='taken'?GW.leadsFor(q.id).map(t=>'<small>Heard: '+esc(t)+'</small>').join(''):'')+
          q.rewards.map(r=>{const it=itemOf(r.item),got=rewardsClaimed(C,q.id).includes(r.id);
            return '<div class="phone-controls"><small>'+esc(it?.name||'?')+' · '+r.tier+'</small>'+(got?'<small>Claimed</small>':btn('claim:'+q.id+':'+r.id,'Claim',{off:!ready}))+'</div>'}).join('')+
          '</div></li>'}).join('')+'</ul>'+ask;
    }
    if(p==='gear'){
      cleanGear(C);
      const slots=EQUIP_SLOTS.map(([id,name])=>{const it=itemOf(C.gear[id]);
        const g=it&&gearOf(C,C.gear[id]);
        return it?itemCard(g,g.locked?'<small>Cursed: stays on</small>':btn('off:'+id,g.destroyOnUnequip?'Take off (destroys it)':'Take off')):'<li><span>'+name+'</span><small>empty</small></li>'}).join('');
      const pack=(C.pack||[]).map((id,i)=>{const it=itemOf(id);if(!it)return '';
        return itemCard(it,it.equipSlot?btn('wear:'+i,'Wear'):'<small>'+(it.abilities?.length?'Use it in a bout':'')+'</small>')}).join('');
      const worn=armorWorn(C);
      return '<h4>Worn</h4><ul>'+slots+'</ul><small>Armor '+armorClass(C)+(worn.reduction?' · '+worn.reduction+' less damage each hit':'')+(worn.resist.length?' · resists '+esc(worn.resist.join(', ')):'')+'</small>'+
        '<h4>Pack</h4><ul>'+(pack||'<li><small>Empty. Mother Ketch\'s loot boxes fill it.</small></li>')+'</ul>';
    }
    if(p==='upgrades')return upgradePage();
    if(p==='people'){
      // Gossip: everyone you have met, the ties you know of, and one profile at a time
      const w=GW?.web();if(!w?.nodes.length)return standingHtml()+'<p>Nobody yet. Talk with people around the market and their profiles fill in here.</p>';
      const sel=w.nodes.some(n=>n.id===PA.person)?PA.person:null;
      return standingHtml()+'<small>Who knows whom, as far as you know. Each time you talk with someone you learn a little more, and news goes round along these lines.</small>'+
        webSvg(w,{size:300})+'<div class="phone-controls">'+w.nodes.map(n=>btn('person:'+n.id,esc(n.name),{on:sel===n.id})).join('')+'</div>'+
        (sel?'<p>'+profileHtml(sel,{web:false})+'</p>':'');
    }
    if(p==='spells'){
      const known=allSpells().filter(sp=>knowsSpell(C,sp.id));
      return '<small>Mana in a bout: '+maxMana(C)+'. Every cast counts toward mastery, and mastery makes a spell cheaper.</small><ul>'+
        (known.map(sp=>spellFor(C,sp.id)).map(sp=>'<li><div><strong>'+esc(sp.name)+'</strong><small>Mastery '+masteryOf(C,sp.id)+(castsToNext(C,sp.id)?', '+castsToNext(C,sp.id)+' casts to the next':'')+' · now '+manaCost(C,sp.id)+' mana</small>'+
          lines(spellLines(sp))+'<small><i>'+esc(sp.description)+'</i></small></div></li>').join('')||'<li><small>None yet. Vernon\'s Library, west of the well, sells tomes.</small></li>')+'</ul>';
    }
    if(p==='abilities'){
      return '<small>What you can do, from your trade, your gear and the actions everyone has.</small><ul>'+abilitiesOf(C).map(a=>
        '<li><div><strong>'+esc(a.name)+'</strong><small>'+esc(a.activation)+' · '+esc(usesText(a))+(a.from?' · from '+esc(a.from):'')+'</small>'+
        '<small>'+esc(a.description)+'</small>'+lines(a.effects.map(describeEffect).filter(Boolean))+'</div></li>').join('')+'</ul>';
    }
    if(p==='skills'){
      const n=SKILLS.length,i=((PA.skill%n)+n)%n,sk=SKILLS[i];
      const rank=skillRank(C,sk.id),xp=skillXp(C,sk.id),pool=skillXpToSpend(C),toNext=xpToNextRank(C,sk.id),top=rank>=MAX_SKILL_RANK;
      const ranked=SKILLS.filter(x=>skillRank(C,x.id)>0).map(x=>esc(x.name)+' '+skillRank(C,x.id));
      const weapon=weaponOf(C),mine=weapon?.weaponData.weaponType||weaponTypeOf(C);
      const weapons=PROFICIENCY_TYPES.filter(t=>t===mine||weaponXp(C,t)>0).map(t=>esc(t)+' rank '+weaponRank(C,t)+(t===mine?(weapon?' (your weapon)':' (your trade)'):'')+' · '+weaponXp(C,t)+' XP');
      return '<div class="phone-heading"><div><h3>'+esc(sk.name)+'</h3><small>'+sk.stat+' · rank '+rank+' · '+xp+(top?'':' / '+xpForRank(rank+1))+' XP</small></div><div>'+pool+' XP to spend</div></div>'+
        '<div class="phone-controls">'+btn('skill:-1','◀ Skill')+btn('skill:1','Skill ▶')+'</div>'+
        '<small>'+esc(sk.desc)+' '+KIND_NOTE[sk.kind]+'</small><small>'+esc(MARKET_USE[sk.id]||'Not used in the market yet.')+'</small>'+
        '<div class="phone-controls">'+btn('spend:'+SPEND_STEP,'Spend '+Math.min(SPEND_STEP,pool)+' XP',{off:!pool||top})+
        btn('spend:'+toNext,top?'Top rank':toNext<=pool?'Spend '+toNext+' to reach rank '+(rank+1):'Spend all '+pool,{off:!pool||top})+'</div>'+
        '<small>Ranked skills: '+(ranked.length?ranked.join(', '):'none yet')+'</small>'+
        '<h4>Weapon ranks</h4><small>+1 to hit each, 5 XP a hit.</small>'+lines(weapons)+
        '<h4>Looting</h4><small>Level '+lootingLevel(sv('mobsLooted'))+' · '+sv('mobsLooted')+' beasts looted'+(lootsToNextLevel(sv('mobsLooted'))!=null?', '+lootsToNextLevel(sv('mobsLooted'))+' to the next level':'')+
        '. Each level smashes a tenth less of the loot.</small>';
    }
    if(p==='stats'){
      const n=STAT_PAGES.length,page=((PA.stat%n)+n)%n;
      return '<div class="phone-heading"><h3>'+STAT_PAGES[page]+'</h3></div><div class="phone-controls">'+btn('stat:-1','◀ Page')+btn('stat:1','Page ▶')+'</div><p>'+statsBody(page)+'</p>';
    }
    // the libraries, as the app's Encountered mode shows them: only what this crawler has come across. Seen entries show the name,
    // kind and description; Known ones every detail. Abilities are rules everyone can read.
    const tabs='<div class="phone-controls">'+[['items','Items'],['spells','Spells'],['mobs','Beasts'],['abilities','Abilities']].map(([k,l])=>btn('lib:'+k,l,{on:PA.lib===k})).join('')+'</div>';
    const found=(list,kind)=>{const got=list.filter(x=>discoveryOf(C,kind,x.id));return {got,note:'<small>'+got.length+' of '+list.length+' found. More turn up as you shop, loot, fight and take jobs.</small>'}};
    const seenCard=(name,kind,desc)=>'<li><div><strong>'+esc(name)+'</strong><small>'+esc(kind)+' · seen, not yet known</small><small><i>'+esc(desc)+'</i></small></div></li>';
    if(PA.lib==='spells'){const f=found(allSpells(),'spells');
      return tabs+f.note+'<ul>'+f.got.map(sp=>discoveryOf(C,'spells',sp.id)>=KNOWN?'<li><div><strong>'+esc(sp.name)+(knowsSpell(C,sp.id)?' ✓':'')+'</strong>'+lines(spellLines(sp))+'<small><i>'+esc(sp.description)+'</i></small><small>'+sp.price+' gems at Vernon\'s</small></div></li>':
        seenCard(sp.name,sp.spellData.school+' spell',sp.description)).join('')+'</ul>'}
    if(PA.lib==='mobs'){const f=found(allMobs(),'mobs');
      return tabs+f.note+'<ul>'+f.got.map(m=>discoveryOf(C,'mobs',m.id)>=KNOWN?'<li><div><strong>'+esc(m.name)+'</strong><small>'+esc(m.kind==='npc'?'character':m.kind)+' · '+m.hitPoints+' HP at your first level · armor '+m.ac+'</small>'+
        lines(m.attacks.map(a=>a.name+': +'+a.hitBonus+' to hit, '+diceText(a.damageDice)+(a.damageBonus?' + '+a.damageBonus:'')+' '+(a.damageType!=='Basic'?a.damageType.toLowerCase()+' ':'')+'damage'))+
        (m.resist.length?'<small>Resists '+esc(m.resist.join(', '))+'</small>':'')+(m.vulnerable.length?'<small>Weak to '+esc(m.vulnerable.join(', '))+'</small>':'')+
        '<small><i>'+esc(m.description)+'</i></small></div></li>':seenCard(m.name,'beast',m.description)).join('')+'</ul>'}
    if(PA.lib==='abilities')return tabs+'<ul>'+allAbilities().map(a=>'<li><div><strong>'+esc(a.name)+'</strong><small>'+esc(a.activation)+' · '+esc(usesText(a))+'</small><small>'+esc(a.description)+'</small></div></li>').join('')+'</ul>';
    const f=found(allItems(),'items');
    return tabs+f.note+'<ul>'+f.got.map(it=>discoveryOf(C,'items',it.id)>=KNOWN?itemCard(it):seenCard(it.name,it.rarity+' '+(it.equipSlot?slotName(it.equipSlot).toLowerCase()+' item':'item'),it.description)).join('')+'</ul>';
  }
  const crawlerApp={label:'Crawler',
    render(){
      if(!C.made)return '<p>Sign the Crawler Registry by the market gate to get your crawler. Its sheet, gear, spells, skills and stats then live here.</p>';
      return '<nav aria-label="Crawler">'+APP_PAGES.map(([k,l])=>btn('page:'+k,l,{on:PA.page===k})).join('')+'</nav>'+(PA.note?'<p role="status">'+esc(PA.note)+'</p>':'')+appPage();
    },
    act(a){
      if(!C.made)return;
      const [k,v,w]=String(a).split(':');PA.note='';
      if(k==='page'&&APP_PAGES.some(x=>x[0]===v))PA.page=v;
      else if(k==='skill')PA.skill+=v==='1'?1:-1;
      else if(k==='stat')PA.stat+=v==='1'?1:-1;
      else if(k==='lib'&&['items','spells','mobs','abilities'].includes(v))PA.lib=v;
      else if(k==='person'&&GW?.profile(v))PA.person=v;
      else if(k==='spend'){
        const sk=SKILLS[((PA.skill%SKILLS.length)+SKILLS.length)%SKILLS.length],rank=skillRank(C,sk.id),got=spendSkillXp(C,sk.id,+v);
        if(got){const now=skillRank(C,sk.id);o.snd(now>rank?'ding':'key');PA.note='You put '+got+' skill XP into '+sk.name+(now>rank?'. Rank '+now+'!':'.');save()}
      }else if(k==='wear'){const id=C.pack?.[+v];if(id&&wearItem(C,id)){o.snd('key');PA.note='You put on '+itemOf(id).name+'.';save()}}
      else if(k==='claim'){const r=claimReward(C,v,w);if(r){discover(C,'items',r.item.id,KNOWN);o.snd('ding');if(r.gems){o.rewardGems?.(r.gems);count(C,'gemsEarned',r.gems)}
        PA.note='You claim '+r.item.name+(r.gems?' ('+r.gems+' gems)':r.worn?' and put it on':' into your pack')+'.';save()}}
      else if(k==='off'){const id=C.gear?.[v],name=id&&gearOf(C,id).name,r=id&&takeOff(C,v);
        if(r){o.snd('key');PA.note=r==='destroyed'?name+' crumbles to dust as you take it off.':'You take off '+name+'.';save()}else if(id)PA.note=name+' will not come off.'}
      else if(k==='meditate'&&!PA.meditating){const key=v+':'+w;PA.meditating=key;
        meditate(C,key,q=>Promise.resolve(o.brain?.('/forge',q,60000)).catch(()=>null)).then(r=>{
          PA.meditating=null;if(r){offerTrees(C,key,r.trees);o.snd('shardHum');PA.note=r.from==='ai'?'The Dungeon AI has three ideas for you.':'The Dungeon AI is busy, so it offers its classics.';save()}
          o.phoneRedraw?.()})}
      else if(k==='tree'){const [t,id,i]=[v,w,String(a).split(':')[3]];if(pickTree(C,t+':'+id,+i)){o.snd('key');save()}}
      else if(k==='narrator'){PA.note='The narrator thinks…';narrateNow('ask').then(line=>{PA.note=line||'The narrator is quiet.';o.phoneRedraw?.()})}
      else if(k==='claim-up'){const st=claimStep(C,v+':'+w);if(st){o.snd('ding');PA.note='Upgraded: '+st.name+(st.drawback?'. It comes with a catch.':'.');save()}}
    }};
  o.phoneApp?.(crawlerApp);
  S.phoneApp=crawlerApp;
  function registryPanel(){
    const r=raceOf(C.race),j=jobOf(C.job);
    C.languages=cleanPicks(C.languages);
    const statLine=STATS.map(s=>s+' '+stat(C,s)+' ('+fmtMod(mod(stat(C,s)))+')').join(' · ');
    // the character creator, a step at a time as in the DnD app: who you are, your trade, ability points, languages, your story, then sign
    if(!C.made){
      const cycle=(list,key,dir)=>()=>{const i=list.findIndex(x=>x.id===C[key]);C[key]=list[(i+dir+list.length)%list.length].id;save()};
      const left=pointsLeft(C.points),shift=(s,dir)=>()=>{if(shiftPoint(C,s,dir)){o.snd('key');save()}};
      const step=S.step=clamp(S.step|0,0,CREATOR_STEPS.length-1),go=d=>()=>{S.step=step+d;S.sel=0;S.typing=false;S.writing=null;o.snd('key')};
      const nav=[...(step<CREATOR_STEPS.length-1?[{label:'Next: '+CREATOR_STEPS[step+1]+' ▶',act:go(1)}]:[]),...(step>0?[{label:'◀ Back',act:go(-1)}]:[])];
      const head=n=>'<small>Step '+(step+1)+' of '+CREATOR_STEPS.length+': '+CREATOR_STEPS[step]+'</small><br>';
      const bonus=x=>Object.entries(x.bonus).map(([k,v])=>'+'+v+' '+k).join(', ')||'no bonus';
      if(step===0)return {title:'Crawler Registry',line:'"Name and folk, please."',body:head()+esc(r.name)+': '+bonus(r)+(r.desc?'<br><small>'+esc(r.desc)+'</small>':''),rows:[
        {label:'Name: '+esc(C.name)+' ↻',act:()=>{C.name=randomName(dice);save()}},
        {label:'Folk: ◀ '+r.name+' ▶',left:cycle(RACES,'race',-1),right:cycle(RACES,'race',1),act:cycle(RACES,'race',1)},...nav]};
      if(step===1)return {title:'Crawler Registry',line:'"And what do you do?"',body:head()+esc(j.name)+': '+j.hp+' hit points to start, attacks with '+j.atk+
        ', '+esc(j.special.name)+' ('+esc(j.special.desc)+')'+(j.atk==='INT'?'<br><small>A mage starts knowing Magic Missile.</small>':''),rows:[
        {label:'Trade: ◀ '+j.name+' ▶',left:cycle(JOBS,'job',-1),right:cycle(JOBS,'job',1),act:cycle(JOBS,'job',1)},...nav]};
      if(step===2)return {title:'Crawler Registry',line:'"Where do your strengths lie?"',body:head()+(left?left+' ability point'+(left===1?'':'s')+' left to spend (at most '+POINTS_MAX+' in one stat)':'All 10 ability points spent')+
        '<br><small>A stat with no points rolls with disadvantage.</small>',rows:[
          // ◀ ▶ move a point; pressing (or a tap) adds one, and once it can't, hands that stat's points back
          ...STATS.map(s=>({label:s+' '+stat(C,s)+' ('+fmtMod(mod(stat(C,s)))+') · '+(C.points[s]|0)+' pts ◀ ▶',left:shift(s,-1),right:shift(s,1),
            act:()=>{if(!shiftPoint(C,s,1))while(shiftPoint(C,s,-1));o.snd('key');save()}})),...nav]};
      if(step===3)return {title:'Crawler Registry',line:'"Which tongues do you speak?"',body:head()+'<small>You speak Worldspeech and two more languages.</small>'+langInfo(langRows()[S.sel]),rows:[...langRows(),...nav]};
      if(step===4){C.backstory??={};
        const qRow=BACKSTORY_QUESTIONS[S.sel];
        return {title:'Crawler Registry',line:'"A little about you, for the file."',
          body:head()+(qRow?esc(qRow.question)+'<br>':'')+'<small>◀ ▶ picks an answer; '+(o.inputDevice?.()==='touch'?'tap':'press')+' a question to write your own.</small>'+
            (S.typing&&S.writing?'<input id="bzSay" class="bz-say" type="text" maxlength="80" autocomplete="off" spellcheck="false" placeholder="Write your answer, then press Enter">':''),
          rows:[...BACKSTORY_QUESTIONS.map(q=>({label:esc(q.label)+': ◀ '+esc(C.backstory[q.key]||'(pick or write one)')+' ▶',
            left:()=>{cycleStory(C,q.key,-1);o.snd('key');save()},right:()=>{cycleStory(C,q.key,1);o.snd('key');save()},
            act:()=>{S.writing=q.key;S.typing=true;S.focusSay=true}})),...nav]};
      }
      const missing=BACKSTORY_QUESTIONS.filter(q=>!C.backstory?.[q.key]).length;
      return {title:'Crawler Registry',line:'"Sign at the bottom."',
        body:head()+esc(C.name)+', '+esc(r.name)+' '+esc(j.name)+'<br><small>'+STATS.map(s=>s+' '+stat(C,s)).join(' · ')+'</small>'+
          '<br><small>Languages: '+esc(crawlerLanguages(C).map(languageName).join(', '))+'</small>'+
          (C.backstory&&Object.keys(C.backstory).length?'<br><small>'+BACKSTORY_QUESTIONS.filter(q=>C.backstory[q.key]).map(q=>esc(q.label)+': '+esc(C.backstory[q.key])).join(' · ')+'</small>':'')+
          (left?'<br><small>Spend every ability point first (step 3).</small>':'')+(missing?'<br><small>'+missing+' story question'+(missing>1?'s are':' is')+' blank. That is allowed.</small>':''),
        rows:[
          {label:left?'Sign the registry (spend every point first)':'Sign the registry',off:left>0,act:()=>{if(pointsLeft(C.points)>0)return;C.made=true;C.langsSet=true;o.snd('seal');witness('ketch','A new crawler named '+C.name+' signed the registry',{key:'signed-'+C.name});S.line='"Welcome to the market, '+C.name+'. Try not to die in the pit."';
            if(j.atk==='INT'&&learnSpell(C,'missile'))S.sub='You already know '+spellOf('missile').name+'. Vernon\'s Library, west of the well, sells more.';
            save();drawBoard()}},...nav]};
    }
    const next=C.level<MAX_LEVEL?LEVEL_XP[C.level]:null;
    const worn=Object.values(C.gear||{}).map(id=>itemOf(id)?.name).filter(Boolean);
    return {title:esc(C.name),line:S.line||'"All in order. The ink is still wet."',
      body:'Level '+C.level+' '+r.name+' '+j.name+' · '+C.xp+(next?' / '+next:'')+' XP<br>'+
        'Hit points '+maxHp(C)+' · Mana '+maxMana(C)+' · Armor '+armorClass(C)+' · Bouts '+(C.bouts?.won|0)+' won, '+(C.bouts?.lost|0)+' lost<br>'+statLine+
        '<br><small>Spells: '+(allSpells().filter(sp=>knowsSpell(C,sp.id)).map(sp=>esc(sp.name)+(masteryOf(C,sp.id)?' (mastery '+masteryOf(C,sp.id)+')':'')).join(', ')||'none yet')+'</small>'+
        '<br><small>Wearing: '+(worn.length?esc(worn.join(', ')):'nothing special')+(C.pack?.length?' · In the pack: '+C.pack.length:'')+'</small>'+
        '<br><small>Languages: '+esc(crawlerLanguages(C).map(languageName).join(', '))+(C.langsSet?'':' (pick your two below)')+'</small>'+
        (C.langsSet?'':langInfo(langRows()[S.sel]))+
        '<br><small>Your sheet, gear, spells, skills and stats are in the Crawler app on your P.H.O.N.E.'+(skillXpToSpend(C)?' You have '+skillXpToSpend(C)+' skill XP to spend there.':'')+'</small>',
      rows:[...(C.langsSet?[]:[...langRows(),{label:'Write these languages in',act:()=>{C.langsSet=true;o.snd('seal');S.line='"Noted. Mind your accent."';save()}}]),
        {label:'Close the ledger',act:close},
        {label:S.confirmNew?'Really start over? Use again to tear out the page':'Start a new crawler',act:()=>{
          if(!S.confirmNew){S.confirmNew=true;return}
          // what was bought in Aritor is not the page's to tear out (src/aritor/bag/); everything else of the old crawler's goes
          startOver(C,dice,id=>wareOf(id)||isMade(id));forgetOldCrawler();
          D.discount=0;S.carry=false;S.jar=false;S.bout=null;S.confirmNew=false;S.line='';S.sub='';o.snd('key');save();drawBoard();
        }},
      ]};
  }
  function boardPanel(){
    if(!signed())return {title:'Jobs',body:'Every note ends the same way: <i>crawlers in the registry only</i>.',rows:[{label:'Step back',act:close}]};
    const rows=boardQuests(C).map(q=>{
      const st=questState(C,q.id);
      return {label:(st==='paid'?'✓ ':st==='done'?'★ ':st==='taken'?'• ':'')+esc(q.name)+(st===undefined?' · take it':st==='done'?' · collect':st==='taken'?' · taken':' · paid'),
        off:st==='paid'||st==='taken',q,act:()=>{
          if(st===undefined){takeQuest(C,q.id);o.snd('key');S.sub='You pocket the note.';
            if(q.id==='lamp'&&S.lampHome){completeQuest(C,'lamp')}
            // what was already done before the note was taken counts: the lamp in hand, a full jar, a spell already known
            if(q.id==='lamp'&&S.carry)questEvent(C,{kind:'find',what:'lamp'});
            if(q.id==='oasis'&&S.jar)questEvent(C,{kind:'find',what:'water'});
            if(q.id==='spell'&&Object.keys(C.spells||{}).length)questEvent(C,{kind:'learn'});
            save();drawBoard()}
          else if(st==='done'){const p=payQuest(C,q.id);if(p){reward(p.gems,p.xp,'Paid:');S.got.add('bazaar');
            // whoever the job was for saw it done (or the person nearest the board)
            const for_=q.id==='ep-quest'?EP.npcs[0]?.id:JOB_FOR[q.id]||closest(3.45,-3.6);
            if(for_)deed({kind:'quest',to:for_,text:C.name+' finished a job: '+q.name,witnesses:[for_]});save();drawBoard()}}
        }};
    });
    rows.push({label:'Step back',act:close});
    const q=rows[S.sel]?.q;
    if(q)for(const r of q.rewards)discover(C,'items',r.item,SEEN);   // rewards pinned to the board are seen
    return {title:'Jobs',body:q?esc(q.description)+'<br>'+q.steps.map(x=>(stepsDone(C,q.id).includes(x.id)?'✓ ':'○ ')+esc(x.text)).join('<br>')+
      '<br><small>Pays '+q.gems+' gems and '+q.xp+' XP. Rewards to claim: '+q.rewards.map(r=>esc(itemOf(r.item)?.name||'?')+' ('+r.tier+')').join(', ')+
      '. Claim them in the Crawler app on your P.H.O.N.E.</small>':'Pinned notes flutter in the hot wind.',rows};
  }
  function merchantPanel(id){
    const m=MERCHANTS[id],feel=feelingOf(C,id),mood=feel<=-3?'cold':feel<0?'wary':feel<2?'polite':feel<4?'friendly':'like an old friend';
    const rows=[
      {label:'Chat',act:()=>{merchantSays(id,talk(C,id,'chat',dice).line);quest({kind:'chat',who:id});save()}},
      {label:'Talk…',act:startTalk},
      {label:'Haggle (Charisma '+fmtMod(mod(stat(C,'CHA')))+(haggleSkillBonus(C)?', skills +'+haggleSkillBonus(C):'')+')'+(haggleWait(id)?' (not again so soon)':''),act:()=>{
        const wait=haggleWait(id);
        if(wait){const min=Math.ceil(wait/60000);S.sub=shortOf(id)+' will not haggle again so soon. Try in '+min+' minute'+(min>1?'s':'')+'.';o.snd('key');return}
        (D.trouble[id]??={}).haggle=Date.now();
        const r=talk(C,id,'haggle',dice);merchantSays(id,r.line);
        S.sub='You roll '+r.roll+' '+fmtMod(r.bonus)+' = '+r.total+' against '+r.dc+'. '+(r.ok?'A coin off your next loot box.':'No deal.')+(r.skillUp?' Persuasion rank '+r.skillUp+'!':'');
        quest({kind:'haggle',who:id});
        if(r.ok){D.discount=Math.min(3,D.discount+1);o.snd('ding');quest({kind:'haggleWin',who:id});witness(id,C.name+' talked '+shortOf(id)+' down on a price',{key:'haggle-'+id+'-'+C.name})}else o.snd('key');
        save();
      }},
      {label:'Ask what they are hiding',act:()=>{const r=talk(C,id,'secret',dice);merchantSays(id,r.line);if(r.ok){quest({kind:'secret',who:id});witness(id,shortOf(id)+' told '+C.name+' a secret',{key:'secret-'+id+'-'+C.name})}save()}},
    ];
    if(id==='teb'&&S.carry)rows.unshift({label:'Give back the brass lamp',act:()=>{
      S.carry=false;S.lampHome=true;C.npc??={};C.npc.teb??={feel:0,met:0,haggled:0,secret:false};C.npc.teb.feel=Math.min(5,(C.npc.teb.feel|0)+2);
      S.line='"My lamp! Oh, my lamp. You have a good heart, friend."';o.snd('shardHum');
      deed({kind:'return',to:'teb',text:C.name+' found Teb\'s brass lamp and gave it back',witnesses:['teb']});
      if(questState(C,'lamp')==='taken')quest({kind:'give',what:'lamp',who:'teb'});else addXp(20);
      save();
    }});
    if(S.trouble===id)return troublePanel(id);
    rows.push(...stallRows(id),{label:'Goodbye',act:close});
    return {title:esc(m.name),who:m.trade,line:S.line,body:'<small>'+esc(m.name.split(' ')[0])+' seems '+mood+'.</small>',rows};
  }
  function boxPanel(){
    if(!signed())return {title:'Mother Ketch',line:'"Boxes are for registered crawlers, dear. Rules are rules."',body:'',rows:[{label:'Talk…',act:startTalk},{label:'Step back',act:close}]};
    if(S.trouble==='ketch')return troublePanel('ketch');
    const rows=BOXES.map((bx,i)=>{
      const {cost,plain}=boxPrice(bx,D.discount,priceFactor(myScore())),tag=standingTag(cost,plain);
      return {label:bx.name+' · '+cost+' gem'+(cost>1?'s':'')+(D.discount&&plain<bx.cost?' (haggled)':'')+tag,off:!trades()||purse()<cost,act:()=>{
        if(!trades())return;
        if(!o.spendGems?.(cost)){S.sub='You do not have '+cost+' gems.';o.snd('key');return}
        D.discount=0;count(C,'gemsSpent',cost);countIn(C,'lootBoxesByTier',bx.id);bartered();
        const got=rollLoot(dice,bx.id),said=[];let gems=0;
        for(const id of got){const it=itemOf(id),r=stowItem(C,id);gems+=r.gems;discover(C,'items',id,KNOWN);
          said.push(it.name+(it.gems?' ('+it.gems+' gems)':r.worn?' (you put it on: '+Object.entries(itemBonus(it)).map(([k,v])=>'+'+v+' '+k).join(', ')+')':' (into the pack)'))}
        lootBoxes[i].open=1;lootBoxes[i].t=2.4;o.snd('shard');
        if(gems){o.rewardGems?.(gems);count(C,'gemsEarned',gems)}
        if(bx.id==='gold')S.got.add('bazaarGold');
        if(bx.id==='gold'||bx.id==='silver')witness('ketch',C.name+' opened a '+bx.name+' at Mother Ketch\'s stall',{key:'box-'+bx.id+'-'+C.name});
        S.voiced='';S.line='"Ooh. Let us see."';S.sub=esc(bx.name)+': '+esc(said.join(', '))+'.';save();
      }};
    });
    rows.push({label:'Talk…',act:startTalk},...stallRows('ketch'),{label:'Step back',act:close});
    return {title:'Mother Ketch',who:'loot boxes',line:S.line||(trades()?'"Dirt, copper, silver, gold. Every box a surprise."':NO_TRADE),
      body:'<small>You have '+purse()+' gems.</small>',rows};
  }
  function pitPanel(){
    const B=S.bout;
    if(!signed())return {title:'Gravel',line:'"No name in the registry, no fight. I do not punch strangers."',body:'',rows:[{label:'Step back',act:close}]};
    if(!B||B.over){
      const after=B?.over==='won'?'"Good fight! Again?"':B?.over==='lost'?'"You will feel that tomorrow. Again?"':B?.over==='yielded'?'"No shame in it. Again?"':'"A friendly bout? To the first one down."';
      // Gravel, or the beasts the caravans bring in (src/market-library.js PIT_FIGHTS); the bout asks you before each hit lands
      for(const f of allFights())for(const id of f.foes)discover(C,'mobs',id,SEEN);   // the beasts in their cages are seen
      const fight=f=>()=>{for(const id of f.foes)discover(C,'mobs',id,KNOWN);S.bout=startBout(C,dice,{fight:f.id,ask:true});S.spellMenu=false;S.itemMenu=false;o.snd('clang');S.boutLog=0;if(!quest({kind:'fight',who:f.id})&&f.id===FIGHT_ID)narrateNow('fight');react()};
      const rows=[
        ...allFights().map(f=>({label:f.id==='gravel'?'Fight Gravel':(f.episode?'★ ':'')+'Fight '+f.name+((f.level|0)>C.level?' (tough at your level)':''),act:fight(f)})),
        {label:'Talk…',act:startTalk},
        {label:'Step back',act:close}];
      if(S.jar)rows.unshift({label:'Give Gravel the water',act:()=>{
        S.jar=false;C.npc??={};C.npc.gravel??={feel:0,met:0,haggled:0,secret:false};C.npc.gravel.feel=Math.min(5,(C.npc.gravel.feel|0)+1);
        S.voiced='';S.line='"Cold water from the oasis! For my flowers. Thank you, friend."';o.snd('ding');
        deed({kind:'help',to:'gravel',text:C.name+' brought Gravel cold water for his flowers',witnesses:['gravel']});
        if(questState(C,'oasis')==='taken')quest({kind:'give',what:'water',who:'gravel'});else addXp(15);
        save();
      }});
      return {title:'Gravel',who:'the pit',line:after,body:B?'<small>'+B.log.slice(-2).map(esc).join('<br>')+'</small>'+(B.lootSaid?'<br><small>'+esc(B.lootSaid)+'</small>':''):'',rows};
    }
    const j=jobOf(C.job);
    const bar=(n,m)=>'▮'.repeat(Math.max(0,Math.round(n/m*12)))+'<span style="opacity:.3">'+'▮'.repeat(12-Math.max(0,Math.round(n/m*12)))+'</span>';
    const known=allSpells().filter(sp=>knowsSpell(C,sp.id)),mana=B.you.mana|0,usable=(C.pack||[]).filter((id,i,a)=>a.indexOf(id)===i&&!itemOf(id)?.equipSlot&&itemOf(id)?.abilities?.length);
    const body='You '+bar(B.you.hp,B.you.max)+' '+B.you.hp+'/'+B.you.max+(known.length?'<br>Mana <span class="bz-mana">'+bar(mana,B.you.maxMana||1)+'</span> '+mana+'/'+(B.you.maxMana|0):'')+
      B.foes.map(f=>'<br>'+(f===B.foe&&B.foes.length>1?'▶ ':'')+esc(f.name)+' '+(f.hp>0?bar(f.hp,f.max)+' '+f.hp+'/'+f.max:'<small>down</small>')+
        (f.cond?.length?' <small>('+f.cond.map(x=>x.name.toLowerCase()).join(', ')+')</small>':'')).join('')+
      (B.shield?'<br><small>Your shield is up.</small>':'')+(B.you.cond?.length?'<br><small>You: '+B.you.cond.map(x=>x.name.toLowerCase()+' '+x.turns).join(', ')+'</small>':'')+
      '<br><small>'+B.log.slice(-3).map(esc).join('<br>')+'</small>';
    // potions and other items with an ability are a bonus action (the app's Use Item); the bottle is used up
    if(S.itemMenu&&usable.length)return {title:'Round '+B.round,who:'your pack',body,rows:[
      ...usable.map(id=>{const it=itemOf(id),n=C.pack.filter(x=>x===id).length;
        return {label:esc(it.name)+(n>1?' ×'+n:'')+' · '+esc(abilityOf(it.abilities[0])?.description||''),off:B.bonus,act:()=>{S.itemMenu=false;act('use:'+id)}}}),
      {label:'Back',act:()=>{S.itemMenu=false;S.sel=0}}]};
    if(S.spellMenu&&known.length)return {title:'Round '+B.round,who:'spells',body,rows:[
      ...known.map(sp=>{const bonus=sp.spellData.actionType==='Bonus Action',cost=manaCost(C,sp.id),off=mana<cost||(bonus&&B.bonus);
        return {label:esc(sp.name)+' · '+cost+' mana'+(bonus?' · bonus':''),off,act:()=>{S.spellMenu=false;act('cast:'+sp.id)}}}),
      {label:'Back',act:()=>{S.spellMenu=false;S.sel=0}}]};
    // a hit is coming: spend your reaction to dodge it (d20 + Dexterity + Acrobatics against the hit), or take it
    if(B.turn==='react'&&B.incoming){const f=B.foes[B.incoming.foe];
      return {title:'Round '+B.round,who:'reaction',body,rows:[
        {label:'Dodge (d20 '+fmtMod(mod(stat(C,'DEX'))+skillRank(C,'acrobatics'))+' against '+B.incoming.total+')',act:()=>act('react:dodge')},
        {label:'Take the hit from '+esc(f.name),act:()=>act('react:take')}]}}
    const alive=B.foes.filter(f=>f.hp>0),ti=B.foes.indexOf(B.foe);
    const aim=dir=>()=>{for(let k=1;k<=B.foes.length;k++){const n=(ti+dir*k+B.foes.length*4)%B.foes.length;if(B.foes[n].hp>0){act('target:'+n);break}}};
    return {title:'Round '+B.round,who:'the pit',body,
      rows:[
        ...(alive.length>1?[{label:'Target: ◀ '+esc(B.foe.name)+' ▶',left:aim(-1),right:aim(1),act:aim(1)}]:[]),
        {label:'Attack ('+j.atk+(weaponOf(C)?', '+esc(weaponOf(C).name):'')+')',act:()=>act('attack')},
        {label:B.special?j.special.name:j.special.name+' (used)',off:!B.special,act:()=>act('special')},
        ...(known.length?[{label:'Cast a spell…',act:()=>{S.spellMenu=true;S.sel=0}}]:[]),
        ...(usable.length?[{label:B.bonus?'Use an item (bonus action used)':'Use an item…',off:B.bonus,act:()=>{S.itemMenu=true;S.sel=0}}]:[]),
        ...((weaponOf(C)?.actions||[]).map((mv,i)=>({label:esc(mv.name)+(mv.uses!=='atWill'&&B.used?.['move:'+mv.name]?' (used)':''),off:mv.uses!=='atWill'&&!!B.used?.['move:'+mv.name],act:()=>act('move:'+i)}))),
        {label:'Dodge',act:()=>act('dodge')},
        {label:'Yield',act:()=>act('yield')},
      ]};
  }
  // Vernon's Library: tomes teach a spell for gems; a spell is never taught twice
  function libraryPanel(){
    if(!signed())return {title:'Vernon',who:'the library',line:'"No name in the registry, no library card. I am sorry. Those are the rules."',body:'',
      rows:[{label:'Talk…',act:startTalk},{label:'Step back',act:close}]};
    for(const sp of allSpells())discover(C,'spells',sp.id,SEEN);   // every tome on the shelf is seen
    const rows=allSpells().map(sp=>{
      const known=knowsSpell(C,sp.id),{cost,tag}=priced(sp.price);
      return {label:(known?'✓ ':'')+esc(sp.name)+(known?' · known':' · '+cost+' gem'+(cost>1?'s':'')+tag),sp,off:known||!trades()||purse()<cost,act:()=>{
        if(knowsSpell(C,sp.id)||!trades())return;
        if(!o.spendGems?.(cost)){S.sub='You do not have '+cost+' gems.';o.snd('key');return}
        count(C,'gemsSpent',cost);count(C,'itemsBought');bartered();
        learnSpell(C,sp.id);quest({kind:'learn',what:sp.id});witness('vernon',C.name+' bought a tome of '+sp.name+' at the library',{key:'tome-'+sp.id+'-'+C.name});o.snd('shardHum');S.voiced='';S.line='"Read it twice. The second time, it reads you back."';
        S.sub='You learn '+esc(sp.name)+'. Cast it in the pit for '+manaCost(C,sp.id)+' mana.';save();
      }};
    });
    // the language tomes: each gives a language for good
    for(const t of LANGUAGE_TOMES){
      const known=knowsTome(C,t.id),{cost,tag}=priced(t.price);
      rows.push({label:(known?'✓ ':'')+esc(t.name)+(known?' · known':' · '+cost+' gem'+(cost>1?'s':'')+tag),tome:t,off:known||!trades()||purse()<cost,act:()=>{
        if(knowsTome(C,t.id)||!trades())return;
        if(!o.spendGems?.(cost)){S.sub='You do not have '+cost+' gems.';o.snd('key');return}
        count(C,'gemsSpent',cost);count(C,'itemsBought');bartered();
        learnTome(C,t.id);o.snd('shardHum');S.voiced='';S.line='"Mind the grammar. '+languageName(t.language)+' is fussier than it sounds."';
        S.sub='You can understand and speak '+esc(languageName(t.language))+' now.';save();
      }});
    }
    rows.push({label:'Talk…',act:startTalk},{label:'Step back',act:close});
    const tome=rows[S.sel]?.tome;
    if(tome)return {title:'Vernon',who:'the library',line:S.line||(trades()?'"Languages are on the lower shelf. Mind your head."':NO_TRADE),
      body:esc(tome.desc)+'<br><small>Gives '+esc(languageName(tome.language))+': '+esc(languageOf(tome.language).description)+'</small><br><small>You have '+purse()+' gems.</small>',rows};
    const sp=rows[S.sel]?.sp;
    const info=sp?esc(sp.description)+'<br><small>'+esc(spellLines(sp).join(' · '))+' · now '+manaCost(C,sp.id)+' mana'+
      (knowsSpell(C,sp.id)?' · mastery '+masteryOf(C,sp.id)+(castsToNext(C,sp.id)?', '+castsToNext(C,sp.id)+' casts to the next':''):'')+'</small>':
      '<small>Your mana in a bout: '+maxMana(C)+'. Every cast counts toward mastery, and mastery makes a spell cheaper.</small>';
    return {title:'Vernon',who:'the library',line:S.line||(trades()?'"Quietly, please. The spells are sleeping."':NO_TRADE),body:info+'<br><small>You have '+purse()+' gems.</small>',rows};
  }
  /* ---------- voices and overhearing ---------- */
  const voicePos=st=>st.who?{x:st.who.x,z:st.who.z}:{x:st.at[0],z:st.at[2]};
  // one line in a speaker's voice, as soundOf (heardAs in market-languages.js) says this crawler hears it
  function voiceLine(sid,h){
    const st=STATIONS[sid];if(!st?.voice||!h||h.kind==='none')return;
    if(h.kind==='droid')droidSay(h.text,{speaker:st.voice,pos:voicePos(st)});else speak(h.text,{speaker:st.voice,pos:voicePos(st)});
  }
  // a merchant's own line (Worldspeech): shown, voiced by the panel and shared
  function merchantSays(id,line){S.voiced='';S.line=line;share('n',id,DEFAULT_LANGUAGE,{text:line})}
  // Market talk carries. The crawler talking sends each line (their own and the speaker's) to the others in the street; anyone standing
  // within HEAR meters of the speaker sees it and hears it by their own languages: clear and voiced when they know the language,
  // scrambled (and read aloud scrambled) when they don't, as the DnD app's chat does for each player.
  function share(who,sid,lang,{text='',act='',meaning=''}={}){
    if(A.watching||!STATIONS[sid]||(!text&&!act))return;
    o.roomEvent?.('say',[who,sid,lang||DEFAULT_LANGUAGE,cut(text),cut(act),cut(meaning),cut(C.name||'',NAME_MAX)]);
  }
  S.partyInput=(kind,data,id)=>{
    if(kind!=='say'||A.watching||!validSay(data))return;
    const [who,sid,lang,text,act,meaning,name]=data,st=STATIONS[sid];
    if(!st||(who==='n'&&!st.pid&&!MERCHANTS[sid]))return;
    const at=voicePos(st);if(Math.hypot(walker.b.x-at.x,walker.b.z-at.z)>HEAR)return;
    const parts={text,act,meaning},view=seen(C,parts,lang);
    const label=who==='n'?(PERSONAS[st.pid]?.name||MERCHANTS[sid]?.name||'Someone'):(name||'A crawler');
    const tongue=lang===DEFAULT_LANGUAGE?'':' (in '+languageName(lang)+(view.understood?'':', which you '+(isGesture(lang)?'can\'t understand':'don\'t speak'))+')';
    const said=[view.line?'"'+view.line+'"':'',view.act?'*'+view.act+'*':''].filter(Boolean).join(' ');
    const line=label+tongue+': '+(said||'(says something you can\'t make out)')+(view.understood&&isReal(lang)&&meaning?' ("'+meaning+'")':'');
    S.heard=line;say(line,Math.min(8,3+line.length/30));
    if(who==='n')voiceLine(sid,soundOf(C,parts,lang));
  };

  /* ---------- talking ---------- */
  // Talk is open (src/conversation.js): the crawler types or says anything, or picks one of three suggestions, and the person
  // answers in their own words from the host's local AI, or from their own lines (src/market-talk.js) without it. That is for
  // people who answer in words this crawler follows. Beasts, plants, the dead, Spanish and anyone who did not follow the words keep
  // the fixed topics and the /npc ask below. Asking for gossip or about the others keeps its rules (dice, ties, jobs) either way.
  // Languages (src/market-languages.js): the crawler picks which of their languages to speak in; the speaker answers by the DnD app's
  // rule, and a line the crawler can't follow is shown scrambled (or, in Beast, Plant and Dead, as what the speaker does).
  function startTalk(){S.talk=true;S.sel=0;S.sub='';S.typing=false;S.asking=null;S.profile=false;greet(STATIONS[S.station]?.pid)}
  function stopTalk(){if(STATIONS[S.station]?.talkOnly){close();return}leaveChat(STATIONS[S.station]?.pid);o.cancelListen?.();S.talk=false;S.typing=false;S.asking=null;S.sel=0;S.sub='';S.act='';S.note=''}
  const shortName=pid=>pid==='ketch'?'Mother Ketch':['palm','pellam','barley','purrline','ammet','sabra'].includes(pid)?PERSONAS[pid].name:PERSONAS[pid].episode?personaFor(pid,PERSONAS[pid]).short:PERSONAS[pid].name.split(' ')[0];
  // the language a talk starts in: one the speaker knows and the crawler speaks, else Worldspeech
  function firstTongue(pid){const mine=crawlerLanguages(C);return personLanguages(pid).find(l=>mine.includes(l))||DEFAULT_LANGUAGE}
  const sidOf=pid=>Object.keys(STATIONS).find(k=>STATIONS[k].pid===pid);
  const spokenTo=pid=>STATIONS[S.station]?.pid===pid?S.speakIn:firstTongue(pid);
  // someone the crawler has talked with before greets them as an old acquaintance (once each time you stop by)
  function greet(pid){
    if(!pid||A.watching||S.greeted)return;
    const mem=talkMemory(C,pid);if(!mem.log.some(h=>h.who==='crawler'))return;
    const lang=peekLanguage(C,pid,S.speakIn);if(!lang.plain)return;
    S.greeted=true;
    const text=greeting(personaFor(pid,PERSONAS[pid]),{met:1,about:mem.about,last:mem.last},{now:Date.now(),player:C.name,rng:Math.random});
    const view=seen(C,{text},lang.reply);S.voiced='';S.line=view.line;S.act='';S.note=view.note;
    share('n',S.station,lang.reply,{text});
  }
  // three things to say next, kept until the talk with them moves on
  function suggestions(pid){
    const mem=talkMemory(C,pid),last=mem.log[mem.log.length-1];
    const key=pid+'|'+mem.log.length+'|'+(last?.text||'')+(mem.log.length?'':'|'+mem.about.length);
    if(S.suggested?.key!==key){
      const ready=suggest(personaFor(pid,PERSONAS[pid]),mem,mulberry32(hashStr(key))).map(x=>x.label);
      S.suggested={key,list:S.ai?.pid===pid?mergeChoices(ready,S.ai.list):ready};S.moved=false;
    }
    return S.suggested.list;
  }
  // the AI's follow-ups take the ready ones' places; the row the crawler has moved to keeps its words
  function chatChoices({id,list}){
    if(!S.talk&&!STATIONS[S.station]?.talkOnly||STATIONS[S.station]?.pid!==id)return;
    S.ai={pid:id,list};
    if(S.suggested)S.suggested.list=mergeChoices(S.suggested.list,list,{keep:S.moved?S.sel:-1});
  }
  function talkPanel(pid){
    const P=PERSONAS[pid],busy=!!S.asking,mine=crawlerLanguages(C);
    if(!mine.includes(S.speakIn))S.speakIn=DEFAULT_LANGUAGE;
    const turn=dir=>()=>{const i=mine.indexOf(S.speakIn);S.speakIn=mine[(i+dir+mine.length)%mine.length];o.snd('key')};
    const dead=pid==='pellam',left=DEAD_QUESTIONS-(S.visit.pellam?.q|0),off=busy||(dead&&left<=0);
    const topic=([id,label])=>({label,off,act:()=>ask(pid,{topic:id})});
    const open=peekLanguage(C,pid,S.speakIn).plain;
    const rows=[...(open?suggestions(pid).map(label=>({label:esc(label),off,act:()=>ask(pid,{say:label,picked:true})})):
      TALK_TOPICS.filter(t=>t[0]==='self'||t[0]==='market').map(topic)),...TALK_TOPICS.filter(t=>t[0]==='others'||t[0]==='gossip').map(topic)];
    const sp=o.speakRow?.();
    if(sp)rows.push({label:sp.label,dim:sp.off,act:()=>o.listenOnce()});
    rows.push({label:S.typing?'Send':'Say something…',off,act:()=>{if(S.typing)sendTyped();else{S.typing=true;S.focusSay=true}}});
    rows.push({label:S.profile?'Hide their profile':'Their profile',act:()=>{S.profile=!S.profile;o.snd('key')}});
    rows.push({label:'Speak in: ◀ '+languageName(S.speakIn)+' ▶',left:turn(-1),right:turn(1),act:turn(1)});
    rows.push({label:STATIONS[S.station]?.talkOnly?'Step back':'Back',act:stopTalk});
    const body=(S.profile?profileHtml(pid)+'<br>':'')+(S.act?'<i class="bz-act">'+esc(S.act)+'</i><br>':'')+(S.note?'<small class="bz-lang">'+esc(S.note)+'</small><br>':'')+
      (dead?'<small>'+(left>0?left+' question'+(left===1?'':'s')+' left before the voice fades':'The voice has faded. Come back another visit.')+'</small><br>':'')+
      (S.typing?'<input id="bzSay" class="bz-say" type="text" maxlength="'+WORDS_MAX+'" autocomplete="off" spellcheck="false" placeholder="Say something, then press Enter">':'')+
      (busy?'<small class="bz-think">'+esc(shortName(pid))+(isGesture(personLanguages(pid)[0])?' is mulling it over…':' is thinking…')+'</small>':'');
    return {title:esc(P.name),who:'talking',line:S.line,body,rows};
  }

  /* ---------- the open conversation: one for the whole market, so only one voice is heard at a time ---------- */
  // what the local AI and the turn-taking are told about someone who may hear; line: the one thing they have to say this time
  function personOf(pid,dist,facing,line=''){
    const persona=personaFor(pid,PERSONAS[pid]),notes=D.gossip?.notes?.[pid]||[];
    if(notes.length)persona.knows=[persona.knows,...notes.slice(-3)].join(' ');
    if(line)persona.about=[[/[^]/,line],...persona.about];
    return {id:pid,name:persona.name,short:persona.short,aliases:persona.aliases,dist,facing,talk:persona.talk,persona};
  }
  const voiceOf=id=>{
    const st=STATIONS[sidOf(id)];if(!st?.voice)return {speaker:''};
    // droid talk and silent tongues are not the live voice's to speak
    return {speaker:soundOf(C,{text:'a'},peekLanguage(C,id,spokenTo(id)).reply).kind==='voice'?st.voice:'',pos:voicePos(st)};
  };
  function exchange(){
    if(S.ex)return S.ex;
    const opts={voiceOf,memory:id=>talkMemory(C,id),
      player:()=>({name:C.name,what:'a level '+(C.level|0||1)+' '+raceOf(C.race).name+' '+jobOf(C.job).name}),
      scene:()=>'It is a hot, crowded day under the awnings.',
      extra:p=>{
        const pid=p.id,feel=feelingOf(C,PERSONAS[pid]?.merchant||pid),thinks=records()?[REP.say('crawler')]:[],{reply}=peekLanguage(C,pid,spokenTo(pid));
        return {mood:moodOf(feel),trusted:feel>=3,heard:GW?[...thinks,...GW.heardLines(pid,3-thinks.length)]:thinks,nature:GW?GW.natureLine(pid):'',
          language:reply===DEFAULT_LANGUAGE?'':languageName(reply)};
      },
      onLine:chatLine,onState:chatState,onNotes:chatNotes,onChoices:chatChoices,wantChoices:()=>!!(S.talk||STATIONS[S.station]?.talkOnly)};
    S.ex=o.exchange?o.exchange(opts):createExchange({ask:async()=>null,
      speak:(id,line)=>{const v=voiceOf(id);return v.speaker?speak(line,{speaker:v.speaker,pos:v.pos}):null},
      hush:id=>{const v=voiceOf(id);if(v.speaker)stopSpeaker(v.speaker)},...opts});
    return S.ex;
  }
  // a line that someone says: in the panel when it is open on them, else a caption
  function showLine(pid,parts,reply){
    const sid=sidOf(pid),view=seen(C,parts,reply);
    if(S.station===sid&&(S.talk||STATIONS[sid].talkOnly||MERCHANTS[sid])){S.line=view.line;S.act=view.act;S.note=view.note;S.voiced=S.line}
    else{
      const said=[view.line?'"'+view.line+'"':'',view.act?'*'+view.act+'*':''].filter(Boolean).join(' ');
      say(shortName(pid)+': '+said+(view.note?' ('+view.note+')':''),Math.min(8,3+said.length/30));
    }
    share('n',sid,reply,parts);
    return {sid,view};
  }
  function chatLine({id,line}){
    if(!PERSONAS[id]||!sidOf(id))return;
    const {reply}=peekLanguage(C,id,spokenTo(id)),{sid,view}=showLine(id,{text:line},reply),h=soundOf(C,{text:line},reply);
    S.saying=view.line;
    if(h.kind==='droid')voiceLine(sid,h);
    const due=S.pending;
    if(due?.pid===id){S.pending=null;heardNews(id,due.news)}
    save();
  }
  // whoever is speaking moves their mouth and turns to the crawler
  function chatState(state,id){
    const st=STATIONS[sidOf(id)],who=state==='speaking'?st?.who||null:null;
    if(S.speaker&&S.speaker!==who&&S.speaker!==STATIONS[S.station]?.who)S.speaker.talk=0;
    S.speaker=who;if(who)who.talk=1;
    if(state!=='thinking'&&S.asking?.chat)S.asking=null;
  }
  // what the exchange meant to them, worked out a moment after the answer
  function chatNotes({id,warmth,news,fact}){
    if(A.watching||!PERSONAS[id])return;
    const v=S.visit[id]??={},w=Math.sign(+warmth||0);
    warmTo(C,id,w,v);
    // what you told them goes round as news from you; what they told you about themselves joins their profile;
    // being kind or rude to them is news too (once a visit)
    if(GW){
      const said=cleanLine(news),detail=cleanLine(fact);
      if(said)GW.learn(id,{text:said,about:'crawler',key:'said:'+said.toLowerCase().slice(0,50)},'crawler');
      if(detail)GW.addNote(id,detail);
      if(w&&!v.toldOf){v.toldOf=1;deed({kind:w>0?'kind':'rude',to:id,text:C.name+(w>0?' was kind to ':' was rude to ')+shortOf(id),witnesses:[id]})}
    }
    save();
  }
  // gossip that was never said is still theirs to tell
  function dropChat(){if(S.pending){GW?.unhear(S.pending.news.n);S.pending=null}if(S.asking?.chat)S.asking=null}
  function leaveChat(pid){if(!pid)return;if(S.pending?.pid===pid)dropChat();S.ex?.leave(pid)}

  /* ---------- out loud: whoever is within earshot hears the crawler's voice ---------- */
  // nobody stops to chat over a bout, a chase, or the captain going through her ledger with you
  const tooBusy=()=>S.warn||!!(S.bout&&!S.bout.over)||guards.G.chase||(S.station==='sabra'&&!S.talk);
  const ANYWHERE=[[-1e4,1e4,-1e4,1e4]],BODY=0.3+0.2,FOOT=0.3048;
  // nothing solid between: inside the streets and past the crates, up to the person's own counter
  const inSight=(p,b)=>{
    const d=Math.hypot(b.x-p.x,b.z-p.z);if(d<=1)return true;
    const x=p.x+(b.x-p.x)/d,z=p.z+(b.z-p.z)/d;
    return clearLine(b.x,b.z,x,z,WALK,crateBoxes)&&clearLine(b.x,b.z,x,z,ANYWHERE,[POST_DESK]);
  };
  function near(){
    if(A.watching||tooBusy())return [];
    const b=walker.b,out=[];
    for(const [sid,st] of Object.entries(STATIONS)){
      if(!st.pid||!PERSONAS[st.pid])continue;
      const here=S.station===sid,at=voicePos(st),dx=at.x-b.x,dz=at.z-b.z,d=Math.hypot(dx,dz),feet=Math.max(0,d-BODY)/FOOT;
      if(st.pid==='pellam'&&!here)continue;
      // at their counter, where the talk prompt shows, is close enough
      const counter=here||(Math.hypot(b.x-st.x,b.z-st.z)<=st.r&&(!st.inside||Math.hypot(b.x-PIT.x,b.z-PIT.z)<=PIT.r-0.2));
      if(!counter&&(feet>EARSHOT_FT||!inSight(at,b)))continue;
      const facing=d>0?(dx*Math.sin(S.yaw)-dz*Math.cos(S.yaw))/d:1;
      out.push({...personOf(st.pid,here?0:Math.min(feet,EARSHOT_FT),here?1:facing>0.7?facing:0)});
    }
    return out;
  }
  function spoken(words){
    const said=cleanWords(words),people=said?near():[];
    if(!people.length)return;
    const mine=STATIONS[S.station]?.pid,able=people.filter(p=>peekLanguage(C,p.id,spokenTo(p.id)).plain);
    const other=people.find(p=>p.id===mine&&!able.includes(p));
    // the one whose stall you are at answers as they would typed words, whatever their tongue
    if(other){ask(mine,{say:said,picked:true});return}
    if(!able.length){
      // someone who can't chat back still does what they do
      const pid=people.sort((a,b)=>a.dist-b.dist)[0].id,lang=talkLanguage(C,pid,spokenTo(pid)),v=S.visit[pid]??={};
      dropChat();S.ex?.cancel();
      const parts=lang.askModel?splitLine(npcFallback(C,pid,'unheard'),lang.reply):splitLine(presetLine(lang.reply,(v.preset=(v.preset|0)+1)+pid.length),lang.reply);
      const {sid}=showLine(pid,parts,lang.reply);voiceLine(sid,soundOf(C,parts,lang.reply));save();return;
    }
    const talk=exchange();dropChat();S.ai=null;
    if(able.some(p=>p.id===mine)&&talk.lastWith&&talk.lastWith!==mine)talk.leave(talk.lastWith);
    const {plan}=talk.hear(said,able);if(!plan.length)return;
    const first=plan[0].id;
    share('c',sidOf(first),spokenTo(first),{text:said});
    if(C.made){count(C,'npcLines');for(const {id} of plan)quest({kind:'talk',who:id})}
    if(plan.some(p=>p.id===mine)){S.asking={chat:true};S.sub='You: '+esc(said);S.act='';S.greeted=true}
    save();
  }
  function ask(pid,q){
    if(!PERSONAS[pid])return;
    const lang=peekLanguage(C,pid,S.speakIn);
    // an open talk can be cut in on; a fixed line waits its turn
    if(S.asking&&!(S.asking.chat&&lang.plain))return;
    dropChat();S.ai=null;
    talkLanguage(C,pid,S.speakIn);   // they remember which tongue they were spoken to in
    if(C.made){count(C,'npcLines');if(q.say&&!q.picked)count(C,'typedLines')}
    const said=q.say||TALK_TOPICS.find(t=>t[0]===q.topic)?.[2]||'',heardAs=lang.heardKnown?said:'(said something in '+languageName(lang.spoken)+' you did not understand)';
    const you=lang.spoken===DEFAULT_LANGUAGE?'You: ':'You, in '+esc(languageName(lang.spoken))+': ';
    S.sub=q.say?you+esc(q.say):lang.spoken!==DEFAULT_LANGUAGE?'You ask in '+esc(languageName(lang.spoken))+'.':'';
    const sid=S.station;share('c',sid,lang.spoken,{text:said});
    S.greeted=true;
    // a corpse answers only someone speaking Dead, and only a few questions a visit
    if(pid==='pellam'){
      if(lang.spoken!==DEAD){S.line='';S.act='The coffin stays silent. The dead only answer those who speak to them in Dead.';S.note='';S.voiced='';return}
      const v=S.visit.pellam??={};if((v.q|0)>=DEAD_QUESTIONS)return;v.q=(v.q|0)+1;
    }
    const show=(raw,parts)=>{
      S.ex?.cancel();
      const got=parts||splitLine(raw,lang.reply),view=seen(C,got,lang.reply);
      S.line=view.line;S.act=view.act;S.note=view.note;
      // voiced here by the line's language (soundOf), not by the panel: the words when you follow them, the scrambled words read
      // aloud when you don't, Spanish as Spanish, Base64 as droid beeps, and nothing from Mindspeech, Ward sign or a gesture you can't read
      S.voiced=S.line;voiceLine(sid,soundOf(C,got,lang.reply));
      share('n',sid,lang.reply,got);
      return got;
    };
    // nobody asks the model for a line the crawler can't follow (the app's preset lines), except where everyone sees what they do
    if(!lang.askModel){
      const v=S.visit[pid]??={};v.preset=(v.preset|0)+1;show(presetLine(lang.reply,v.preset+pid.length));save();return;
    }
    if(C.made)quest({kind:'talk',who:pid});
    // asked about the others: one more of their ties comes out
    if(q.topic==='others'&&GW&&!A.watching){const t=GW.revealTie(pid);if(t){S.sub='Now you know: '+esc(GW.tieLine(t,pid))+'.';save()}}
    // asked for gossip: they pass on one piece of news. Someone tight-lipped or shy has to be coaxed: d20 + Charisma against
    // their coaxing number, which drops the more they like you. A line in a tongue with no fixed gossip lines needs the local AI.
    const plain=!isGesture(lang.reply)&&!isReal(lang.reply);
    let news=null;
    if(q.topic==='gossip'&&!q.say&&GW&&!A.watching&&GW.nextFor(pid)){
      const roll=d20(dice,C,'CHA')+statMod(C,'CHA');
      news=GW.tell(pid,{roll,feel:feelingOf(C,PERSONAS[pid].merchant||pid)});
      if(news?.held){
        S.sub='You roll '+roll+' against '+news.dc+'. '+esc(shortOf(pid))+' keeps it to themselves.';
        show(plain?'Hm. Some things are not mine to tell, friend.':npcFallback(C,pid,'unheard'));save();return;
      }
    }
    const pass=news?(news.from==='crawler'?C.name+' told you':news.from?GW.nameOf(news.from)+' told you':'You know this first hand')+': '+news.item.t:'';
    if(lang.plain){
      // the news to pass, or what they say about the others, is what is true for them this time (and the answer without the AI)
      const line=q.topic==='gossip'&&!q.say?(news?news.line:'Nothing new today, friend. Ask me again another day.'):q.topic==='others'?npcFallback(C,pid,'others'):'';
      S.asking={chat:true};S.act='';S.note='';S.pending=news?{pid,news}:null;
      exchange().hear(said,[personOf(pid,0,1,line)]);
      save();return;
    }
    // what the market thinks of the crawler goes first in what they have heard, so the local AI needs nothing new
    const thinks=records()?[REP.say('crawler')]:[];
    const body=npcAsk(C,pid,{...q,lang,heard:GW?[...thinks,...GW.heardLines(pid,4-thinks.length)]:thinks,notes:D.gossip?.notes?.[pid]||[],pass,nature:GW?GW.natureLine(pid):''});
    S.ex?.cancel();
    const token={};S.asking=token;
    Promise.resolve(o.brain?.('/npc',body)).catch(()=>null).then(r=>{
      if(S.asking!==token)return;   // they walked off or went back; the answer is dropped
      S.asking=null;
      const line=cleanLine(r?.line);
      if(line){
        const got=show(line,isGesture(lang.reply)?{text:line,act:cleanLine(r.action)||''}:isReal(lang.reply)?{text:line,meaning:cleanLine(r.english)||''}:{text:line});
        npcHeard(C,pid,heardAs,got.meaning?got.text+' ('+got.meaning+')':got.text,r.warmth,S.visit[pid]??={});
        // what you told them goes round as news from you; what they told you about themselves joins their profile;
        // being kind or rude to them is news too (once a visit)
        if(GW&&!A.watching){
          const said=cleanLine(r.news),fact=cleanLine(r.fact),w=Math.sign(+r.warmth||0),v=S.visit[pid]??={};
          if(said)GW.learn(pid,{text:said,about:'crawler',key:'said:'+said.toLowerCase().slice(0,50)},'crawler');
          if(fact)GW.addNote(pid,fact);
          if(w&&!v.toldOf){v.toldOf=1;deed({kind:w>0?'kind':'rude',to:pid,text:C.name+(w>0?' was kind to ':' was rude to ')+shortOf(pid),witnesses:[pid]})}
        }
        if(news)heardNews(pid,news);
      }else if(q.topic==='gossip'&&!q.say&&lang.heardKnown){
        // without the local AI: the news in a fixed line, or nothing new
        if(news&&plain){show(news.line);heardNews(pid,news)}
        else{if(news)GW.unhear(news.n);show(plain?'Nothing new today, friend. Ask me again another day.':npcFallback(C,pid,'unheard'))}
      }else{if(news)GW.unhear(news.n);show(npcFallback(C,pid,q.say||!lang.heardKnown?'unheard':q.topic))}
      save();
    });
  }
  function sendTyped(){
    const el=typeof document!=='undefined'?document.getElementById?.('bzSay'):null;
    const story=['episode','plan','revise'].includes(S.writing)?S.writing:null;
    const text=String(el?.value??S.draft??'').replace(/\s+/g,' ').trim().slice(0,story?MAX_PROMPT:S.writing?140:WORDS_MAX);
    // the Storyteller: a story to make now, an idea to plan, or a change to the plan
    if(story){if(el)el.value='';S.draft='';S.writing=null;S.typing=false;S.confirmNew=false;
      if(text)(story==='episode'?makeStory:story==='plan'?startPlan:changePlan)(text);return}
    // a story answer written at the registry
    if(S.writing){if(writeStory(C,S.writing,text)){o.snd('key');save()}if(el)el.value='';S.draft='';S.writing=null;S.typing=false;return}
    const pid=STATIONS[S.station]?.pid;
    if(!text||!pid||(S.asking&&!(S.asking.chat&&peekLanguage(C,pid,S.speakIn).plain)))return;
    // the box stays open, so the talk can go on
    if(el)el.value='';S.draft='';S.focusSay=!!el;
    ask(pid,{say:text});
  }
  function act(a){
    const B=S.bout;if(!B||B.over)return;
    const before=B.you.hp;
    if(!boutAction(B,C,a,dice)){if(a.startsWith('cast:'))S.sub='Not enough mana for that.';return}
    if(a.startsWith('target:')){o.snd('key');return}
    if(a.startsWith('cast:')){S.sub='';o.snd('shardHum');quest({kind:'cast',what:a.slice(5)});save()}
    if(a.startsWith('use:'))quest({kind:'use',what:a.slice(4)});
    react(before);
  }
  // sounds, Gravel's swing and the bout's ending, after any change to the bout
  function react(before){
    const B=S.bout;if(!B)return;
    const fresh=B.log.slice(S.boutLog||0);S.boutLog=B.log.length;
    if(fresh.some(l=>l.startsWith('You roll')&&l.includes('hit')))o.snd('hitSteel');
    if(fresh.some(l=>l.startsWith('Gravel')))gravel.attack=0.01;
    // loot from beasts that went down, once the bout is won: gems and items, minus what was smashed (the app's Looting)
    const L=B.loot,got=takeLoot(C,B,BEAST_GEMS_A_VISIT-S.beastGems);
    if(got){const said=[];
      if(got.gems){S.beastGems+=got.gems;o.rewardGems?.(got.gems);count(C,'gemsEarned',got.gems);said.push(got.gems+' gem'+(got.gems>1?'s':''))}
      for(const id of [...L.items,...L.smashed])discover(C,'items',id,SEEN);
      for(const id of got.items){discover(C,'items',id,KNOWN);said.push(itemOf(id).name)}
      const lost=L.smashedGems+L.smashed.length;
      B.lootSaid=[said.length?'Loot: '+said.join(', ')+'.':'',got.dry?'The purse is dry for today.':'',
        lost?lost+' thing'+(lost>1?'s were':' was')+' smashed in the scuffle.':''].filter(Boolean).join(' ');
      if(said.length)o.snd('gem');save()}
    else if(L&&B.over&&B.over!=='won')B.lootSaid='No loot: only a won bout pays.';
    if(before!==undefined&&B.you.hp<before){o.snd('parry');o.hurtFx?.()}
    if(B.over&&!B.paid&&B.over!=='yielded'){const f=allFights().find(x=>x.id===B.fight),foe=B.fight==='gravel'?'Gravel':f?.name||'a beast';
      // a friendly bout with Gravel won is a good deed to him; the rest is only news
      if(B.over==='won'&&B.fight==='gravel')deed({kind:'play',to:'gravel',text:C.name+' beat '+foe+' in the pit',witnesses:['gravel']});
      else witness('gravel',B.over==='won'?C.name+' beat '+foe+' in the pit':foe+' knocked '+C.name+' down in the pit',{key:(B.over==='won'?'won-':'lost-')+B.fight+'-'+C.name})}
    if(B.over==='won'&&!B.paid){B.paid=true;C.bouts.won=(C.bouts.won|0)+1;o.snd('bossWin');quest({kind:'win',who:B.fight});addXp(B.fight==='gravel'?30:15+15*B.foes.length);S.got.add('bazaarPit');save()}
    else if(B.over==='lost'&&!B.paid){B.paid=true;C.bouts.lost=(C.bouts.lost|0)+1;save();
      // you wake by the well, none the worse for it outside this street
      setTimeout(()=>{if(S.bout===B&&!A.watching){walker.b.x=WELL.x-2;walker.b.z=WELL.z+1.5;S.yaw=Math.PI*0.75;close();say('You wake up by the well with sand in your ears.',3.5);if(B.fight===FIGHT_ID)narrateNow('lost')}},900);
    }else if(B.over==='yielded'&&!B.paid){B.paid=true;C.bouts.lost=(C.bouts.lost|0)+1;save()}
  }
  function open(id){S.station=id;S.ai=null;S.suggested=null;S.greeted=false;S.sel=0;S.line='';S.sub='';S.act='';S.note='';S.confirmNew=false;S.scriptView=false;S.talk=false;S.typing=false;S.asking=null;S.spellMenu=false;S.itemMenu=false;S.trouble='';
    const st=STATIONS[id];if(st.who)st.who.talk=1;
    if(C.made)quest({kind:'visit',where:id});
    if(st.pid)S.speakIn=firstTongue(st.pid);
    S.profile=false;
    // meeting someone (once a visit) fills in a little more of their profile
    if(st.pid&&GW&&!A.watching){const v=S.visit[st.pid]??={};
      if(!v.met){v.met=1;const m=GW.meet(st.pid),mid=PERSONAS[st.pid]?.merchant||st.pid;
        // a stranger starts from what they have heard of you
        if(m?.first&&records()&&!feelingOf(C,mid))sour(mid,-firstFeeling(myScore()));
        if(m&&(m.detail||m.tie))S.sub='You learn a little more about '+esc(shortOf(st.pid))+'. See their profile when you talk.'}}
    if(st.talkOnly)S.talk=true;
    if(id==='ossi'||id==='teb')merchantSays(id,talk(C,id,'hello',dice).line);
    if(st.episode)S.line='"'+PERSONAS[st.pid].hello+'"';
    if(st.talkOnly)greet(st.pid);
    o.snd('key');save();
  }
  function close(){
    if(!S.station)return;
    const st=STATIONS[S.station];if(st.who)st.who.talk=0;
    leaveChat(st.pid);o.cancelListen?.();
    if(st.voice)stopSpeaker(st.voice);S.voiced='';
    if(S.bout&&!S.bout.over){boutAction(S.bout,C,'yield',dice);react()}
    S.station=null;S.sel=0;S.confirmNew=false;S.talk=false;S.typing=false;S.asking=null;S.spellMenu=false;S.trouble='';S.act='';S.note='';
  }
  S.controlMode=()=>S.station?'choice':'walk';
  function rowsNow(){const st=S.station&&STATIONS[S.station];return !st?null:(S.talk||st.talkOnly)&&st.pid?talkPanel(st.pid):st.panel()}
  function runRow(row,dir){
    if(!row||row.off)return;
    if(dir<0&&row.left)row.left();else if(dir>0&&row.right)row.right();else if(!dir)(row.act||row.right)?.();
  }
  S.sendTyped=sendTyped;
  S.rig=(...d)=>{rigged.push(...d)};S.watch=()=>({guards:guards.G,dorrin,sabra,posters,rep:REP,deed});   // for the walk test
  S.narrator=()=>N;   // the narrator's state, for the walk test
  S.person=pid=>stationOf(pid)?.who;   // someone's body, for tools/market_talk_test.mjs
  S.episode=()=>EP;   // the episode now running, for the walk test   // for the headless walk test, which has no input box
  S.choose=i=>{
    if(A.watching||!S.station)return false;
    const p=rowsNow(),row=p.rows[i];if(!row)return false;
    S.sel=i;runRow(row,0);return true;
  };
  S.tap=()=>false;

  /* ---------- HUD ---------- */
  function hudHtml(){
    if(A.watching)return '<small>'+(A.label||'')+'</small>';
    if(S.warn){
      const press=o.control?o.control('press'):'E';
      return '<div class="bazaar-warn"><b>⚠ WARNING ⚠</b><span>You just stumbled upon an <em>ADHD side quest</em>.</span><span>This door room could take a while.</span>'+
        '<small>'+(o.inputDevice?.()==='touch'?'Tap Use':'Press '+esc(press))+' to carry on</small></div>';
    }
    // the narrator's line sits above whatever else is showing, until it has had time to be read
    const narr=N.line&&S.t<N.until?'<div class="bz-narr"><i>Narrator</i>'+esc(N.line)+'</div>':'';
    if(!S.station){
      const b=walker.b,use=o.inputDevice?.()==='touch'?'Tap Use':'Press '+esc(o.control?.('press')||'E');
      if(S.inPlace)return narr+(nearExit(b)?'<small>'+use+' to go back to the market</small>':'');
      if(EP.ep&&Math.hypot(b.x-TENT.x,b.z-TENT.z)<TENT.r+1.4)return narr+'<small>'+use+' to go into '+esc(EP.ep.room.short)+'</small>';
      return narr;
    }
    const p=rowsNow();S.sel=clamp(S.sel,0,p.rows.length-1);
    const st=STATIONS[S.station];
    if(st.voice&&p.line&&p.line!==S.voiced){S.voiced=p.line;S.ex?.cancel();speak(p.line,{speaker:st.voice,pos:voicePos(st)})}
    const keys=o.inputDevice?.()==='touch'?'Tap a choice · walk away to leave':
      esc((o.control?.('navUp')||'↑')+'/'+(o.control?.('navDown')||'↓'))+' choose · '+esc(o.control?.('navLeft')||'←')+'/'+esc(o.control?.('navRight')||'→')+' change · '+esc(o.control?.('press')||'E')+' select · '+esc(o.control?.('back')||'Esc')+' step away';
    return narr+'<div class="bazaar-panel"><b>'+p.title+'</b>'+(p.who?'<i>'+esc(p.who)+'</i>':'')+(p.line?'<p class="bz-line">'+esc(p.line)+'</p>':'')+
      (p.body?'<p>'+p.body+'</p>':'')+(S.sub?'<p class="bz-sub">'+S.sub+'</p>':'')+
      p.rows.map((r,i)=>'<button type="button" data-room-choice="'+i+'" aria-pressed="'+(i===S.sel)+'"'+(r.off||r.dim?' class="bz-off"':'')+'>'+r.label+'</button>').join('')+
      '<small>'+keys+'</small></div>';
  }

  // the HUD is only rewritten when it changes, so a click lands and the text box keeps its words and focus
  function flushHud(){
    const h=hudHtml();if(h===S.lastHud)return;
    const doc=typeof document!=='undefined'?document:null,old=doc?.getElementById?.('bzSay');
    const draft=old?.value||'',had=!!old&&doc.activeElement===old;
    S.lastHud=h;o.hud(h);
    const el=doc?.getElementById?.('bzSay');if(!el)return;
    if(draft)el.value=draft;
    if(!el.dataset.wired){
      el.dataset.wired='1';
      // Enter sends, Escape puts the box away; neither reaches the game's own keys
      el.addEventListener('keydown',e=>{
        if(e.key==='Enter'){e.preventDefault();sendTyped()}
        else if(e.key==='Escape'){e.preventDefault();S.typing=false;el.blur()}
        e.stopPropagation();
      });
    }
    if(had||S.focusSay){S.focusSay=false;el.focus()}
  }

  /* ---------- each frame ---------- */
  const face=new THREE.Vector3();
  S.update=(dt,input)=>{
    S.t+=dt;
    const b=walker.b;
    if(!S.walkedIn){S.walkedIn=true;if(!A.watching)freshCrawler()}
    if(!A.watching){
      // the crawler's voice is listened for only once the room is really walked in (never from a preload or a watcher)
      if(!S.voiceOff)S.voiceOff=o.onVoice?.({near,hear:spoken,saying:()=>S.ex?.speaking&&S.saying?[S.saying]:[]})||(()=>{});
      if(S.ex?.busy&&tooBusy()){dropChat();S.ex.cancel()}
      // gossip goes round: a catch-up for the time away on the first frame, then a round every GOSSIP_ROUND seconds
      if(GW){if(S.gossipT===undefined){S.gossipT=S.t;const r=D.gossip.round;gossiped(GW.catchUp(Date.now()));lawRounds(D.gossip.round-r);save()}
        else if(S.t-S.gossipT>=GOSSIP_ROUND){S.gossipT=S.t;D.gossip.last=Date.now();gossiped(GW.spread(1));lawRounds(1);save()}}
      const e=S.edge,edge=k=>{const on=!!input[k],hit=on&&!e[k];e[k]=on;return hit};
      const press=edge('press'),back=edge('back'),up=edge('navUp'),down=edge('navDown'),left=edge('navLeft'),right=edge('navRight');
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      const wx=b.x,wz=b.z;
      walker.step(dt,input,S.yaw);
      remarks(Math.hypot(b.x-wx,b.z-wz)>0.001);
      // the guards: nobody is chased over an open panel or a bout, out at an episode's place, or before signing
      {const away=S.inPlace||!records();
        guards.update(dt,{t:S.t-S.since,level:myWanted(),pos:b,away,paused:!!S.station||!!(S.bout&&!S.bout.over),cover:(b.crouchBlend||0)*0.5,talking:S.station==='dorrin'||S.speaker===dorrin});}
      if(C.made)walked(C,Math.hypot(b.x-wx,b.z-wz));   // feet walked in the market, for the crawler's stats
      face.set(Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch));
      const looking=([x,y,z])=>{const dx=x-b.x,dy=y-(EYE+b.y),dz=z-b.z,d=Math.hypot(dx,dy,dz)||1;return (dx*face.x+dy*face.y+dz*face.z)/d};
      if(S.warn){
        if(press||Math.hypot(b.x-spawn.x,b.z-spawn.z)>3.5){S.warn=false;o.snd('key')}
      }else if(S.station){
        const st=STATIONS[S.station],p=rowsNow();
        const far=Math.hypot(b.x-st.x,b.z-st.z)>st.r+1.3||(st.inside&&Math.hypot(b.x-PIT.x,b.z-PIT.z)>PIT.r);
        if(back||far)close();
        else{
          if(up)S.sel=(S.sel-1+p.rows.length)%p.rows.length;
          if(down)S.sel=(S.sel+1)%p.rows.length;
          if(up||down)S.moved=true;
          if(left)runRow(p.rows[S.sel],-1);
          if(right)runRow(p.rows[S.sel],1);
          if(press)runRow(p.rows[S.sel],0);
        }
      }else if(press){
        let best=null,bv=0.55;
        for(const [id,st] of Object.entries(STATIONS)){
          if(Math.hypot(b.x-st.x,b.z-st.z)>st.r)continue;
          if(st.inside&&Math.hypot(b.x-PIT.x,b.z-PIT.z)>PIT.r-0.2)continue;
          const v=looking(st.at);if(v>bv){bv=v;best=id}
        }
        if(best)open(best);
        else if(lamp.visible&&Math.hypot(b.x-lamp.position.x,b.z-lamp.position.z)<1.5){
          lamp.visible=false;S.carry=true;o.snd('shard');say('Brass, warm from the sun, and heavier than it looks.',3);quest({kind:'find',what:'lamp'});
        }else if(Math.hypot(b.x-POOL.x,b.z-POOL.z)<POOL.r+1.6){
          if(S.jar)say('The jar is already full. Gravel loves this water for his flowers.',3);
          else{S.jar=true;o.snd('ding');quest({kind:'find',what:'water'});say(questState(C,'oasis')==='taken'?'You fill a clay jar at the oasis. Now take it to Gravel at the pit.':'You fill a clay jar from the oasis. The water is cold and clear.',3.5)}
        }else if(S.inPlace){
          if(nearExit(b)){leavePlace();say('Back in the caravan yard.',2)}
        }else if(posters.at(b,looking)){
          const r=posters.use(posters.at(b,looking),S.t);o.snd('key');say(r.line,4);
        }else if(EP.ep&&Math.hypot(b.x-TENT.x,b.z-TENT.z)<TENT.r+1.4){
          enterPlace();
        }else if(Math.hypot(b.x-caravaner.x,b.z-caravaner.z)<2){
          const L=CARAVAN_SAYS[(S.cv=(S.cv|0)+1)%CARAVAN_SAYS.length];caravaner.talk=1;setTimeout(()=>caravaner.talk=0,2600);say(L,3.5);
        }else if(Math.hypot(b.x-DOOR.x,b.z-(DOOR.z-0.4))<1.6&&looking([DOOR.x,1.2,DOOR.z])>0.4){
          save();
          finish({k:'leave',why:'bazaar',achieve:[...S.got]});return;
        }
      }
    }
    stepPlace(dt);
    if(!A.watching)stepNarrator();
    // the lamp glints until someone picks it up; a held lamp that never reached Teb is back in its spot next visit
    lamp.userData.pose(S.t,{glint:1});
    // the parts of the town say their name the first time you walk in
    if(!A.watching)for(const a of AREAS){const [x0,x1,z0,z1]=a.r;if(!S.seen.has(a.name)&&b.x>x0&&b.x<x1&&b.z>z0&&b.z<z1){S.seen.add(a.name);if(!S.warn&&!S.station)say(a.name,2.2)}}
    // sky, sun shadows, the fire and the water
    if(!S.inPlace)dome.position.set(b.x,0,b.z);
    if(shadows){const sx=Math.round(b.x),sz=Math.round(b.z);sun.position.set(sx+SUN_OFF.x,SUN_OFF.y,sz+SUN_OFF.z);sun.target.position.set(sx,0,sz)}
    fireLight.intensity=5+Math.sin(S.t*11)*0.8+Math.sin(S.t*23.7)*0.5;flameMesh.scale.y=1+Math.sin(S.t*9)*0.12;
    waterTex.offset.set(Math.sin(S.t*0.3)*0.05,S.t*0.012);
    // the crowd
    const others=[[b.x,b.z]];
    for(const {pose} of o.roomPeers?.()?.values()||[])if(pose)others.push([pose[0],pose[2]]);
    stepBeasts(dt,b.x,b.z);
    for(const h of herd)others.push([h.x,h.z]);
    for(const p of walkers)stepWalker(p,dt,others);
    for(const p of folk){
      if(p.attack>0){p.attack+=dt*2.2;if(p.attack>=1)p.attack=0}
      if(!p.walk&&!p.guard&&p!==gravel){p.armUp=Math.max(0,Math.sin(S.t*0.6+p.seed)*2-1.6)}
      else if(!p.walk&&!p.guard){const want=p===S.speaker?Math.atan2(b.x-p.x,b.z-p.z):p.face0,df=Math.atan2(Math.sin(want-p.face),Math.cos(want-p.face));p.face+=df*Math.min(1,dt*3)}
      if(p===gravel){const want=Math.atan2(b.x-gravel.x,b.z-gravel.z);let df=want-p.face;df=Math.atan2(Math.sin(df),Math.cos(df));p.face+=df*Math.min(1,dt*3)}
      p.g.position.set(p.x,0,p.z);p.g.rotation.y=p.face;
      p.g.userData.pose(S.t+(p.seed|0),{speed:p.speed,talk:p.talk,attack:p.attack,armUp:p.armUp});
    }
    for(const L of lootBoxes){if(L.t>0){L.t-=dt;if(L.t<=0)L.open=0}L.m.userData.pose(S.t,{open:L.t>0?Math.min(1,(2.4-L.t)*3):0})}
    // dust drifts with the player
    const pa=dustGeo.attributes.position;
    for(let i=0;i<DN;i++){let x=pa.array[i*3]+dt*0.25,y=pa.array[i*3+1]+Math.sin(S.t+i)*dt*0.05;
      if(x>8)x-=16;pa.array[i*3]=x;pa.array[i*3+1]=y<0?5:y>5?0:y}
    pa.needsUpdate=true;dust.position.set(Math.round(b.x/16)*16,0,Math.round(b.z/16)*16);
    flushHud();
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
  };
  // spectating: where the visitor stands is all a watcher needs; the street itself comes from the seed
  S.crowd=()=>walkers.map(p=>[p.x,p.z]);S.WALK=WALK;
  S.animals=()=>beasts.map(a=>({id:a.id,x:a.x,z:a.z,rest:a.rest,graze:a.graze,shown:a.m.visible}));   // the camels, donkeys and sheep (tools/bazaar_walk_test.mjs)   // where the walking crowd is (tools/bazaar_walk_test.mjs)
  S.snap=()=>({x:+walker.b.x.toFixed(2),z:+walker.b.z.toFixed(2),y:+walker.b.y.toFixed(2),yw:+S.yaw.toFixed(2),sd:seed});
  S.apply=q=>{if(!q||typeof q!=='object')return;walker.watch(0.1,+q.x||0,+q.z||0,clamp(+q.y||0,0,3));if(Number.isFinite(q.yw))S.yaw=q.yw};
  // the town casts sun shadows when the game draws them; the flat ground only takes them
  if(shadows){const flat=new Set([ground,paveMesh,water,poolBed,pitSand]);
    group.traverse(m=>{if(!m.isMesh||m.material?.isMeshBasicMaterial||m===dome)return;m.receiveShadow=true;if(!flat.has(m)&&m!==duneMesh)m.castShadow=true})}
  onClear(()=>{S.voiceOff?.();S.voiceOff=null;endEpisode(false);S.ex=null;o.phoneApp?.(null);useLibrary(null);useQuests(null);scene.background=prevBg;scene.fog=null;boardTex?.dispose();for(const x of owned)x.dispose?.()});
  return S;
}
