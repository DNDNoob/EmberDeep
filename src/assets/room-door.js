// The lobby's Room Builder door: a stone surround with a plank door, handle and hinges, a status lamp over it and a framed screen mount beside it.
// Built in a wall's space: the wall is the z=0 plane, the front faces +z, x runs along the wall, y is up. The screen itself is a worldSign that the
// lobby (src/menu-room.js) hangs at userData.anchors.screen, and the lobby's pooled lamp sits at userData.anchors.lamp.
// Kept out of props.js on purpose: that file's text is the baked nature cache key (see its header), so editing it would rebuild every player's bakes.
// userData.setState('idle'|'building'|'ready') sets the lamp and the door's light strip; pose(t,{state}) pulses the lamp while ready.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';

export const ROOM_DOOR={width:3.7,height:3.2,doorX:-0.95,screenX:0.95,screenY:1.62,screenW:1.5,screenH:1.0};
const LAMP={idle:[0x3a4a44,0.15],building:[0xffb347,1.1],ready:[0x6dffa8,2.4]};

export function roomBuilderDoorModel({plain=false}={}){   // plain: just the door and its surround, centered on x=0 (a room's exit)
  const g=new THREE.Group();g.name='Room Builder door';
  const box=new THREE.BoxGeometry(1,1,1);
  const add=(mat,x,y,z,w,h,d)=>{const m=new THREE.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m};
  const stone=mats.stone({color:0x5a5866,roughness:0.85}),trim=mats.stone({color:0x7c788a,roughness:0.8});
  const timber=mats.wood({color:0x6a4426,roughness:0.75}),dark=mats.wood({color:0x3a2616,roughness:0.8});
  const iron=mats.metal({color:0x2c2b31,roughness:0.5}),brass=mats.metal({color:0xb48a46,roughness:0.4});
  const {width:W,height:H,screenX:sx,screenY:sy,screenW:sw,screenH:sh}=ROOM_DOOR,dx=plain?0:ROOM_DOOR.doorX;
  if(!plain){add(stone,0,H/2,-0.22,W,H,0.68);                                           // backing slab that hides the rock behind
  add(trim,0,H+0.04,0.11,W+0.14,0.1,0.24);add(trim,0,0.04,0.11,W+0.14,0.08,0.24)}   // cap and plinth
  // the door: surround, leaf, panels, handle, hinges, threshold
  const dw=1.12,dh=2.25;
  add(trim,dx-dw/2-0.1,dh/2,0.15,0.2,dh+0.1,0.3);add(trim,dx+dw/2+0.1,dh/2,0.15,0.2,dh+0.1,0.3);add(trim,dx,dh+0.1,0.15,dw+0.5,0.22,0.32);
  add(dark,dx,dh/2,0.1,dw,dh,0.06);
  const leaf=add(timber,dx,dh/2,0.16,dw-0.06,dh-0.04,0.08);
  for(const [py,ph] of [[0.62,0.8],[1.62,0.8]])for(const px of [-0.25,0.25])add(dark,dx+px,py,0.215,0.4,ph,0.025);
  for(const y of [0.35,1.1,1.85])add(iron,dx-dw/2+0.15,y,0.22,0.26,0.05,0.03);          // hinge straps
  add(brass,dx+dw/2-0.16,1.05,0.25,0.05,0.05,0.09);add(brass,dx+dw/2-0.16,1.05,0.3,0.05,0.28,0.05).rotation.x=0;  // handle plate and grip
  add(brass,dx+dw/2-0.16,1.2,0.3,0.05,0.05,0.05);
  add(trim,dx,0.03,0.25,dw+0.4,0.06,0.5);                                              // threshold step
  // a light strip around the door that wakes when a room is ready
  const stripMat=mats.glow({color:0x6dffa8,unique:true,transparent:true,opacity:0.0,fog:false});
  add(stripMat,dx-dw/2-0.02,dh/2,0.31,0.025,dh,0.01);add(stripMat,dx+dw/2+0.02,dh/2,0.31,0.025,dh,0.01);add(stripMat,dx,dh+0.0,0.31,dw+0.1,0.025,0.01);
  if(plain){g.userData.anchors={door:{x:0,z:0.6}};return g}
  // the status lamp above the door: a cage, a bulb and a glass cover
  const bulbMat=mats.lamp({color:0x2a3a34,emissive:0x3a4a44,emissiveIntensity:0.15,roughness:0.3,unique:true});
  const lampY=dh+0.62;
  add(iron,dx,lampY-0.14,0.18,0.34,0.06,0.2);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.11,14,10),bulbMat);bulb.position.set(dx,lampY,0.22);g.add(bulb);
  add(iron,dx,lampY+0.15,0.2,0.3,0.05,0.18);
  // the screen's frame
  add(iron,sx,sy,0.1,sw+0.22,sh+0.22,0.1);add(brass,sx,sy,0.15,sw+0.1,sh+0.1,0.03);add(mats.glow({color:0x070b10,fog:false}),sx,sy,0.18,sw+0.04,sh+0.04,0.02);
  add(brass,sx,sy-sh/2-0.22,0.14,0.6,0.07,0.04);     // a nameplate under it
  g.userData.anchors={screen:{x:sx,y:sy,z:0.19,w:sw,h:sh},lamp:{x:dx,y:lampY,z:0.55},door:{x:dx,z:0.6}};
  let state='idle';
  g.userData.setState=s=>{
    state=LAMP[s]?s:'idle';
    const [c,i]=LAMP[state];bulbMat.emissive.setHex(c);bulbMat.color.setHex(c);bulbMat.emissiveIntensity=i;
    stripMat.opacity=state==='ready'?0.9:state==='building'?0.25:0;stripMat.color.setHex(state==='building'?0xffb347:0x6dffa8);
  };
  g.userData.pose=(t=0,s=state)=>{
    if(s==='ready')bulbMat.emissiveIntensity=2.1+0.5*Math.sin(t*3);
    else if(s==='building')bulbMat.emissiveIntensity=0.9+0.4*Math.sin(t*5);
  };
  g.userData.state=()=>state;
  void leaf;
  return adaptPose(g,['state']);
}
