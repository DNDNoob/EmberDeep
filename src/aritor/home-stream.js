// Houses opening round the player (homes.js): within 40 m of a door its floor plan, walls, floor and furniture are made, a slice a frame,
// and past 70 m dropped again (never while you stand in it). Walls replace the lot's box in one step, when all of it is there. A door swings
// by itself as you walk up to it and shuts behind you; only then, or while you are inside, is the room drawn, lit and lived in.
//   createHomes({P,materials,quality}) -> {addTo(scene),update(dt,eye,frame),flush(eye),at(x,z),onDoor,stats,dispose()}
import * as THREE from 'three';
import {Kit} from '../assets/aritor-kit.js';
import {homeModel,doorLeaf} from '../assets/aritor-homes.js';
import {homeOf,homePlan,homePhysics,openHome,closeHome,lotToWorld,lotLocal,T} from './homes.js';
import {chunkAt,CHUNK,CHUNKS,WORLD} from './config.js';
import {LOT} from './plan.js';

const MAKE=40,KEEP=70,MAX=56;
export const homeRoom=h=>1+(Math.abs(Math.round(h.x*0.19)+Math.round(h.z*0.23)*2))%4;
export function createHomes({P,materials}){
  const group=new THREE.Group(),made=new Map(),doors=new Map(),U=materials.U;group.name='homes';
  P.answering??=new Set();   // lots whose people are at the door just now, for somebody else than the player (events/census.js)
  const stats={built:0,disposed:0,alive:0};
  let job=null,wait=0,want=[],inside=null;
  const dayKit=new Kit(),nightKit=new Kit();   // kept from house to house: new arrays every time made most of the garbage, and its pauses
  const doorAt=h=>lotToWorld(h,h.doorX,-h.d/2);
  const within=(h,x,z,m=0)=>{const [lx,lz]=lotLocal(h,x,z);return Math.abs(lx)<h.w/2+m&&Math.abs(lz)<h.d/2+m};
  // the lots whose doors are near, nearest first
  const look=eye=>{
    want=[];
    for(let j=Math.floor((eye.z-MAKE-20-WORLD.z0)/CHUNK);j<=(eye.z+MAKE+20-WORLD.z0)/CHUNK;j++)for(let i=Math.floor((eye.x-MAKE-20-WORLD.x0)/CHUNK);i<=(eye.x+MAKE+20-WORLD.x0)/CHUNK;i++){
      if(i<0||j<0||i>=CHUNKS||j>=CHUNKS)continue;const [start,n]=P.lotsOf[j*CHUNKS+i]||[0,0];
      for(let q=start;q<start+n;q++){
        const o=q*LOT,L=P.lots;if(Math.abs(L[o]-eye.x)>MAKE+20||Math.abs(L[o+1]-eye.z)>MAKE+20||made.has(q))continue;
        const h=homeOf(P,q);if(!h)continue;const [x,z]=doorAt(h),d=Math.hypot(x-eye.x,z-eye.z);if(d<MAKE)want.push([d,h]);
      }
    }
    want.sort((a,b)=>a[0]-b[0]);
    for(const [i,e] of made){const [x,z]=doorAt(e.h);e.d=Math.hypot(x-eye.x,z-eye.z);if(e.d>KEEP&&!within(e.h,eye.x,eye.z,1))drop(i)}
  };
  function*make(h){
    const p=homePlan(h);yield;const phys=homePhysics(h,P);yield;
    const day=dayKit.reset(),night=nightKit.reset();yield* homeModel(day,night,h);
    const g=yield* day.buildSteps();const n=night.count?yield* night.buildSteps():null;
    return {p,phys,g,n};
  }
  const done=(h,r)=>{
    const mesh=new THREE.Mesh(r.g,materials.solid);mesh.matrixAutoUpdate=false;mesh.visible=false;group.add(mesh);
    let sleep=null;if(r.n){sleep=new THREE.Mesh(r.n,materials.solid);sleep.matrixAutoUpdate=false;sleep.visible=false;group.add(sleep)}
    openHome(P,h,r.phys);made.set(h.i,{h,p:r.p,phys:r.phys,mesh,sleep,lived:false,d:0});stats.built++;
  };
  const live=(e,on)=>{
    if(e.lived===on)return;e.lived=on;
    for(const s of e.phys.spots){const c=chunkAt(s.x,s.z);if(c<0)continue;if(on)P.props[c].push(s);else{const i=P.props[c].indexOf(s);if(i>=0)P.props[c].splice(i,1)}}
    if(e.phys.spots.length)P.stale=true;
  };
  const shut=i=>{const q=doors.get(i);if(!q)return;for(const m of q.leaves){group.remove(m);m.geometry.dispose()}U.uGone.value[q.slot].set(0,-999,0,0);doors.delete(i)};
  const drop=i=>{
    const e=made.get(i);if(!e)return;shut(i);live(e,false);closeHome(P,e.h,e.phys);
    for(const m of [e.mesh,e.sleep])if(m){group.remove(m);m.geometry.dispose()}
    made.delete(i);stats.disposed++;
  };
  // two leaves hung on the jambs, standing where the merged house had them
  const hang=e=>{
    const h=e.h,used=new Set([...doors.values()].map(q=>q.slot));let slot=0;while(used.has(slot))slot++;if(slot>7)return null;
    const [x,z]=lotToWorld(h,h.doorX,-h.d/2+0.22);U.uGone.value[slot].set(x,h.floorY,z,h.open/2+0.09);
    const leaves=[-1,1].map(side=>{const m=new THREE.Mesh(doorLeaf(h,side),materials.solid),[px,pz]=lotToWorld(h,h.doorX+side*h.open/2,-h.d/2+0.22);
      m.position.set(px,h.floorY,pz);m.rotation.y=h.yaw;m.userData.side=side;group.add(m);return m});
    const q={slot,leaves,a:0,open:false};doors.set(h.i,q);return q;
  };
  const self={
    group,stats,made,doors,onDoor:null,
    addTo(scene){scene.add(group)},
    at(x,z){for(const e of made.values())if(Math.abs(e.h.x-x)<20&&Math.abs(e.h.z-z)<20&&within(e.h,x,z))return e.h;return null},
    update(dt,eye,frame){
      if((wait-=dt)<=0){wait=0.25;look(eye)}
      // building, within the frame's budget
      if(!job){while(want.length&&made.has(want[0][1].i))want.shift();
        if(want.length){const [d,h]=want.shift();
          if(made.size>=MAX){let far=null,fd=d;for(const [i,e] of made)if(e.d>fd&&!within(e.h,eye.x,eye.z,1)){fd=e.d;far=i}if(far!==null)drop(far)}
          if(made.size<MAX)job={h,gen:make(h)}}}
      const until=performance.now()+1.2;
      while(job&&(!frame?.spent)&&performance.now()<until){const r=job.gen.next();if(r.done){done(job.h,r.value);job=null}}
      // doors
      inside=null;let show=null;
      for(const [i,e] of made){
        const h=e.h;if(Math.abs(h.x-eye.x)>25||Math.abs(h.z-eye.z)>25){if(doors.has(i))shut(i);e.mesh.visible=false;if(e.sleep)e.sleep.visible=false;live(e,false);continue}
        const [lx,lz]=lotLocal(h,eye.x,eye.z),here=Math.abs(lx)<h.w/2&&Math.abs(lz)<h.d/2,fz=lz+h.d/2;
        if(here)inside=e;
        // 0.9 m from the doorway, from either side; it stays open a little farther off
        const reach=Math.hypot(Math.max(0,Math.abs(lx-h.doorX)-h.open/2),fz-(here?e.p.zf:0)),level=Math.abs(eye.y-h.floorY-1.6)<2;
        let q=doors.get(i);const near=level&&reach<(q?.open?1.6:1.15)||P.answering.has(i);
        // the merged house's door is one-sided: from inside, a shut door is drawn by these too
        if((near||here)&&!q)q=hang(e);
        if(q){
          if(near!==q.open){q.open=near;const [x,z]=doorAt(h);self.onDoor?.(near,x,h.floorY,z)}
          q.a=Math.max(0,Math.min(1,q.a+(q.open?dt*2.4:-dt*1.6)));
          const a=q.a*q.a*(3-2*q.a)*1.75;for(const m of q.leaves){m.rotation.y=h.yaw+m.userData.side*a;m.updateMatrix()}
          if(!q.open&&q.a<=0&&!here){shut(i);q=null}
        }
        const seen=here||!!q;e.mesh.visible=seen;if(e.sleep)e.sleep.visible=seen&&U.uLit.value>0.7;live(e,seen);
        if(seen&&(!show||here||reach<show.reach))show={e,reach:here?-1:reach};
      }
      if(show){const {h,p}=show.e,room=homeRoom(h),[cx,cz]=lotToWorld(h,p.cx,(p.z0+p.z1)/2);
        P.homeLight={lamps:p.lamps.map(([x,y,z,k])=>{const [wx,wz]=lotToWorld(h,x,z);return [wx,h.floorY+y,wz,room*16+k*1.7]}),
          at:new THREE.Vector4(cx,h.floorY,cz,room),box:new THREE.Vector4(Math.cos(h.yaw),Math.sin(h.yaw),p.width/2,p.depth/2)}}
      else P.homeLight=null;
      P.homeIn=inside?.h||null;P.homeAt=self.at;stats.alive=made.size;
    },
    // all that is near at once (behind a loading screen, or for pictures)
    flush(eye){job=null;look(eye);for(const [,h] of want.slice(0,MAX-made.size)){const it=make(h);let r;do r=it.next();while(!r.done);done(h,r.value)}want=[];stats.alive=made.size},
    dispose(){job=null;for(const i of [...made.keys()])drop(i);P.homeLight=P.homeIn=P.homeAt=null},
  };
  return self;
}
