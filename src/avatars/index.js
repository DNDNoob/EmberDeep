// The avatar registry: the bodies that stand for a player in the world (the Delver every player wears, and the T-pose figure of the glitch), one
// descriptor each, plus the rigs that put the Delver in a room (rigs.js). game.js asks avatarDef(id).draw(...) instead of defining buildPlayer-style
// functions; see "Player forms and avatars" in docs/mobs.md.
//
// A descriptor ({...} default export, one file per avatar) declares:
//   id            'player' or 'tpose'
//   draw(...,ctx) emits the body into the character buffer. player: draw(p,t,rev,et,ctx) returns {torch}; tpose: draw(f,t,ctx)
// ctx is AVATAR_CTX in game.js: the draw primitives (seg, ball, slab, limb, subF, fpt, rYaw, rX, rZ, m3, face), AV and ID3 (the avatar scale and the
// identity matrix), time() (the run clock emotes dance to), heldWeapon (draws the weapon in the hand), forms (the FORM_CTX of src/forms/), and for the
// rigs exhibitModel, EYE, localPose(), meId(), localColor(), look(). Files here import from src/lib/, src/emotes.js, src/player-appearance.js and
// src/forms/ only, never from game.js. Emotes are reached through the same draw: emotePose(id,time) from src/emotes.js poses the body in player.js.
import player from './player.js';
import tpose from './tpose.js';

export const AVATAR_DEFS=[player,tpose];
export const AVATAR_IDS=Object.fromEntries(AVATAR_DEFS.map(d=>[d.id,d]));
/** The descriptor for an avatar id ('player', 'tpose'). */
export const avatarDef=id=>AVATAR_IDS[id];
export {localAvatar,hubVisitor,mirrorPortrait} from './rigs.js';
export {appearanceColor} from './head.js';
