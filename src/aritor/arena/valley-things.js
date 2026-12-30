// What the Battle of Vreh's Valley needs drawn that is neither a person nor a beast (docs/aritor.md "The Barbitseum"): the hatch under the sand, the
// arrows in the air and where they came down, the bright feather on the bandits' leader, and the ring that shows a crawler their place in the wall.
//   createValleyThings({arena,solid,group}) -> {trap(k 0..1), shoot(from,to,sec), stuck(n) how many lie about, feather({x,y,z,yaw}|null), place({x,y,z}|null),
//      clear(), update(dt), dispose()}
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {TRAP} from './vreh.js';
import {TAU,clamp,smoothstep as ss} from '../../lib/math.js';

const ARROWS=150,LEN=0.78,SANDY=[0.56,0.45,0.29];
export function createValleyThings({arena:A,solid,group}){
  const own=[],root=new THREE.Group(),keep=g=>{own.push(g);return g},mesh=(g,m=solid,to=root)=>{keep(g);const q=new THREE.Mesh(g,m);to.add(q);return q};group.add(root);
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),E=new THREE.Euler();

  /* ---------- the hatch: two leaves of planks with the sand still on them, over a black hole ---------- */
  const hatch=new THREE.Group(),w=TRAP.r,leafGeo=(()=>{const k=new Kit();k.mat(4,{color:[0.16,0.105,0.055]});for(let i=0;i<6;i++)k.box(0.02,-0.10,-w+i*w/3+0.012,w,-0.03,-w+(i+1)*w/3-0.012);for(const z of [-w*0.72,w*0.72])k.box(0.05,-0.15,z-0.07,w-0.05,-0.10,z+0.07);k.mat(15,{color:SANDY,ao:1});k.box(0.0,-0.03,-w,w,0.012,w);k.mat(5,{color:[0.10,0.095,0.09]});for(const z of [-w*0.72,w*0.72])k.box(-0.04,-0.05,z-0.05,0.30,0.022,z+0.05);return k.build()})();
  const pitMat=keep(new THREE.MeshBasicMaterial({color:0x050403})),pit=mesh(new THREE.PlaneGeometry(w*2-0.04,w*2-0.04).rotateX(-Math.PI/2),pitMat,hatch),leaves=[-1,1].map(s=>{const g=new THREE.Group(),q=new THREE.Mesh(leafGeo,solid);g.position.x=-s*w;g.rotation.y=s>0?0:Math.PI;const h=new THREE.Group();h.add(q);g.add(h);hatch.add(g);return h});keep(leafGeo);
  const rim=mesh((()=>{const k=new Kit();k.mat(4,{color:[0.12,0.08,0.045]});for(const s of [-1,1]){k.box(s*w-0.07,-0.05,-w-0.07,s*w+0.07,0.045,w+0.07);k.box(-w,-0.05,s*w-0.07,w,0.045,s*w+0.07)}return k.build()})(),solid,hatch);void rim;
  {const [x,z]=A.at(TRAP.x,TRAP.z);hatch.position.set(x,A.y+0.095,z);hatch.rotation.y=A.face(Math.atan2(TRAP.z,TRAP.x));pit.position.y=0.004}hatch.visible=false;root.add(hatch);

  /* ---------- arrows ---------- */
  const shaft=(()=>{const k=new Kit();k.mat(4,{color:[0.36,0.24,0.12]});k.box(-0.0055,-0.0055,-LEN/2,0.0055,0.0055,LEN/2);k.mat(5,{color:[0.30,0.30,0.31]});k.box(-0.012,-0.003,LEN/2-0.02,0.012,0.003,LEN/2+0.05);k.mat(6,{color:[0.52,0.10,0.06],y:0});for(const a of [0,TAU/3,TAU*2/3]){const x=Math.sin(a)*0.034,y=Math.cos(a)*0.034;k.quad([0,0,-LEN/2],[0,0,-LEN/2+0.15],[x,y,-LEN/2+0.12],[x,y,-LEN/2]);k.quad([0,0,-LEN/2+0.15],[0,0,-LEN/2],[x,y,-LEN/2],[x,y,-LEN/2+0.12])}return k.build()})();
  keep(shaft);const arrows=new THREE.InstancedMesh(shaft,solid,ARROWS);keep(arrows);arrows.count=0;arrows.frustumCulled=false;root.add(arrows);const L=[];
  const set=(i,q,t)=>{const u=clamp(t/q.sec,0,1),h=q.top,x=q.a.x+(q.b.x-q.a.x)*u,z=q.a.z+(q.b.z-q.a.z)*u,y=q.a.y+(q.b.y-q.a.y)*u+4*h*u*(1-u),vy=(q.b.y-q.a.y)+4*h*(1-2*u),d=Math.hypot(q.b.x-q.a.x,q.b.z-q.a.z)||1;arrows.setMatrixAt(i,M.compose(P.set(x,y,z),Q.setFromEuler(E.set(-Math.atan2(vy,d),Math.atan2(q.b.x-q.a.x,q.b.z-q.a.z),0,'YXZ')),S))};

  /* ---------- the leader's feather, and a place to stand ---------- */
  const plume=mesh((()=>{const k=new Kit();k.mat(6,{color:[0.86,0.30,0.02],y:0});const n=9,at=i=>{const t=i/n;return [0.10*t*t+0.03*t,0.52*Math.sin(t*1.45),0.05+0.42*t*t]};for(let i=0;i<n;i++){const a=at(i),b=at(i+1),w0=0.055*Math.sin(Math.PI*(0.12+i/n*0.82)),w1=0.055*Math.sin(Math.PI*(0.12+(i+1)/n*0.82));for(const s of [1,-1]){const q=[[a[0]-w0*s,a[1],a[2]],[a[0]+w0*s,a[1],a[2]],[b[0]+w1*s,b[1],b[2]],[b[0]-w1*s,b[1],b[2]]];k.quad(...q)}}return k.build()})());plume.visible=false;
  const ringMat=keep(new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,1.05,0.25),transparent:true,opacity:0.5,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false})),ring=mesh(new THREE.RingGeometry(0.42,0.52,36).rotateX(-Math.PI/2),ringMat);ring.visible=false;ring.renderOrder=4;let t=0;

  return {
    trap(k){hatch.visible=k>0;const e=ss(0,1,k),o=e+Math.sin(e*Math.PI)*0.12;for(const h of leaves)h.rotation.z=o*1.98},
    shoot(a,b,sec){if(L.length>=ARROWS)L.splice(0,1);const d=Math.hypot(b.x-a.x,b.z-a.z);L.push({a,b,sec,t:0,top:0.4+d*0.055})},
    get stuck(){return L.filter(q=>q.t>=q.sec).length},
    // (one that hit somebody is not left standing in the air)
    drop(x,z){let best=null,d=1.2;for(const q of L){const e=Math.hypot(q.b.x-x,q.b.z-z);if(e<d&&q.t>q.sec-0.3){d=e;best=q}}if(best)L.splice(L.indexOf(best),1)},
    feather(q){plume.visible=!!q;if(q){plume.position.set(q.x,q.y,q.z);plume.rotation.y=q.yaw}},
    place(q){ring.visible=!!q;if(q)ring.position.set(q.x,q.y,q.z)},
    clear(){L.length=0;arrows.count=0;hatch.visible=plume.visible=ring.visible=false},
    update(dt){t+=dt;ringMat.opacity=0.42+0.22*Math.sin(t*3.2);ring.scale.setScalar(1+0.06*Math.sin(t*3.2));if(!L.length&&!arrows.count)return;for(const [i,q] of L.entries()){q.t+=dt;set(i,q,q.t)}arrows.count=L.length;arrows.instanceMatrix.needsUpdate=true},
    dispose(){root.removeFromParent();for(const o of own)o.dispose?.()},
  };
}
