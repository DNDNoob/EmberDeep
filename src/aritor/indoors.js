// What can be seen while the eye is inside a store or a home: the room round it, and the city only through the front's door and windows.
// Everything else is left out of the color and lake passes (world.js), and people out there are not drawn (life.js). Shadows keep all their
// casters, so nothing seen outside changes; the wider cascades just refresh in turn. Nothing is culled with the eye in or before the doorway.
//   createIndoors({P,homes}) -> {update(eye) -> the gate or null}
//   gate: person(x,y,z) · hide(cam,scene) -> the frustum for the land and lake · restore()
import * as THREE from 'three';
import {storePlan} from './stores.js';
import {homePlan} from './homes.js';

const PAD=0.2,DEEP=0.3;   // openings are taken a little wide; this far inside the front face still counts as outside
export function createIndoors({P,homes}){
  const V=()=>new THREE.Vector3(),planes=()=>new THREE.Frustum(...[0,1,2,3,4,5].map(()=>new THREE.Plane(V().set(0,1,0),1e9)));
  const all=planes(),view=planes(),camF=new THREE.Frustum(),M=new THREE.Matrix4(),room=new THREE.Box3(),box=new THREE.Box3(),ball=new THREE.Sphere(),eye=V(),p=V(),mid=V(),q=[V(),V(),V(),V()],hidden=[];
  let B=null,c=1,s=0;
  const world=(x,y,z,out)=>out.set(B.x+x*c+z*s,y,B.z-x*s+z*c);
  // the building round the eye, its openings as [x0,x1,y0,y1] on the front face (lot frame)
  const find=e=>{
    let h=P.homeIn,o=null;
    if(h){const h_=h,pl=homePlan(h);o={o:h,x:h.x,z:h.z,y:h.floorY,yaw:h.yaw,front:pl.z0,w:h.w,d:h.d,open:pl.windows.map(w=>[w.x-w.half,w.x+w.half,w.y0,w.y1])};
      if((homes?.doors.get(h_.i)?.a??0)>0)o.open.push([h.doorX-h.open/2,h.doorX+h.open/2,0,h.oh])}
    else if(h=P.storeAt?.(e.x,e.z)){const pl=storePlan(h);o={o:h,x:h.x,z:h.z,y:h.floorY,yaw:h.yaw,front:-pl.iz,w:h.w,d:h.d,
      open:[[pl.doorX-pl.doorW/2,pl.doorX+pl.doorW/2,0,Math.min(2.5,pl.H-0.55)],...pl.windows.map(([a,b])=>[a,b,pl.sill,pl.head])]}}
    else if(h=P.civicAt?.(e.x,e.z,e.y)){
      // inside a civic room that shows nothing of the city, or only what is before its front (civic/)
      const [x,z]=h.local(e.x,e.z),at=q=>h.def.rooms.find(r=>x>r.x0-q&&x<r.x1+q&&z>r.z0-q&&z<r.z1+q&&Math.abs(e.y-h.F-(r.y||0)-1.7)<(h.def.deep?9:1.3)),r=at(0)||h.def.deep&&(at(0.9)||h.def.rooms[0])||h.def.at&&at(0.7);
      if(r&&r.see&&r.see!=='all'){const y=r.y||0,front=h.def.deep?-h.d/2:Math.min(...h.def.blocks.filter(b=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1).map(b=>b.z0));
        o={o:h,x:h.x,z:h.z,y:h.F+y,high:h.def.deep?h.def.down+0.4:h.def.tall,yaw:h.yaw,front,w:h.w,d:h.d,open:r.see==='none'?[]:[...h.def.doors.map(d=>[d,0,d.h]),...h.def.windows.map(d=>[d,d.sill,d.head])].filter(([d])=>d.out&&Math.abs(d.z+d.out[1]*(d.t??0.6)/2-front)<0.3&&d.out[1]<0).map(([d,a,b])=>[d.x-d.w/2,d.x+d.w/2,(d.y||0)-y+a,(d.y||0)-y+b])}}
    }
    if(!o||Math.abs(e.y-o.y-1.6)>(o.high??2.2))return null;
    const dx=e.x-o.x,dz=e.z-o.z,cs=Math.cos(o.yaw),sn=Math.sin(o.yaw);
    return dx*sn+dz*cs>o.front+0.05&&Math.abs(dx*cs-dz*sn)<o.w/2?o:null;
  };
  // the planes from the eye through the edges of a rectangle of the front, and the front itself
  const through=(F,[x0,x1,y0,y1])=>{
    world(x0-PAD,B.y+y0-PAD,B.front,q[0]);world(x1+PAD,B.y+y0-PAD,B.front,q[1]);world(x1+PAD,B.y+y1+PAD,B.front,q[2]);world(x0-PAD,B.y+y1+PAD,B.front,q[3]);
    mid.copy(q[0]).add(q[2]).multiplyScalar(0.5);
    for(let i=0;i<4;i++){const L=F.planes[i].setFromCoplanarPoints(eye,q[i],q[(i+1)&3]);if(L.distanceToPoint(mid)<0)L.negate()}
    F.planes[4].setFromNormalAndCoplanarPoint(p.set(-s,0,-c),world(0,0,B.front+DEEP,mid));
  };
  const union=L=>L.reduce((a,r)=>a?[Math.min(a[0],r[0]),Math.max(a[1],r[1]),Math.min(a[2],r[2]),Math.max(a[3],r[3])]:r.slice(),null);
  const drop=o=>{o.visible=false;hidden.push(o)};
  const sift=(o,open)=>{
    if(!o.visible||o.name==='life')return;   // people are sifted one by one as they are gathered
    if(o.name==='civic'&&B.o.def?.holes)return;   // what is below a hole is seen through it
    if(B.o.top&&o.parent?.isScene&&!o.isLight&&o.name!=='civic')return drop(o);   // under the ground: whatever has footings may reach into a room
    if(!open&&o.name==='places'&&B.o.def?.at)return drop(o);   // rooms inside a landmark: it stands all round them, and none of it is seen
    if(o.isMesh&&!o.isSkinnedMesh){
      if(!o.frustumCulled||o.isInstancedMesh){if(!open)drop(o)}
      else{
        const g=o.geometry;if(!g.boundingBox&&!g.isInstancedBufferGeometry)g.computeBoundingBox();
        if(g.boundingBox){box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);if(!box.intersectsBox(room)&&!(open&&view.intersectsBox(box)))drop(o)}
        else if(g.boundingSphere){ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);if(!room.intersectsSphere(ball)&&!(open&&view.intersectsSphere(ball)))drop(o)}
      }
    }
    for(let i=0;i<o.children.length;i++)sift(o.children[i],open);
  };
  const gate={
    // indoors, or seen through an opening, whichever way the eye is turned (with room to spare for arms, loads and shadows)
    person(x,y,z){const dx=x-B.x,dz=z-B.z;if(B.o.def?.deep)return y<B.y+3;if(Math.abs(dx*c-dz*s)<B.w/2&&Math.abs(dx*s+dz*c)<B.d/2)return true;return all.intersectsSphere(ball.set(p.set(x,y+1,z),2))},
    hide(cam,scene){
      eye.setFromMatrixPosition(cam.matrixWorld);camF.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      const seen=B.open.filter(([x0,x1,y0,y1])=>{box.makeEmpty();for(const x of [x0-PAD,x1+PAD])for(const y of [y0-PAD,y1+PAD])box.expandByPoint(world(x,B.y+y,B.front,p));return camF.intersectsBox(box)});
      const open=seen.length>0;if(open)through(view,union(seen));
      sift(scene,open);
      const pit=!open&&(B.o.top||B.o.def?.holes);   // a windowless room over or under a way down: no land shows in the hole
      return {intersectsBox:b=>!pit&&camF.intersectsBox(b)&&(b.intersectsBox(room)||open&&view.intersectsBox(b))};
    },
    restore(){for(const o of hidden)o.visible=true;hidden.length=0},
  };
  /* ---------- a yard with high walls (def.screen {poly,h,gap}: a convex ring of wall in the building's frame, its height, the opening in its front) ---------- */
  let Y=null;
  const yardOf=e=>{for(const b of P.civic||[]){const S=b.def.screen;if(!S||Math.hypot(b.x-e.x,b.z-e.z)>b.d)continue;const [x,z]=b.local(e.x,e.z);
    if(S.h>e.y-b.F+0.3&&S.poly.every(([ax,az],i)=>{const [bx,bz]=S.poly[(i+1)%S.poly.length];return (bx-ax)*(z-az)-(bz-az)*(x-ax)>0}))return {b,S,x,z,rise:S.h-(e.y-b.F),a:[Math.atan2(S.gap[0]-x,S.gap[2]-z),Math.atan2(S.gap[1]-x,S.gap[2]-z)]}}return null};
  // how far the wall is, looking along an angle
  const wallAt=a=>{const dx=Math.sin(a),dz=Math.cos(a);let t=99;Y.S.poly.forEach(([ax,az],i)=>{const [bx,bz]=Y.S.poly[(i+1)%Y.S.poly.length],ex=bx-ax,ez=bz-az,D=dx*ez-dz*ex;if(D>-1e-6)return;const q=((ax-Y.x)*ez-(az-Y.z)*ex)/D;if(q>0&&q<t)t=q});return t};
  const turn=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
  // whether the ring hides a box (corners in the building's frame, nearest distance, top above the eye) whichever way the eye looks
  const behind=(pts,near,top)=>{
    if(near<1)return false;const m=Math.atan2(pts.reduce((v,q)=>v+q[0],0)/pts.length-Y.x,pts.reduce((v,q)=>v+q[1],0)/pts.length-Y.z);let lo=0,hi=0;for(const q of pts){const d=turn(Math.atan2(q[0]-Y.x,q[1]-Y.z),m);lo=Math.min(lo,d);hi=Math.max(hi,d)}
    if(hi-lo>2.6)return false;for(const g of Y.a){const d=turn(g,m);if(d>lo-0.03&&d<hi+0.03)return false}const g=turn((Y.a[0]+turn(Y.a[1],Y.a[0])/2),m);if(g>lo&&g<hi||Math.abs(turn(m,Y.a[0]+turn(Y.a[1],Y.a[0])/2))<Math.abs(turn(Y.a[1],Y.a[0]))/2)return false;
    let far=0;const n=Math.max(1,Math.ceil((hi-lo)/0.12));for(let i=0;i<=n;i++)far=Math.max(far,wallAt(m+lo+(hi-lo)*i/n));if(near<far+0.4)return false;return top/near<Y.rise/(far*1.03)};
  const boxBehind=b=>{const pts=[[b.min.x,b.min.z],[b.max.x,b.min.z],[b.max.x,b.max.z],[b.min.x,b.max.z]].map(([x,z])=>Y.b.local(x,z)),dx=Math.max(b.min.x-eye.x,0,eye.x-b.max.x),dz=Math.max(b.min.z-eye.z,0,eye.z-b.max.z);return behind(pts,Math.hypot(dx,dz),b.max.y-eye.y)};
  const siftYard=o=>{
    if(!o.visible||o.name==='life'||o.name==='civic')return;
    if(o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&o.frustumCulled){const g=o.geometry;if(!g.boundingBox&&!g.isInstancedBufferGeometry)g.computeBoundingBox();
      if(g.boundingBox){box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);if(boxBehind(box))drop(o)}
      else if(g.boundingSphere){ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);if(boxBehind(ball.getBoundingBox(box)))drop(o)}}
    for(const c of o.children)siftYard(c);
  };
  const yard={
    person(x,y,z){const d=Math.hypot(x-eye.x,z-eye.z),q=Y.b.local(x,z),l=d||1,w=[-(z-eye.z)/l,(x-eye.x)/l];return !behind([Y.b.local(x+w[0],z+w[1]),q,Y.b.local(x-w[0],z-w[1])],d-1,y+2.3-eye.y)},
    hide(cam,scene){eye.setFromMatrixPosition(cam.matrixWorld);camF.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));siftYard(scene);return {intersectsBox:b=>camF.intersectsBox(b)&&!boxBehind(b)}},
    restore:gate.restore,
  };
  return {update(e){
    if(!P.homeIn&&(Y=yardOf(e))){const r=Y.b.def.rooms.some(r=>Y.x>r.x0&&Y.x<r.x1&&Y.z>r.z0&&Y.z<r.z1);if(!r){eye.copy(e);return yard}}
    B=find(e);if(!B)return null;c=Math.cos(B.yaw);s=Math.sin(B.yaw);eye.copy(e);
    // the room itself: the footprint behind the front wall, as a box that stays clear of the neighbors
    room.makeEmpty();for(const x of [-B.w/2+0.6,B.w/2-0.6])for(const z of [B.front+0.6,B.d/2-0.6])for(const y of [B.o.def?.pools?-0.5:0.1,B.high??2.8])room.expandByPoint(world(x,B.y+y,z,p));
    const u=union(B.open);if(u)through(all,u);else all.planes[0].set(p.set(0,1,0),-1e9);
    return gate;
  }};
}
