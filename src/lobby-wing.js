// The lobby's west side: the hallway, its four rooms and the orrery's alcove (plan and walking: src/lobby-plan.js). This file only builds
// the shell: walls, floors, ceilings, door frames, signs and lamps. The stations in the rooms are placed by src/menu-room.js.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {worldSign} from './archive-hall.js';
import * as mats from './lib/materials.js';
import {drawLobbyMap} from './art/lobby-map.js';
import {ALCOVE,DOOR_HEIGHT,HALLWAY,MAP_BOARD,ROOMS,WEST_WALL} from './lobby-plan.js';

const T=0.35;                       // wall thickness
const FLOOR={workshop:0x5d666b,spare:0x5b5965,trophies:0x6b5a50,pen:0x5e6048};
const ACCENT={workshop:0x86d8b3,spare:0x9a93a8,trophies:0xeab379,pen:0xc7d98a};

export function buildLobbyWing(parent){
  const group=new THREE.Group();group.name='Lobby hallway';parent.add(group);
  const cube=new THREE.BoxGeometry(),bags=new Map();
  const stone=mats.stone({color:0x5b5965,roughness:0.78}),dark=mats.stone({color:0x272530,roughness:0.78});
  const iron=mats.stone({color:0x383540,metalness:0.52,roughness:0.78}),brass=mats.stone({color:0xa68152,metalness:0.44,roughness:0.78});
  const runner=mats.stone({color:0x572924,roughness:0.78}),timber=mats.wood({color:0x4a382c,roughness:0.84});
  const lens=mats.glow({color:0xffdda3});
  function box(material,x,y,z,w,h,d){
    if(!bags.has(material))bags.set(material,[]);
    bags.get(material).push(cube.clone().scale(w,h,d).translate(x,y,z));
  }
  // slabs of cut stone (floor tiles and wall blocks), each a slightly different shade
  const slabs=[],shade=(i,k=1)=>k*(0.66+0.3*Math.abs(Math.sin(i*24.521)));
  const slab=(x,y,z,w,h,d,color=null,k=1)=>slabs.push([x,y,z,w,h,d,color,k]);

  // a straight wall of blocks around a solid core; holes are [from,to,height] doorways. along: 'x' or 'z'
  function wall(along,at,from,to,h,holes=[]){
    const put=(fn,a,b,y0,y1,t,...rest)=>along==='x'?fn((a+b)/2,(y0+y1)/2,at,b-a,y1-y0,t,...rest):fn(at,(y0+y1)/2,(a+b)/2,t,y1-y0,b-a,...rest);
    const spans=(y0,y1,each)=>{
      let a=from;
      for(const [h0,h1,top] of [...holes].sort((p,q)=>p[0]-q[0])){if(y0>=top-0.01)continue;if(h0>a)each(a,h0);a=Math.max(a,h1)}
      if(to>a)each(a,to);
    };
    for(const [y0,y1] of [[-0.1,DOOR_HEIGHT],[DOOR_HEIGHT,h]])spans(y0,y1,(a,b)=>put((...q)=>box(dark,...q),a,b,y0,y1,T-0.05));
    const rows=[0,0.64,1.28,1.92,DOOR_HEIGHT];while(rows.at(-1)<h-0.05)rows.push(Math.min(h,rows.at(-1)+0.6));
    for(let r=0;r<rows.length-1;r++)spans(rows[r],rows[r+1],(a,b)=>{
      const n=Math.max(1,Math.round((b-a)/1.25)),w=(b-a)/n,off=r%2&&n>1?w/2:0;
      for(let i=0;i<=n;i++){
        const p=Math.max(a,a+i*w-off),q=Math.min(b,a+(i+1)*w-off);
        if(q-p>0.04)put(slab,p+0.012,q-0.012,rows[r]+0.012,rows[r+1]-0.012,T);
      }
    });
  }
  function floor({x0,x1,z0,z1},color){
    box(dark,(x0+x1)/2,-0.15,(z0+z1)/2,x1-x0+T,0.2,z1-z0+T);
    const nx=Math.max(1,Math.round((x1-x0)/1.2)),nz=Math.max(1,Math.round((z1-z0)/1.18)),w=(x1-x0)/nx,d=(z1-z0)/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)slab(x0+(i+0.5)*w,-0.043,z0+(j+0.5)*d,w-0.02,0.09,d-0.02,color);
  }
  function ceiling({x0,x1,z0,z1,h}){
    box(dark,(x0+x1)/2,h+0.1,(z0+z1)/2,x1-x0+T,0.2,z1-z0+T);
    const across=x1-x0>=z1-z0,length=across?x1-x0:z1-z0,n=Math.max(2,Math.round(length/2.6));
    for(let i=0;i<=n;i++){                                                     // beams, like the vault's ribs
      const p=(across?x0:z0)+0.12+(length-0.24)*i/n;
      if(across)box(iron,p,h-0.1,(z0+z1)/2,0.24,0.2,z1-z0);else box(iron,(x0+x1)/2,h-0.1,p,x1-x0,0.2,0.24);
    }
  }
  // skirting and a brass rail around a room, broken at its door
  function trim({x0,x1,z0,z1},doors=[]){
    const run=(along,at,from,to,gaps)=>{
      let a=from;
      const lay=(p,q)=>{if(q-p<0.1)return;for(const [m,y,h,t] of [[iron,0.12,0.24,0.07],[brass,1.02,0.05,0.05]])
        along==='x'?box(m,(p+q)/2,y,at,q-p,h,t):box(m,at,y,(p+q)/2,t,h,q-p)};
      for(const [p,q] of gaps){lay(a,p-0.16);a=q+0.16}
      lay(a,to);
    };
    const at=side=>doors.filter(d=>d.side===side).map(d=>[d.x0,d.x1]).sort((a,b)=>a[0]-b[0]);
    run('x',z0+0.03,x0,x1,at(-1));run('x',z1-0.03,x0,x1,at(1));
    run('z',x0+0.03,z0,z1,[]);if(x1!==WEST_WALL)run('z',x1-0.03,z0,z1,[]);
  }
  function lampAt(x,y,z,color,power,range,length=1.3,along='x'){
    box(iron,x,y+0.06,z,along==='x'?length:0.3,0.1,along==='x'?0.3:length);
    box(lens,x,y,z,along==='x'?length-0.16:0.2,0.04,along==='x'?0.2:length-0.16);
    const lamp=new THREE.PointLight(color,power,range);lamp.position.set(x,y-0.25,z);group.add(lamp);
  }

  // ---- the hallway
  const list=Object.entries(ROOMS),mid=(HALLWAY.z0+HALLWAY.z1)/2;
  floor(HALLWAY,0x6b5f5a);ceiling(HALLWAY);
  trim(HALLWAY,list.map(([,r])=>({...r.door,side:r.z1<0?-1:1})));
  box(runner,(HALLWAY.x0+0.5+WEST_WALL+0.55)/2,0.02,mid,WEST_WALL+0.05-HALLWAY.x0,0.035,1.7);
  for(const s of [-1,1])box(brass,(HALLWAY.x0+0.5+WEST_WALL+0.55)/2,0.042,mid+s*0.83,WEST_WALL+0.05-HALLWAY.x0,0.012,0.025);
  for(const x of [-23.6,-29.2,-34.8,-39.6])lampAt(x,HALLWAY.h-0.12,mid,0xffcc96,22,9.5);
  // north wall (shared with the alcove, the workshop and the spare room) and south wall (trophies and the pen)
  const N=HALLWAY.z0-T/2,S=HALLWAY.z1+T/2,W=HALLWAY.x0-T/2,top=3.7;
  const hole=r=>[r.door.x0,r.door.x1,DOOR_HEIGHT];
  wall('x',N,W+T/2,WEST_WALL,top,[hole(ROOMS.workshop),hole(ROOMS.spare)]);
  wall('x',S,W-T/2,WEST_WALL,top,[hole(ROOMS.trophies),hole(ROOMS.pen)]);
  wall('z',W,ROOMS.spare.z0-T,S-T/2,top);

  // ---- the rooms
  wall('x',ROOMS.workshop.z0-T/2,W+T/2,ALCOVE.x0,top);                          // the far wall of the workshop and the spare room
  wall('z',(ROOMS.workshop.x0+ROOMS.spare.x1)/2,ROOMS.workshop.z0,ROOMS.workshop.z1,top);
  wall('z',(ROOMS.workshop.x1+ALCOVE.x0)/2,ROOMS.workshop.z0,ROOMS.workshop.z1,top);
  wall('z',(ROOMS.pen.x1+ROOMS.trophies.x0)/2,ROOMS.pen.z0,ROOMS.pen.z1+T,top);
  wall('z',ROOMS.pen.x0-T/2,ROOMS.pen.z0,ROOMS.pen.z1+T,top);
  wall('x',ROOMS.pen.z1+T/2,ROOMS.pen.x0,ROOMS.pen.x1,top);
  wall('z',ROOMS.trophies.x1+T/2,ROOMS.trophies.z0,ROOMS.trophies.z1+0.18,ROOMS.trophies.h);
  box(timber,(ROOMS.trophies.x0+ROOMS.trophies.x1)/2,ROOMS.trophies.h/2,ROOMS.trophies.z1+0.09,ROOMS.trophies.x1-ROOMS.trophies.x0,ROOMS.trophies.h,0.18);
  for(const [id,r] of list){
    const north=r.z1<0,{x0,x1}=r.door,c=(x0+x1)/2,z=north?N:S,out=north?1:-1;    // out: from the wall into the hallway
    floor(r,FLOOR[id]);ceiling(r);trim(r,[{...r.door,side:north?1:-1}]);
    // the doorway's threshold, posts, lintel and a strip in the room's own color
    box(dark,c,-0.045,z,x1-x0,0.09,T+0.04);
    for(const x of [x0,x1])box(iron,x,DOOR_HEIGHT/2,z,0.2,DOOR_HEIGHT,T+0.16);
    box(iron,c,DOOR_HEIGHT+0.05,z,x1-x0+0.42,0.16,T+0.18);box(brass,c,DOOR_HEIGHT+0.145,z,x1-x0+0.5,0.045,T+0.24);
    const strip=mats.glow({color:ACCENT[id]});
    for(const x of [x0+0.115,x1-0.115])box(strip,x,DOOR_HEIGHT/2,z+out*(T/2+0.085),0.03,DOOR_HEIGHT-0.3,0.012);
    const sign=worldSign(group,r.name,c,DOOR_HEIGHT+0.355,z+out*(T/2+0.045),Math.min(2.3,x1-x0),0.31,
      {background:'#241c18',border:'#b28a5e',font:'600 128px Georgia',color:'#ffdda6'});
    if(!north)sign.rotation.y=Math.PI;
    box(iron,c,DOOR_HEIGHT+0.355,z+out*(T/2+0.015),Math.min(2.3,x1-x0)+0.08,0.37,0.05);
  }
  lampAt(-29.4,ROOMS.workshop.h-0.24,-5.8,0xe8f0ff,46,12,2.2);lampAt(-25.7,ROOMS.workshop.h-0.24,-5.4,0xffd9ae,30,9);
  lampAt(-38.6,ROOMS.spare.h-0.24,-5.8,0xffcc96,26,10,1.6);
  lampAt(-24.35,ROOMS.trophies.h-0.22,3.5,0xffd9a8,14,6,2.4);
  lampAt(-32.65,ROOMS.pen.h-0.24,5.1,0xffe2b0,34,11,1.8);lampAt(-32.65,ROOMS.pen.h-0.24,9.8,0xffe2b0,34,11,1.8);

  // ---- the orrery's alcove: the northwest corner of the hall, pushed out to the west
  floor(ALCOVE,0x5b5965);ceiling(ALCOVE);trim(ALCOVE);
  wall('x',ALCOVE.z0-T/2,ALCOVE.x0,WEST_WALL-0.08,top);
  lampAt(-22.6,ALCOVE.h-0.22,-4.25,0xffd2a0,58,12,1.8,'z');lampAt(-20.9,ALCOVE.h-0.22,-4.25,0xffd2a0,34,10,1.8,'z');
  // ---- the two openings in the rock of the west wall: posts, a beam and the hallway's name
  for(const z of [ALCOVE.z0+0.12,N,HALLWAY.z1+0.12])box(iron,WEST_WALL-0.02,1.85,z,0.86,3.7,z===N?0.42:0.34);
  box(iron,WEST_WALL-0.02,3.68,(ALCOVE.z0+HALLWAY.z1)/2+0.06,0.88,0.34,HALLWAY.z1-ALCOVE.z0+0.46);
  box(brass,WEST_WALL+0.4,3.48,(ALCOVE.z0+HALLWAY.z1)/2+0.06,0.09,0.06,HALLWAY.z1-ALCOVE.z0+0.5);
  box(iron,WEST_WALL-0.02,3.3,mid,0.8,0.5,HALLWAY.z1-HALLWAY.z0);
  const name=worldSign(group,['WEST HALL','Workshop  ·  Trophies  ·  Creature Pen'],WEST_WALL+0.4,3.27,mid,2.9,0.42,
    {background:'#241c18',border:'#b28a5e',font:'600 104px Georgia',subFont:'500 62px Georgia',color:'#ffdda6'});
  name.rotation.y=Math.PI/2;

  // ---- the map of this side of the lobby, in a timber frame with a small lamp over it
  {
    const {x,y,z,w,h}=MAP_BOARD,map=new THREE.CanvasTexture(drawLobbyMap());
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    box(timber,x-0.06,y,z,0.1,h+0.2,w+0.2);
    for(const s of [-1,1]){box(timber,x-0.3,1.45,z+s*(w/2-0.1),0.5,0.1,0.1);box(brass,x+0.005,y+s*(h/2+0.05),z,0.05,0.05,w+0.2);box(brass,x+0.005,y,z+s*(w/2+0.05),0.05,h+0.1,0.05)}
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mats.glow({map,color:0xd9d3cc}));
    face.name='Lobby map';face.position.set(x+0.006,y,z);face.rotation.y=Math.PI/2;group.add(face);
    box(iron,x+0.16,y+h/2+0.24,z,0.34,0.05,0.05);box(iron,x+0.32,y+h/2+0.2,z,0.12,0.1,0.9);box(lens,x+0.32,y+h/2+0.145,z,0.08,0.015,0.82);
  }

  const blocks=new THREE.InstancedMesh(cube,mats.stone({color:0xffffff,roughness:0.78}),slabs.length);
  const at=new THREE.Object3D(),tint=new THREE.Color();blocks.name='West hall stonework';
  slabs.forEach(([x,y,z,w,h,d,color,k],i)=>{
    at.position.set(x,y,z);at.scale.set(w,h,d);at.updateMatrix();blocks.setMatrixAt(i,at.matrix);
    blocks.setColorAt(i,tint.setHex(color??0x5b5965).multiplyScalar(shade(i,k)));
  });
  blocks.computeBoundingSphere();group.add(blocks);
  for(const [material,parts] of bags)group.add(new THREE.Mesh(mergeGeometries(parts),material));
  return {group};
}
