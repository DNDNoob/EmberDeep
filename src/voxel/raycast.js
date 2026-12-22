// Voxel ray (docs/voxel.md): walk the grid cell by cell (DDA) from a world point. Returns the first voxel that is not air or gas:
// {x,y,z, id, dist, normal:[nx,ny,nz], point:[wx,wy,wz]} or null. `skip(id)` passes through more materials.
import {MATERIALS,AIR} from './materials.js';

export function raycast(G,from,dir,maxDist,skip){
  const {vs}=G,len=Math.hypot(dir[0],dir[1],dir[2])||1,d=[dir[0]/len,dir[1]/len,dir[2]/len];
  const o=[(from[0]-G.ox)/vs,(from[1]-G.oy)/vs,(from[2]-G.oz)/vs],max=maxDist/vs;
  const c=o.map(Math.floor),step=d.map(Math.sign),delta=d.map(v=>v?Math.abs(1/v):Infinity);
  const next=d.map((v,k)=>v>0?(c[k]+1-o[k])*delta[k]:v<0?(o[k]-c[k])*delta[k]:Infinity);
  let t=0,axis=-1;
  while(t<=max){
    const id=G.get(c[0],c[1],c[2]);
    if(id!==AIR&&MATERIALS[id].phase!=='gas'&&!skip?.(id)){
      const normal=[0,0,0];if(axis>=0)normal[axis]=-step[axis];
      return{x:c[0],y:c[1],z:c[2],id,dist:t*vs,normal,point:[from[0]+d[0]*t*vs,from[1]+d[1]*t*vs,from[2]+d[2]*t*vs]};
    }
    axis=next[0]<next[1]?(next[0]<next[2]?0:2):(next[1]<next[2]?1:2);
    t=next[axis];next[axis]+=delta[axis];c[axis]+=step[axis];
  }
  return null;
}
