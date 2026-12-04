// Floor type 'forest' (the Dark Forest; the trees live in src/forest.js, the creek and roots in src/forest-routes.js).
// See src/floors/index.js for the hook list. A forest look on another floor has no routes, so every route hook checks for them.
import {mulberry32,hashStr} from '../lib/rng.js';
import {warmForest} from '../forest.js';
import {carveForestRoutes,creekBanks,forestGround,forestRootAt,forestBlocked,ROOT_CLEARANCE,drawForestGround,drawCreekTerrain} from '../forest-routes.js';

export default {
  kind:'forest',label:'The Dark Forest',previewDepth:7,bi:8,forest:true,
  at:depth=>depth>=7&&depth%8===7,
  carveLate({g,W,H,start,safe,bfs,seedStr,depth}){   // after the sanctuary: the creek, the bridge and the root shortcuts
    return carveForestRoutes(g,W,H,start,safe,bfs,mulberry32(hashStr(seedStr+'#creek'+depth)));
  },
  startAt:routes=>[routes.creek.x0+1,routes.creek.z0+3],
  stripBanners:true,           // nothing to hang them on
  propTypes:()=>['log','log','stump','stump','fern','shroom','sack','bones','fern'],
  extend(floor,{carved:routes,sconces}){
    floor.forestRoutes=routes;
    const {creek:c,arch,oak}=routes;
    const nearBank=creekBanks(c,c.bridge)[0]-.52;
    for(const [x,z,dx,dz] of [[nearBank,c.bridge-.72,0,1],[oak.x-.69,oak.z+.52,1,0],[arch.x+.93,arch.z-.57,-1,0]]){
      sconces.push({x,z,dx,dz,lx:x-dx*.22,lz:z-dz*.22,ph:x+z});
    }
  },
  physics:{
    has:F=>!!F.forestRoutes,
    ground:(F,x,z,y)=>forestGround(F.forestRoutes,x,z,y),
    headroom:(F,x,z,y,r)=>forestRootAt(F.forestRoutes,x,z,r)?ROOT_CLEARANCE:Infinity,
    eyeHeadroom:(F,x,z,y,r)=>forestRootAt(F.forestRoutes,x,z,r)?ROOT_CLEARANCE:null,   // null: no roots here, use the plain ceiling
    blocked:(F,x,z,y,h,r)=>forestBlocked(F.forestRoutes,x,z,y,h,r),
    cameraBlocked:(F,x,z,y)=>forestBlocked(F.forestRoutes,x,z,y-0.07,0.14,0.08),
    cameraGround:(F,x,z,y)=>forestGround(F.forestRoutes,x,z,y),
  },
  cameraCeiling:(F,x,z)=>F.forestRoutes&&forestRootAt(F.forestRoutes,x,z,0.08)?ROOT_CLEARANCE-0.09:Infinity,
  reserved:(F,x,z)=>F.forestRoutes?.reserved(x,z),
  sconceY:.68,sky:'forest',env:.012,
  groundQuad:(F,x,y,quad)=>!!F.forestRoutes&&drawForestGround(F.forestRoutes.creek,x,y,quad),   // true when the creek drew this tile's floor
  drawExtra:(F,quad)=>{if(F.forestRoutes)drawCreekTerrain(F.forestRoutes.creek,quad)},
  noClipAt:(F,tx,ty)=>!!F.forestRoutes?.reserved(tx,ty),
  warmNext(depth,seed){const ix=(mulberry32(hashStr(seed+'#var#'+depth))()*4)|0;setTimeout(()=>warmForest(ix),1200)},
};
