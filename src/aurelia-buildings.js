import * as THREE from 'three';
import {metal,wood,cloth,glass,glow} from './lib/materials.js';

const buildings=[
  // Name, use, center X/Z, width, depth, height, and entrance rotation.
  ['Transit Gallery','gallery',-34,60,12.4,13.6,6.6,0],
  ['Weather Station','lab',34,60,12.4,13.6,7.4,0],
  ['Lantern Market','market',-19,158,18,15,7.8,-Math.PI/2],
  ['Skyline Cafe','cafe',19,158,16,15,5.7,Math.PI/2],
  ['Provision Exchange','market',-19,187,18,14,6.4,-Math.PI/2],
  ['Cloudglass Gallery','gallery',19,187,17,14,7.5,Math.PI/2],
  ['Terrace Commons','cafe',-139,158,17.4,17,6.1,-Math.PI/2],
  ['Pilot Quarters','residence',-108,159,16.4,14,5.6,Math.PI/2],
  ['Garden Apartment','residence',-138,188,17.2,14.6,6.9,-Math.PI/2],
  ['Atmosphere Lab','lab',108,158,17.2,15,8.1,-Math.PI/2],
  ['Cloudship Workshop','repair',139,160,17.6,15,7.1,Math.PI/2],
  ['Skyworks Dispatch','lab',139,188,17.6,14,6.8,Math.PI/2]
];

export function createAureliaBuildings({box,stamp,label,plant}){
  const barriers=[],rooms=[];
  const metalwork=color=>metal({color,roughness:.58,metalness:.35});
  const base=metalwork(0x223943),rim=metalwork(0xc5c8bb),floor=metalwork(0x667d82),metalTable=metalwork(0x56727a);
  const warmWood=wood({color:0x9a6b51}),darkWood=wood({color:0x684e43}),cushion=cloth({color:0x356d70});
  const light=glow({color:0xffdaaa}),glassWall=glass({color:0x8fd4cb,opacity:.26,rim:.06,streak:.025,side:THREE.DoubleSide});
  const tray=new THREE.CylinderGeometry(1,1,1,24),orb=new THREE.SphereGeometry(1,16,10);
  const skylight=new THREE.CylinderGeometry(1,1,1,8);
  const roofForm=new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2);
  const accents={
    gallery:[0x519289,0x9bf5dc],lab:[0x537094,0x93d8fe],market:[0x9a674b,0xffbe78],
    cafe:[0x876177,0xffc4a2],residence:[0x69806f,0xdbe899],repair:[0x575e72,0xd0bbfa]
  };
  for(const [name,kind,x,z,w,d,h,angle] of buildings){
    const [wallColor,lightColor]=accents[kind],wall=metalwork(wallColor),accent=glow({color:lightColor});
    const c=Math.cos(angle),s=Math.sin(angle),halfW=w/2,halfD=d/2;
    const alongX=Math.abs(c)>.5,door=1.46;
    const width=alongX?w:d,depth=alongX?d:w;
    rooms.push({x,z,w:width/2,d:depth/2,top:h-.22});
    const world=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
    function block(mat,u,y,v,sw,sh,sd){
      const [px,pz]=world(u,v);box(mat,px,y,pz,sw,sh,sd,angle);
    }
    function hitbox(u,y,v,sw,sh,sd){
      const [px,pz]=world(u,v);
      barriers.push({x:px,z:pz,w:(alongX?sw:sd)/2,d:(alongX?sd:sw)/2,bottom:y-sh/2,top:y+sh/2});
    }
    function fixture(mat,u,y,v,sw,sh,sd){
      block(mat,u,y,v,sw,sh,sd);hitbox(u,y,v,sw,sh,sd);
    }
    function disk(mat,u,y,v,r,thickness){
      const [px,pz]=world(u,v);stamp(tray,mat,px,y,pz,r,thickness,r);
    }
    function sign(text,u,y,v,width,height,facing=0){
      const [px,pz]=world(u,v);label(text,px,y,pz,width,height,angle+facing);
    }
    block(floor,0,.022,0,w-.18,.043,d-.18);
    block(base,0,h-.10,0,w+.41,.39,d+.41);
    stamp(roofForm,wall,x,h+.074,z,halfW+.14,kind==='lab'?2.63:1.38,halfD+.14,0,angle);
    if(kind==='lab'||kind==='repair'){
      for(const side of [-1,1]){
        const [px,pz]=world(side*halfW*.57,1.5);
        stamp(skylight,base,px,h+1.26,pz,.66,2.16,.66,0,angle);
        stamp(skylight,rim,px,h+2.43,pz,1.02,.23,1.02,0,angle);
        stamp(skylight,accent,px,h+2.57,pz,.83,.08,.83,0,angle);
      }
    }else{
      block(rim,0,h+1.13,0,3.96,.44,4.58);
      block(glassWall,0,h+1.42,0,3.76,.18,4.37);
    }
    for(const side of [-1,1]){
      block(rim,side*(halfW-.16),h*.5,0,.26,h,.28);
      for(const zSide of [-1,1]){
        block(rim,side*halfW,h*.51,zSide*halfD,.37,h+.08,.37);
        block(accent,side*(halfW+.04),h*.62,zSide*(halfD-.16),.075,h*.44,.09);
      }
    }
    function windowRun(start,end,v,front){
      const span=end-start,u=(start+end)/2;
      hitbox(u,h/2,v,span,h,.27);
      block(base,u,.39,v,span,.78,.27);
      block(glassWall,u,(h+.61)/2,v,span,h-1.12,.14);
      block(rim,u,h-.19,v,span,.44,.34);
      block(wall,u,1.05,v,span,.41,.31);
      for(let p=start+.11;p<end;p+=2.03)block(rim,p,h/2,v,.12,h,.28);
      if(front)block(accent,u,1.29,v-.184,span-.08,.052,.043);
    }
    windowRun(-halfW,-door,-halfD,true);windowRun(door,halfW,-halfD,true);
    windowRun(-halfW,halfW,halfD,false);
    for(const side of [-1,1]){
      const pos=side*halfW;
      hitbox(pos,h/2,0,.29,h,d);
      block(base,pos,.40,0,.29,.80,d);
      block(glassWall,pos,2.43,0,.15,3.31,d);
      block(wall,pos,(h+4.09)/2,0,.29,h-4.09,d);
      block(accent,pos+side*.173,1.06,0,.041,.069,d-.3);
      for(let p=-halfD+1;p<halfD;p+=2.4)block(rim,pos,2.08,p,.28,4.14,.14);
      block(accent,side*(door+.08),1.44,-halfD-.056,.087,2.88,.069);
    }
    fixture(glassWall,0,(h+3.35)/2,-halfD,door*2,h-3.35,.14);
    block(rim,0,3.22,-halfD,3.32,.46,.54);
    block(accent,0,2.98,-halfD-.29,3.12,.082,.092);
    block(wall,0,3.99,-halfD-.63,Math.min(w-1,9.3),.28,1.64);
    block(light,0,3.825,-halfD-1.12,Math.min(w-2,8.6),.058,.082);
    sign(name.toUpperCase(),0,3.42,-halfD-.31,Math.min(w-1,7.3),.76,Math.PI);
    for(const side of [-1,1]){
      block(accent,side*1.32,.052,-halfD+.61,.051,.025,2.04);
      block(light,side*(halfW*.45),h-.32,0,.09,.067,d-1.12);
    }

    function seat(u,v){
      fixture(base,u,.24,v,1.18,.48,.83);
      block(cushion,u,.53,v,1.23,.17,.88);
    }
    function display(u,v,col){
      fixture(base,u,.46,v,1.47,.92,1.37);
      block(rim,u,.965,v,1.54,.12,1.43);
      block(accent,u,.68,v-.704,1.31,.085,.068);
      const [px,pz]=world(u,v);
      stamp(orb,glow({color:col}),px,1.36,pz,.29,.32,.29);
    }
    const rear=halfD-2.04,sides=halfW-2.24;
    if(kind==='market'||kind==='repair'){
      fixture(warmWood,0,.56,rear,Math.min(w-3,10.2),1.12,1.36);
      block(rim,0,1.17,rear,Math.min(w-2.7,10.5),.13,1.5);
      block(accent,0,.77,rear-.71,Math.min(w-3.5,9.8),.06,.035);
      for(const side of [-1,1])for(const depth of [-1.8,1.28,3.3]){
        fixture(kind==='repair'?base:darkWood,side*sides,.46,depth,1.36,.93,1.54);
        block(wall,side*sides,.982,depth,1.42,.13,1.59);
      }
      if(kind==='market'){
        for(let i=0;i<5;i++){
          const u=(i-2)*1.7;
          block(darkWood,u,1.33,rear,1.22,.19,.94);
          for(const shift of [-.32,0,.32]){
            const [px,pz]=world(u+shift,rear+(i%2?-.1:.1));
            stamp(orb,i%2?wall:rim,px,1.55,pz,.14,.16,.15);
          }
        }
      }else{
        display(-2,rear-3,0xc1a7f2);display(2.7,rear-3,0xa0dddf);
      }
    }else if(kind==='residence'){
      fixture(base,-sides+.72,.23,rear-1,2.54,.46,3.64);
      block(cushion,-sides+.72,.56,rear-1,2.39,.21,3.44);
      block(rim,-sides+.72,.729,rear+.21,1.83,.12,.65);
      fixture(darkWood,sides,.68,rear,1.42,1.36,1.48);
      const [px,pz]=world(sides,1.64);
      disk(rim,sides,.18,1.64,1.03,.36);plant('shrub0',px,.38,pz,.81);
      seat(sides,3.52);
    }else if(kind==='cafe'){
      fixture(darkWood,0,.55,rear,w*.62,1.1,1.41);
      block(rim,0,1.17,rear,w*.64,.15,1.61);
      for(const side of [-1,1])for(const depth of [-.72,2.78]){
        const u=side*w*.252;
        disk(base,u,.47,depth,.22,.92);disk(warmWood,u,.95,depth,1.12,.12);
        hitbox(u,.49,depth,1.5,.98,1.5);
        seat(u-side*1.66,depth);
        disk(accent,u,1.03,depth,.20,.058);
        disk(rim,u,1.13,depth,.112,.18);
        disk(darkWood,u,1.223,depth,.083,.012);
      }
    }else if(kind==='lab'){
      fixture(metalTable,-sides+.33,.48,rear,1.91,.96,2.23);
      fixture(metalTable,sides-.33,.48,rear,1.91,.96,2.23);
      for(const side of [-1,1]){
        block(wall,side*sides,1.14,rear,1.8,.079,1.6);
        block(accent,side*sides,1.23,rear-.48,.85,.029,.31);
        display(side*(sides-.24),-.04,side>0?0xa2e6ff:0x7af0de);
      }
      fixture(base,0,.21,rear,2.63,.42,2.2);
      block(accent,0,.46,rear,1.76,.051,.72);
    }else{
      display(-sides,0,0x9df2dc);display(sides,1.38,0xfec783);
      display(-sides+1.63,rear,0xa7b7ff);display(sides-1.63,rear,0xf894a7);
    }
  }
  function blocks(x,y,z,margin){
    return barriers.some(b=>y>b.bottom-.18&&y<b.top&&Math.abs(x-b.x)<b.w+margin&&Math.abs(z-b.z)<b.d+margin);
  }
  return {
    collides(x,z,feet){return blocks(x,feet,z,.24)||blocks(x,feet+.92,z,.24)},
    cameraBlocked(x,y,z){return blocks(x,y,z,.09)},
    ceilingAt(x,z){return rooms.find(room=>Math.abs(x-room.x)<room.w&&Math.abs(z-room.z)<room.d)?.top??Infinity}
  };
}
