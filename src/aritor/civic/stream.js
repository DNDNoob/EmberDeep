// The civic buildings' insides (docs/aritor.md "Civic buildings"): made in slices as the player comes near, dropped when far, their lamps lit
// and the cells' barred doors hung. The outsides are places.js's.   createCivic({P,materials}) -> {addTo(scene),update(dt,eye,frame),flush(eye),dispose(),stats}
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {civicInterior,cellDoor} from '../../assets/aritor-civic.js';
import {palaceLeaf} from '../../assets/aritor-palace.js';
import {poolWater} from './water.js';

const MAKE=35,SHOW=55,KEEP=95;
export function createCivic({P,materials}){
  const group=new THREE.Group(),made=new Map(),U=materials.U,kit=new Kit(),stats={built:0,disposed:0};group.name='civic';
  let job=null,door=null;
  const dist=(b,e)=>Math.max(0,Math.hypot(b.x-e.x,b.z-e.z)-Math.hypot(b.w,b.d)/2);
  function*make(b){const k=kit.reset();yield*civicInterior(k,b);const g=yield*k.buildSteps();const m=new THREE.Mesh(g,materials.solid);m.matrixAutoUpdate=false;return m}
  const doorGeo=w=>door||(door=cellDoor(new Kit(),w).build());
  const done=(b,mesh)=>{
    const doors=b.cells.map(c=>{const m=new THREE.Mesh(doorGeo(c.door.w),materials.solid),d=c.door,h=d.w/2;
      m.position.set(d.x-Math.cos(d.yaw)*h,c.y,d.z+Math.sin(d.yaw)*h);m.userData.door=d;group.add(m);return m});
    const pools=poolWater(b,U);if(pools)group.add(pools);
    group.add(mesh);made.set(b,{mesh,doors,pools});stats.built++;
  };
  // what lies under a building shows to whoever is down there, or stands by a hole that leads to it
  const shown=(b,d,eye)=>{if(!b.def.deep)return d<SHOW;if(P.civicAt(eye.x,eye.z,eye.y)===b)return true;return P.civicAt(eye.x,eye.z)===b.top&&(b.top.def.holes||[]).some(h=>{const [x,z]=b.local(eye.x,eye.z);return Math.hypot(x-(h.x0+h.x1)/2,z-(h.z0+h.z1)/2)<8})};
  const drop=b=>{const e=made.get(b);group.remove(e.mesh);e.mesh.geometry.dispose();for(const m of e.doors)group.remove(m);if(e.pools){group.remove(e.pools);e.pools.dispose()}made.delete(b);stats.disposed++};
  // the lamps of the building the eye is in take the rooms' slots; a near one has what is left free
  // the floor of the storey the eye is on, so that whoever stands there is lit by its room
  const floorOf=(b,x,z,y)=>b.def.rooms.reduce((v,r)=>!r.air&&(r.y||0)>v&&r.y<y-b.F-0.4&&x>r.x0-0.3&&x<r.x1+0.3&&z>r.z0-0.3&&z<r.z1+0.3?r.y:v,0);
  const light=eye=>{
    let near=null,best=20;for(const b of made.keys()){const d=dist(b,eye);if(d<=best){best=d;near=b}}
    const at=P.civicAt(eye.x,eye.z,eye.y);if(at)near=at;if(!near||!made.has(near))return;
    const L=U.uRoomLamp.value;let n=0;
    const lamps=near.def.lamps.map(([x,y,z,k,fire])=>{const i=near.def.rooms.findIndex(r=>y>=(r.y||0)&&y<=(r.y||0)+r.h+(r.dome||0)+(r.drum||0)+(r.vault||0)&&x>r.x0-0.1&&x<r.x1+0.1&&z>r.z0-0.1&&z<r.z1+0.1),[wx,wz]=near.world(x,z);
      return i<0?null:[wx,near.F+y,wz,near.roomId(i)*16+Math.min(7.9,k*2)+(fire?8:0)]}).filter(Boolean)
      .sort((a,c)=>Math.hypot(a[0]-eye.x,a[1]-eye.y,a[2]-eye.z)-Math.hypot(c[0]-eye.x,c[1]-eye.y,c[2]-eye.z));
    if(at){for(const l of lamps)if(n<12)L[n++].set(...l);while(n<12)L[n++].set(0,-999,0,0);
      const [cx,cz]=near.world(0,0);const [ex,ez]=near.local(eye.x,eye.z),yard=near.def.yard&&!near.def.rooms.some(r=>ex>r.x0-0.5&&ex<r.x1+0.5&&ez>r.z0-0.5&&ez<r.z1+0.5);
      U.uRoomAt.value.set(cx,near.F+floorOf(near,ex,ez,eye.y),cz,yard?0:near.base);U.uRoomBox.value.set(Math.cos(near.yaw),Math.sin(near.yaw),near.w/2-3,near.d/2-3)}
    // (seen from the street: the slots the shops left, and if those are too few, the ones of the shops furthest off)
    else{const own=Math.min(lamps.length,best<8?6:4);let free=L.findIndex(v=>v.y<-900);if(free<0)free=12;for(let i=Math.min(free,12-own);i<12;i++)n<lamps.length?L[i].set(...lamps[n++]):0}
  };
  // the leaves of a landmark's own great doors: always there, shut from afar, swung in for whoever comes near once the rooms behind are made
  const gates=(P.civic||[]).filter(b=>b.def.gate).map(b=>{const G=b.def.gate,[x,z]=b.world(0,G.z),leaves=[-1,1].map(s=>{const m=new THREE.Mesh(palaceLeaf(new Kit(),s,G).build(),materials.solid),[hx,hz]=b.world(s*G.half,G.z);m.position.set(hx,b.F,hz);m.matrixAutoUpdate=false;group.add(m);return {m,s}});return {b,x,z,G,leaves,a:-1}});
  const swing=(dt,eye)=>{for(const g of gates){const d=Math.hypot(g.x-eye.x,g.z-eye.z),to=d<g.G.near&&made.has(g.b)?1:0,a=g.a<0||!dt?to:to>g.a?Math.min(to,g.a+dt/2.2):Math.max(to,g.a-dt/2.8);
    for(const {m} of g.leaves)m.visible=d<330;if(a===g.a)continue;g.a=a;const e=a*a*(3-2*a);for(const {m,s} of g.leaves){m.rotation.y=g.b.yaw+s*1.62*e;m.updateMatrix()}}};
  const next=eye=>{let best=null,d=MAKE;for(const b of P.civic){if(made.has(b))continue;const q=dist(b,eye);if(q<d){d=q;best=b}}return best};
  return {
    group,stats,
    addTo(scene){scene.add(group)},
    update(dt,eye,frame){
      for(const [b,e] of made){const d=dist(b,eye);if(d>KEEP){drop(b);continue}
        e.mesh.visible=shown(b,d,eye);if(e.pools)e.pools.visible=e.mesh.visible&&d<30;const at=P.civicAt(eye.x,eye.z)===b;for(const m of e.doors){m.visible=at;const q=m.userData.door;m.rotation.y=q.yaw+(q.open?1.75:0);m.updateMatrix();m.matrixAutoUpdate=false}}
      if(!job){const b=next(eye);if(b)job={b,gen:make(b)}}
      const until=performance.now()+1.5;
      while(job&&!frame?.spent&&performance.now()<until){const r=job.gen.next();if(r.done){done(job.b,r.value);job=null;if(frame)frame.spent=true}}
      light(eye);swing(dt,eye);
    },
    flush(eye){job=null;for(const b of P.civic){if(made.has(b)||dist(b,eye)>MAKE)continue;const it=make(b);let r;do r=it.next();while(!r.done);done(b,r.value)}this.update(0,eye)},
    dispose(){job=null;for(const b of [...made.keys()])drop(b);door?.dispose();door=null;for(const g of gates)for(const {m} of g.leaves)m.geometry.dispose()},
  };
}
