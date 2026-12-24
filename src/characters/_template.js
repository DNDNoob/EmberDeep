// Starter for a new NPC: copy this file to src/characters/<id>.js (the file name is the id), fill in draw(), import it in src/characters/index.js and add it to
// CHARACTER_DEFS. Not registered. Run `node tools/mob_check.mjs` (it smoke-draws every registered NPC) and tools/char_probe.mjs after changing a pose.
// Walk cycles, bobs and mouths come from src/lib/anim.js (sway, hop, stride, pulse); the shared idle (breathing, blinking, turning to look at you, the
// nod and jaw while you talk) is already done for you in s. Spawning the NPC (F.npcs) and what it says stay in game.js.
import {sway,pulse} from '../lib/anim.js';

export default {
  id:'template',
  // persona:{       // who it is when the player talks with it, typed or out loud (shape: the header of src/conversation.js; docs/mobs.md)
  //   name:'Mo the Ferrier',short:'Mo',role:'the ferry hand',place:'the dock',talk:3,aliases:['ferrier'],
  //   story:'2-4 concrete sentences with a named person or thing.',manner:'Plain words, no metaphors.',opinions:'...',
  //   knows:'True things about others and about playing, only what the game already tells players.',secret:'Something harmless.',
  //   everyday:{food:'I like onion soup.',fear:'...'},        // first person spoken lines, at least 12 categories of EVERYDAY
  //   about:[['gorrum|smith','He lent me a nail once.']],     // 6-10 rows: words the player says -> a line
  // },
  // headY:0.84,      // eye height in meters, what it looks up or down at you from
  draw(n,B,s,out,ctx){
    const {t,ph,breath,blink,jaw,nod}=s;
    const {seg,ball,subF,rYaw,rZ,m3,face}=ctx;
    const skin=[0.85,0.65,0.5,1],robe=[0.3,0.3,0.5,2];   // colors are [r,g,b,material]: 1 skin, 2 cloth, 3 leather, 4 metal, 5 hair, 6 wood, 7 glow, 8 eye
    seg(B,[0,0,0],[0,0.45,0],0.14,0.09,robe);
    const U=subF(B,[0,0.45,0],rZ(0));
    ball(U,[0,0.17+breath,0],[0.07,0.12,0.09],robe);
    const H=subF(U,[0,0.3+breath,0],m3(rYaw(n.hy),rZ(n.hp+nod+sway(t,0.03,0.5,ph))));
    face(H,{skin,blink,iris:[0.3,0.4,0.5],brow:[0.4,0.3,0.2,5],talk:jaw});
    out.top=0.9;   // how high the "has something for you" marker floats
  }
};
