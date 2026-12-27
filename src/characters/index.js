// The character registry: the NPCs of the maze and the safe room (the Keeper, Ilse, Brakk, Pat, the salesman, the Crunch Gremlin, the Tickle Monster,
// the Brewer, the Smith) and the haunted house's Groundskeeper, one descriptor each, plus the idle every drawn NPC shares. game.js calls
// drawNpc(n,t,ex,ey,ez,dtR,CHAR_CTX) instead of defining a buildNpc-style function; see "NPCs and the Keeper" in docs/mobs.md.
//
// A descriptor ({...} default export, one file per character, named for its id) declares:
//   id          the NPC's kind: n.type ('keeper','pat','sales','crunch','tickle','brewer','smith','delver') or, for a Lurk, its guise ('map')
//   draw(n,B,s,out,ctx)   a drawn NPC: emits the body for one frame into the character buffer with the primitives in ctx. B is the body frame
//               {p,R}; s is the shared idle state (below); out gets top (height for the floating marker), lantern, lamp, cauldron or anvil
//   model()     a model NPC (the Groundskeeper): builds the THREE.Group, a catalog asset; with idle(g,state,time) to place it each frame
//   seated      sits on the floor with its back to a wall when there is one, and looks over a wider range (Brakk)
//   headY       height of the eyes in meters; what the NPC looks up or down at you from (default 0.84)
//   faceSafe    before anyone talks to it, faces the room's safe rather than the player (the Keeper)
//   warm        meters: within this range ctx.keeperWarm() starts baking the sculpt
//   persona     who it is when the player talks with it, typed or out loud: {name,short,role,place,story,manner,opinions,knows,secret,talk,aliases,
//               everyday,about} (the shape is in src/conversation.js's header). Without one it only has its menu and lines. Read with personaOf(type)
// The shared idle (drawNpc) runs for every drawn NPC before its draw: it turns the body to face you within 5 m, eases the head to look at you
// within 6 m (or sways it gently when you are away), breathes (breathe), blinks (blink), and nods and opens the jaw while you talk to it. The
// state it hands each draw is s={t,ph,dist,br,breath,blink,nod,jaw,talking}.
// ctx is CHAR_CTX in game.js: the draw primitives (seg, ball, slab, limb, subF, fpt, rYaw, rX, rZ, m3, face), ID3, live getters for F, Q, studio,
// talk and classic, WOF, PAT_PARTY and POT, and keeperReady, keeperWarm and drawRecipe (the GPU parts of a baked recipe). Files here import from src/lib/
// and src/assets/ only, never from game.js.
import {angDiff,turnStep,blink,breathe,sway,pulse} from '../lib/anim.js';
import {clamp,lerp} from '../lib/math.js';
import keeper from './keeper.js';
import map from './map.js';
import delver from './delver.js';
import pat from './pat.js';
import sales from './sales.js';
import crunch from './crunch.js';
import tickle from './tickle.js';
import brewer from './brewer.js';
import smith from './smith.js';
import groundskeeper from './groundskeeper.js';

export const CHARACTER_DEFS=[keeper,map,delver,pat,sales,crunch,tickle,brewer,smith,groundskeeper];
export const CHARACTER_IDS=Object.fromEntries(CHARACTER_DEFS.map(d=>[d.id,d]));
/** The descriptor for a character id ('keeper', 'map', 'delver', 'pat', 'sales', 'crunch', 'tickle', 'brewer', 'smith', 'groundskeeper'). */
export const characterDef=id=>CHARACTER_IDS[id];
export {gripDebug} from './keeper.js';
/** Who this NPC type is in conversation (the shape is in src/conversation.js's header), or null for one that only has its lines. */
export const personaOf=type=>Object.hasOwn(CHARACTER_IDS,type)&&CHARACTER_IDS[type].persona||null;

/**
 * Update the idle of the NPC `n` toward the eye at (ex,ey,ez) and draw it at clock t, dtR seconds after the last frame. Returns the `out` the draw filled in
 * ({top,lantern,lamp,cauldron,anvil}).
 */
export function drawNpc(n,t,ex,ey,ez,dtR,ctx){
  const dxp=ex-n.x,dzp=ez-n.z,dist=Math.hypot(dxp,dzp),toP=Math.atan2(dzp,dxp);
  const kind=n.type==='lurk'?(n.guise==='delver'?'delver':'map'):n.type;
  // a Lurk in its delver guise sits like Brakk but draws nothing of its own (only n.type==='delver' has the body)
  const def=CHARACTER_IDS[kind==='delver'?n.type:kind];
  const seated=kind==='delver';
  if(n.yaw===undefined){
    n.hy=0;n.hp=0;
    if(seated){ // sit with the back to a wall when there is one
      n.yaw=n.wy!==undefined?n.wy:toP;
    }else{const F=ctx.F;n.yaw=def&&def.faceSafe&&F.safe?Math.atan2(F.safe.z-n.z,F.safe.x-n.x):toP}
  }
  if(!Number.isFinite(n.hy))n.hy=0;
  if(!Number.isFinite(n.hp))n.hp=0;
  if(def&&def.warm&&dist<def.warm)ctx.keeperWarm();
  const tk=ctx.talk,talking=!!(tk&&tk.npc===n||ctx.speaks?.(n));   // in the talk panel, or answering out loud
  let diff=angDiff(n.yaw,toP);
  if(!seated&&!n.lock&&dist<5&&(Math.abs(diff)>0.45||talking)){const st=turnStep(diff,2.6*dtR);n.yaw+=st;diff-=st}
  const lim=seated?1.25:1.0,wantY=n.lockHead?0:dist<6?clamp(diff,-lim,lim):sway(t,0.35,0.4,n.ph);
  const headY0=seated?0.62:def&&def.headY||0.84,wantP=dist<6?clamp(Math.atan2(ey-headY0,Math.max(dist,0.3)),-0.45,0.4):0;
  const k=Math.min(1,dtR*6);n.hy=lerp(n.hy,wantY,k);n.hp=lerp(n.hp,wantP,k);
  if(n.pose){n.hy=n.pose[0];n.hp=n.pose[1]}
  const ph=n.ph,br=breathe(t,ph),breath=br*0.004;
  const st=ctx.studio,lid=st&&st.blink!=null?st.blink:st&&st.open?1:blink(t,0.23,ph,0.035,0.12);
  const nod=talking?Math.sin(t*5.5)*0.05:0,jaw=talking?pulse(t,0.006,9):0;
  const B={p:[n.x+(n.ox||0),(n.fall||0)*0.07+(n.oy||0),n.z+(n.oz||0)],R:n.fall?ctx.m3(ctx.rYaw(n.yaw),ctx.rZ(n.fall*1.48)):ctx.rYaw(n.yaw)};   // fall: a plague victim, lying on its back
  const out={top:1,lantern:null};
  if(def&&def.draw)def.draw(n,B,{t,ph,dist,br,breath,blink:lid,nod,jaw,talking},out,ctx);
  return out;
}
