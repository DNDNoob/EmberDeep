// The creature registry: one descriptor per maze creature that has been moved out of src/game.js (see docs/mobs.md).
// game.js asks mobDef(s.type) for a creature's look and brain instead of chaining `else if(s.type===9)buildTroll(...)`, so a creature
// is one new file here plus one line below. Creatures that are not listed yet still use the old chains in game.js.
//
// A descriptor ({...} default export) declares:
//   type     the number in F.shades[].type (src/mob-research.js lists them all)         id   the mob-research id ('troll', 'shade')
//   draw(s,t,ex,ez,ctx,opts)  emits the creature's body into the character buffer for this frame. s is the mob, t the clock, (ex,ez) the
//                             eye (what it looks at); returns whatever the creature wants to hand back (the shade returns its eyes)
//   model(...)  optional: the bare body when a caller needs it without the extras draw adds (the shade's eye lights, its friendly option)
//   tick(s,dt,ctx)            optional: the behavior for one update step; ctx.TG (targets) and ctx.MD (distance field) are set by the loop.
//                             Return nothing; the loop `continue`s after a tick, so a creature with a tick owns its whole turn
//   clientTick(s,dt,ctx)      optional: runs on every client (host and guests) each frame for each live creature of this type while the player is in
//                             play: footsteps, sounds and camera shake that every player should get (the troll). ctx.tone/noise/shake/MP reach the audio
//   wall     optional extra the creature's own tick uses and the console can reach (the troll's wall finder)
//   eyes(out)  optional: the two eye points in what model() returned, for a room that shows the creature (o.mazeMob)      elsewhere:false  it cannot be
//              drawn away from its own floor, so a room gets a shade instead
//   mapColor the minimap dot color (a CSS color); omitted: the default red-when-hunting / purple dot
//   hp       base hit points before the depth scaling (wMaxHp)        gems   the gems it drops
//   pose     'standard': the Mob Archive may drive it through the standard pose signature (src/lib/anim.js). Omitted: not yet
// ctx is MOB_CTX in game.js: the draw primitives (seg, ball, slab, limb, subF, fpt, rYaw, rX, rZ, m3, spr), the game state a creature reads
// (getters F, P, R), and the helpers behavior needs (los, mazeStep, mpNearest, ...). Creature files import from src/lib/ and never from game.js.
import fizz from './fizz.js';
import granny from './granny.js';
import librarian from './librarian.js';
import riddler from './riddler.js';
import shade from './shade.js';
import slug from './slug.js';
import spider from './spider.js';
import stalker from './stalker.js';
import troll from './troll.js';
import watcher from './watcher.js';

export const MOB_DEFS=[shade,stalker,watcher,fizz,granny,librarian,slug,spider,troll,riddler];
export const MOB_TYPES=Object.fromEntries(MOB_DEFS.map(d=>[d.type,d]));
export const MOB_IDS=Object.fromEntries(MOB_DEFS.map(d=>[d.id,d]));
/** The descriptor for a shade type number, or undefined for a creature still on the old chains in game.js. */
export const mobDef=type=>MOB_TYPES[type];
export {TROLL} from './troll.js';
export {SPI} from './spider.js';
export {SLUG} from './slug.js';
export {FIZZ} from './fizz.js';
export {GRAN} from './granny.js';
