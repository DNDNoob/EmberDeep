// Where nimroot runs (docs/aritor.md "Nimroot"); what it looks like is assets/aritor-nimroot.js. Pure: the plan's worker, the drawing and the
// tests all read it. Everything here has dice of its own, so no lot, home, job or seed of the plan knows about it.
//   nimroot(def,{seed:{x,z,yaw},runs:[..]})   for a public building: puts the seed and its runs into def.items and keeps them in def.nim
//       run {from:'seed'|'graft', use, pts:[[x,y,z],..], r, runs, look, leaves}   use: the kind of item it feeds ('graft': only further roots)
// The houses' are in nimroot-houses.js.
import {nimKit} from '../assets/aritor-nimroot.js';
const EPS=0.06,OFF=0.42,RISE=0.15;   // OFF: how far from a wall it still lies along it
const inside=(r,p,g=EPS)=>p[0]>r.x0-g&&p[0]<r.x1+g&&p[2]>r.z0-g&&p[2]<r.z1+g;

// from each stretch the way to the wall of the room it lies along (none: it goes straight at the wall, or crosses the open)
export function toWall(r,a,b){
  const m=[(a[0]+b[0])/2,0,(a[2]+b[2])/2],L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1,ux=Math.abs(b[0]-a[0])/L,uz=Math.abs(b[2]-a[2])/L;let best=null;
  for(const [d,v,u] of [[m[0]-r.x0,[-1,0],ux],[r.x1-m[0],[1,0],ux],[m[2]-r.z0,[0,-1],uz],[r.z1-m[2],[0,1],uz]])if(u<0.5&&d<OFF&&d>0&&(!best||d<best.d))best={d,v};
  return best&&[best.v[0]*best.d,0,best.v[1]*best.d];
}
// a run cut into its rooms: [{room,pts,enters,leaves}], with a hole through each wall between
// (no room: out of doors, from the face of the wall on)
export function piecesOf(rooms,pts,blocks=[]){
  const at=p=>rooms.find(r=>inside(r,p)),out=[];let cur={room:at(pts[0]),pts:[pts[0]]};
  const clip=(r,a,b)=>{r||=blocks.find(o=>inside(o,b,0));if(!r)return a;let t=1;for(const [i,lo,hi] of [[0,r.x0,r.x1],[2,r.z0,r.z1]]){const d=b[i]-a[i];if(d>1e-6)t=Math.min(t,(hi-a[i])/d);else if(d<-1e-6)t=Math.min(t,(lo-a[i])/d)}return a.map((v,i)=>v+(b[i]-v)*t)};
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],r=at(b);
    if(r!==cur.room){cur.pts.push(clip(cur.room,a,b));cur.leaves=true;out.push(cur);cur={room:r,pts:[clip(r,b,a)],enters:true}}
    cur.pts.push(b)}
  out.push(cur);return out;
}
export function nimroot(def,{seed,runs}){
  def.nim={seed,runs};Object.assign(def.furniture,nimKit());let n=0;
  if(seed)def.items.push({k:'nimseed',x:seed.x,z:seed.z,yaw:seed.yaw,seed:seed.seed??def.id.length,s:seed.s,c:seed.c,m:seed.m});
  // a graft shows on the root it was set in, as large as the larger of the two
  for(const q of runs){
    const ps=piecesOf(def.rooms,q.pts,def.blocks);
    ps.forEach((p,i)=>{const out=!p.room,o=p.pts[0],e=p.pts[1],l=Math.hypot(e[0]-o[0],e[2]-o[2])||1,x=o[0]+(e[0]-o[0])/l*0.1*(p.enters?1:0),z=o[2]+(e[2]-o[2])/l*0.1*(p.enters?1:0);
      def.items.push({k:'nimroot',x,z,out,use:q.use,r:q.r??0.05,seed:def.id+n++,leaves:q.leaves,look:q.look,runs:q.runs,pts:p.pts.map(v=>[v[0]-x,v[1]+(out?RISE:0),v[2]-z]),into:p.pts.slice(1).map((v,j)=>out?null:toWall(p.room,p.pts[j],v)),
        from:p.enters?'wall':q.from==='graft'?'knot':null,to:p.leaves?'wall':q.to??(q.runs!==undefined?'spout':q.use==='graft'?null:'wall')})})}
  return def;
}
