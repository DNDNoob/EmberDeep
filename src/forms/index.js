// The player-form registry: the bodies you can wear (a pug, a rat, a plague rat, a hedgehog, a crawling baby) from the wheel, potions and
// transformations. game.js asks formDef(n) for the look instead of chaining buildX functions. A form is a player (or a transformed monster),
// not a maze creature, so it lives here and not in src/mobs/. See "Player forms and avatars" in docs/mobs.md.
//
// A descriptor ({...} default export, one file per form body) declares:
//   form   the number wofForm() in src/game.js returns (1 pug, 2 rat, 3 plague rat, 4 hedgehog, 5 baby)       id   a lowercase word
//   draw(p,t,self,ctx)  emits the body into the character buffer; returns {torch:[x,y,z]}, where the torch is held.
//                       p is the pose {rx,rz,ry,ryaw,rpitch,walk,spd,curl,fat,pox,col,id}, t the clock, self true for the first-person body
// ctx is FORM_CTX in game.js: the draw primitives (seg, ball, slab, limb, subF, fpt, rYaw, rZ, m3), viewY(ry) (the camera height for the first-person
// body) and crying(p) (the baby's tears). Files here import from src/lib/ only, never from game.js. Hop, stride and gait math is in src/lib/anim.js.
import baby from './baby.js';
import {pug,rat,plague} from './critter.js';
import hedgehog from './hedgehog.js';

export const FORM_DEFS=[pug,rat,plague,hedgehog,baby];
export const FORM_NUMS=Object.fromEntries(FORM_DEFS.map(d=>[d.form,d]));
/** The descriptor for a form number (1..5), or undefined for your own body (0). */
export const formDef=n=>FORM_NUMS[n];
/** Draw form number n (1..5) for pose p; returns {torch}. A number nobody registered (a bad value from the network) draws as the rat, as it always did. */
export const drawForm=(p,t,n,self,ctx)=>(FORM_NUMS[n]||rat).draw(p,t,self,ctx);
/** The form a pose p is wearing as seen by others: baby, hedgehog or its form number (0: a Delver). */
export const formOf=p=>p.baby?5:p.hedge?4:p.form||0;
