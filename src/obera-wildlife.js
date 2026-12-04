// Obera II's jungle wildlife: placement and loop paths only. The look and the limb animation are catalog models (prismwingModel and grazerModel in
// src/assets/creatures.js, ASSETS 'prismwing', 'sailback' and 'lanternback'); this file decides where each animal is, which way it faces and what
// it passes to pose(t,{...}) each frame. Not a Mob Archive exhibit.
import {prismwingModel,grazerModel,jungleKit} from './assets/creatures.js';

export function createJungleWildlife(parent,height){
  const kit=jungleKit();

  function bird(index){
    const root=prismwingModel({variant:index,scale:index===0?1.19:.72+index*.07,kit});parent.add(root);
    return time=>{
      const a=time*(.43+index*.022)+index*1.93+4.3;
      const x=2+Math.cos(a)*(11+index*1.9),z=44+Math.sin(a)*(15+index*2);
      root.position.set(x,6.7+index*2.6+1.5*Math.sin(a*2+index),z);
      root.rotation.set(.09*Math.sin(a*2+index),Math.atan2(-Math.sin(a)*(11+index*1.9),Math.cos(a)*(15+index*2)),.16);
      root.userData.pose(time,{flap:.34+.19*Math.cos(a),rate:7.3+index*.3,phase:index});
    };
  }

  function grazer(index){
    const root=grazerModel({kind:index===2?'lanternback':'sailback',scale:[1.12,.86,.72][index],kit});parent.add(root);
    return time=>{
      const phase=time*.33+index*2.13+.7;
      const x=3+Math.cos(phase)*(7+index*1.2),z=51+Math.sin(phase)*(9+index*3)+index*5;
      root.position.set(x,height(x,z)+.025*Math.cos(time*8+index),z);
      root.rotation.y=Math.atan2(-Math.sin(phase)*(7+index*1.2),Math.cos(phase)*(9+index*3));
      root.userData.pose(time,{phase:index});
    };
  }

  const animals=[...Array.from({length:4},(_,i)=>bird(i)),...Array.from({length:3},(_,i)=>grazer(i))];
  const animate=time=>{for(const animal of animals)animal(time)};
  animate(0);
  return animate;
}
