// The people in the seats of the Barbitseum: thousands in two draws of small seated figures (assets/aritor-arena.js spectator), the near ones rounded, with hands and
// faces to them, the rest a few boxes. A shader sways, cheers and rolls a wave round them. The seats nearest the eye are left to the city's own
// lifelike crowd (games.js puts people there), so nobody sits beside a box.
//   createSeated({arena,light,quality}) -> {group, update(dt,{eye,on,share,cheer,wave}), near:[seat], dispose(), stats}
//     share: 0..1 of the seats taken; cheer: 0..1 how loud they are just now
import * as THREE from 'three';
import {islandLit} from '../../island/standard.js';
import {spectator} from '../../assets/aritor-arena.js';
import {seatList} from './shape.js';
import {mulberry32} from '../../lib/rng.js';
import {TAU} from '../../lib/math.js';

const lin=h=>[16,8,0].map(s=>{const c=((h>>s)&255)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});
const COMMON=[0x8a7a62,0xa89878,0x6e5a44,0x9a5a3a,0x7c3428,0x5c6a4a,0x3f5870,0xc0b292,0x74604a,0xb08a4a,0x5a4434,0x8c8478].map(lin),RICH=[0x6e1430,0x17286a,0x35174e,0x0f4a3a,0x8c1c14,0xd8cdb4,0xb99a58].map(lin);
const HAIR=[0x14100e,0x241812,0x3a2417,0x5a3a20,0x8a6a3c,0x9a948c].map(lin),SKIN=[0xe2b592,0xcfa07a,0xbf8f69,0x9a6846,0x5c3b28].map(lin);
const FULL={low:1800,medium:5000,high:8000},NEAR={low:30,medium:110,high:200},R0=30;
export const REAL={low:0,medium:14,high:24};   // seats round the eye that real people take

export function createSeated({arena,light,quality='high'}){
  const A=arena,all=seatList(),R=mulberry32(90210),group=new THREE.Group(),stats={near:0,far:0};group.name='arena-seats';
  // thinned evenly, the lower rows fuller
  const keep=Math.min(1,FULL[quality]/all.length*1.1),seats=[];
  for(const s of all){if(R()>keep*(0.65+0.5*s.row/26)||s.free)continue;const [x,z]=A.at(s.x,s.z),D=s.noble?RICH:COMMON,c=D[Math.floor(R()*D.length)],q=0.7+R()*0.6;
    seats.push({x,z,y:A.y+s.y,yaw:A.face(s.a+Math.PI)+(R()-0.5)*0.35,a:s.a,noble:s.noble,row:s.row,k:R(),i:seats.length,cloth:c.map(v=>v*q),hair:HAIR[Math.min(5,Math.floor(R()*6.2))],skin:SKIN[Math.floor(R()**1.4*5)],size:0.92+R()*0.14})}
  const U={uCheer:{value:0},uWave:{value:-9},uT:{value:0}};
  const mat=(()=>{
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9});
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
      sh.vertexShader=sh.vertexShader.replace('void main() {',`attribute float aDye,aArm;attribute vec4 iA,iB,iC,iD;uniform float uCheer,uWave,uT;
void main() {`).replace('#include <color_vertex>',`#include <color_vertex>
	vColor.rgb*=aDye<0.5?vec3(1.0):aDye<1.5?iC.rgb:aDye<2.5?iB.rgb:iD.rgb;`).replace('#include <beginnormal_vertex>',`vec3 objectNormal=normal;
	float sd=iB.w,own=fract(sd*7.31),up=smoothstep(own*0.9,own*0.9+0.12,uCheer);
	{float d=abs(fract(iC.w-uWave+0.5)-0.5)*6.2832;up=max(up,step(0.0,uWave)*smoothstep(0.32,0.08,d));}
	float beat=sin(uT*(6.0+3.0*fract(sd*3.7))+sd*40.0),lift=aArm*up*(2.35+0.35*beat),ca=cos(lift),sa=sin(lift),cy=cos(iA.w),sy=sin(iA.w);
	if(aArm>0.0)objectNormal.yz=vec2(objectNormal.y*ca-objectNormal.z*sa,objectNormal.y*sa+objectNormal.z*ca);
	objectNormal.xz=vec2(objectNormal.x*cy+objectNormal.z*sy,objectNormal.z*cy-objectNormal.x*sy);`).replace('#include <begin_vertex>',`vec3 transformed=position;
	if(aArm>0.0){float ay=transformed.y-1.0,az=transformed.z;transformed.y=1.0+ay*ca-az*sa;transformed.z=ay*sa+az*ca;}
	float lean=0.05*sin(uT*(0.5+0.4*fract(sd*5.1))+sd*30.0);if(transformed.y>0.6){transformed.x+=lean*(transformed.y-0.6);transformed.z-=(0.1+0.12*fract(sd*11.3))*(transformed.y-0.6);transformed.y+=up*0.05*abs(beat)+up*0.16*step(0.55,fract(sd*17.0));}
	transformed*=iD.w;transformed.xz=vec2(transformed.x*cy+transformed.z*sy,transformed.z*cy-transformed.x*sy);transformed+=iA.xyz;`);
    };
    m.customProgramCacheKey=()=>'arena-seated';
    return light?islandLit(m,light.U,{taps:quality==='high'?7:4}):m;
  })();
  const batch=(lod,n)=>{const g=spectator(lod);for(const k of ['iA','iB','iC','iD']){const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;group.add(m);return {g,m,n:0}};
  const B=[batch(0,NEAR[quality]),batch(1,seats.length)],near=[];
  const put=(b,s)=>{const j=b.n++,a=b.g.attributes;a.iA.setXYZW(j,s.x,s.y,s.z,s.yaw);a.iB.setXYZW(j,...s.cloth,s.k);a.iC.setXYZW(j,...s.skin,((s.a/TAU)%1+1)%1);a.iD.setXYZW(j,...s.hair,s.size)};
  let last=null,wave=-9;
  function deal(eye,share){
    for(const b of B)b.n=0;near.length=0;const L=[];stats.deals=(stats.deals||0)+1;
    for(const s of seats){if((s.k*13.7)%1>share)continue;const d=(s.x-eye.x)**2+(s.z-eye.z)**2+(s.y+1-eye.y)**2;s.d=d;if(d<R0*R0)L.push(s);else put(B[1],s)}
    L.sort((a,b)=>a.d-b.d);let n=0;for(const s of L){if(n<REAL[quality]&&s.d<19*19){near.push(s);n++}else if(B[0].n<NEAR[quality])put(B[0],s);else put(B[1],s)}
    for(const b of B){b.g.instanceCount=b.n;for(const k of ['iA','iB','iC','iD'])b.g.attributes[k].needsUpdate=true}stats.near=B[0].n;stats.far=B[1].n;
  }
  return {group,near,stats,seats,
    update(dt,{eye,on=true,share=1,cheer=0,roll=false}){
      const d=Math.hypot(eye.x-A.x,eye.z-A.z);group.visible=on&&d<700;U.uT.value=(U.uT.value+dt)%3600;U.uCheer.value+=(cheer-U.uCheer.value)*Math.min(1,dt*(cheer>U.uCheer.value?5:0.9));
      if(roll&&wave<0)wave=0;if(wave>=0){wave+=dt*0.11;if(wave>1.2)wave=-9}U.uWave.value=wave>=0?wave%1:-9;
      if(!group.visible){if(near.length)near.length=0;last=null;return}
      if(!last||Math.hypot(eye.x-last.x,eye.y-last.y,eye.z-last.z)>3||Math.abs(share-last.share)>0.04){last={x:eye.x,y:eye.y,z:eye.z,share};deal(eye,share)}
    },
    dispose(){group.removeFromParent();for(const b of B)b.g.dispose();mat.dispose()},
  };
}
