// Starter for a new maze creature. Copy to src/mobs/<id>.js, rename, then register it in src/mobs/index.js (docs/mobs.md has the steps).
// This file is NOT registered: tools/mob_check.mjs only checks that it still loads and uses known fields.
//
// Everything a creature needs from the game arrives in ctx; this file imports only from src/lib/ (anim.js for walk cycles, swings, bobs,
// wind-up/strike timing and head turns). Colors are [r,g,b,material], like every other creature. Draw the body in the same order
// every frame: the character buffer is rebuilt from primitives each frame.
import {walkPhase,sway,bob} from '../lib/anim.js';

function draw(s,t,ex,ez,ctx){
  const {seg,ball,rYaw}=ctx;
  const walk=walkPhase(s,s.state===1?0.06:0.03,s.stun>0);            // s.wk: the walk cycle, frozen while stunned
  const B={p:[s.x,bob(walk,0.01,3),s.z],R:rYaw(s.face||0),lo:[s.ph,0,0]};
  const hide=[0.3,0.3,0.34,2];
  seg(B,[0,0.1,0],[0,0.5,0],0.15,0.1,hide);
  ball(B,[0.05,0.55+sway(t,0.01,2,s.ph),0],[0.1,0.1,0.1],hide);
}

// tick(s,dt,ctx) is optional: leave it out and the creature uses the ordinary maze-mob brain in game.js.
export default {
  type:99,            // the shade type number: add a row to src/mob-research.js with the same number
  id:'example',       // the mob-research id
  hp:6,               // base hit points (scaled by depth in wMaxHp)
  hit:[1,6,4],        // its hit on a player: [count, sides, bonus] damage dice (src/health.js); leave out for an ordinary hit
  gems:2,             // gems dropped
  draw,
};
