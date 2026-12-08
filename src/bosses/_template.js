// Starter for a new boss (docs/mobs.md, "Bosses and dance battles"). Copy this to src/bosses/<id>.js, fill it in, and register it in
// src/bosses/index.js. It is NOT registered itself. The new boss comes round every fifth floor after the ten, or is a research trial:
// ask before changing the order of the ten (saves, trophies and tests depend on it). Everything the fight needs from the game arrives
// through ctx (BOSS_CTX in game.js); import only from src/lib/ and src/bosses/, never from game.js. Hooks take ctx LAST; the field
// list is in src/bosses/index.js. `node tools/boss_check.mjs` checks the lot.
import {bSet,bDist,bAim} from './kit.js';

// the host's turn: s is the boss creature, T0 everyone it can hunt, T the nearest. States are numbers you pick; a state lasts s.t seconds.
const tick=(s,dt,T0,T,ctx)=>{
  const {bToward,bSpd}=ctx;
  if(s.state===1){bToward(s,T,1.5*bSpd(s),dt,1.5);if(s.t<=0)bSet(s,2,0.8)}
  else if(s.state===2){if(s.t<=0)bSet(s,1,1)}
  else bSet(s,1,1);
};
// its body into the character buffer: seg/ball/slab/spr from ctx, fr(s,y) for a frame under the creature
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{
  const {ball,fr,spr}=ctx;
  const B=fr(s,0.3);ball(B,[0,0.3,0],[0.4,0.3,0.4],[0.8,0.2,0.2,2]);
  spr(s.x,0.1,s.z,1.1,0.25,7,1,0.4,0.2,0.3,1);
};

export default {
  id:'template',name:'The Template',title:'Copy me',arena:'The Blank Room',bi:0,hp:300,rad:0.45,gems:50,col:'#cc4444',armor:0.05,
  hint:'Say how it is beaten, in one line',intro:'What the room feels like.',taunt:'ITS CATCHPHRASE',
  tick,draw,
};
