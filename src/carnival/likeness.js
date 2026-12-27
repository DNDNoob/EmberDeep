// You, as everyone else at the carnival sees you: the same avatar as in the rest of the game, wherever a stand or a ride shows you from outside (the hall of
// mirrors, the far end of a cannon shot, a bumper car, a go-kart), with whatever you bought at the paddock on.
//   self(root)     the player in a stand's own space: at(t,x,y,z,yaw,{act,tip}) shows them there, hide()
//   avatar(id)     a spare one at the origin, for a mirror: 'you', 'him' (you again, for the one who is not you) or a friend's id. stand(t,walk,speed,pitch)
import * as THREE from 'three';
import {dress} from '../kart/driver.js';

/** on(id): what somebody has on (id '' for yourself), slot by slot. */
export function createLikeness({o,on}){
  const spare=new Map(),make=id=>{const peer=id&&o.roomPeers?.()?.get(id)?.peer;const a=o.createAvatar?.(peer?{id,peer}:undefined);if(a)a.userData.noAO=true;return a||null};
  return {
    make,
    self(root){
      let g=null,a=null;const body={x:0,y:0,z:0,vx:0,vz:0,bob:0,crouchBlend:0};
      return {
        at(t,x,y,z,yaw,{act=null,tip=0}={}){
          if(!g){a=make('');if(!a)return;a.visible=true;g=new THREE.Group();g.rotation.order='YXZ';g.add(a);root.add(g)}
          g.visible=true;g.position.set(x,y,z);g.rotation.set(tip,-yaw,0);a.userData.act=act;a.userData.pose(t,body,0,0,1.6);dress(a,on(''),{t});
        },
        hide(){if(g)g.visible=false}};
    },
    avatar(id){
      if(spare.has(id))return spare.get(id);const own=id==='you'||id==='him',m=make(own?'':id);if(!m)return null;
      const body={x:0,y:0,z:0,vx:0,vz:0,bob:0,crouchBlend:0},q={m,stand(t,walk,speed,pitch=0){body.bob=walk;body.vz=speed;m.userData.pose(t,body,0,pitch,1.6);dress(m,on(own?'':id),{t})}};spare.set(id,q);return q;
    },
    clear(){spare.clear()},
  };
}
