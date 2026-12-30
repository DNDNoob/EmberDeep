// What a Kirodon needs drawn that is not a person: the sand's hills and stones, the bars in the mouths, the flags on the Watch Tower, the red
// light, the rolls that say who still stands, dust (or, with the setting for it on, blood), stretchers, and the weapon in one's own hand.
//   createThings({arena,materials,light,scene,quality}) ->
//     {bars(open 0..1,only), plug(on), flags(n), beam({x,z}|null,dt), roll(rows,foot), hit(x,y,z,blood), stain(x,z), clear(), stretcher(i,{x,y,z,yaw}|null),
//      arm(name), hold(cam,{on,t,swing 0..1,block 0..1,walk}), update(dt,eye), dispose()}
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {arenaFloor,arenaBars,arenaPlug,arenaFlag,arenaRoll} from '../../assets/aritor-arena.js';
import {armModel} from '../../assets/held-things.js';
import {islandLit} from '../../island/standard.js';
import {ROOM_GLSL} from '../material.js';
import {SAND,SAND_Y,WALL,MOUTHS,TEGA} from './shape.js';
import {ARMS} from './script.js';
import {createHeldHands} from '../held-hands.js';
import {TAU,smoothstep as ss} from '../../lib/math.js';

const PUFFS=48,STAINS=120,FLAGS=60;
export function createThings({arena,materials,light,scene,quality='high',self=()=>null,compile=null}){
  const A=arena,group=new THREE.Group(),own=[],solid=materials.solid;group.name='arena-things';scene?.add(group);
  const mesh=(g,m=solid)=>{own.push(g);const q=new THREE.Mesh(g,m);group.add(q);return q},many=(g,n)=>{own.push(g);const q=new THREE.InstancedMesh(g,solid,n);own.push(q);q.count=0;q.frustumCulled=false;group.add(q);return q};
  const at=(q,r,a,y)=>{const [x,z]=A.world(r,a);q.position.set(x,A.y+y,z);q.rotation.y=A.face(a);return q};
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3(),E=new THREE.Euler();
  const set=(q,i,x,y,z,yaw,sx=1,sy=sx,sz=sx,pitch=0,roll=0)=>q.setMatrixAt(i,M.compose(P.set(x,y,z),Q.setFromEuler(E.set(pitch,yaw,roll,'YXZ')),S.set(sx,sy,sz)));

  const floor=mesh(arenaFloor());floor.position.set(A.x,A.y,A.z);floor.rotation.y=A.yaw;
  const barGeo=arenaBars();own.push(barGeo);const bars=MOUTHS.map(m=>{const q=new THREE.Mesh(barGeo,solid);group.add(q);at(q,SAND+0.45,m.a,0);q.userData.open=0;return q});
  const plug=mesh(arenaPlug());at(plug,SAND+2.35,MOUTHS[TEGA*2].a,0.02);
  const flags=many(arenaFlag(),FLAGS);

  // the rolls: a board of cloth on either side of the sand, its writing a picture
  const board=arenaRoll();own.push(board);const canvas=globalThis.document?.createElement('canvas')||null;let ink=null,tex=null,rolls=[];
  if(canvas){canvas.width=1024;canvas.height=544;ink=canvas.getContext('2d');tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
    const paper=new THREE.MeshStandardMaterial({map:tex,roughness:0.95});if(light)islandLit(paper,light.U,{taps:4});own.push(tex,paper);const sheet=new THREE.PlaneGeometry(6.2,3.28);sheet.rotateY(Math.PI);own.push(sheet);
    rolls=[Math.PI*0.9,Math.PI*0.1].map(a=>{const g=new THREE.Group();g.add(new THREE.Mesh(board,solid));const s=new THREE.Mesh(sheet,paper);s.position.set(0,1.8,-0.08);g.add(s);group.add(g);const [x,z]=A.world(SAND-0.28,a);g.position.set(x,A.y+WALL-3.55,z);g.rotation.y=A.face(a+Math.PI);g.visible=false;g.userData.down=0;return g})}
  let written='';
  const COLORS=['#8c1c14','#2f6a34','#5a2a72','#b9a468','#1c1a18'];

  // the red light from the tower
  const beamMat=new THREE.MeshBasicMaterial({color:new THREE.Color(3.4,0.10,0.05),transparent:true,opacity:0.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}),cone=new THREE.CylinderGeometry(0.02,1,1,28,1,true);cone.translate(0,-0.5,0);
  const beam=mesh(cone,beamMat);own.push(beamMat);beam.visible=false;beam.renderOrder=5;const poolMat=beamMat.clone();poolMat.opacity=0.42;own.push(poolMat);const disc=new THREE.CircleGeometry(2,32);disc.rotateX(-Math.PI/2);const pool=mesh(disc,poolMat);pool.visible=false;pool.renderOrder=4;const spot={x:0,z:0,k:0};

  // dust and blood
  const ball=c=>{const k=new Kit();k.mat(15,{color:c,ao:1});k.sphere(0,0,0,1,1,1,{seg:7,rings:5});return k.build()};
  const dust=many(ball([0.55,0.44,0.28]),PUFFS),blood=many(ball([0.20,0.006,0.006]),PUFFS),bits=[];
  const flat=(()=>{const k=new Kit();k.mat(15,{color:[0.10,0.009,0.008]});const n=40;for(let i=0;i<n;i++){const a=TAU*i/n,b=TAU*(i+1)/n,r=q=>0.72+0.13*Math.sin(q*3+1)+0.08*Math.sin(q*5)+0.05*Math.sin(q*11+2);k.quad([0,0,0],[Math.cos(b)*r(b),0,Math.sin(b)*r(b)],[Math.cos(a)*r(a),0,Math.sin(a)*r(a)],[0,0,0])}return k.build()})();
  const stains=many(flat,STAINS);let stainN=0;

  // a stretcher: two poles and a cloth
  const litter=(()=>{const k=new Kit();k.mat(4,{color:[0.20,0.13,0.07]});for(const s of [-1,1])k.box(s*0.3-0.025,-0.025,-1.25,s*0.3+0.025,0.025,1.25);k.mat(6,{color:[0.42,0.36,0.26],y:0});k.quad([-0.29,-0.02,0.9],[0.29,-0.02,0.9],[0.29,-0.02,-0.9],[-0.29,-0.02,-0.9]);k.quad([0.29,-0.03,0.9],[-0.29,-0.03,0.9],[-0.29,-0.03,-0.9],[0.29,-0.03,-0.9]);return k.build()})();own.push(litter);
  const litters=Array.from({length:5},()=>{const q=new THREE.Mesh(litter,solid);q.visible=false;group.add(q);return q});

  // one's own hand on the grip
  const armMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0.25,side:THREE.DoubleSide});if(light)islandLit(armMat,light.U,{taps:4,inside:materials.U&&{U:materials.U,glsl:ROOM_GLSL}});own.push(armMat);
  const hand=new THREE.Group(),turnG=new THREE.Group();hand.add(turnG);hand.visible=false;scene?.add(hand);let held=null,heldName='';const arms=new Map();
  const fist=(()=>{const g=new THREE.SphereGeometry(0.041,10,8);g.scale(0.85,1.05,1.2);const s=new THREE.CylinderGeometry(0.032,0.062,0.95,10);s.rotateX(Math.PI/2);s.translate(0,0,-0.5);const col=(q,c)=>{const n=q.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set(c,i*3);q.setAttribute('color',new THREE.BufferAttribute(a,3));return q};col(g,[0.52,0.32,0.21]);col(s,[0.10,0.075,0.055]);own.push(g,s);const q=new THREE.Group();q.add(new THREE.Mesh(g,armMat),new THREE.Mesh(s,armMat));return q})();hand.add(fist);
  // (that is the hand of somebody whose body is not here yet: with it, these are the very hands their friends see on them)
  const hands=createHeldHands({scene,light,inside:materials.U&&{U:materials.U,glsl:ROOM_GLSL},self,compile});
  // a small round shield on the other arm, for the one weapon that goes with it
  const guard=new THREE.Group();guard.visible=false;scene?.add(guard);let plate=null;

  const api={
    group,hand,
    // every mouth, or only one of them (index in MOUTHS)
    bars(open,only){for(const [i,q] of bars.entries())if(only===undefined||only===i)q.userData.open=open},
    plug(on){plug.visible=on},
    flags(n){n=Math.min(FLAGS,n);if(n===flags.count)return;for(let i=flags.count;i<n;i++){const a=i*2.4,y=7.5+i*0.34,r=5.25-(y-3.4)*0.038;set(flags,i,A.x+Math.cos(a)*r,A.y+y,A.z+Math.sin(a)*r,-a,1.5)}flags.count=n;flags.instanceMatrix.needsUpdate=true},
    beam(p,dt){spot.k+=((p?1:0)-spot.k)*Math.min(1,dt*5);if(p){const d=Math.hypot(p.x-spot.x,p.z-spot.z),k=spot.k<0.1||d>40?1:Math.min(1,dt*5);spot.x+=(p.x-spot.x)*k;spot.z+=(p.z-spot.z)*k;spot.y=p.y}
      beam.visible=pool.visible=spot.k>0.02;if(!beam.visible)return;const T=[A.x,A.y+34.5,A.z],dx=spot.x-T[0],dy=(spot.y??A.y)-T[1],dz=spot.z-T[2],l=Math.hypot(dx,dy,dz);beam.position.set(...T);beam.scale.set(2,l,2);beam.quaternion.setFromUnitVectors(P.set(0,-1,0),S.set(dx/l,dy/l,dz/l));beamMat.opacity=0.16*spot.k;poolMat.opacity=0.42*spot.k;pool.position.set(spot.x,(spot.y??A.y)+0.12,spot.z)},
    // rows: [{name,up,points}] by school; foot: a line under them. null rolls it up again
    roll(rows,foot=''){for(const g of rolls)g.userData.down=rows?1:0;if(!rows||!ink)return;const key=JSON.stringify([rows,foot]);if(key===written)return;written=key;
      ink.fillStyle='#cbb98f';ink.fillRect(0,0,1024,544);ink.strokeStyle='#7a6238';ink.lineWidth=8;ink.strokeRect(10,10,1004,524);ink.textBaseline='middle';
      const step=rows.length>3?82:128,h=rows.length>3?28:40;rows.forEach((r,i)=>{const y=(rows.length>3?62:92)+i*step,C=r.ink||COLORS[i],n=r.of||20,w=480/n;ink.fillStyle=C;ink.fillRect(34,y-h,56,h*2);ink.fillStyle='#2a1c10';ink.font='bold 50px Georgia,serif';ink.textAlign='left';ink.fillText(r.name,112,y);ink.fillStyle=C;for(let k=0;k<n;k++){ink.globalAlpha=k<r.up?1:0.13;ink.fillRect(372+k*w,y-h*0.72,w*0.63,h*1.44)}ink.globalAlpha=1;ink.fillStyle='#2a1c10';ink.textAlign='right';ink.fillText(String(r.points),988,y)});
      ink.textAlign='center';ink.font='bold 54px Georgia,serif';ink.fillText(foot,512,488);tex.needsUpdate=true},
    hit(x,y,z,red,n=5){for(let i=0;i<n;i++){if(bits.length>=PUFFS*2)break;const a=Math.random()*TAU,v=0.6+Math.random()*1.6;bits.push({x,y,z,vx:Math.cos(a)*v,vy:red?0.6+Math.random()*1.6:0.4+Math.random()*0.8,vz:Math.sin(a)*v,t:0,red,s:red?0.018+Math.random()*0.026:0.05+Math.random()*0.09,life:red?0.6:0.8+Math.random()*0.5})}},
    stain(x,z,k=1){const i=stainN++%STAINS;set(stains,i,x,A.ground(x,z,A.y+3)+0.022+(i%7)*0.001,z,i*1.7,(0.35+((i*37)%10)*0.05)*k);stains.count=Math.min(STAINS,stainN);stains.instanceMatrix.needsUpdate=true},
    clear(){stainN=stains.count=0;bits.length=0;flags.count=0},
    stretcher(i,q){const o=litters[i];o.visible=!!q;if(q){o.position.set(q.x,q.y,q.z);o.rotation.y=q.yaw}},
    arm(name){if(name)hands.want();if(name===heldName)return;heldName=name;if(held)turnG.remove(held);held=null;if(!name)return;let q=arms.get(name);if(!q){const g=armModel(name);own.push(g);q=new THREE.Mesh(g,armMat);arms.set(name,q)}turnG.add(held=q);if(ARMS[name]?.shield&&!plate){const g=armModel('roundshield');g.rotateY(Math.PI);own.push(g);guard.add(plate=new THREE.Mesh(g,armMat))}},
    // in front of the camera: swing 0..1 through a blow (or -1), block 0..1, walk a stride
    hold(cam,{on,swing=-1,block=0,walk=0,t=0}){hand.visible=!!on&&!!held;guard.visible=hand.visible&&!!ARMS[heldName]?.shield;if(!hand.visible){hands.hide();return}const bow=ARMS[heldName]?.style==='bow',staff=ARMS[heldName]?.style==='staff',b=ss(0,1,block);
      let x=0.26,y=-0.255,z=-0.50,pitch=0.95,yaw=0.12,roll=-0.12;y+=Math.sin(t*1.7)*0.006+Math.abs(Math.sin(walk))*0.018;x+=Math.cos(walk)*0.010;
      if(bow){const aim=swing>=0?ss(0,0.2,swing)*(1-ss(0.6,0.9,swing)):0;x=-0.20;y=-0.17+Math.sin(t*1.7)*0.005+Math.abs(Math.sin(walk))*0.014;z=-0.62;pitch=-0.22*(1-aim);yaw=-0.62*(1-aim);roll=0.30;if(swing>=0){const draw=ss(0,0.40,swing)*(1-ss(0.42,0.48,swing)),up=ss(0,0.2,swing)*(1-ss(0.7,1,swing));x+=0.06*up;y+=0.03*up;z-=0.09*draw-0.05*ss(0.42,0.5,swing)*(1-ss(0.5,0.75,swing));roll-=0.22*up}}
      else if(staff){pitch=0.22;yaw=0.06;y=-0.275;if(swing>=0){const back=ss(0,0.3,swing)*(1-ss(0.3,0.5,swing)),out=ss(0.3,0.5,swing)*(1-ss(0.6,1,swing));z+=back*0.20-out*0.46;pitch-=out*0.12;x-=out*0.10}}
      else if(swing>=0){const back=ss(0,0.32,swing)*(1-ss(0.32,0.46,swing)),cut=ss(0.32,0.54,swing)*(1-ss(0.68,1,swing));pitch+=back*0.75-cut*1.35;yaw+=back*-0.35+cut*0.75;roll+=back*-0.25+cut*0.75;x+=back*0.08-cut*0.34;y+=back*0.16-cut*0.02;z-=cut*0.22}
      x+=(0.02-x)*b*0.8;y+=(-0.17-y)*b;z+=(-0.46-z)*b;pitch+=(0.42-pitch)*b;yaw+=((bow?0.5:staff?1.35:1.12)-yaw)*b;roll+=(0-roll)*b;
      P.set(x,y,z).applyQuaternion(cam.quaternion);hand.position.copy(cam.position).add(P);hand.quaternion.copy(cam.quaternion).multiply(Q.setFromEuler(E.set(0,Math.PI,0)));turnG.rotation.set(-pitch,-yaw,-roll,'YXZ');
      if(guard.visible){const out=swing>=0?ss(0.25,0.5,swing)*(1-ss(0.6,1,swing)):0;P.set(-0.44+0.34*b-0.06*out,-0.46+0.24*b-0.05*out+Math.abs(Math.sin(walk))*0.014+Math.sin(t*1.7+1)*0.005,-0.60).applyQuaternion(cam.quaternion);guard.position.copy(cam.position).add(P);guard.quaternion.copy(cam.quaternion).multiply(Q.setFromEuler(E.set(0.10-0.08*b,0.34-0.30*b+0.3*out,0.10,'YXZ')));guard.updateMatrixWorld(true)}
      // (the arm runs back to an elbow that stays where it is, below the eye)
      P.set(bow?x+0.62:x-0.40,-0.66-y,z-0.16);fist.quaternion.setFromUnitVectors(S.set(0,0,-1),P.normalize());
      hand.updateMatrixWorld(true);fist.visible=!hands.hold(cam,heldName,{at:hand.position,turn:turnG,swing,block,guard:guard.visible?guard:null,bow:bow?held:null})},
    update(dt,eye){
      const d=Math.hypot(eye.x-A.x,eye.z-A.z),up=eye.y-A.y>12;group.visible=d<(up?900:170);if(!group.visible)return;
      for(const q of bars){const y=q.position.y-A.y,to=q.userData.open*3.35;if(Math.abs(y-to)>1e-3)q.position.y=A.y+(to>y?Math.min(to,y+dt*1.1):Math.max(to,y-dt*3.2));q.visible=y<3.3}
      for(const g of rolls){const k=g.userData.k??0,to=g.userData.down,n=to>k?Math.min(1,k+dt/2.4):Math.max(0,k-dt/1.6);g.userData.k=n;g.visible=n>0.01;const e=ss(0,1,n);g.scale.set(1,Math.max(0.02,e),1);g.position.y=A.y+WALL-0.05-3.5*e}
      let i=0,j=0;for(let k=bits.length-1;k>=0;k--){const b=bits[k];b.t+=dt;if(b.t>b.life){bits.splice(k,1);continue}b.vy-=dt*(b.red?6:0.9);b.x+=b.vx*dt;b.y=Math.max(A.y+SAND_Y,b.y+b.vy*dt);b.z+=b.vz*dt;if(!b.red){b.vx*=1-dt*2;b.vz*=1-dt*2}const u=b.t/b.life,s=b.red?b.s:b.s*(1+u*1.6)*(1-u*u);if(b.red){if(i<PUFFS)set(blood,i++,b.x,b.y,b.z,0,s,s*1.3,s)}else if(j<PUFFS)set(dust,j++,b.x,b.y,b.z,0,s,s*0.7,s)}
      blood.count=i;dust.count=j;if(i)blood.instanceMatrix.needsUpdate=true;if(j)dust.instanceMatrix.needsUpdate=true;
    },
    dispose(){group.removeFromParent();hand.removeFromParent();guard.removeFromParent();hands.dispose();for(const o of own)o.dispose?.()},
  };
  return api;
}
