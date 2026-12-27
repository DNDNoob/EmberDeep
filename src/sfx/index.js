// The sound table: every named sound, merged from the feature files in this folder. Names are unique (a duplicate throws at load, and
// tools/sfx_check.mjs reports it). Add a file here when a feature gets enough sounds to deserve one (docs/sound.md).
import {UI} from './ui.js';
import {PLAYER} from './player.js';
import {COMBAT} from './combat.js';
import {MOBS} from './mobs.js';
import {BOSSES} from './bosses.js';
import {ITEMS} from './items.js';
import {GLITCHES} from './glitches.js';
import {ROOMS} from './rooms.js';
import {LIFT} from './lift.js';
import {SHIP} from './ship.js';
import {WORLD} from './world.js';
import {SIEGE} from './siege.js';
import {VOXEL} from './voxel.js';
import {TAG} from './tag.js';
import {CABIN_SFX} from './cabin.js';
import {HAMLET} from './hamlet.js';
import {CARNIVAL} from './carnival.js';
import {BELOW} from './below.js';
import {SHOW_SFX} from './show.js';
import {PRIZE_SFX} from './prizes.js';

export const SOUND_GROUPS={ui:UI,player:PLAYER,combat:COMBAT,mobs:MOBS,bosses:BOSSES,items:ITEMS,glitches:GLITCHES,rooms:ROOMS,lift:LIFT,ship:SHIP,world:WORLD,tag:TAG,hamlet:HAMLET,voxel:VOXEL,cabin:CABIN_SFX,siege:SIEGE,carnival:CARNIVAL,below:BELOW,show:SHOW_SFX,prizes:PRIZE_SFX};
export const SOUNDS={};
for(const [group,table] of Object.entries(SOUND_GROUPS))for(const [name,def] of Object.entries(table)){
  if(Object.hasOwn(SOUNDS,name))throw new Error(`sfx: duplicate sound name '${name}' (also in ${group}.js)`);
  SOUNDS[name]=def;
}
