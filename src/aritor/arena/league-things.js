// What a round of the league needs drawn that is neither a person nor a beast (docs/aritor.md "The league"): pots of oil in the air and what burns where they
// broke, smoke with a hatch in the sand under it, nets, a flag on each hill in the color of whoever holds it, and the white light.
//   createLeagueThings({arena,light,solid,group}) -> {pot(from,to,sec), fires([{x,z,k}]), smoke([{x,z,k}]), nets([{x,y,z,yaw,k}]), flags(on,[color|null],crown), light({x,z}|null,dt),
//      ring({x,y,z}|null) over the head of whom one is to fight, clear(), update(dt), dispose()}      x, z in the world's own meters
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {HILLS,SAND_Y} from './shape.js';
import {islandLit} from '../../island/standard.js';
import {TAU,clamp,smoothstep as ss} from '../../lib/math.js';

const FLAMES=96,PUFFS=90,NETS=10,POTS=6;
export function createLeagueThings({arena:A,light=null,solid,group}){
  const own=[],keep=g=>{own.push(g);return g},root=new THREE.Group();group.add(root);root.name='league-things';
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3(),E=new THREE.Euler(),C=new THREE.Color();
  // a round patch on the ground, as bright and as thick as f says at each distance from its middle (0..1)
  const patch=(f,rings=6)=>{const g=new THREE.RingGeometry(0.001,1,40,rings).rotateX(-Math.PI/2),p=g.attributes.position,c=new Float32Array(p.count*4);for(let i=0;i<p.count;i++){const v=f(Math.min(1,Math.hypot(p.getX(i),p.getZ(i))));c.set([1,1,1,v],i*4)}g.setAttribute('color',new THREE.BufferAttribute(c,4));return g};
  const many=(g,m,n)=>{keep(g);const q=new THREE.InstancedMesh(g,m,n);keep(q);q.count=0;q.frustumCulled=false;root.add(q);return q};
  const set=(q,i,x,y,z,yaw,sx,sy=sx,sz=sx,pitch=0)=>q.setMatrixAt(i,M.compose(P.set(x,y,z),Q.setFromEuler(E.set(pitch,yaw,0,'YXZ')),S.set(sx,sy,sz)));
  let t=0;

  /* ---------- oil ---------- */
  // a tongue of flame: a cone that leans, bright at the foot; three sizes of it flicker over a black patch
  const tongue=(()=>{const g=new THREE.ConeGeometry(0.5,1,9,6,true);g.translate(0,0.5,0);const p=g.attributes.position,c=new Float32Array(p.count*4);for(let i=0;i<p.count;i++){const y=p.getY(i),k=1-y;p.setX(i,p.getX(i)*(0.35+0.95*Math.sin(Math.PI*(0.18+y*0.72))));p.setZ(i,p.getZ(i)*(0.35+0.95*Math.sin(Math.PI*(0.18+y*0.72))));c.set([2.3-0.6*y,0.16+1.25*k**1.6,0.02+0.35*k**4,ss(0,0.10,y)*(1-0.92*ss(0.45,1,y))],i*4)}g.setAttribute('color',new THREE.BufferAttribute(c,4));return g})();
  const flameMat=keep(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0.86,depthWrite:false,side:THREE.DoubleSide,fog:false})),flames=many(tongue,flameMat,FLAMES);flames.renderOrder=6;
  const scorch=many(patch(d=>1-ss(0.62,1,d)),keep(new THREE.MeshBasicMaterial({color:0x0b0806,vertexColors:true,transparent:true,opacity:0.86,depthWrite:false})),12);scorch.renderOrder=3;
  const glow=many(patch(d=>(1-d)**1.7),keep(new THREE.MeshBasicMaterial({color:new THREE.Color(1.5,0.5,0.09),vertexColors:true,transparent:true,opacity:0.42,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})),12);glow.renderOrder=4;
  const pots=many((()=>{const k=new Kit();k.mat(15,{color:[0.30,0.13,0.06]});k.lathe([[0.001,-0.10],[0.075,-0.09],[0.11,0],[0.08,0.08],[0.035,0.11],[0.045,0.15],[0.001,0.15]],10);k.mat(8,{color:[1,0.45,0.12],y:0.9,seed:0.3});k.sphere(0,0.19,0,0.05,0.08,0.05,{seg:7,rings:5});return k.build()})(),solid,POTS),L=[];
  /* ---------- smoke ---------- */
  const puffMat=keep(new THREE.MeshLambertMaterial({color:0x6a665e,emissive:0xaaa599,transparent:true,opacity:0.92,depthWrite:false})),puffs=many(new THREE.IcosahedronGeometry(1,3),puffMat,PUFFS);puffs.renderOrder=7;
  // (thin at the edge, thick through the middle, so that a heap of them is one cloud)
  puffMat.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=pow(clamp(dot(normal,normalize(vViewPosition)),0.,1.),1.7);\n#include <opaque_fragment>')};puffMat.customProgramCacheKey=()=>'league-smoke';
  const hatch=many((()=>{const k=new Kit();k.mat(4,{color:[0.13,0.085,0.045]});for(const s of [-1,1]){k.box(s*0.78-0.05,0,-0.8,s*0.78+0.05,0.06,0.8);k.box(-0.8,0,s*0.78-0.05,0.8,0.06,s*0.78+0.05)}k.mat(15,{color:[0.008,0.007,0.006]});k.quad([-0.76,0.02,0.76],[0.76,0.02,0.76],[0.76,0.02,-0.76],[-0.76,0.02,-0.76]);k.mat(4,{color:[0.20,0.13,0.07]});for(let i=0;i<4;i++)k.box(-0.76+i*0.38,0.03,-1.55,-0.40+i*0.38,0.09,-0.82);return k.build()})(),solid,16);
  /* ---------- nets ---------- */
  // cords over somebody's head and shoulders, down to the ground on every side
  const netGeo=(()=>{const k=new Kit(),n=11,m=7,at=(i,j)=>{const a=i/n*TAU,v=j/m,r=0.10+0.62*Math.sin(Math.min(1,v*1.25)*Math.PI/2)+0.16*Math.max(0,v-0.7),y=1.84-1.76*v**1.35+0.05*Math.sin(i*2.1+j);return [Math.cos(a)*r,Math.max(0.02,y),Math.sin(a)*r]};k.mat(6,{color:[0.40,0.31,0.18],y:0});
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){k.tube([at(i,j),at(i+1,j+1)],0.009,{seg:4});k.tube([at(i+1,j),at(i,j+1)],0.009,{seg:4})}k.mat(5,{color:[0.12,0.12,0.13]});for(let i=0;i<n;i++){const p=at(i,m);k.sphere(p[0],0.03,p[2],0.032,0.032,0.032,{seg:6,rings:4})}return k.build()})(),nets=many(netGeo,solid,NETS);
  /* ---------- a flag on each hill, over the city's own on the same pole ---------- */
  const poles=[],flagGeo=keep(new THREE.PlaneGeometry(2.5,1.5,12,4));flagGeo.translate(1.25,0,0);const base=flagGeo.attributes.position.array.slice();
  const poleGeo=keep((()=>{const k=new Kit();k.mat(4,{color:[0.36,0.25,0.14]});k.cyl(0,4.3,0,0.055,0.036,2.75,8);k.mat(5,{color:[0.55,0.42,0.10]});k.sphere(0,7.10,0,0.075,0.075,0.075,{seg:9,rings:6});return k.build()})()),crownGeo=keep((()=>{const k=new Kit();k.mat(5,{color:[0.62,0.46,0.08]});k.cyl(0,7.26,0,0.30,0.25,0.15,14,{caps:false});for(let i=0;i<7;i++){const a=i/7*TAU;k.push().move(Math.cos(a)*0.28,7.40,Math.sin(a)*0.28);k.cyl(0,0,0,0.05,0.005,0.25,5);k.pop()}return k.build()})());
  for(const [i,h] of HILLS.entries()){const g=new THREE.Group(),m=keep(new THREE.MeshStandardMaterial({roughness:0.95,side:THREE.DoubleSide,color:0x6b5f4a})),cloth=new THREE.Mesh(flagGeo,m),pole=new THREE.Mesh(poleGeo,solid),crown=new THREE.Mesh(crownGeo,solid);if(light)islandLit(m,light.U,{taps:4});cloth.position.y=6.25;g.add(pole,cloth,crown);const [x,z]=A.at(h.x-Math.cos(h.yaw)*(h.top-0.7),h.z-Math.sin(h.yaw)*(h.top-0.7));g.position.set(x,A.y+h.h,z);g.rotation.y=i*0.7+0.4;g.visible=false;root.add(g);poles.push({g,m,crown,cloth,to:null})}
  /* ---------- the white light from the tower ---------- */
  const beamMat=keep(new THREE.MeshBasicMaterial({color:new THREE.Color(1.5,1.35,0.95),transparent:true,opacity:0.15,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false})),cone=keep(new THREE.CylinderGeometry(0.02,1,1,32,1,true));cone.translate(0,-0.5,0);
  const beam=new THREE.Mesh(cone,beamMat),poolMat=keep(beamMat.clone());poolMat.vertexColors=true;const pool=new THREE.Mesh(keep(patch(d=>0.42+0.10*d+0.48*ss(0.82,0.93,d)-ss(0.95,1,d),20)),poolMat);beam.visible=pool.visible=false;beam.renderOrder=5;pool.renderOrder=4;root.add(beam,pool);const spot={x:0,z:0,k:0,r:5};
  /* ---------- whom one is to fight ---------- */
  const ringMat=keep(new THREE.MeshBasicMaterial({color:new THREE.Color(1.8,0.95,0.16),transparent:true,opacity:0.85,depthWrite:false,side:THREE.DoubleSide,fog:false})),ring=new THREE.Mesh(keep((()=>{const g=new THREE.ConeGeometry(0.13,0.24,4,1);g.rotateX(Math.PI);return g})()),ringMat);ring.visible=false;ring.renderOrder=8;root.add(ring);

  const api={
    group:root,
    pot(a,b,sec){if(L.length>=POTS)L.shift();L.push({a,b,sec,t:0,top:1.0+Math.hypot(b.x-a.x,b.z-a.z)*0.14})},
    // k 0..1: how far a fire has burned
    fires(F){let n=0,m=0;for(const [j,q] of F.slice(0,12).entries()){const life=ss(0,0.06,q.k)*(1-ss(0.72,1,q.k));set(scorch,j,q.x,A.y+SAND_Y+0.028+j*0.001,q.z,j,1.55*Math.min(1,q.k*14));const f=1+0.13*Math.sin(t*17+j*3);set(glow,j,q.x,A.y+SAND_Y+0.05,q.z,0,2.7*life*f);m++;
        for(let i=0;i<9&&n<FLAMES;i++){const a=i*2.399+j,r=0.32+0.95*Math.sqrt(i/9)*0.95,w=0.55+0.45*Math.sin(t*(7.3+i*0.9)+i*4.1+j),h=(1.95-r*0.75)*life*(0.55+0.65*w);set(flames,n++,q.x+Math.cos(a)*r,A.y+SAND_Y,q.z+Math.sin(a)*r,t*2.1+i,0.62*life,h,0.62*life,0.16*Math.sin(t*5.1+i*2))}}
      flames.count=n;scorch.count=glow.count=m;for(const q of [flames,scorch,glow])if(q.count)q.instanceMatrix.needsUpdate=true},
    smoke(F){let n=0,m=0;for(const [j,q] of F.slice(0,16).entries()){set(hatch,m++,q.x,A.y+SAND_Y+0.004,q.z,j*1.7+q.x,1);const up=ss(0,0.10,q.k),out=1-ss(0.45,1,q.k);if(out>0.02)for(let i=0;i<9&&n<PUFFS;i++){const a=i*2.399+j*1.3,v=i/9,r=(0.35+2.2*Math.sqrt(v))*up*(1+q.k*0.5),y=0.45+1.7*((i*0.618)%1)*up+q.k*2.1,s=(0.55+0.85*((i*0.37)%1))*up*(0.7+q.k*0.9)*(0.35+0.65*out);set(puffs,n++,q.x+Math.cos(a+t*0.12)*r,A.y+y,q.z+Math.sin(a+t*0.12)*r,a,s,s*0.85,s)}}
      puffs.count=n;hatch.count=m;if(n)puffs.instanceMatrix.needsUpdate=true;if(m)hatch.instanceMatrix.needsUpdate=true},
    nets(F){let n=0;for(const q of F.slice(0,NETS)){const e=ss(0,1,q.k);set(nets,n++,q.x,q.y+(1-e)*0.9,q.z,q.yaw,(1.5-0.5*e)*(q.s||1),(0.5+0.5*e)*(q.s||1))}nets.count=n;if(n)nets.instanceMatrix.needsUpdate=true},
    flags(on,colors=[],crown=-1){for(const [i,p] of poles.entries()){p.g.visible=!!on;p.crown.visible=crown===i;p.to=colors[i]||null}},
    light(p,r=5,dt=0){spot.k+=((p?1:0)-spot.k)*Math.min(1,dt*4);if(p){const far=Math.hypot(p.x-spot.x,p.z-spot.z)>12||spot.k<0.05,k=far?1:Math.min(1,dt*6);spot.x+=(p.x-spot.x)*k;spot.z+=(p.z-spot.z)*k;spot.r=r}beam.visible=pool.visible=spot.k>0.02;if(!beam.visible)return;
      const T=[A.x,A.y+34.5,A.z],dx=spot.x-T[0],dy=A.y-T[1],dz=spot.z-T[2],l=Math.hypot(dx,dy,dz);beam.position.set(...T);beam.scale.set(spot.r,l,spot.r);beam.quaternion.setFromUnitVectors(P.set(0,-1,0),S.set(dx/l,dy/l,dz/l));beamMat.opacity=0.15*spot.k;poolMat.opacity=0.62*spot.k;pool.scale.setScalar(spot.r);pool.position.set(spot.x,A.y+SAND_Y+0.035,spot.z)},
    ring(q){ring.visible=!!q;if(q){ring.position.set(q.x,q.y+2.25+0.07*Math.sin(t*4),q.z);ring.rotation.y=t*1.8}},
    clear(){L.length=0;for(const q of [flames,scorch,glow,pots,puffs,hatch,nets])q.count=0;api.flags(false);ring.visible=beam.visible=pool.visible=false;spot.k=0},
    update(dt){t+=dt;for(let i=L.length-1;i>=0;i--){const q=L[i];q.t+=dt;if(q.t>=q.sec)L.splice(i,1)}for(const [i,q] of L.entries()){const u=clamp(q.t/q.sec,0,1);set(pots,i,q.a.x+(q.b.x-q.a.x)*u,q.a.y+(q.b.y-q.a.y)*u+4*q.top*u*(1-u),q.a.z+(q.b.z-q.a.z)*u,q.t*9,1,1,1,q.t*7)}if(pots.count||L.length){pots.count=L.length;pots.instanceMatrix.needsUpdate=true}
      if(!poles[0].g.visible)return;const p=flagGeo.attributes.position;for(let i=0;i<p.count;i++){const x=base[i*3];p.array[i*3+2]=Math.sin(x*3.3-t*5.0+base[i*3+1])*0.09*x+Math.sin(x*1.4-t*2.6)*0.08*x;p.array[i*3+1]=base[i*3+1]-0.05*x*x}p.needsUpdate=true;flagGeo.computeVertexNormals();
      for(const q of poles){const c=q.to||[0.42,0.37,0.29];q.m.color.lerp(C.setRGB(c[0],c[1],c[2]),Math.min(1,dt*3))}},
    dispose(){root.removeFromParent();for(const o of own)o.dispose?.()},
  };
  return api;
}
