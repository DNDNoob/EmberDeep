// What the shared walker (src/movement.js) needs from a voxel world (docs/voxel.md): the ground under a body, a push out of walls, the ceiling and
// how deep it is wading. Positions are world meters; `feet` is the body's height.
import {MATERIALS,AIR} from './materials.js';

const RADIUS=0.26,HEIGHT=1.7,STEP=0.42;
const stands=id=>id!==AIR&&(MATERIALS[id].phase==='solid'||MATERIALS[id].phase==='powder');
const PROBES=[[0,0],[0.18,0],[-0.18,0],[0,0.18],[0,-0.18]];

export function createVoxelBody(G){
  const {vs}=G;
  const cell=(v,o)=>Math.floor((v-o)/vs);
  const solid=(x,y,z)=>stands(G.get(x,y,z));
  // highest surface at or a small step above the feet
  const groundAt=(wx,wz,feet,rising)=>{
    let best=G.oy;
    for(const [px,pz] of PROBES){
      const x=cell(wx+px,G.ox),z=cell(wz+pz,G.oz);
      for(let y=Math.min(G.sy-1,cell(feet+(rising?0.05:STEP),G.oy+1e-4));y>=0;y--)if(solid(x,y,z)){best=Math.max(best,G.oy+(y+1)*vs);break}
    }
    return best;
  };
  const ceilingAt=(wx,wz,feet)=>{
    const x=cell(wx,G.ox),z=cell(wz,G.oz);
    for(let y=Math.max(0,cell(feet+1.2,G.oy));y<G.sy;y++)if(solid(x,y,z))return Math.max(feet,G.oy+y*vs-HEIGHT);
    return Infinity;
  };
  // push a round body out of every column that is solid between shin and head
  const collide=b=>{
    for(let pass=0;pass<2;pass++){
      const y0=Math.max(0,cell(b.y+STEP+0.02,G.oy)),y1=Math.min(G.sy-1,cell(b.y+HEIGHT,G.oy));
      const x0=cell(b.x-RADIUS,G.ox),x1=cell(b.x+RADIUS,G.ox),z0=cell(b.z-RADIUS,G.oz),z1=cell(b.z+RADIUS,G.oz);
      const hits=[];
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const ax=G.ox+x*vs,az=G.oz+z*vs,d=Math.hypot(b.x-Math.max(ax,Math.min(b.x,ax+vs)),b.z-Math.max(az,Math.min(b.z,az+vs)));
        if(d>=RADIUS)continue;
        for(let y=y0;y<=y1;y++)if(solid(x,y,z)){hits.push([d,ax,az]);break}
      }
      // nearest first, so a flat wall pushes straight out instead of nudging along at every seam between its cells
      hits.sort((p,q)=>p[0]-q[0]);
      for(const [,ax,az] of hits){
        const nx=Math.max(ax,Math.min(b.x,ax+vs)),nz=Math.max(az,Math.min(b.z,az+vs)),dx=b.x-nx,dz=b.z-nz,d=Math.hypot(dx,dz);
        if(d<RADIUS&&d>1e-5){b.x=nx+dx/d*RADIUS;b.z=nz+dz/d*RADIUS}
      }
    }
  };
  // buried (sand poured over the head, a pile landing on you): how high the body has to climb to get out
  const buried=b=>{const x=cell(b.x,G.ox),z=cell(b.z,G.oz);return solid(x,cell(b.y+0.6,G.oy),z)};
  const depth=b=>{
    const x=cell(b.x,G.ox),z=cell(b.z,G.oz);let y=cell(b.y+vs*0.5,G.oy),d=0;
    while(y<G.sy&&G.get(x,y,z)!==AIR&&MATERIALS[G.get(x,y,z)].phase==='liquid'){d+=vs;y++}
    return d;
  };
  return{groundAt,ceilingAt,collide,buried,depth};
}
