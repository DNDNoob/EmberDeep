// The humanoid rig of a sculpted recipe (src/npc_recipes.js): the frames its parts hang on (base B, torso U, head H, jaw J, and the hanging-beard
// frame D). Pure maths on the primitive helpers handed in as ctx (CHAR_CTX), shared by every sculpted NPC; today that is the Keeper.
import {sway} from '../lib/anim.js';

export function humanoidFrames(rec,n,B,t,ph,breath,nod,jaw,ctx){
  const {subF,fpt,rYaw,rX,rZ,m3}=ctx;
  const rig=rec.rig,S=rec.proportions&&rec.proportions.height||1,wa=rig.waist,ne=rig.neck; // S: overall figure scale (proportions.height)
  const U=subF(B,[wa[0]*S,wa[1]*S,wa[2]*S],rZ(rig.lean));
  const H=subF(U,[ne[0]*S,(ne[1]+breath)*S,ne[2]*S],m3(m3(rYaw(n.hy),rZ(n.hp+(rig.headTilt??0.12)+nod)),rX(sway(t,0.03,0.5,ph))));
  const fr={B,U:{p:fpt(U,[0,breath*S,0]),R:U.R},U0:U,H,J:subF(H,[0,-jaw*(rig.jaw/0.006)*S,0])};
  // D: head origin, but turning and nodding only a fraction as much as the head (what a hanging beard follows)
  if(rig.drape){const k=rig.drape.follow;fr.D=subF(U,[(ne[0]+rig.drape.push)*S,(ne[1]+breath)*S,ne[2]*S],m3(rYaw(n.hy*k),rZ((n.hp+(rig.headTilt??0.12)+nod)*k)))}
  return fr;
}
