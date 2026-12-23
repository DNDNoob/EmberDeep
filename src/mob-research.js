import {SHADE_TRIAL_BOSS,STALKER_TRIAL_BOSS,HALL_TRIALS,BOSSES} from './bosses.js';
import {ROOM_MOBS} from './room-mobs.js';

export const RESEARCH_CATEGORIES=[
  {id:'discover',label:'Discovery',target:1},
  {id:'deal',label:'Damage dealt',target:4},
  {id:'take',label:'Damage taken',target:3},
  {id:'kill',label:'Mob kills',target:2},
  {id:'death',label:'Player deaths',target:1},
  {id:'loot',label:'Loot collection',target:2},
  {id:'record',label:'Recordings',target:3}
];

export const RESEARCH_UNLOCKS=[
  {at:25,label:'Reduced damage',detail:'Wounds cost half as much health.'},
  {at:75,label:'Neutrality',detail:'Retaliates if struck. Use the P.H.O.N.E. to call for help.'},
  {at:99,label:'Boss trial',detail:'Finish research to route the elevator to the boss.'},
  {at:100,label:'Protection & new skin',detail:'Defends you automatically and takes on a softer appearance.'}
];

export const RESEARCH_MOBS=[
  {type:0,id:'shade',name:'Shade',sound:'growl',soundLabel:'Growl',boss:SHADE_TRIAL_BOSS,aim:.74,profile:'defense'},
  {type:1,id:'stalker',name:'Stalker',sound:'scrape',soundLabel:'Stone scrape',boss:STALKER_TRIAL_BOSS,aim:.62,profile:'defense'},
  {type:2,id:'wisp',name:'Wisp',sound:'drain',soundLabel:'Torch drain',aim:.6,profile:'drain'},
  {type:3,id:'watcher',name:'Watcher',sound:'watch',soundLabel:'Arrival tone',aim:.76,profile:'observe',private:true,behavior:'Watcher vanished'},
  {type:4,id:'fizz',name:'Dr. Fizz',sound:'fizz',soundLabel:'Carbonation hiss',aim:.66,behavior:'Dr. Fizz sprayed soda'},
  {type:5,id:'granny',name:'Granny',sound:'thump',soundLabel:'Footfall',aim:.66,behavior:'Granny lunged for a hug'},
  {type:7,id:'librarian',name:'Librarian',sound:'scrape',soundLabel:'Footstep',aim:.75,behavior:'Librarian gave chase'},
  {type:8,id:'slug',name:'Slug',sound:'squelch',soundLabel:'Squelch',aim:.18,behavior:'Slug split'},
  {type:9,id:'troll',name:'Troll',sound:'thump',soundLabel:'Club impact',aim:.76,behavior:'Troll swung its club'},
  {type:10,id:'spider',name:'Spider',sound:'scrape',soundLabel:'Leg scrape',aim:.35,behavior:'Spider spun a web'},
  {type:11,id:'mimic',name:'Mimic',sound:'scare',soundLabel:'Ambush',aim:.75,profile:'observe',behavior:'Mimic revealed its disguise'},
  {type:12,id:'lurk',name:'Wrong Shadow',sound:'growl',soundLabel:'Growl',aim:.75,profile:'observe',private:true,behavior:'Wrong Shadow moved'}
];
// Room-only creatures keep the type numbers they already have. The Riddler is
// appended after them so an older research save still lines up slot for slot.
const MAZE_MOBS=RESEARCH_MOBS;
// Room creatures added after the Riddler take the slots after it, so the Riddler's slot (and its maze type number) never moves:
// the first ROOM_MOBS_BEFORE_RIDDLER room ids keep START+i, later ones start at RIDDLER_TYPE+1.
const ROOM_RESEARCH_START=MAZE_MOBS.at(-1).type+1;
const ROOM_MOBS_BEFORE_RIDDLER=16;
export const RIDDLER_TYPE=ROOM_RESEARCH_START+ROOM_MOBS_BEFORE_RIDDLER;
export const ROOM_RESEARCH=Object.entries(ROOM_MOBS).map(([id,spec],i)=>
  ({id,...spec,type:i<ROOM_MOBS_BEFORE_RIDDLER?ROOM_RESEARCH_START+i:RIDDLER_TYPE+1+i-ROOM_MOBS_BEFORE_RIDDLER,profile:'sighting'}));
RESEARCH_MOBS.push({type:RIDDLER_TYPE,id:'riddler',name:'Riddler',sound:'watch',soundLabel:'Question',aim:.7,profile:'observe',behavior:'Riddler posed a question'});
export const ARCHIVE_MOBS=[...RESEARCH_MOBS,...ROOM_RESEARCH];
const mobTypes=new Map(ARCHIVE_MOBS.map(mob=>[mob.type,mob]));
export const researchMob=type=>mobTypes.get(type);
export const isResearchType=type=>mobTypes.has(type);
export const hallArchiveId=mob=>mob.type<4?String(mob.type):mob.id;
export const trialMob=id=>RESEARCH_MOBS.find(mob=>mob.id===id);
export const researchBoss=mob=>BOSSES[mob.boss??HALL_TRIALS.get(mob.type)];
export function researchTarget(mob,index){
  if(mob.profile==='defense')return RESEARCH_CATEGORIES[index].target;
  if(index===0)return 1;
  if(mob.profile==='sighting')return 0;
  if(index===6)return 2;
  if(mob.profile==='observe'||index===4||index===2&&mob.profile!=='drain')return 0;
  return index===2?2:RESEARCH_CATEGORIES[index].target;
}

export function researchEventName(mob,kind){
  if(mob.profile==='sighting')return;
  switch(kind){
    case 'sound':return mob.name+' '+mob.soundLabel.toLowerCase();
    case 'death':return mob.name+' death';
    case 'attack':return mob.name+' attacked another mob';
    case 'defense':return mob.name+' defended a player';
    case 'freeze':return mob.id==='stalker'?'Stalker froze in torchlight':undefined;
    case 'behavior':return mob.behavior;
  }
}

const ARCHIVE_SLOTS=Math.max(RIDDLER_TYPE,...ROOM_RESEARCH.map(mob=>mob.type))+1;
export function newResearchArchive(id){
  return Array.from({length:ARCHIVE_SLOTS},(_,type)=>isResearchType(type)?
    {id,revision:0,counts:RESEARCH_CATEGORIES.map(()=>0),photos:[],events:[]}:null);
}

export function researchPercent(research,mob=RESEARCH_MOBS[0]){
  let total=0,required=0;
  for(let i=0;i<RESEARCH_CATEGORIES.length;i++){
    const target=researchTarget(mob,i);
    if(target){required++;total+=research.counts[i]/target}
  }
  return Math.min(research.trial?.won||mob.profile==='sighting'?100:99,Math.floor(100*total/required));
}

export const validResearchPhoto=data=>typeof data==='string'&&data.length<24000&&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data);

const validResearchEvent=(mob,event)=>!!event&&!!researchEventName(mob,event.kind)&&
  Number.isInteger(event.depth)&&Number.isInteger(event.time)&&event.time>=0&&
  (event.kind==='attack'||event.kind==='defense'?typeof event.target==='string'&&event.target.length>0&&event.target.length<=40:event.target===undefined);

export function recordingProgress({photos,events=[]}){
  return {field:Math.min(2,photos.length+events.filter(e=>e.kind!=='defense').length),defense:events.some(e=>e.kind==='defense')};
}

export function normalizeResearchRecord(value){
  if(value.events)return value;
  const {field}=recordingProgress(value);
  return {...value,counts:[...value.counts.slice(0,-1),field],events:[]};
}

export function readResearchArchive(value){
  if(Array.isArray(value)){
    const count=value.length;
    if(!validMobResearch(0,value[0])||count!==2&&(count<ROOM_RESEARCH_START||count>ARCHIVE_SLOTS))return null;
    const archive=newResearchArchive(value[0].id);
    for(const {type} of ARCHIVE_MOBS){
      if(type>=value.length)continue;
      if(!validMobResearch(type,value[type])||value[type].id!==value[0].id)return null;
      archive[type]=normalizeResearchRecord(value[type]);
    }
    return archive.filter(entry=>entry?.trial&&!entry.trial.won).length<=1?archive:null;
  }
  if(!validMobResearch(0,value))return null;
  const archive=newResearchArchive(value.id);
  archive[0]=normalizeResearchRecord(value);
  return archive;
}

export function creditResearch(mob,research,category,capture){
  const i=RESEARCH_CATEGORIES.findIndex(({id})=>id===category);
  if(i<0||!researchTarget(mob,i))return false;
  if(category==='record'){
    if(capture?.image){
      if(research.photos.length>=2||!validResearchPhoto(capture.image)||research.photos.some(p=>p.encounter===capture.encounter))return false;
      research.photos.push(capture);
    }else{
      if(!validResearchEvent(mob,capture)||research.events.some(event=>event.kind===capture.kind))return false;
      research.events.push(capture);
    }
    const {field,defense}=recordingProgress(research);
    research.counts[i]=field+Number(mob.profile==='defense'&&defense);
  }else{
    if(research.counts[i]>=researchTarget(mob,i))return false;
    research.counts[i]++;
  }
  research.revision++;
  return true;
}

export function validMobResearch(type,state){
  if(!isResearchType(type))return false;
  const mob=researchMob(type);
  return !!mob&&typeof state?.id==='string'&&state.id.length<=64&&Number.isSafeInteger(state.revision)&&state.revision>=0&&
    Array.isArray(state.counts)&&state.counts.length===RESEARCH_CATEGORIES.length&&
    RESEARCH_CATEGORIES.every((_,i)=>Number.isInteger(state.counts[i])&&state.counts[i]>=0&&state.counts[i]<=researchTarget(mob,i))&&
    Array.isArray(state.photos)&&state.photos.length<=(mob.profile==='sighting'?0:2)&&state.photos.every(p=>
      typeof p?.encounter==='string'&&p.encounter.length<64&&Number.isInteger(p.depth)&&validResearchPhoto(p.image))&&
    (state.events===undefined&&type===0||Array.isArray(state.events)&&state.events.length<=5&&state.events.every(event=>validResearchEvent(mob,event))&&
      new Set(state.events.map(e=>e.kind)).size===state.events.length)&&
    (state.trial===undefined||mob.profile!=='sighting'&&Number.isSafeInteger(state.trial?.origin)&&state.trial.origin>=1&&
      typeof state.trial.won==='boolean'&&RESEARCH_CATEGORIES.every((_,i)=>state.counts[i]===researchTarget(mob,i)));
}
