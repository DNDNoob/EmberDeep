// The way down and the hall at the bottom, as they look. Placement only: the path and the hall's plan are deep.js, the elevator is src/assets/kart-deep.js.
import * as THREE from 'three';
import {glow} from '../lib/materials.js';
import {oldElevatorModel,deepGateModel} from '../assets/kart-deep.js';
import {DEEP,MOUTH,HALL,fromHall} from './deep.js';
import {VERGE,road} from './track.js';

/** {group, gate, lift, keep}: the tunnel and hall (hidden until somebody is in them), the frame that stands in the gap, the elevator and the box round it. */
export function buildUnder(){
  const g=new THREE.Group(),pos=[],col=[],idx=[];g.visible=false;
  const vert=(x,y,z,v)=>{pos.push(x,y,z);col.push(v,v,v);return pos.length/3-1},quad=(a,b,c,d)=>idx.push(a,b,c,b,d,c);
  // the bore: a round-topped tunnel, a bright rib every few meters, two lines of lamps along the floor
  const W=5.3,H=4.9,ARC=[[-W,0],[-W,1.5],[-W*0.93,2.7],[-W*0.7,3.9],[-W*0.36,H*0.94],[0,H],[W*0.36,H*0.94],[W*0.7,3.9],[W*0.93,2.7],[W,1.5],[W,0]],at=i=>{const q=DEEP.road(Math.max(0,i));if(i<0){q.x+=q.tx*i;q.z+=q.tz*i}return q};
  const ring=(i,v,pull=0)=>{const q=at(i),row=[];for(const [d,h] of ARC){const k=1-pull;row.push(vert(q.x-q.tz*d*k,q.y+h*k,q.z+q.tx*d*k,v*(0.55+0.45*h/H)))}return row};
  for(let i=-16;i<DEEP.N-1;i+=2){const rib=((i/2)%5+5)%5===0,v=rib?0.95:0.13+0.05*((i/2)%2?1:0),a=ring(i,v,rib?0.05:0),b=ring(Math.min(DEEP.N-1,i+(rib?0.7:2)),v,rib?0.05:0);for(let k=0;k<ARC.length-1;k++)quad(a[k],a[k+1],b[k],b[k+1]);if(rib){const c=ring(i+0.7,0.13),e=ring(Math.min(DEEP.N-1,i+2),0.13);for(let k=0;k<ARC.length-1;k++)quad(c[k],c[k+1],e[k],e[k+1])}}
  const lane=(d0,d1,v,lift,every=1)=>{for(let i=-16,n=0;i<DEEP.N-1;i+=2,n++){if(n%every)continue;const s=[i,Math.min(DEEP.N-1,i+2)].map(j=>{const q=at(j);return [d0,d1].map(d=>vert(q.x-q.tz*d,q.y+lift,q.z+q.tx*d,typeof v==='function'?v(n):v))});quad(s[0][0],s[0][1],s[1][0],s[1][1])}};
  lane(-W,W,n=>n%2?0.2:0.16,0);lane(-0.12,0.12,0.8,0.02,3);lane(-W+0.25,-W+0.5,0.9,0.03,2);lane(W-0.5,W-0.25,0.9,0.03,2);
  // the hall
  const wall=(a,b,y0,y1,v)=>{const p=fromHall(...a),q=fromHall(...b);quad(vert(p.x,HALL.y+y0,p.z,v),vert(q.x,HALL.y+y0,q.z,v),vert(p.x,HALL.y+y1,p.z,v*1.4),vert(q.x,HALL.y+y1,q.z,v*1.4))},slab=(x0,z0,x1,z1,y,v)=>{const p=[[x0,z0],[x1,z0],[x0,z1],[x1,z1]].map(q=>fromHall(...q));quad(...p.map(q=>vert(q.x,HALL.y+y,q.z,v)))};
  const {w,d,h}=HALL;for(let i=0;i<10;i++)for(let j=0;j<12;j++)slab(-w+i*w/5,-j*d/12,-w+(i+1)*w/5,-(j+1)*d/12,0,(i+j)%2?0.34:0.1);slab(-w,0,w,-d,h,0.06);
  for(const s of [-1,1]){wall([s*w,0],[s*w,-d],0,h,0.12);for(let j=0;j<5;j++){const z=-1.6-j*4;wall([s*(w-0.02),z],[s*(w-0.02),z-0.7],0,h,0.62);slab(s*(w-0.02),z,s*(w-0.5),z-0.7,0.02,0.7)}wall([s*W,0],[s*w,0],0,h,0.14);wall([s*2.42,-d],[s*w,-d],0,h,0.16)}
  wall([-W,0],[W,0],H-0.1,h,0.14);wall([-2.5,-d],[2.5,-d],4.4,h,0.16);
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));bg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));bg.setIndex(idx);bg.computeVertexNormals();const shell=new THREE.Mesh(bg,glow({vertexColors:true,side:THREE.DoubleSide,unique:true}));shell.frustumCulled=false;g.add(shell);
  const lift=oldElevatorModel(),p=fromHall(HALL.lift[0],HALL.lift[1]);lift.position.set(p.x,HALL.y,p.z);lift.rotation.y=HALL.ry;g.add(lift);const lamp=new THREE.PointLight(0xffd9a0,30,16,1.6),l=fromHall(0,-HALL.d+3.4);lamp.position.set(l.x,HALL.y+4.6,l.z);g.add(lamp);
  // the elevator is the one thing down there that is not made of characters
  lift.updateMatrixWorld(true);const [bx,by,bz]=lift.userData.box,keep={m:new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().makeTranslation(0,-by-0.04,0.85),lift.matrix.clone().invert()),h:new THREE.Vector3(bx,by,bz)};
  const gate=deepGateModel(),q=road(MOUTH.i,VERGE+0.7);gate.position.set(q.x,q.y,q.z);gate.rotation.y=Math.atan2(q.tz,-q.tx);gate.visible=false;
  g.traverse(m=>{m.userData.noAO=true});return {group:g,gate,lift,keep};
}
