// The sky over a voxel valley: a gradient dome with stars, a square sun and a square moon. Center it on the camera; userData.pose(t,{sky}) takes
// what voxel/daylight.js skyAt() returns. Every part is always there (only colors, opacity and places change), so nothing recompiles.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {skyAt} from '../voxel/daylight.js';

const R=60;
export function voxelSkyModel(){
  const g=new THREE.Group(),rng=mulberry32(91);
  const dome=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{uTop:{value:new THREE.Color(0x6eaeea)},uHorizon:{value:new THREE.Color(0xacd2f0)}},
    vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 uTop,uHorizon;varying vec3 vDir;void main(){float h=clamp(normalize(vDir).y*1.8,0.0,1.0);gl_FragColor=vec4(mix(uHorizon,uTop,sqrt(h)),1.0);\n#include <colorspace_fragment>\n}'});
  const shell=new THREE.Mesh(new THREE.SphereGeometry(R,24,16),dome);shell.renderOrder=-3;shell.frustumCulled=false;g.add(shell);
  const at=[];
  for(let i=0;i<420;i++){
    const a=rng()*Math.PI*2,y=0.06+rng()*0.94,r=Math.sqrt(1-y*y);
    at.push(Math.cos(a)*r*R*0.98,y*R*0.98,Math.sin(a)*r*R*0.98);
  }
  const points=new THREE.BufferGeometry();points.setAttribute('position',new THREE.Float32BufferAttribute(at,3));
  const starry=new THREE.PointsMaterial({color:0xdfe6ff,size:2,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false});
  const stars=new THREE.Points(points,starry);stars.renderOrder=-2;stars.frustumCulled=false;g.add(stars);
  const disc=(size,color,opacity=1)=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),mats.glow({unique:true,color,transparent:true,opacity,fog:false,toneMapped:false,depthWrite:false}));
    m.renderOrder=-1;m.frustumCulled=false;return m;
  };
  const body=(size,face,halo,pits=[])=>{
    const n=new THREE.Group(),around=disc(size*1.9,halo,0.22);around.position.z=-0.01;n.add(around,disc(size,face));
    for(const [x,y,s,c] of pits){const p=disc(size*s,c);p.position.set(x*size,y*size,0.02);n.add(p)}
    g.add(n);return n;
  };
  const sun=body(4.2,0xfff2b0,0xffc860),moon=body(3.2,0xe6ecff,0x8090d0,[[-0.18,0.2,0.24,0xb8c2e0],[0.2,-0.05,0.16,0xc4cce6],[-0.05,-0.26,0.18,0xbcc6e2]]);
  const place=(n,dir)=>{
    n.visible=!!dir;
    if(!dir)return;
    n.position.set(dir[0]*R*0.95,dir[1]*R*0.95,dir[2]*R*0.95);n.lookAt(g.position);
  };
  g.userData.pose=(t,sky=skyAt(8.5))=>{
    dome.uniforms.uTop.value.setHex(sky.top);dome.uniforms.uHorizon.value.setHex(sky.horizon);
    starry.opacity=sky.stars;
    place(sun,sky.sun);place(moon,sky.moon);
    if(sky.sun)sun.children[1].material.color.setHex(sky.hour>17||sky.hour<7?0xffc070:0xfff2b0);
  };
  g.userData.pose(0);
  return adaptPose(g,['sky']);
}
