import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {appearanceChoice,appearanceField} from './player-appearance.js';

export const jacketColors=['Slate','Rust','Moss','Ocean','Plum','Charcoal','Gold'];
const colors=[0x537077,0xbb6247,0x58734c,0x40799a,0x865d87,0x51575f,0xc3974d];
export const jacketColorHex=index=>colors[index]??colors[0];
const cube=new THREE.BoxGeometry();
const shape=new THREE.Shape();
const outline=[[-.31,-.36],[-.36,.19],[-.24,.36],[-.11,.4],[0,.28],[.11,.4],[.24,.36],[.36,.19],[.31,-.36]];
outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
shape.closePath();
const torso=new THREE.ExtrudeGeometry(shape,{depth:0.075,bevelSize:0.055,bevelThickness:0.035,bevelSegments:2,steps:1});

export function createJacket(parent,x,y,z,rotation,scale){
  const group=new THREE.Group();
  group.name='Jacket';group.position.set(x,y,z);group.rotation.y=rotation;group.scale.setScalar(scale);
  parent.add(group);
  const fabric=new THREE.MeshStandardMaterial({color:colors[0],roughness:0.9});
  const edge=new THREE.MeshStandardMaterial({color:0x252f37,roughness:0.65});
  const hardware=new THREE.MeshStandardMaterial({color:0x76868a,roughness:0.65,metalness:0.23});
  const trim=hardware.clone();
  group.add(new THREE.Mesh(torso,fabric));
  function box(mat,x,y,z,w,h,d){
    const mesh=new THREE.Mesh(cube,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh);return mesh;
  }
  for(const side of [-1,1]){
    box(fabric,side*0.42,-0.035,0.04,0.17,0.61,0.14).rotation.z=-side*0.27;
    box(edge,side*0.494,-0.328,0.053,0.154,0.085,0.15).rotation.z=-side*0.27;
    box(fabric,side*0.17,-0.16,0.11,0.146,0.15,0.033);
    box(edge,side*0.17,-0.086,0.126,0.15,0.027,0.022);
    box(trim,side*0.098,0.269,0.087,0.12,0.029,0.033).rotation.z=side*0.62;
  }
  box(edge,0,-0.055,0.124,0.026,0.604,0.021);
  box(hardware,0,0.14,0.145,0.03,0.071,0.02);
  const bulge=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),fabric);
  bulge.name='Jacket pocket bulge';bulge.position.set(0.17,-0.171,0.128);
  bulge.rotation.z=-0.26;
  bulge.scale.set(0.108,0.077,0.064);bulge.visible=false;group.add(bulge);
  const card=new THREE.Group();card.name='Pocket access card';card.position.set(.179,-.063,.143);
  card.rotation.z=-.17;card.visible=false;group.add(card);
  const cardFace=box(new THREE.MeshStandardMaterial({color:0xe6b76b,roughness:.66}),0,0,0,.109,.058,.013);
  card.add(cardFace);
  card.add(box(edge,-.017,.008,.008,.063,.009,.004));
  card.add(box(hardware,.032,.013,.008,.014,.016,.004));
  const nametag=worldSign(group,'DELVER',-0.17,0.117,0.134,0.225,0.071,{
    background:'#162329',border:'#69818a',color:'#dbe8df',font:'700 100px monospace'
  });
  let lastName;
  return {group,bulge,card,cardFace,update(name,color,look){
    fabric.color.setHex(colors[color]);
    const selected=appearanceField.trim.colors[appearanceChoice(look,appearanceField.trim)];
    if(selected)trim.color.setRGB(...selected.slice(0,3));else trim.color.copy(hardware.color);
    if(name!==lastName){lastName=name;nametag.setLabel(name.toUpperCase())}
  }};
}
