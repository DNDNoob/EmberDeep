// The avatar rigs: the animated meshes built around the Delver body (player.js) for rooms that show a player as a model, not into the maze's
// character buffer. localAvatar is the player (or a door-room peer) walking a custom room; hubVisitor is a visitor in the lobby; mirrorPortrait is
// the bust in the mirror and jacket preview. Moved here unchanged from game.js; each takes ctx (AVATAR_CTX: exhibitModel, EYE, localPose, meId,
// localColor, look, wear) so this file never imports game.js. hubVisitor's pose is (time,stride,pace), localAvatar's (time,body,yaw,pitch,eye).
import player from './player.js';
import {playerCloakTrim,playerHead,appearanceColor} from './head.js';
import {appearanceField} from '../player-appearance.js';
import {wearing} from '../prizes/index.js';

/** The player's own sleeve and skin, [r,g,b] each, for hands drawn from inside. */
export const avatarColors=ctx=>({cloak:wearing(ctx.wear(),'coat')?[0.84,0.06,0.09]:appearanceColor(ctx.look(),appearanceField.cloak)||ctx.localColor(),skin:appearanceColor(ctx.look(),appearanceField.skin)});
export function localAvatar(remote,ctx){
  const pose=ctx.localPose();
  let frames=null;const avatar=ctx.exhibitModel(time=>{frames=player.draw(pose,time,undefined,undefined,ctx)},true);
  avatar.name='Local player';
  avatar.userData.cam=true;
  avatar.frustumCulled=false;
  // Keep the same vertex colors readable in rooms lit by custom shaders.
  avatar.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * 0.08;\n#include <opaque_fragment>');
  };
  const animate=avatar.userData.pose;
  avatar.userData.pose=(time,body,yaw,pitch,eye)=>{
    pose.id=remote?.id||ctx.meId();
    pose.col=remote?.peer?.col||(remote?[0.7,0.7,0.8]:ctx.localColor());
    pose.look=remote?.peer?.look||ctx.look();
    pose.wear=remote?remote.peer?.wear|0:ctx.wear();
    pose.crouchBlend=body.crouchBlend;
    pose.rpitch=pitch;
    pose.spd=Math.hypot(body.vx,body.vz)*ctx.EYE/eye;
    pose.walk=body.bob;pose.act=avatar.userData.act||null;pose.suit=avatar.userData.suit||null;pose.inside=!!avatar.userData.inside;   // a pose the room holds them in, in the shape of src/emotes.js
    avatar.position.set(body.x,body.y,body.z);
    avatar.rotation.y=Math.PI/2-yaw;
    avatar.scale.setScalar(eye/ctx.EYE);
    animate(time,0);avatar.userData.frames=frames;   // {head,chest}: where a hat or a cape goes
  };
  return avatar;
}

export function hubVisitor(peer,ctx){
  const pose={id:peer.id,col:peer.col,look:peer.look,rx:0,ry:0,rz:0,ryaw:0,rpitch:0,spd:0,walk:0};
  const avatar=ctx.exhibitModel((time,stride)=>{pose.spd=stride*2.7;pose.wear=peer.wear|0;player.draw(pose,time,undefined,undefined,ctx)},true);
  const animate=avatar.userData.pose;
  avatar.userData.pose=(time,stride,pace)=>{pose.walk=pace;animate(time,stride)};
  avatar.scale.setScalar(1.62/ctx.EYE);
  return avatar;
}
export function mirrorPortrait(look,baseColor,wearingJacket,ctx){
  const {seg,ball,subF,rYaw}=ctx;
  const color=appearanceColor(look,appearanceField.cloak)||baseColor;
  const cloak=[color[0]*0.72,color[1]*0.72,color[2]*0.72,2],shadow=[color[0]*0.42,color[1]*0.42,color[2]*0.42,2];
  const skin=appearanceColor(look,appearanceField.skin);
  return ctx.exhibitModel(()=>{
    const head={p:[0,0,0],R:rYaw(-Math.PI/2).map(value=>value*2.35)};
    if(!wearingJacket){
      ball(head,[-0.013,-0.108,0],[0.063,0.079,0.146],cloak);
      ball(head,[0.023,-0.075,0.0],[0.049,0.045,0.104],shadow,true);
      playerCloakTrim(ctx,subF(head,[0,-.29,0]),(x,y,z)=>[x,y,z*1.28],look);
    }else ball(head,[-0.01,-0.03,0],[0.045,0.056,0.074],cloak);
    seg(head,[0.008,-0.082,0],[0.008,0.038,0],0.035,0.033,skin);
    playerHead(ctx,head,look,skin,cloak,shadow,1);
  });
}
