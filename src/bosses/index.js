// The boss registry: one descriptor per boss that has been moved out of src/game.js (see docs/mobs.md, "Bosses and dance battles").
// game.js asks bossDef(id) (or BOSSES[i], the same objects in floor order) for a boss's data, look and brain instead of chaining
// `if(id==='rat')` through the arena code, so a boss is one new file here plus one line below.
//
// A descriptor ({...} default export) declares data and optional hooks. Every hook takes ctx (BOSS_CTX in game.js) as its LAST argument.
// Data:
//   id name title arena hint intro taunt  the boss and what the cards say (spelling: American)     bi  the arena's biome look
//   hp rad gems col armor                  health, radius, gems, color, and the share of a weapon's damage that gets through a guard
//   layout    the 17 x 17 arena ('#' wall, 'o' column, '.' open); omitted: no inner walls     pillars()  override the column list
//   props(ctx)   the arena's things: [kind, x, z, extra]   labels {kind:(p,ctx)=>text}   adds {kind,n,hp,rad,sp}  minions   parts [{n,size,rad,hp}]
//   decoys n   immune   quiet (no taunt line)   silent (no fight music)   noHintRepeat   lightK (glow strength)   research/mode/mobType (trials)
//   item {kind,take,held,draw(it,f,x,y,z,ctx),carry(f,ctx)}   what a player can pick up in this arena
//   beat {bpm,step(b,ctx)}   the driving beat under the fight, when it is not the default
//   dance {chart,judge,start,key,tick,show,fight,cam,self}   makes the fight a dance battle (src/bosses/dance.js)
// Hooks:
//   tick(s,dt,T0,T,ctx)            the host's turn for the boss creature (T0 everyone it can hunt, T the nearest)
//   draw(s,t,ag,hpF,ex,ez,ctx)     its body into the character buffer
//   addTick(s,dt,T0,T,ctx) addDraw(s,t,ag,ctx) addCue(s,from,to,k,d,ctx)   its minions (the 'add' role)
//   struck(s,by,ctx)->bool         a blow lands (host): false when it does no harm        capped(s,ctx)  an opening ran out of health to give
//   strike(s,h,ctx)  adjust(s,h,dmg,ctx)->dmg|null   the striker judges a blow before it is sent / the host rescales it (null: absorbed)
//   knock(s,h,ctx)                 a blow lands on a main or part creature (the Gloop is knocked flying)
//   start(ctx)  kill(s,x,z,near,ctx)   the fight begins / a part or minion dies
//   cue(s,from,to,k,d,ctx)         sounds and words when a boss creature changes state (every client)
//   live(dt,live,m,ctx)            every client, every frame, during the fight        client(dt,me,ctx)  every client, every frame
//   host(m,dt,TG,ctx)              the host's turn for the props and pickups
//   act(p,held,m,who,ctx) expire(p,ctx) applyChange(p,ctx) applyDone(ctx) use(p,ctx)   what a prop does when used, runs out, changes on a guest
//   drawProp(p,t,m,ctx) drawExtra(t,m,ctx) light(p,d,lights,ctx)   draw a prop / the boss's own extras / its prop lights
//   music(dt,ctx) musicAlways(dt,ctx)   the fight's own music (musicAlways: from the moment you walk in)      hud(show,ctx)  its own HUD bits
// Boss files import from src/lib/ and src/bosses/ and never from game.js; they reach the game through ctx.
import rat from './rat.js';
import boogie from './boogie.js';
import gloop from './gloop.js';
import dill from './dill.js';
import tallow from './tallow.js';
import mimic from './mimic.js';
import vac from './vac.js';
import mime from './mime.js';
import cuckoo from './cuckoo.js';
import heart from './heart.js';
import elderShade from './elder-shade.js';
import stoneSentinel from './stone-sentinel.js';
import {HALL_TRIAL_DEFS} from './hall-trials.js';

// the ten that come round every fifth floor, in floor order, then the research trials (Mob Archive)
export const ROTATING_DEFS=[rat,boogie,gloop,dill,tallow,mimic,vac,mime,cuckoo,heart];
export const BOSS_DEFS=[...ROTATING_DEFS,elderShade,stoneSentinel,...HALL_TRIAL_DEFS];
export const BOSS_IDS=Object.fromEntries(BOSS_DEFS.map(d=>[d.id,d]));
/** The descriptor for a boss id ('rat', 'heart', 'elderShade' ...). */
export const bossDef=id=>BOSS_IDS[id];
// what a player can pick up in an arena, by item kind ('cheese', 'ball')
export const BOSS_ITEMS=new Map(BOSS_DEFS.filter(d=>d.item).map(d=>[d.item.kind,d.item]));
// the labels a prop shows when you stand by it, by prop kind
export const PROP_LABELS=Object.assign({},...BOSS_DEFS.map(d=>d.labels||{}));
