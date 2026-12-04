// Floor type 'archive' (the Forgotten Archive; the hall lives in src/forgotten-archive.js). See src/floors/index.js for the hook list.
import {mulberry32,hashStr} from '../lib/rng.js';
import {ARCHIVE_DEPTH,ARCHIVE_CEILING,ARCHIVE_CORRIDOR,BALCONY_Y,LIBRARIAN,isArchiveDepth,carveArchive,drawArchive,archiveGround,archiveBlocked,archiveHeadroom} from '../forgotten-archive.js';

export default {
  kind:'archive',label:'Forgotten Archive',previewDepth:ARCHIVE_DEPTH,bi:9,biForced:true,multilevel:true,balcony:true,litter:false,yaw:0,
  at:isArchiveDepth,
  carve:({g,W,seedStr,depth})=>carveArchive(g,W,mulberry32(hashStr(seedStr+'#archive'+depth))),
  safeCell:({ri,ch,cw})=>({rx:ri(cw-1),ry:5+ri(ch-6)}),
  spawn({spawn,shades,carved}){
    const x=10.5,z=carved.aisle;
    shades.push({type:LIBRARIAN,x,z,gx:Math.floor(x),gy:Math.floor(z),px:-1,py:-1,state:0,stun:0,think:0,vis:false,ph:0,d:99,snd:0,face:Math.PI});
    spawn(0,3);spawn(2,1);
  },
  extend(floor,{carved,items}){
    floor.archive=carved;
    for(const z of [3.04,7.06])items.push({type:'gem',tx:7,ty:Math.floor(z),x:7.16,z,y:BALCONY_Y,got:false,ph:z});
  },
  reserved:(F,x,z)=>F.archive?.reserved(x,z),
  stepWalls:true,              // walls show the step between the corridor ceiling and the hall's
  sanctuaryFront:false,        // the sanctuary has no front wall of its own
  ceiling:F=>F.archive?ARCHIVE_CEILING:undefined,
  topAt:(F,x,z)=>F.archive&&!F.archive.reserved(x,z)?ARCHIVE_CORRIDOR:undefined,
  dockWall(F,{dock,x,y,top,uvTop,quad,Y,WALL_H}){   // the lift's doorway into the hall
    if(!F.archive||x!==dock.tx||y!==dock.tz)return;
    const bottom=WALL_H,uv=[[0,1-bottom/Y],[1,1-bottom/Y],[1,uvTop],[0,uvTop]];
    if(dock.fx){
      const edge=x+(dock.fx<0?1:0);
      quad([[edge,bottom,y],[edge,bottom,y+1],[edge,top,y+1],[edge,top,y]],[dock.fx,0,0],uv,0);
    }else{
      const edge=y+(dock.fz<0?1:0);
      quad([[x,bottom,edge],[x+1,bottom,edge],[x+1,top,edge],[x,top,edge]],[0,0,dock.fz],uv,0);
    }
  },
  drawStatic:(F,I,t)=>{if(F.archive)drawArchive(F.archive,I,t)},
  lamps:{list:F=>F.archive?.lamps,col:[1.0,.69,.37],power:2.2},
  physics:{
    has:F=>!!F.archive,
    ground:(F,x,z,y)=>archiveGround(F.archive,x,z,y),
    headroom:(F,x,z,y,r)=>archiveHeadroom(F.archive,x,z,y,r),
    blocked:(F,x,z,y,h,r,at)=>archiveBlocked(F.archive,x,z,y,h,r,y<=archiveGround(F.archive,at.x,at.z,y)),
    cameraBlocked:(F,x,z,y)=>archiveBlocked(F.archive,x,z,y-0.07,0.14,0.08,false),
    mobGround:(F,x,z,y)=>archiveGround(F.archive,x,z,y),
    snap:.115,
  },
  cameraCeiling:(F,x,z,y)=>archiveHeadroom(F.archive,x,z,y,0.08)-0.09,
};
