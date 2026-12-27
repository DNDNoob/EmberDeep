// The weapons Keep Siege players carry: the room's own sword or cleaver, or the Blacksmith weapon each player brought, held beside them
// and swung its own way. Purely what you see; the blows themselves are the rules' (src/keep-siege-rules.js, heroStats).
import * as THREE from 'three';
import {createSwing} from './lib/melee.js';
import {siegeSwordModel,siegeCleaverModel} from './assets/siege.js';
import {weaponModel,WEAPON_MODELS} from './assets/weapons.js';

const BLADE={def:siegeSwordModel,atk:siegeCleaverModel};
// each weapon's whoosh and landing sound are the ones it already has in the maze
export const WEAPON_SOUND={'':['swingSteel','hitSteel'],sword:['swingSteel','hitSteel'],spear:['swingSteel','hitSteel'],hammer:['swingHammer','hitHammer'],
  censer:['swingSteel','hitSteel'],crossbow:['crossbow','hitSteel'],mallet:['carnSwing','carnSqueak']};

export function makeArms(group){
  const held=new Map();   // id -> {key,m,swing,n,w}
  const make=(side,w)=>{const m=(w&&weaponModel(w))||BLADE[side]();m.scale.setScalar(w?0.8:0.72);m.rotation.order='YXZ';return m};
  // one of each, hidden, so their shapes are ready with the room
  for(const w of ['',...WEAPON_MODELS])for(const side of ['def','atk'])if(!w||side==='def'){const m=make(side,w);m.position.set(0,-20,0);m.visible=false;group.add(m)}
  function get(id,side,w,cooldown,count){
    let v=held.get(id);
    if(v&&v.key!==side+':'+w){group.remove(v.m);v=null}
    if(!v){const m=make(side,w);group.add(m);v={key:side+':'+w,w,m,swing:createSwing({cooldown}),cooldown,n:count};held.set(id,v)}
    else if(Math.abs(v.cooldown-cooldown)>0.02){v.swing=createSwing({cooldown});v.cooldown=cooldown}
    return v;
  }
  // beside a player standing at (x,y,z) facing yaw
  function place(v,x,y,z,yaw,t){
    const fx=Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=Math.sin(yaw);
    const p=v.swing.phase(t),busy=p<1,arc=busy?Math.sin(p*Math.PI):0;
    let fwd=0.55,side=0.4,up=0.84;
    if(v.w==='spear'){
      // leveled at the hip, thrust straight out and drawn back
      fwd=0.35+arc*0.75;side=0.34-arc*0.14;up=1.0;
      v.m.rotation.set(-1.42,-yaw,-0.05);
    }else if(v.w==='hammer'){
      // hauled back over the shoulder, then brought down hard
      const a=!busy?0.25:p<0.4?0.25-1.25*(p/0.4):p<0.62?-1+2.9*((p-0.4)/0.22):1.9-1.65*((p-0.62)/0.38);
      v.m.rotation.set(-a,-yaw,-0.2);up=0.86+(a<0?0.2:0);
    }else if(v.w==='censer'){
      // swept across in a wide arc on its chain
      const sweep=busy?Math.cos(Math.min(1,p*1.6)*Math.PI):0;
      side=0.4-(busy?0.4-sweep*0.4:0);fwd=0.55+arc*0.2;
      v.m.rotation.set(-(0.5+arc*0.8),-yaw,busy?-sweep*1.25:-0.18+Math.sin(t*2.2)*0.07);
    }else if(v.w==='crossbow'){
      const kick=busy&&p<0.35?1-p/0.35:0;
      fwd=0.5-kick*0.16;side=0.24;up=1.12+kick*0.04;
      v.m.rotation.set(Math.PI/2-kick*0.2,Math.PI-yaw,0);
    }else v.m.rotation.set(-(0.3+v.swing.pose(t)),-yaw,-0.18);
    v.m.position.set(x+fx*fwd+rx*side,y+up,z+fz*fwd+rz*side);
    v.m.visible=true;
  }
  return {held,get,place,
    hideBut(seen){for(const [id,v] of held)if(!seen.has(id))v.m.visible=false},
  };
}
