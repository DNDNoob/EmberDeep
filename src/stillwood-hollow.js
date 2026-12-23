import * as THREE from 'three';

const SIDES=24,STEP=Math.PI*2/SIDES;
const OUTER=1.58,INNER=1.08,SILL=0.54,OPEN_TOP=1.89;
const SLIT=0.20;
const bark=new THREE.Color(0x624b35),wood=new THREE.Color(0xa18555),inside=new THREE.Color(0x382a21);
const rootFloor=z=>SILL*Math.max(0,Math.min(1,1-(z-1.29)/1.26));

function hollowBark(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.99,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBark;varying float vBarkUp;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBark=position;vBarkUp=abs(normal.y);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vBark;
varying float vBarkUp;
float timberHash(vec2 p){return fract(sin(dot(p,vec2(41.61,89.77)))*43758.54);}
float timberNoise(vec2 p){
  vec2 c=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(timberHash(c),timberHash(c+vec2(1,0)),f.x),
    mix(timberHash(c+vec2(0,1)),timberHash(c+vec2(1,1)),f.x),f.y);
}
`).replace('#include <color_fragment>',`#include <color_fragment>
{
  float a=atan(vBark.x,vBark.z),y=vBark.y;
  vec2 grooves=vec2(a*32.+sin(y*1.9+a*3.7)*.82,y*1.7);
  float grain=timberNoise(grooves);
  float fine=timberNoise(vec2(a*104.+sin(y*3.8+a*9.),y*8.1));
  float split=smoothstep(.12,.33,abs(fract(grooves.x)-.5));
  float endgrain=sin(length(vBark.xz)*31.+grain*4.)*.09;
  float endwood=clamp(vBarkUp*1.12-.16,0.,1.);
  diffuseColor.rgb*=mix(.69+.25*split+.28*grain+.12*fine, .92+endgrain+fine*.14,endwood);
}`);
  };
  mat.customProgramCacheKey=()=> 'stillwood-hollow-bark';
  return mat;
}

export function makeHollowTree(site,ground,pieces){
  const y=ground(0,0),c=Math.cos(site.turn),s=Math.sin(site.turn);
  const local=(x,z)=>[(x-site.x)*c-(z-site.z)*s,(x-site.x)*s+(z-site.z)*c];
  const shell=new THREE.Group();
  shell.position.y=y;
  pieces.add(shell);
  const positions=[],colors=[];
  const levels=[-0.45,0.12,SILL,1.22,OPEN_TOP,2.5,3.25,4.7,6.0];
  const radii=[1.9,1.76,OUTER,1.52,1.47,1.43,1.32,1.17,1.01];
  const point=(i,j,inner)=>{
    const a=j*STEP,flute=0.062*Math.cos(j*2.1)+0.052*Math.cos(j*3.1);
    const lip=i===4&&Math.cos(a)>0.6?0.21*Math.cos(j*STEP*1.9)+0.047*Math.cos(j*2.8):0;
    const height=levels[i]+lip+(i===8?0.52*Math.sin(j*2.1)+0.24*Math.cos(j*3.7):0);
    const radius=inner?INNER+flute*0.32:radii[i]+flute;
    const lean=inner?0:Math.max(0,i-5)**2*0.029;
    const edge=j===1||j===SIDES-1;
    const split=edge&&i>=2&&i<=4?[0.91,1.14,0.78][i-2]:1;
    return [Math.sin(a)*radius*split+lean,height,Math.cos(a)*radius-lean*0.68];
  };
  const quad=(a,b,c,d,color,shade)=>{
    positions.push(...a,...b,...d,...b,...c,...d);
    for(const k of [0.97,1.04,0.92,1.04,1,0.92])colors.push(color.r*shade*k,color.g*shade*k,color.b*shade*k);
  };
  for(let j=0;j<SIDES;j++){
    const mouth=j===0||j===SIDES-1,shade=0.86+0.19*Math.cos(j*2.8)**2+0.12*Math.sin(j*8.3);
    for(let i=0;i<levels.length-1;i++){
      const opening=mouth&&(i===2||i===3);
      if(!opening)quad(point(i,j,false),point(i,j+1,false),point(i+1,j+1,false),point(i+1,j,false),bark,shade);
      if(i<=4&&!opening)quad(point(i,j+1,true),point(i,j,true),point(i+1,j,true),point(i+1,j+1,true),inside,shade);
    }
    if(mouth){
      quad(point(2,j,true),point(2,j+1,true),point(2,j+1,false),point(2,j,false),wood,shade);
      quad(point(4,j,false),point(4,j+1,false),point(4,j+1,true),point(4,j,true),wood,shade);
    }
    if(j===1||j===SIDES-1){
      for(const i of [2,3]){
        const a=point(i,j,true),b=point(i,j,false),c=point(i+1,j,false),d=point(i+1,j,true);
        if(j===1)quad(a,b,c,d,wood,shade);else quad(b,a,d,c,wood,shade);
      }
    }
    quad(point(8,j,false),point(8,j+1,false),[0,5.83,0],[0,5.83,0],wood,shade);
  }
  const skin=new THREE.BufferGeometry();
  skin.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  skin.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  skin.computeVertexNormals();
  shell.add(new THREE.Mesh(skin,hollowBark()));

  const mat=color=>new THREE.MeshStandardMaterial({color,roughness:0.94});
  const rind=mat(0x55412d),cut=mat(0x8e714a),dark=mat(0x32271e),fern=mat(0x53623a),lichen=mat(0x7d8051),ridge=mat(0x746046);
  const cylinder=(a,b,top,bottom,surface=rind)=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const branch=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,delta.length(),8),surface);
    branch.position.copy(start).lerp(end,0.5);
    branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    shell.add(branch);
    return branch;
  };
  for(let i=0;i<7;i++){
    const a=0.87+i*0.76,x=Math.sin(a),z=Math.cos(a);
    cylinder([x*1.23,0.82+0.08*Math.sin(i),z*1.23],[x*2.65,-0.09,z*2.65],0.085,0.36);
  }
  cylinder([-0.94,3.37,-0.11],[-2.36,4.33,-0.31],0.21,0.43);
  cylinder([-1.72,3.95,-0.23],[-2.22,4.84,0.03],0.099,0.23);
  cylinder([0.82,4.15,-0.34],[2.11,5.16,-0.87],0.19,0.37);
  cylinder([0.28,4.73,-0.82],[0.66,5.8,-1.8],0.15,0.31);
  for(let i=0;i<18;i++){
    const a=i*2.4+0.1,x=Math.sin(a),z=Math.cos(a),lower=z>0.62?2.42:0.22;
    const r=lower>1?1.43:1.74;
    cylinder([r*x,lower,r*z],[1.20*x,4.15+(i%5)*0.32,1.20*z],0.028,0.064,i%3===1?ridge:rind);
  }

  const floor=new THREE.Mesh(new THREE.CylinderGeometry(1.12,1.15,0.19,24),cut);
  floor.position.y=SILL-0.095;shell.add(floor);
  const ceiling=new THREE.Mesh(new THREE.CylinderGeometry(1.19,1.16,0.18,24),dark);
  ceiling.position.y=2.24;shell.add(ceiling);

  // Broken root ledges follow the same incline as the walkable approach.
  for(let i=0;i<5;i++){
    const z=1.29+i*0.265,h=rootFloor(z);
    const geo=new THREE.BoxGeometry(0.70+i*0.071,0.23,0.39,3,1,2),pos=geo.attributes.position;
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),py=pos.getY(j),pz=pos.getZ(j);
      const wave=Math.cos(8*x+11*pz+i*2.75);
      pos.setXYZ(j,x*(0.94+0.09*wave),py+0.026*wave,pz+0.055*wave*x);
    }
    geo.computeVertexNormals();
    const step=new THREE.Mesh(geo,i%2?cut:rind);
    step.position.set(0,h-0.08,z);shell.add(step);
  }
  for(let i=0;i<37;i++){
    const a=i*2.4,h=0.4+(i%15)*0.35;
    if(Math.cos(a)>0.68&&h<2.1)continue;
    const r=1.65-h*0.10;
    const m=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),i%4===0?lichen:fern);
    m.position.set(Math.sin(a)*r,h,Math.cos(a)*r);
    m.scale.set(0.1+(i%3)*0.047,0.13+(i%5)*0.054,0.082);
    m.rotation.y=a;shell.add(m);
  }
  const shelf=mat(0xa56b3d),edge=mat(0xc4a275),capGeo=new THREE.SphereGeometry(1,9,5);
  for(const [a,h,mult] of [[0.99,0.83,1],[0.92,1.05,0.7],[1.06,0.60,0.74],[-0.98,1.93,0.89],[-0.95,1.76,0.66],[-1.2,0.33,0.95]]){
    const r=1.67-h*0.08;
    for(const [mat,y,scale] of [[edge,h-0.015,1.05],[shelf,h+0.028,1]]){
      const fungus=new THREE.Mesh(capGeo,mat);
      fungus.position.set(Math.sin(a)*r,y,Math.cos(a)*r);
      fungus.rotation.y=a;
      fungus.scale.set(0.21*mult*scale,0.044*mult,0.14*mult*scale);
      shell.add(fungus);
    }
  }
  const radius=(x,z)=>Math.hypot(x-site.x,z-site.z);
  return {
    site,
    floor(x,z,terrain){
      if(radius(x,z)>2.8)return terrain;
      const [lx,lz]=local(x,z);
      if(Math.hypot(lx,lz)<1.17)return Math.max(terrain,y+SILL);
      if(Math.abs(lx)<0.38&&lz>0&&lz<2.58)return Math.max(terrain,y+rootFloor(lz));
      return terrain;
    },
    nearRoof(x,z){
      if(radius(x,z)>1.85)return false;
      const [lx,lz]=local(x,z);
      return Math.hypot(lx,lz)<1.17||Math.abs(lx)<SLIT+0.06&&lz>0&&lz<1.81;
    },
    inside:(x,z)=>radius(x,z)<0.9,
    covers(x,z){
      if(radius(x,z)<0.9)return true;
      if(radius(x,z)>1.74)return false;
      const [lx,lz]=local(x,z);
      return Math.abs(lx)<SLIT&&lz>0;
    },
    blocks:(x,z)=>radius(x,z)<2.05,
    // standing upright just outside the opening, where push() stops you
    atMouth(body){
      const d=radius(body.x,body.z);
      if(body.crouched||d<1.8||d>2.9)return false;
      const [x,z]=local(body.x,body.z);
      return z>0&&Math.abs(x)<0.6;
    },
    push(body){
      const d=radius(body.x,body.z);
      if(d<=0.82||d>=1.94)return;
      const [x,z]=local(body.x,body.z);
      if(body.crouched&&Math.abs(x)<SLIT&&z>0&&body.y<y+OPEN_TOP-1.0)return;
      const target=d<1.3?0.82:1.94;
      body.x=site.x+(body.x-site.x)*target/d;
      body.z=site.z+(body.z-site.z)*target/d;
    }
  };
}
