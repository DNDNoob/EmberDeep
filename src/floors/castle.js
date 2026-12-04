// Floor type 'castle' (the Abandoned Castle; the keep lives in src/abandoned-castle.js). See src/floors/index.js for the hook list.
import {mulberry32,hashStr} from '../lib/rng.js';
import {CASTLE_DEPTH,CASTLE_CEILING,CASTLE_GALLERY,isCastleDepth,carveCastle,castleGround,castleBlocked,castleHeadroom} from '../abandoned-castle.js';

export default {
  kind:'castle',label:'Abandoned Castle',previewDepth:CASTLE_DEPTH,bi:10,biForced:true,multilevel:true,balcony:true,
  at:isCastleDepth,
  carve:({g,W,seedStr,depth})=>carveCastle(g,W,mulberry32(hashStr(seedStr+'#castle'+depth))),
  safeCell({ri,ch,cw,carved}){
    // Keep the sanctuary's floor and ceiling clear of the new access chambers.
    let rx=ri(cw-1),ry=8+ri(ch-9);
    const overlaps=()=>[0,1,2].some(dz=>[0,1,2].some(dx=>carved.reserved(rx*2+1+dx,ry*2+1+dz)));
    while(overlaps()){
      rx=(rx+1)%(cw-1);
      if(!rx)ry=8+(ry-7)%(ch-9);
    }
    return {rx,ry};
  },
  extend(floor,{carved,items,B}){
    const castle=carved;
    floor.castle=castle;
    floor.tex.gray=B.grayStone;
    const [north,south]=items.filter(it=>it.type==='shard');
    Object.assign(north,{x:17.43,z:1.88,tx:17,ty:1,y:CASTLE_GALLERY});
    const {x,z}=castle.tunnels.far;
    Object.assign(south,{x,z,tx:Math.floor(x),ty:Math.floor(z),y:CASTLE_GALLERY});
    items.push({type:'oil',x:17.18,z:12.72,tx:17,ty:12,y:CASTLE_GALLERY,got:false,ph:2.9});
    for(const [x,z] of [[22.5,8],[28.5,20.5],[16.2,32.5],[34.5,32.5]]){
      items.push({type:'oil',x,z,tx:Math.floor(x),ty:Math.floor(z),y:CASTLE_GALLERY,got:false,ph:x+z});
    }
  },
  ceiling:()=>CASTLE_CEILING,
  topAt:(F,x,z,wallH)=>F.castle.reserved(x,z)?undefined:wallH,
  physics:{
    has:F=>!!F.castle,
    ground:(F,x,z,y,t)=>castleGround(F.castle,x,z,y,t),
    headroom:(F,x,z,y,r)=>castleHeadroom(F.castle,x,z,y,r),
    blocked:(F,x,z,y,h,r)=>castleBlocked(F.castle,x,z,y,h,r),
    cameraBlocked:(F,x,z,y)=>castleBlocked(F.castle,x,z,y-0.07,0.14,0.08),
    mobGround:(F,x,z,y,t)=>castleGround(F.castle,x,z,y,t),
    snap:.118,
  },
  cameraCeiling:(F,x,z,y)=>castleHeadroom(F.castle,x,z,y,0.08)-0.09,
};
