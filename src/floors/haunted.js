// Floor type 'haunted' (the Haunted House; the house itself lives in src/haunted-house.js). See src/floors/index.js for the hook list.
import {mulberry32,hashStr} from '../lib/rng.js';
import {HAUNTED_DEPTH,STORY,GROUNDSKEEPER,carveHaunted,buildHaunted,disposeHaunted,hauntedGround,hauntedCeiling,hauntedBlocked,guardHome} from '../haunted-house.js';

export function groundskeeper(x=guardHome.x,z=guardHome.z){
  return {type:GROUNDSKEEPER,x,z,gx:Math.floor(x),gy:Math.floor(z),face:-Math.PI/2,ph:0,state:0,stun:0,think:0,
    hp:12,hpMax:12,rad:.21};
}
// Generator hook: the whole floor is hand-made, so it skips the maze steps in genFloor. c supplies {BIOMES,pickVariant,bfs}.
export function genHaunted(seed,{BIOMES,pickVariant,bfs}){
  const W=41,H=41,g=new Uint8Array(W*H);
  const rng=mulberry32(hashStr(seed+'#haunted')),haunted=carveHaunted(g,W,rng);
  const bi=11,biome=BIOMES[bi],variant=pickVariant(rng,bi,0);
  const item=(type,x,z,y=0)=>({type,x,z,y,tx:Math.floor(x),ty:Math.floor(z),got:false,ph:rng()*Math.PI*2});
  const [tx,ty]=haunted.start,[ex,ez]=haunted.exit;
  const residents=[
    [0,23,12],[0,12,25],[0,20,33],[1,8,33],[1,24,37],[2,10,17],[2,16,29],
    [4,16,33],[5,20,29],[8,12,37],[9,20,37],[10,8,29]
  ].map(([type,gx,gy])=>({type,x:gx+.5,z:gy+.5,gx,gy,px:-1,py:-1,state:0,stun:0,think:0,
    vis:false,ph:rng()*6.28,d:99,snd:0,ft:0,fs:0,...(type===9?{rad:.42}:type===10?{lv:1}:{})}));
  residents.push({type:3,x:-99,z:-99,hid:10+rng()*6,ph:0,state:0,stun:0});
  haunted.seen=Array.from({length:3},()=>new Uint8Array(W*H));
  return {kind:'haunted',name:'Haunted House',W,H,g,cw:20,ch:20,bi,biome,variant,base:biome.base,haunted,
    fogK:.65,ambK:1,ambT:[1,1,1],torchT:[1,1,1],wet:0,stone:biome.stone,
    tex:{v:variant.tex,seed:variant.seed,tint:variant.tint},start:{tx,ty,yaw:Math.PI/2},exit:{tx:ex,ty:ez,x:ex+.5,z:ez+.5},
    seen:haunted.seen[0],dist:bfs(g,W,H,tx,ty),pocketMask:new Uint8Array(W*H),safeMask:new Uint8Array(W*H),
    panelAt:new Uint8Array(W*H),panels:[],phantoms:[],pockets:[],props:[],discs:[],sdoors:[],pillars:[],npcs:[],sconces:[],rubble:[],litter:[],frames:[],blk:0,
    shades:[groundskeeper(),...residents],
    traps:[[15,10],[15,13],[21,18],[13,20]].map(([tx,ty])=>({tx,ty,x:tx+.5,z:ty+.5,ph:rng()*2.8,up:false})),
    items:[item('shard',24.5,37.5),item('shard',8.5,37.5,STORY),item('shard',16.5,37.5,2*STORY),
      item('oil',18.3,4.25),item('oil',18.2,17.55,STORY),item('oil',22.9,18,2*STORY),
      item('flash',14.5,6.9),item('heart',23.65,20.35),item('gem',9.35,12.9),item('gem',22.3,18.4),
      item('oil',20.5,29.5),item('oil',20.5,33.5,STORY),item('oil',12.5,33.5,2*STORY),
      item('heart',12.5,29.5),item('flash',8.5,25.5),item('gem',24.5,33.5,STORY)]};
}

export default {
  songGlitch:true,kind:'haunted',label:'Haunted House',previewDepth:HAUNTED_DEPTH,bi:11,multilevel:true,noDoors:true,
  at:depth=>depth===HAUNTED_DEPTH,
  generate:genHaunted,
  sky:'haunted',
  physics:{
    has:F=>!!F.haunted,
    ground:(F,x,z,y)=>hauntedGround(x,z,y),
    headroom:(F,x,z,y)=>hauntedCeiling(x,z,y),
    blocked:(F,x,z,y,h,r)=>hauntedBlocked(F.haunted,x,z,y,h,r),
    cameraBlocked:(F,x,z,y)=>hauntedBlocked(F.haunted,x,z,y-.07,.14,.08),
    snap:.119,
  },
  cameraCeiling:(F,x,z,y)=>hauntedCeiling(x,z,y)-.09,
  mobBlocked:(F,x,z)=>hauntedBlocked(F.haunted,x,z,0,.65,.16),
  mesh:F=>F.haunted?buildHaunted(F,mulberry32(hashStr(String(F.variant.seed)))):undefined,
  ownsMesh:mesh=>!!mesh.userData.haunted,
  disposeMesh:disposeHaunted,
};
