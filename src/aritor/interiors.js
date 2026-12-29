// What stands inside the shops and taverns (docs/aritor.md "Stores"): furniture and goods streamed round the player, built in slices well
// ahead of arrival, and their lamps. The walls, floor and front are part of the house chunk, so nothing is ever seen through while loading.
//   createInteriors({P,materials,quality}) -> {addTo(scene),update(dt,t,eye,W,frame),flush(eye,W),stats,dispose()}
import * as THREE from 'three';
import {Kit} from '../assets/aritor-kit.js';
import {storeFurniture,brush} from '../assets/aritor-interiors.js';
import {tavernTap} from './nimroot-rooms.js';
import {roomRoot} from '../assets/aritor-nimroot.js';
import {storePlan,storeToWorld,roomId} from './stores.js';

const SHOW={low:30,medium:45,high:55},AHEAD=18,CACHE=40;
export function createInteriors({P,materials,quality='high'}){
  const stores=P.stores||[],made=new Map(),group=new THREE.Group(),R=SHOW[quality]??45,U=materials.U;group.name='interiors';
  let job=null,wait=0,near=[];const stats={built:0,disposed:0,alive:0};
  const kit=new Kit();   // one builder, kept: new arrays for every room made most of the garbage, and its pauses
  const dist=(s,e)=>Math.hypot(s.x-e.x,s.z-e.z,(s.floorY-e.y)*2)-Math.max(s.w,s.d)/2;
  function*make(s){const k=kit.reset();yield*storeFurniture(k,s);const n=s.kind==='tavern'&&tavernTap(storePlan(s),s.seed);if(n){k.push({x:s.x,y:s.floorY,z:s.z,yaw:s.yaw});roomRoot(brush(k,s,true),n,s.seed);k.pop()}const g=yield*k.buildSteps();const m=new THREE.Mesh(g,materials.solid);m.matrixAutoUpdate=false;return m}
  const drop=s=>{const m=made.get(s);group.remove(m);m.geometry.dispose();made.delete(s);stats.disposed++};
  const done=(s,m)=>{made.set(s,m);group.add(m);stats.built++;job=null};
  // which stores matter now, their meshes, and the lamps: the nearest few light their own rooms and spill a little onto the street
  const look=(e,W)=>{
    near=[];for(const s of stores){if(Math.abs(s.x-e.x)>R+AHEAD+20||Math.abs(s.z-e.z)>R+AHEAD+20)continue;const d=dist(s,e);if(d<R+AHEAD)near.push([d,s])}
    near.sort((a,b)=>a[0]-b[0]);
    for(const [s,m] of made){const d=dist(s,e);m.visible=d<R;if(d>R+AHEAD+25)drop(s)}
    let n=0;const spill=[],at=P.storeAt?.(e.x,e.z),home=P.homeLight;
    // the house you are in, or looking into, lights first (home-stream.js)
    if(home)for(const [x,y,z,w] of home.lamps)U.uRoomLamp.value[n++].set(x,y,z,w);
    if(at){const i=near.findIndex(q=>q[1]===at);if(i>0)near.unshift(...near.splice(i,1))}
    for(const [d,s] of near){
      if(d>R)break;const p=storePlan(s),id=roomId(s),k=p.tav?1:0.8;
      for(const [lx,ly,lz,str] of p.lamps){if(n>=12)break;const [x,z]=storeToWorld(s,lx,lz);U.uRoomLamp.value[n++].set(x,s.floorY+ly,z,id*16+str*k*2.0)}
      if(spill.length<4){const [x,z]=storeToWorld(s,p.doorX,-s.d/2-0.7);spill.push([x,s.floorY+2.1,z,p.tav?0.6:0.3])}
      if(n>=12&&spill.length>=4)break;
    }
    while(n<12)U.uRoomLamp.value[n++].set(0,-999,0,0);
    if(W)W.extraLamps=spill;
    // the store whose visitors are indoors: the one you are in, or the nearest
    const s=at||(near[0]&&near[0][0]<10?near[0][1]:null);
    if(home&&!at){U.uRoomAt.value.copy(home.at);U.uRoomBox.value.copy(home.box)}
    else if(s){const p=storePlan(s);U.uRoomAt.value.set(s.x,s.floorY,s.z,roomId(s));U.uRoomBox.value.set(Math.cos(s.yaw),Math.sin(s.yaw),p.ix,p.iz)}else U.uRoomAt.value.w=0;
  };
  const next=()=>near.find(q=>!made.has(q[1]))?.[1];
  return {
    group,stats,
    addTo(scene){scene.add(group)},
    update(dt,t,eye,W,frame){
      if((wait-=dt)<=0||dt===0){wait=0.2;look(eye,W)}
      if(!job){const s=next();if(!s)return;
        if(made.size>=CACHE){let far=null,d=-1;for(const q of made.keys()){const v=dist(q,eye);if(v>d){d=v;far=q}}if(dist(s,eye)>=d)return;drop(far)}
        job={s,gen:make(s)}}
      const until=performance.now()+1.5;
      while(job&&!frame?.spent&&performance.now()<until){const r=job.gen.next();if(r.done){const {s}=job;done(s,r.value);r.value.visible=dist(s,eye)<R;if(frame)frame.spent=true}}
      stats.alive=made.size;
    },
    // build all that is near at once (behind a loading screen, or for pictures and tests)
    flush(eye,W){job=null;look(eye,W);for(const [d,s] of near){if(made.has(s)||d>R||made.size>=CACHE)continue;const it=make(s);let r;do r=it.next();while(!r.done);done(s,r.value)}stats.alive=made.size},
    dispose(){job=null;for(const s of [...made.keys()])drop(s);U.uRoomAt.value.w=0},
  };
}
