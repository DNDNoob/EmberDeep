// The glitch registry: one descriptor file per glitch (docs/glitches.md). src/game.js only schedules (when one may start, which, how long
// until the next, what the other players hear) and loops over these; it never branches on a glitch id. The order here is the order of the
// Glitch Archive, so never reorder existing rows. Run `node tools/glitch_check.mjs` after adding one.
import freeze from './freeze.js';
import rubber from './rubber.js';
import rubberfwd from './rubberfwd.js';
import replay from './replay.js';
import hud from './hud.js';
import tpose from './tpose.js';
import hole from './hole.js';
import fall from './fall.js';
import loop from './loop.js';
import clip from './clip.js';
import song from './song.js';

export const GLITCHES=Object.freeze([freeze,rubber,rubberfwd,replay,hud,tpose,hole,fall,loop,clip,song]);

const BY_ID=new Map();
for(const d of GLITCHES){BY_ID.set(d.id,d);for(const a of d.alias||[])BY_ID.set(a,d)}

// The descriptor for an id or a console alias ('park' and 'burn' are Frozen Frame hooks); undefined if there is none.
export const glitchDef=id=>BY_ID.get(id);

// id -> display name, in Archive order. src/glitch-catalog.js re-exports this for the Archive and the build.
export const GLITCH_ARCHIVE=Object.freeze(Object.fromEntries(GLITCHES.map(d=>[d.id,d.name])));

// The descriptors that define hook `name` ('tick', 'late', 'draw', 'end', 'look', 'prep', 'busy'), in the order their `order[name]` says
// (default: registry order). The order matters where hooks touch the same state: see the descriptors.
const HOOKS=new Map();
export function hooked(name){
  let list=HOOKS.get(name);
  if(!list){
    list=GLITCHES.map((d,i)=>({d,i,o:d.order?.[name]??i+1})).filter(x=>typeof x.d[name]==='function')
      .sort((a,b)=>a.o-b.o||a.i-b.i).map(x=>x.d);
    HOOKS.set(name,list);
  }
  return list;
}

// The glitches the scheduler may pick by itself, in pick order: [{id, weight, max, when}].
export const DIRECTED=Object.freeze(GLITCHES.filter(d=>d.director).sort((a,b)=>a.director.order-b.director.order));

// A message from another player's glitch (wire kind 'gl', field w): hand it to whichever descriptor declares `net[w]`.
export function glitchNet(ctx,m,p){
  for(const d of GLITCHES){const h=d.net&&Object.hasOwn(d.net,m.w)&&d.net[m.w];if(h){h(ctx,m,p);return true}}
  return false;
}
