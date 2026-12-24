// The Agravosk system for the lobby's orrery: the sun Gado, the twin worlds Ari and Kalon with Tomah circling the pair, ringed Tega, and the far blue
// star Vando with its planet Jada. Catalog model agravoskOrreryModel(); src/kepler-orrery.js stands it on the orrery table's stage in place of Kepler-47.
//   pose(t)            t in Ari days (src/aritor/agravosk-system.js, the same math as Aritor's sky), so the bodies line up as they do over the city
//   userData.parts     {picks (each with userData.orreryId), foci (id -> body), reaches (id -> camera reach), names (id -> label)}
// Directions are the real ones. Distances and sizes are squeezed to fit the table: at true scale Ari and Kalon would be one dot.
import * as THREE from 'three';
import {dateLine,kalonIgnition,positions} from '../aritor/agravosk-system.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import * as mat from '../lib/materials.js';
import {nameTag,sphere,wire} from './orrery.js';

const H=0.62,TAU=Math.PI*2;                                    // the height the Kepler bodies ride at too
const PAIR=0.5,TWIN=0.112,TOMAH=0.25,TEGA=0.86,VANDO=1.07,JADA=0.062,JADA_DAYS=19;
export const agravoskDate=t=>dateLine(t);

// a small painted globe: land and sea in soft patches, with ice at the poles
function globe(parent,radius,seed,{land,sea,patch,ice,seas=0.5}){
  const w=256,h=128,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d'),random=mulberry32(seed);
  g.fillStyle=land;g.fillRect(0,0,w,h);
  const blot=(color,count,size)=>{
    g.fillStyle=color;
    for(let i=0;i<count;i++){
      const x=random()*w,y=h*(0.16+0.68*random());
      for(let k=0;k<7;k++){
        const px=x+(random()-0.5)*size*2.4,py=y+(random()-0.5)*size,r=size*(0.25+random()*0.45);
        for(const wrap of [-w,0,w]){g.beginPath();g.ellipse(px+wrap,py,r*1.3,r,0,0,TAU);g.fill()}
      }
    }
  };
  blot(sea,Math.round(12*seas),19);blot(patch,5,7);
  if(ice){g.fillStyle=ice;g.fillRect(0,0,w,7);g.fillRect(0,h-7,w,7);for(let i=0;i<26;i++){g.beginPath();g.ellipse(random()*w,random()<0.5?6:h-6,9,5,0,0,TAU);g.fill()}}
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,28,18),mat.stone({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:0.22,roughness:0.6,unique:true}));
  parent.add(mesh);return mesh;
}

export function agravoskOrreryModel(){
  const group=new THREE.Group();group.name='Agravosk system';
  const gado=sphere(group,0.095,0xffd66b,true);gado.position.y=H;
  const halo=new THREE.Mesh(new THREE.SphereGeometry(0.12,24,16),mat.glow({color:0xffb13d,transparent:true,opacity:0.22,depthWrite:false}));
  gado.add(halo);
  const ari=globe(group,0.058,11,{land:'#2fa84f',sea:'#2b7fd0',patch:'#d8c98a',ice:'#eef6f2',seas:0.75});
  const kalon=globe(group,0.058,29,{land:'#d2562a',sea:'#3a5f9c',patch:'#6f9a4a',ice:'#f3e6df',seas:0.45});
  const tomah=globe(group,0.024,7,{land:'#9a45b4',sea:'#6a2a86',patch:'#c987dc',ice:null});
  const tega=sphere(group,0.05,0xd9b98a,false),vando=sphere(group,0.024,0x8fc7ff,true),jada=sphere(group,0.011,0x4f8fe0,false);
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.064,0.105,56),mat.glow({color:0xe9d6ac,side:THREE.DoubleSide,transparent:true,opacity:0.72,depthWrite:false}));
  ring.rotation.x=Math.PI/2-0.42;tega.add(ring);
  const blue=new THREE.Mesh(new THREE.SphereGeometry(0.032,16,12),mat.glow({color:0x4f9dff,transparent:true,opacity:0.28,depthWrite:false}));vando.add(blue);

  // orbit rings: the pair's, Tega's and Vando's around Gado; the twins', Tomah's around the pair, which travel with it
  const circle=r=>u=>new THREE.Vector3(r*Math.cos(u*TAU),H,r*Math.sin(u*TAU));
  wire(group,0xf0cf7a,0.006,circle(PAIR));wire(group,0xd7c4a1,0.006,circle(TEGA));wire(group,0x6fa8e6,0.005,circle(VANDO));
  const tryst=new THREE.Group();group.add(tryst);
  wire(tryst,0x86c98a,0.0032,circle(TWIN));wire(tryst,0xb884cc,0.0032,circle(TOMAH));

  const far=[ari,kalon,tomah,tega,vando,jada];
  const tags=[[gado,nameTag(group,'Gado'),0.15],[ari,nameTag(group,'Ari'),0.1],[kalon,nameTag(group,'Kalon'),0.1],[tomah,nameTag(group,'Tomah'),0.055],
    [tega,nameTag(group,'Tega'),0.1],[vando,nameTag(group,'Vando'),0.07],[jada,nameTag(group,'Jada'),0.035]];
  const foci={gado,ari,kalon,tomah,tega,vando,jada},picks=[];
  for(const [id,radius] of [['gado',0.13],['ari',0.07],['kalon',0.07],['tomah',0.035],['tega',0.09],['vando',0.035],['jada',0.02]]){
    const hit=new THREE.Mesh(new THREE.SphereGeometry(radius,8,6),new THREE.MeshBasicMaterial({visible:false}));
    hit.userData.orreryId=id;foci[id].add(hit);picks.push(hit);
  }
  group.userData.parts={picks,foci,
    reaches:{gado:0.46,ari:0.25,kalon:0.25,tomah:0.13,tega:0.36,vando:0.2,jada:0.1},
    names:{gado:'Gado',ari:'Ari',kalon:'Kalon',tomah:'Tomah',tega:'Tega',vando:'Vando',jada:'Jada'}};
  // seen from above the table the worlds go round the way they do seen from above Ari's north (the plane's y runs toward -z)
  const toward=(from,to,length,out)=>{const x=to[0]-from[0],y=to[1]-from[1],l=Math.hypot(x,y)||1;return out.set(x/l*length,0,-y/l*length)};
  const step=new THREE.Vector3(),pair=new THREE.Vector3();
  group.userData.pose=t=>{
    const P=positions(t);
    toward(P.gado,P.bary,PAIR,pair);tryst.position.copy(pair);
    const near=(mesh,p,r)=>{mesh.position.copy(pair).add(toward(P.bary,p,r,step));mesh.position.y=H};
    near(ari,P.ari,TWIN);near(kalon,P.kalon,TWIN);near(tomah,P.tomah,TOMAH);
    tega.position.copy(toward(P.gado,P.tega,TEGA,step));vando.position.copy(toward(P.gado,P.vando,VANDO,step));
    const a=TAU*t/JADA_DAYS;jada.position.set(vando.position.x+Math.cos(a)*JADA,0,vando.position.z-Math.sin(a)*JADA);
    for(const mesh of far)mesh.position.y=H;
    // a whole turn a day would blur when the table runs fast, so the globes turn once in eight days
    ari.rotation.y=kalon.rotation.y=t*TAU/8;tomah.rotation.y=t*TAU/12;
    kalon.material.emissiveIntensity=0.22+0.75*kalonIgnition(t);
    for(const [mesh,sprite,lift] of tags){sprite.position.copy(mesh.position);sprite.position.y+=lift}
  };
  return adaptPose(group,[]);
}
