// Keep Siege, the maps: pure data and road geometry, no Three.js. Field coordinates in meters: x from the attacker's camps (west) to the
// keep (east), z from the far fence and the scoreboard (north) to the door (south).
// A map has one or more roads (waypoint lists from a gate to the keep), tower plots, and where the war tent and guardhouse stand.
// Trap tiles belong to road SEGMENTS, so two roads that share a stretch share its tiles: one spot never holds two traps.
import {clamp} from './lib/math.js';

export const FIELD={hw:22,hd:13};
export const DOOR={x:0,z:13};
export const PADS={atk:{x:-2.8,z:9.2},def:{x:2.8,z:9.2}};
export const TABLE={x:-3.9,z:11.6,r:0.9};     // the map and difficulty table
export const RACK={x:3.6,z:11.6,r:0.6};       // the weapon rack by the door
export const BOARD={x:0,z:-13,hw:5.7};        // the scoreboard on the far fence
export const KEEP={x:20.2,z:0,w:2.2,d:3.45};  // half sizes
export const KEEP_GATE=[17.6,0];              // every road ends here
export const TILE=2;                          // about how long one trap tile is

const P=(x,z)=>({x,z});
const RAW={
  meadow:{name:'Sunset Meadow',blurb:'One winding road to the keep',theme:'meadow',
    roads:[[[-19,0],[-12.5,-5.5],[-5.5,-5.5],[-2,2.5],[4.5,4.5],[9,-3.5],[14,-3],KEEP_GATE]],
    plots:[P(-10.5,-8.6),P(-7.4,-2.8),P(-6,0.2),P(-0.4,-1.8),P(1.4,6.3),P(4.8,-1.4),P(11.6,-6.2),P(12.4,0.2)],
    barracks:P(15.6,4.2),camp:P(-18,5.2),tents:[{x:-19.4,z:-7.5,r:1.75},{x:-15.6,z:-10.4,r:1.4}]},
  pass:{name:'Frostbite Pass',blurb:'Two gates, two roads, one keep',theme:'snow',
    roads:[[[-19,-7],[-11,-7],[-5,-3.5],[1,-3.5],[6,0],[12,0],KEEP_GATE],
           [[-19,7],[-11,7],[-5,3.5],[1,3.5],[6,0],[12,0],KEEP_GATE]],
    plots:[P(-11.1,-4),P(-11.1,4),P(-5,0),P(-0.5,-6.4),P(-0.5,6.4),P(1.4,0),P(7.5,-3.4),P(7.5,3.4),P(13.5,-3)],
    barracks:P(15.6,4.2),camp:P(-18.5,-1.5),tents:[{x:-19.6,z:11,r:1.4},{x:-15.6,z:-11,r:1.4}]},
  canyon:{name:'Dustfall Canyon',blurb:'One long switchback, many plots',theme:'desert',
    roads:[[[-19,-8],[8,-8],[10,-5],[8,-2],[-9,-2],[-11,1],[-9,4],[10,4],[13.5,0],KEEP_GATE]],
    plots:[P(-7,-5),P(-1,-5),P(5,-5),P(13,-5.4),P(-6,1),P(0,1),P(6,1),P(-13.4,4.4),P(-6.5,6.7)],
    barracks:P(16.2,4.6),camp:P(-17.5,0),tents:[{x:-19.4,z:8.5,r:1.75},{x:-15.6,z:10.2,r:1.4}]},
  marsh:{name:'Cinder Marsh',blurb:'The road forks: pick a way in',theme:'marsh',
    roads:[[[-19,0],[-9,0],[-3,-6.5],[8,-6.5],[13,0],KEEP_GATE],
           [[-19,0],[-9,0],[-3,5.5],[8,5.5],[13,0],KEEP_GATE]],
    plots:[P(-12,-3),P(-12,3),P(-1,-3.6),P(5,-3.6),P(2,-9.4),P(-1,2.6),P(5,2.6),P(8.6,8.1),P(13.1,-4.2),P(2.5,-0.5)],
    barracks:P(15.6,4.2),camp:P(-18,5.2),tents:[{x:-19.4,z:-7.5,r:1.75},{x:-15.6,z:-10.4,r:1.4}]},
};

function buildRoad(pts){
  const segs=[];let at=0;
  for(let i=0;i<pts.length-1;i++){
    const [ax,az]=pts[i],[bx,bz]=pts[i+1],len=Math.hypot(bx-ax,bz-az);
    segs.push({ax,az,bx,bz,dx:(bx-ax)/len,dz:(bz-az)/len,len,at});at+=len;
  }
  return {pts,segs,len:at,tiles:[]};
}
function build(id,raw){
  const roads=raw.roads.map(buildRoad),tiles=[],seen=new Map();
  roads.forEach((road,r)=>{
    for(const q of road.segs){
      const key=[q.ax,q.az,q.bx,q.bz].join();
      let ids=seen.get(key);
      if(!ids){
        const n=Math.max(1,Math.round(q.len/TILE)),len=q.len/n;
        ids=Array.from({length:n},(_,i)=>{
          const u=(i+0.5)*len,t={id:tiles.length,x:q.ax+q.dx*u,z:q.az+q.dz*u,dx:q.dx,dz:q.dz,len,ok:true,roads:[]};
          tiles.push(t);return t.id;
        });
        seen.set(key,ids);
      }
      ids.forEach((tid,i)=>{
        const t=tiles[tid],s0=q.at+i*t.len,s1=s0+t.len;
        road.tiles.push({id:tid,s0,s1});t.roads.push(r);
        // nothing on the attacker's doorstep or right under the keep's gate
        if(s0<3.5||s1>road.len-2.5)t.ok=false;
      });
    }
  });
  const gates=[];
  for(const road of roads){
    const [[ax,az],[bx,bz]]=road.pts;
    if(!gates.some(g=>g.x===ax+0.5&&g.z===az-0.4))gates.push({x:ax+0.5,z:az-0.4,yaw:Math.atan2(-(bz-az),bx-ax)});
  }
  return {id,name:raw.name,blurb:raw.blurb,theme:raw.theme,roads,tiles,gates,plots:raw.plots,barracks:raw.barracks,camp:raw.camp,tents:raw.tents};
}
export const MAPS=Object.fromEntries(Object.entries(RAW).map(([id,raw])=>[id,build(id,raw)]));
export const MAP_IDS=Object.keys(MAPS);

// The buildings of a map as colliders: {x,z,r} circles and {x,z,w,d} boxes (half sizes). The war tent stands behind its station, the
// guardhouse behind its own.
export const structures=map=>[
  {kind:'keep',...KEEP},
  {kind:'barracks',x:map.barracks.x,z:map.barracks.z+1.5,w:1.3,d:1.1},
  {kind:'camp',x:map.camp.x,z:map.camp.z+2.1,r:1.75},
  ...map.tents.map(t=>({kind:'tent',...t})),
  {kind:'table',...TABLE},{kind:'rack',...RACK},
];

// The point `s` meters along road `r`, `off` meters to the side of it, with the road's direction there.
export function pointAt(map,r,s,off=0){
  const segs=(map.roads[r]||map.roads[0]).segs;
  let q=segs[segs.length-1];
  for(const g of segs)if(s<g.at+g.len){q=g;break}
  const d=clamp(s-q.at,0,q.len);
  return {x:q.ax+q.dx*d-q.dz*off,z:q.az+q.dz*d+q.dx*off,dx:q.dx,dz:q.dz};
}
// The nearest point of any road (or of road `only`): {road,s,d}.
export function nearestRoad(map,x,z,only){
  const best={road:0,s:0,d:Infinity};
  map.roads.forEach((road,r)=>{
    if(only!==undefined&&r!==only)return;
    for(const q of road.segs){
      const u=clamp((x-q.ax)*q.dx+(z-q.az)*q.dz,0,q.len),d=Math.hypot(x-q.ax-q.dx*u,z-q.az-q.dz*u);
      if(d<best.d-1e-9){best.road=r;best.s=q.at+u;best.d=d}
    }
  });
  return best;
}
// The id of the trap tile `s` meters along road `r`.
export function tileAt(map,r,s){
  const list=map.roads[r].tiles;
  for(const t of list)if(s<t.s1)return t.id;
  return list[list.length-1].id;
}
export const tileCenter=(map,id)=>map.tiles[id];
// The tile under (or nearest to) a spot on the ground: {tile,d}.
export function nearestTile(map,x,z){
  const n=nearestRoad(map,x,z);
  return {tile:tileAt(map,n.road,n.s),d:n.d};
}
