// Registry of strange-door rooms: one descriptor per room (see _template.js for the fields).
// ORDER IS PART OF SEEDED DOOR ROTATION. Add new rooms at the END of ROOM_DEFS.
// DOOR_KINDS, TURN_ROOMS, ONCE_ROOMS, the music map and the fieldwork table are all derived from the descriptors,
// so a room is declared once, here and in its own file.
import galaxy from './galaxy.js';
import kiln from './kiln.js';
import fall from './fall.js';
import mirror from './mirror.js';
import theater from './theater.js';
import monoliths from './monoliths.js';
import moose from './moose.js';
import stillwood from './stillwood.js';
import hamlet from './hamlet.js';
import bathroom from './bathroom.js';
import neonride from './neonride.js';
import rangerOverlook from './rangerOverlook.js';
import bazaar from './bazaar.js';
import built from './built.js';
import pixelWorld from './pixelWorld.js';
import riddleFloor from './riddleFloor.js';
import lampWorks from './lampWorks.js';
import keepSiege from './keepSiege.js';
import blockIsle from './blockIsle.js';
import island from './island.js';
import carnival from './carnival.js';
import aritor from './aritor.js';

export const ROOM_DEFS=[galaxy,kiln,fall,mirror,theater,monoliths,moose,stillwood,hamlet,bathroom,neonride,rangerOverlook,bazaar,built,riddleFloor,lampWorks,blockIsle,pixelWorld,island,keepSiege,carnival,aritor];

export const DOOR_KINDS=Object.fromEntries(ROOM_DEFS.map(def=>[def.id,def]));
// doors a maze floor can hold: lobbyOnly rooms are entered from a lobby station (src/room-builder/) and never rotate onto a floor or into the Door Archive
export const MAZE_ROOM_IDS=ROOM_DEFS.filter(def=>!def.lobbyOnly).map(def=>def.id);
export const roomDef=kind=>DOOR_KINDS[kind]||null;
export const TURN_ROOMS=new Set(ROOM_DEFS.filter(def=>def.party==='turn').map(def=>def.id));
export const ONCE_ROOMS=new Set(ROOM_DEFS.filter(def=>def.party==='once').map(def=>def.id));
// kind -> music track key (see music.js); rooms without one are silent
export const ROOM_MUSIC=Object.fromEntries(ROOM_DEFS.filter(def=>def.music).map(def=>[def.id,def.music]));
// id -> fieldwork spec for rooms that have a Mob Archive challenge (door-fieldwork.js)
export const ROOM_FIELDWORK=Object.fromEntries(ROOM_DEFS.filter(def=>def.fieldwork).map(def=>[def.id,def.fieldwork]));
// every achievement a room can award, by id: {id,title,desc,kind}
export const ROOM_ACHIEVEMENTS=Object.fromEntries(ROOM_DEFS.flatMap(def=>(def.achievements||[]).map(a=>[a.id,{...a,kind:def.id}])));

for(const def of ROOM_DEFS){
  for(const field of ['id','name'])if(typeof def[field]!=='string')throw new Error('Door room is missing '+field+': '+def.id);
  if(!Array.isArray(def.achievements))throw new Error('Door room needs achievements (use [] for none): '+def.id);
}
if(Object.keys(DOOR_KINDS).length!==ROOM_DEFS.length)throw new Error('Duplicate door room id');
