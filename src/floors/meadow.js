// Floor type 'meadow' (the High Meadow; the scenery lives in src/meadow.js). A rest stop under open sky: nothing hunts here, the way
// down and all three shards are in sight from the start, and you choose when to leave. See src/floors/index.js for the hook list.
import * as THREE from 'three';
import {MEADOW,meadowData,meadowHeight,meadowScatter,exitStones,buildMeadow,disposeMeadow,warmMeadow} from '../meadow.js';

const HAZE=new THREE.Color(MEADOW.sky);
const DAY_AIR={amb:[0.5,0.53,0.56],fog:HAZE.toArray(),density:0.015};
// Layout hook: one open field with a solid edge; the way down and the shards sit where they can be seen from the start.
function meadowLayout({W,H,idx}){
  const g=new Uint8Array(W*H).fill(1),cells=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){g[idx(x,y)]=0;if((x+y)%2)cells.push([x,y])}
  return {g,stx:MEADOW.start[0],sty:MEADOW.start[1],cells,exit:MEADOW.exit,shards:MEADOW.shards};
}

export default {
  kind:'meadow',label:'The High Meadow',title:'The High Meadow',previewDepth:34,bi:1,biForced:true,
  at:depth=>depth%48===34,   // 34, 82, 130...
  openSky:true,                // nothing overhead (so the lift shows no cable running up into the sky)
  peaceful:true,               // nothing hunts, no traps, no glitches, and your torch does not burn down
  // no noDoors: the floor still takes its turns in the strange-door rotation (peaceful places none), so deeper floors keep their doors
  noPlace:{fizz:1,critter:1,troll:1,granny:1},spawn(){},
  askDescend:{title:'The way down',text:'The stair is open beneath the old stones. The meadow is in no hurry to see you go.',go:'Descend',stay:'Stay a little longer'},
  shardBeam:true,
  half:()=>MEADOW.half,layout:meadowLayout,safe:false,gate:false,pockets:false,pillars:false,
  rubble:false,litter:false,sconces:false,wallProps:false,
  carve:()=>({start:MEADOW.start,reserved:()=>false}),
  yaw:-Math.PI/2,              // up the meadow, toward the way down
  extend(floor,{items,seed}){
    const M=floor.meadow=meadowData(seed);
    floor.reveal=true;         // open country: it is all on your map
    floor.props.length=0;floor.discs.length=0;
    for(const q of [...meadowScatter(M),...exitStones()])if(q.rad)floor.discs.push([q.x,q.z,q.rad]);
    for(let i=items.length-1;i>=0;i--){const it=items[i];
      if(it.type==='oil'||it.type==='flash')items.splice(i,1);
      else it.y=meadowHeight(M,it.x,it.z);
    }
  },
  sky:HAZE,
  air:()=>DAY_AIR,             // its own light and haze
  daylight:{torch:0.12},       // daylight: the torch is faint, and glows are drawn solid so they do not wash out
  warmNext(){warmMeadow()},        // the trees and rocks, baked while you are still on the floor above
  mesh:(F,c)=>F.meadow?buildMeadow(F,c):undefined,
  ownsMesh:mesh=>!!mesh.userData.meadow,
  disposeMesh:disposeMeadow,
  cameraCeiling:()=>Infinity,
  physics:{
    has:F=>!!F.meadow,
    ground:(F,x,z)=>meadowHeight(F.meadow,x,z),
    headroom:()=>Infinity,
    blocked:()=>false,
    cameraGround:(F,x,z)=>meadowHeight(F.meadow,x,z),
    snap:.12,
  },
};
