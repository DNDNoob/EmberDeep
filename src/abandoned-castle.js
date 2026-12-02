import * as THREE from 'three';

export const CASTLE_DEPTH=13;
export const CASTLE_CEILING=4.35;
export const CASTLE_GALLERY=1.89;
export const CASTLE_VALLEY_LAYER=20;
const TUNNEL_ROOF=3.43,TUNNEL_RADIUS=.78;
export const isCastleDepth=depth=>depth>=CASTLE_DEPTH&&(depth-CASTLE_DEPTH)%16===0;
const stepRise=.105,steps=18,inner=.48,outer=1.8,stepAngle=Math.PI*1.5/steps;
const tau=Math.PI*2,startAngle=Math.PI/2;
const rect=(x0,x1,z0,z1)=>({x0,x1,z0,z1});

export function carveCastle(grid,width,random){
  const tunnels=buildTunnels(width,random);
  const reserved=(x,z)=>x>=2&&x<=17&&z>=1&&z<=16||
    tunnels.access.some(({x:cx,z:cz,size})=>Math.abs(x+.5-cx)<size&&Math.abs(z+.5-cz)<size);
  for(let z=1;z<=16;z++)for(let x=2;x<=17;x++)grid[z*width+x]=0;
  const stairs=[4.75,11.35].flatMap(z=>[4.7,12.7].map(x=>({x,z,landingX:x+1.66})));
  const ladders=[{x:5.45,z:15.7,nx:0,nz:1},{x:14.36,z:9.42,nx:-1,nz:0}];
  // Three cross-galleries meet three north-south routes. The rooms are extensions
  // of those galleries, so the bridge and the two wings can be taken in either direction.
  const decks=[
    rect(2.08,17.92,1.02,2.92),rect(2.65,17.5,7.05,8.85),rect(2.65,17.72,13.75,15.7),
    rect(6.36,8.05,2.92,7.05),rect(9,10.65,2.92,7.05),rect(14.36,16.08,2.92,7.05),
    rect(6.36,8.05,8.85,13.75),rect(9,10.65,8.85,13.75),rect(14.36,16.08,8.85,13.75),
    rect(2.65,5.7,6.55,7.05),rect(2.65,5.7,8.85,9.58),rect(16.08,17.72,9.7,13.75),
  ];
  decks.push(...tunnels.decks);
  const shafts=[];
  for(const {x,z,size,kind} of tunnels.access){
    for(let tz=z-size;tz<z+size;tz++)for(let tx=x-size;tx<x+size;tx++)grid[tz*width+tx]=0;
    if(kind==='stair'){
      const landingX=x+1.66;
      stairs.push({x,z,landingX,tunnel:true});
      shafts.push(rect(x-1.81,landingX,z-1.81,z+1.81));
    }else{
      ladders.push({x,z:z-.55,nx:0,nz:1});
      shafts.push(rect(x-.68,x+.68,z-.55,z+.82));
    }
  }
  const openings=stairs.map(({landingX,z})=>({axis:'x',at:landingX,lo:z-.58,hi:z+.28}));
  for(const {x,z,nx} of ladders)openings.push(nx?{axis:'x',at:x,lo:z-.43,hi:z+.43}:{axis:'z',at:z,lo:x-.43,hi:x+.43});
  const upperDecks=shafts.reduce((areas,shaft)=>areas.flatMap(deck=>subtractDeck(deck,shaft)),decks);
  const perimeter=upperPerimeter(upperDecks,openings);
  const rails=[],tunnelWalls=[],tunnelEdges=[],walls=[rect(2.65,4.7,8.25,8.41),rect(16.74,17.72,11.6,11.76)];
  for(const edge of perimeter){
    const {axis,at,lo,hi}=edge;
    if(axis==='z'&&at===1.02)continue; // the exterior window wall already closes this side
    const mid=(lo+hi)/2;
    const onEdge=(deck,margin)=>axis==='x'?inside(deck,at,mid,margin):inside(deck,mid,at,margin);
    const shaft=shafts.some(hole=>onEdge(hole,.012));
    const tunnel=!shaft&&tunnels.decks.some(deck=>onEdge(deck,.012));
    const solid=axis==='x'&&(at===8.05||at===6.36&&hi<=7.05||at===17.72&&lo>=9.7)||axis==='z'&&at===6.55;
    const skin=tunnel||solid?.085:.027;
    (tunnel?tunnelWalls:solid?walls:rails).push(axis==='x'?rect(at-skin,at+skin,lo,hi):rect(lo,hi,at-skin,at+skin));
    if(tunnel)tunnelEdges.push(edge);
  }
  const centers=random()<.5?[8.55,16,11.7]:[8.95,16.2,12.15];
  const hatches=centers.map((x,i)=>({...rect(x-.49,x+.49,i===2?14.20:1.47,i===2?15.19:2.47),triggered:-Infinity}));
  const platforms=hatches.reduce((areas,hatch)=>areas.flatMap(deck=>subtractDeck(deck,hatch)),upperDecks);
  const columns=[6.92,9.24,14.9].flatMap(x=>[7.65,14.95].map(z=>({x,z})));
  const windows=[3,5,7,9,11,13,15,17].map(tx=>({tx,x:tx+.5}));
  const {tunnelWindows,banners}=tunnelDecor(tunnels.rooms,tunnelEdges);
  const lamps=[3.5,7.55,11.55,15.55].flatMap(x=>[{x,y:1.28,z:5.75},{x,y:2.88,z:1.6},{x,y:2.95,z:7.8},{x,y:2.96,z:14.6}]);
  lamps.push({x:17.3,y:2.94,z:10.1},{x:10.38,y:2.94,z:10.65},{x:5.45,y:1.03,z:16.55});
  lamps.push(...tunnels.lamps);
  for(const {x,z,size} of tunnels.access)lamps.push({x:x+size-.25,y:2.91,z:z-size+.25},{x:x-size+.25,y:.96,z:z+size-.25});
  const rugs=[rect(3.01,5.24,7.12,8.11),rect(16.46,17.39,12.17,13.57),rect(3.06,4.73,14.16,15.25)];
  for(const [sites,count,y] of [
    [[[3.4,2.6],[8.6,3.5],[16.1,3.5],[8.6,8.85],[15.9,8.85],[8.6,12.1],[16.1,12.1],[4.25,15.3]],4,0],
    [tunnels.rooms.filter(room=>!room.kind).map(({x,z})=>[x,z]),10,CASTLE_GALLERY],
  ]){
    for(let i=0;i<count;i++){
      const [[x,z]]=sites.splice(Math.floor(random()*sites.length),1);
      const w=.45+random()*.24,d=.56+random()*.23;
      rugs.push({...rect(x-w,x+w,z-d,z+d),y,style:1+Math.floor(random()*3)});
    }
  }
  const upperBounds=rect(Math.min(...decks.map(deck=>deck.x0)),Math.max(...decks.map(deck=>deck.x1)),
    Math.min(...decks.map(deck=>deck.z0)),Math.max(...decks.map(deck=>deck.z1)));
  const mapTiles=indexDecks(upperDecks,width);
  const castle={reserved,start:[9,8],stairs,ladders,platforms,rails,walls,columns,windows,tunnelWindows,banners,hatches,lamps,rugs,upperBounds,mapTiles,
    tunnels,tunnelWalls,tunnelTiles:indexDecks(tunnels.decks,width),width,upperSeen:new Set()};
  placeCastleFurnishings(castle);
  return castle;
}

export function placeCastleFurnishings(castle,dock){
  const clearDock=(x,direction)=>dock?.fz!==direction||Math.abs(dock.x-x)>1.35;
  castle.hearths=[4.5,12.5,6.5,14.5].filter(x=>clearDock(x,1)).slice(0,2).map(x=>({x,z:1.035}));
  castle.armor=[
    ...[8.5,16.5,10.5,2.65].filter(x=>clearDock(x,1)).slice(0,2).map(x=>({x,z:1.37,yaw:0})),
    ...[7.8,13.7,11.55,14.95].filter(x=>clearDock(x,-1)).slice(0,2).map(x=>({x,z:16.35,yaw:Math.PI})),
  ];
  castle.furnishings=[
    ...castle.hearths.map(({x,z})=>rect(x-.69,x+.69,z,z+.64)),
    ...castle.armor.map(({x,z})=>rect(x-.37,x+.37,z-.23,z+.23)),
  ];
}

function indexDecks(decks,width){
  const tiles=new Map();
  for(const deck of decks)for(let z=Math.floor(deck.z0);z<deck.z1;z++)for(let x=Math.floor(deck.x0);x<deck.x1;x++){
    const key=z*width+x;
    const fragment=rect(Math.max(x,deck.x0),Math.min(x+1,deck.x1),Math.max(z,deck.z0),Math.min(z+1,deck.z1));
    if(!tiles.has(key))tiles.set(key,[]);
    tiles.get(key).push(fragment);
  }
  return tiles;
}

function buildTunnels(width,random){
  const xs=[3.5,10,16.2,22.5,28.5,34.5,width-2.5],zs=[2.5,8,14.5,20.5,26.5,32.5,width-2.5];
  const nodes=new Map(),decks=[],edges=[],lamps=[],portals=[],access=[];
  const key=(col,row)=>row*xs.length+col;
  const accessKinds=new Map([[key(4,2),'stair'],[key(0,4),'stair'],[key(4,4),'ladder'],[key(5,2),'ladder']]);
  for(const [row,z] of zs.entries())for(const [col,x] of xs.entries()){
    if(col<3&&row<3)continue;
    const normalSize=random()<.27?1.34:1.02,id=key(col,row),kind=accessKinds.get(id);
    const size=kind==='stair'?2.5:kind==='ladder'?1.5:normalSize;
    const node={id,x,z,size,kind};
    nodes.set(id,node);
    if(kind)access.push(node);
    decks.push(rect(x-size,x+size,z-size,z+size));
    if(!kind&&(col+row)%2===0)lamps.push({x:x+size-.17,y:2.78,z:z+size-.18});
    for(const neighbor of [col>0?nodes.get(key(col-1,row)):null,row>0?nodes.get(key(col,row-1)):null]){
      if(neighbor)edges.push({from:neighbor.id,to:id,order:random()});
    }
  }
  // A seeded spanning tree reaches every chamber. Extra links make alternate routes around dead ends.
  const parents=new Map(Array.from(nodes.keys(),id=>[id,id]));
  const root=id=>{while(parents.get(id)!==id)id=parents.get(id);return id};
  const connect=({from,to})=>{
    const p=nodes.get(from),q=nodes.get(to),r=TUNNEL_RADIUS;
    const horizontal=p.z===q.z,axis=horizontal?'x':'z',cross=horizontal?p.z:p.x;
    const start=p[axis]+p.size,end=q[axis]-q.size;
    decks.push(horizontal?rect(start,end,cross-r,cross+r):rect(cross-r,cross+r,start,end));
    if(p.kind)portals.push({axis,at:start,lo:cross-r,hi:cross+r});
    if(q.kind)portals.push({axis,at:end,lo:cross-r,hi:cross+r});
  };
  const unused=[];
  let cycles=0;
  for(const edge of edges.sort((a,b)=>a.order-b.order)){
    const {from,to}=edge;
    const a=root(from),b=root(to);
    if(a===b&&random()>=.33){unused.push(edge);continue}
    if(a===b)cycles++;
    else parents.set(a,b);
    connect(edge);
  }
  for(const edge of unused.slice(0,Math.max(0,3-cycles)))connect(edge);
  const r=TUNNEL_RADIUS;
  const east=nodes.get(key(3,1)),south=nodes.get(key(1,3)),southeast=nodes.get(key(2,3));
  decks.push(rect(17.5,east.x-east.size,east.z-r,east.z+r));
  for(const node of [south,southeast])decks.push(rect(node.x-r,node.x+r,15.7,node.z-node.size));
  portals.push(
    {axis:'x',at:18,lo:east.z-r,hi:east.z+r},
    ...[south,southeast].map(node=>({axis:'z',at:17,lo:node.x-r,hi:node.x+r})),
  );
  const far=nodes.get(key(xs.length-1,zs.length-1));
  return {decks,lamps,portals,far,access,rooms:[...nodes.values()]};
}

function tunnelDecor(rooms,edges){
  const tunnelWindows=[],banners=[];
  for(const room of rooms){
    const sides=[];
    for(const {axis,at,lo,hi} of edges){
      if(Math.abs(Math.abs(at-room[axis])-room.size)>.001)continue;
      const across=room[axis==='x'?'z':'x'];
      const start=Math.max(lo,across-room.size),end=Math.min(hi,across+room.size);
      if(end-start>=.82)sides.push({axis,at,start,end});
    }
    if(!sides.length)continue;
    const place=({axis,at,start,end},offset=0)=>{
      const inward=Math.sign(room[axis]-at),along=(start+end)/2+offset;
      const nx=axis==='x'?inward:0,nz=axis==='z'?inward:0;
      const surface=at+inward*.085;
      return {x:nx?surface:along,z:nz?surface:along,nx,nz,roomId:room.id};
    };
    const first=room.id%sides.length,wall=sides[first];
    if(sides.length>1){
      tunnelWindows.push(place(wall));
      banners.push(place(sides[(first+1)%sides.length]));
    }else if(wall.end-wall.start>=1.55){
      tunnelWindows.push(place(wall,-.39));
      banners.push(place(wall,.39));
    }else{
      (room.id%2?tunnelWindows:banners).push(place(wall));
    }
  }
  return {tunnelWindows,banners};
}

function upperPerimeter(decks,openings){
  const result=[];
  for(const axis of ['x','z']){
    const along=axis==='x'?'z':'x';
    const edges=[...new Set(decks.flatMap(deck=>[deck[axis+'0'],deck[axis+'1']]))];
    const cuts=[...new Set([...decks.flatMap(deck=>[deck[along+'0'],deck[along+'1']]),
      ...openings.filter(exit=>exit.axis===axis).flatMap(exit=>[exit.lo,exit.hi])])].sort((a,b)=>a-b);
    const onDeck=(u,v)=>decks.some(deck=>axis==='x'?inside(deck,u,v):inside(deck,v,u));
    for(const at of edges){
      let segment=null;
      for(let i=1;i<cuts.length;i++){
        const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)/2;
        const edge=onDeck(at-.01,mid)!==onDeck(at+.01,mid);
        const gap=openings.some(exit=>exit.axis===axis&&Math.abs(exit.at-at)<.001&&mid>exit.lo&&mid<exit.hi);
        if(!edge||gap){segment=null;continue}
        if(segment)segment.hi=hi;
        else{segment={axis,at,lo,hi};result.push(segment)}
      }
    }
  }
  return result;
}

function subtractDeck(deck,hole){
  const x0=Math.max(deck.x0,hole.x0),x1=Math.min(deck.x1,hole.x1);
  const z0=Math.max(deck.z0,hole.z0),z1=Math.min(deck.z1,hole.z1);
  if(x0>=x1||z0>=z1)return [deck];
  return [rect(deck.x0,x0,deck.z0,deck.z1),rect(x1,deck.x1,deck.z0,deck.z1),
    rect(x0,x1,deck.z0,z0),rect(x0,x1,z1,deck.z1)].filter(part=>part.x1>part.x0&&part.z1>part.z0);
}

function inside(rect,x,z,margin=0){
  return x>rect.x0-margin&&x<rect.x1+margin&&z>rect.z0-margin&&z<rect.z1+margin;
}

export function castleLadderNear(castle,body){
  return castle.ladders.find(ladder=>{
    const dx=body.x-ladder.x,dz=body.z-ladder.z;
    const side=dx*ladder.nz-dz*ladder.nx,out=dx*ladder.nx+dz*ladder.nz;
    return Math.abs(side)<.38&&(body.y<.13?out>.12&&out<.9:
      Math.abs(body.y-CASTLE_GALLERY)<.13&&out>-.24&&out<.32);
  });
}

// Walking into the rungs from below climbs up. Walking out of their rail gap
// from above climbs down. Reversing the same movement works midway.
export function stepCastleLadder(castle,body,dt,dx,dz){
  let ladder=body.castleLadder;
  if(ladder&&Math.hypot(body.x-ladder.x-ladder.nx*.42,body.z-ladder.z-ladder.nz*.42)>.24){
    body.castleLadder=null;ladder=null;
  }
  if(!ladder){
    ladder=castleLadderNear(castle,body);
    if(!ladder||Math.abs(body.vy)>.35)return false;
    const toward=dx*ladder.nx+dz*ladder.nz;
    if(body.y<.13?toward>=-.16:toward<=.16)return false;
    body.castleLadder=ladder;
  }
  const climb=-(dx*ladder.nx+dz*ladder.nz);
  const y=Math.max(0,Math.min(CASTLE_GALLERY,body.y+climb*1.65*dt));
  const reachedTop=climb>0&&y===CASTLE_GALLERY;
  const reachedBottom=climb<0&&y===0;
  const offset=reachedTop?-.34:reachedBottom?.91:.42;
  body.x=ladder.x+offset*ladder.nx;
  body.z=ladder.z+offset*ladder.nz;
  body.y=y;
  body.vx=body.vz=body.vy=body.jumpQ=0;
  body.crouched=false;
  body.crouchBlend=(body.crouchBlend||0)*Math.max(0,1-dt*17);
  if(reachedTop||reachedBottom)body.castleLadder=null;
  return true;
}

function stairHeight(stair,x,z,margin=0){
  const dx=x-stair.x,dz=z-stair.z,r=Math.hypot(dx,dz);
  if(r<inner-margin||r>outer+margin)return 0;
  const a=(Math.atan2(dz,dx)-startAngle+tau)%tau;
  return a<steps*stepAngle?stepRise*(1+Math.floor(a/stepAngle)):0;
}

export function hatchAngle(hatch,time){
  const age=time-hatch.triggered;
  return Math.min(1,Math.max(0,(age-.18)/.20),Math.max(0,(3.35-age)/.27))*1.40;
}

export function castleHatchAt(castle,x,z){
  return castle.hatches.findIndex(hatch=>inside(hatch,x,z,-.07));
}

export function startCastleHatch(hatch,time){
  if(!hatch||time-hatch.triggered<3.8)return false;
  hatch.triggered=time;
  return true;
}

export function castleGround(castle,x,z,feet,time){
  let ground=0;
  for(const stair of castle.stairs){
    const y=stairHeight(stair,x,z);
    if(y<=feet+.118)ground=Math.max(ground,y);
  }
  if(feet+.118>=CASTLE_GALLERY&&(
    castle.platforms.some(deck=>inside(deck,x,z,.003))||
    castle.hatches.some(hatch=>hatchAngle(hatch,time)<.42&&inside(hatch,x,z,.003))))return CASTLE_GALLERY;
  return ground;
}

export function castleBlocked(castle,x,z,feet,height,radius){
  if(feet+height>CASTLE_GALLERY&&(castle.tunnelWalls.some(wall=>inside(wall,x,z,radius))||
    feet+height>TUNNEL_ROOF&&castleTunnelAt(castle,x,z)))return true;
  if(!castle.reserved(Math.floor(x),Math.floor(z)))return false;
  if(feet<CASTLE_GALLERY-.18&&castle.furnishings.some(prop=>inside(prop,x,z,radius)))return true;
  if(castle.columns.some(p=>Math.hypot(x-p.x,z-p.z)<.23+radius))return true;
  for(const stair of castle.stairs){
    if(Math.hypot(x-stair.x,z-stair.z)<.23+radius)return true;
    if(stairHeight(stair,x,z)>feet+.118)return true;
  }
  if(feet<CASTLE_GALLERY-.118&&feet+height>CASTLE_GALLERY-.18&&castle.platforms.some(deck=>inside(deck,x,z,radius)))return true;
  if(feet+height>CASTLE_GALLERY&&castle.walls.some(wall=>inside(wall,x,z,radius)))return true;
  return feet>=CASTLE_GALLERY-.11&&feet<CASTLE_GALLERY+.67&&castle.rails.some(rail=>inside(rail,x,z,radius));
}

export function castleHeadroom(castle,x,z,feet,radius){
  if(feet>=CASTLE_GALLERY-.19&&castleTunnelAt(castle,x,z))return TUNNEL_ROOF;
  if(!castle.reserved(Math.floor(x),Math.floor(z)))return 1.25;
  if(feet<CASTLE_GALLERY-.20&&castle.platforms.some(deck=>inside(deck,x,z,radius)))return CASTLE_GALLERY-.18;
  return CASTLE_CEILING;
}

export function castleTunnelAt(castle,x,z){
  const fragments=castle.tunnelTiles.get(Math.floor(z)*castle.width+Math.floor(x));
  return !!fragments?.some(fragment=>inside(fragment,x,z,.002));
}

// Cut just the upstairs doorways through the keep's perimeter. The lower wall
// underneath them still belongs to the original maze.
export function drawCastlePerimeterWall(castle,quad,points,normal,uv,layer){
  const [a,b,,c]=points;
  const fixed=normal[0]?'x':'z',axis=fixed==='x'?2:0,plane=fixed==='x'?0:2;
  const u0=a[axis],u1=b[axis],y0=a[1],y1=c[1];
  const low=Math.min(u0,u1),high=Math.max(u0,u1);
  const portals=castle.tunnels.portals.filter(p=>p.axis===fixed&&Math.abs(p.at-a[plane])<.001&&p.lo<high&&p.hi>low);
  if(!portals.length||y1<=CASTLE_GALLERY||y0>=TUNNEL_ROOF){quad(points,normal,uv,layer);return}
  const holes=portals.map(p=>rect(p.lo,p.hi,CASTLE_GALLERY,TUNNEL_ROOF));
  const slices=holes.reduce((parts,hole)=>parts.flatMap(part=>subtractDeck(part,hole)),[rect(low,high,y0,y1)]);
  const at=(horizontal,height)=>{
    const t=(horizontal-u0)/(u1-u0);
    return [a[0]+(b[0]-a[0])*t,height,a[2]+(b[2]-a[2])*t];
  };
  const map=(horizontal,height)=>{
    const t=(horizontal-u0)/(u1-u0),h=(height-y0)/(y1-y0);
    return [0,1].map(i=>((1-t)*uv[0][i]+t*uv[1][i])*(1-h)+((1-t)*uv[3][i]+t*uv[2][i])*h);
  };
  for(const part of slices){
    const left=u1>u0?part.x0:part.x1,right=u1>u0?part.x1:part.x0;
    const corners=[[left,part.z0],[right,part.z0],[right,part.z1],[left,part.z1]];
    quad(corners.map(pair=>at(...pair)),normal,corners.map(pair=>map(...pair)),layer);
  }
}

// Use the world material for stonework so the torch, shadows and fog match the adjoining maze.
export function castleWindowWall(quad,x,z,top,layer){
  const uv=points=>points.map(([u,y])=>[u,1-y/1.25]);
  const panel=(a,b,low,high)=>quad([[a,low,z],[b,low,z],[b,high,z],[a,high,z]],[0,0,1],
    uv([[a,low],[b,low],[b,high],[a,high]]),layer);
  const left=x+.32,right=x+.68;
  panel(x,left,0,top);panel(right,x+1,0,top);
  let bottom=0;
  for(const [sill,arch] of [[.68,1.55],[2.51,3.69]]){
    panel(left,right,bottom,sill);
    const tip=x+.5,peak=arch+.24;
    quad([[left,arch,z],[tip,peak,z],[tip,peak,z],[left,peak,z]],[0,0,1],uv([[left,arch],[tip,peak],[tip,peak],[left,peak]]),layer);
    quad([[tip,peak,z],[right,arch,z],[right,peak,z],[tip,peak,z]],[0,0,1],uv([[tip,peak],[right,arch],[right,peak],[tip,peak]]),layer);
    bottom=arch+.24;
  }
  panel(left,right,bottom,top);
}

export function drawCastleArchitecture(castle,quad){
  const face=(points,n,layer=0)=>{
    const uv=points.map(([x,y,z])=>n[1]?[x/2,z/2]:[(x*n[2]-z*n[0])/1.5,1-y/1.25]);
    quad(points,n,uv,layer);
  };
  for(const stair of castle.stairs)for(let i=0;i<steps;i++){
    const a=startAngle+i*stepAngle,b=a+stepAngle,y=(i+1)*stepRise;
    const point=(r,t,h)=>[stair.x+r*Math.cos(t),h,stair.z+r*Math.sin(t)];
    const post=.21;
    face([point(post,a,y),point(outer,a,y),point(outer,b,y),point(post,b,y)],[0,1,0],1);
    face([point(post,a,y-.18),point(post,b,y-.18),point(outer,b,y-.18),point(outer,a,y-.18)],[0,-1,0]);
    face([point(post,a,y-.18),point(outer,a,y-.18),point(outer,a,y),point(post,a,y)],[Math.sin(a),0,-Math.cos(a)]);
    face([point(post,b,y-.18),point(outer,b,y-.18),point(outer,b,y),point(post,b,y)],[-Math.sin(b),0,Math.cos(b)]);
    const m=(a+b)/2;
    face([point(outer,a,y-.18),point(outer,b,y-.18),point(outer,b,y),point(outer,a,y)],[Math.cos(m),0,Math.sin(m)]);
  }
  const box=({x0,x1,z0,z1},lo,y,topLayer)=>{
    face([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],[0,1,0],topLayer);
    face([[x0,lo,z0],[x1,lo,z0],[x1,lo,z1],[x0,lo,z1]],[0,-1,0]);
    face([[x0,lo,z0],[x0,lo,z1],[x0,y,z1],[x0,y,z0]],[-1,0,0]);
    face([[x1,lo,z0],[x1,lo,z1],[x1,y,z1],[x1,y,z0]],[1,0,0]);
    face([[x0,lo,z0],[x1,lo,z0],[x1,y,z0],[x0,y,z0]],[0,0,-1]);
    face([[x0,lo,z1],[x1,lo,z1],[x1,y,z1],[x0,y,z1]],[0,0,1]);
  };
  for(const platform of castle.platforms)box(platform,CASTLE_GALLERY-.18,CASTLE_GALLERY,1);
  for(const wall of castle.walls)box(wall,CASTLE_GALLERY,CASTLE_CEILING,0);
  for(const wall of castle.tunnelWalls)box(wall,CASTLE_GALLERY,TUNNEL_ROOF+.12,0);
  for(const roof of castle.tunnels.decks)box(roof,TUNNEL_ROOF,TUNNEL_ROOF+.12,2);
  for(const {x,z,nx,nz,roomId} of castle.tunnelWindows){
    const point=(u,y)=>[x+nx*.022+nz*u,y,z+nz*.022-nx*u];
    const left=point(-.25,2.25),right=point(.25,2.25);
    const shoulderL=point(-.25,2.89),shoulderR=point(.25,2.89),peak=point(0,3.11);
    const normal=[nx,0,nz],uv=Array.from({length:4},()=>[roomId*.047,0]);
    quad([left,right,shoulderR,shoulderL],normal,uv,CASTLE_VALLEY_LAYER);
    quad([shoulderL,shoulderR,peak,peak],normal,uv,CASTLE_VALLEY_LAYER);
  }
}

// Local XY panels face into the room.
function wallPanel(points){
  const vertices=[];
  for(let i=1;i<points.length-1;i++){
    for(const [x,y] of [points[0],points[i],points[i+1]])vertices.push(x,y,0,0,0,1);
  }
  return vertices;
}
const bannerCloth=wallPanel([[0,-.57],[.26,-.38],[.26,.46],[-.26,.46],[-.26,-.38]]);

const rugColors=[[.115,.134,.16,2],[.29,.074,.081,10],[.095,.19,.24,10],[.20,.225,.108,10]];
const stewColor=[.34,.17,.055,6];

function drawHearth(f,{slab,seg},stone,edge,iron){
  slab(f,[0,.066,.31],[1.38,.13,.66],edge);
  slab(f,[0,.55,.072],[1.28,.95,.12],[.16,.11,.09,9]);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)slab(f,[side*.51,.236+i*.215,.276],[.27,.208,.51],i%2?stone:edge);
    seg(f,[side*.22,.71,.43],[0,.95,.43],.025,.025,iron);
  }
  slab(f,[0,1.04,.27],[1.25,.22,.51],stone);
  slab(f,[0,1.18,.29],[1.37,.09,.59],edge);
  for(const [x,z] of [[-.12,.34],[.12,.40]])seg(f,[x-.15,.16,z-.13],[x+.14,.18,z+.12],.051,.043,[.21,.107,.055,6]);
  slab(f,[0,.145,.368],[.59,.024,.33],[.50,.16,.032,11]);
  seg(f,[0,.34,.43],[0,.57,.43],.16,.251,iron);
  seg(f,[0,.57,.43],[0,.74,.43],.251,.226,iron);
  seg(f,[0,.735,.43],[0,.763,.43],.233,.233,iron);
  seg(f,[0,.763,.43],[0,.766,.43],.212,.212,stewColor);
  for(const [x,z,color] of [[-.08,.37,[.56,.26,.06,5]],[.07,.51,[.48,.37,.16,5]],[.12,.40,[.24,.30,.115,5]]]){
    slab(f,[x,.768,z],[.054,.018,.043],color);
  }
  seg(f,[0,.93,.43],[0,1.06,.43],.018,.018,iron);
}

function drawArmor(f,{slab,seg,ball}){
  const steel=[.42,.46,.48,3],dark=[.105,.118,.13,4],rim=[.53,.50,.40,4];
  slab(f,[0,.059,0],[.61,.118,.46],[.23,.215,.19,9]);
  for(const side of [-1,1]){
    const x=side*.12;
    slab(f,[x,.166,.043],[.166,.092,.26],steel);
    seg(f,[x,.18,0],[x,.45,0],.067,.082,steel);
    ball(f,[x,.47,.042],[.091,.079,.072],rim,true);
    seg(f,[x,.48,0],[side*.102,.76,0],.077,.102,steel);
    ball(f,[side*.23,1.105,0],[.133,.104,.125],steel,true);
    seg(f,[side*.255,1.072,0],[side*.285,.895,.022],.077,.069,steel);
    seg(f,[side*.285,.895,.022],[side*.26,.748,.091],.064,.048,steel);
    ball(f,[side*.26,.72,.10],[.061,.073,.066],dark,true);
  }
  for(let i=0;i<3;i++)slab(f,[0,.735+i*.057,0],[.36-i*.018,.06,.227],i%2?steel:rim);
  ball(f,[0,.992,.015],[.225,.218,.141],steel,true);
  for(let i=0;i<3;i++)slab(f,[0,.885+i*.091,.133],[.272+i*.026,.018,.03],rim);
  seg(f,[0,1.174,0],[0,1.23,0],.107,.107,dark);
  ball(f,[0,1.333,.015],[.145,.162,.139],steel);
  slab(f,[0,1.309,.137],[.219,.069,.082],steel);
  slab(f,[0,1.334,.181],[.173,.023,.009],dark);
  for(const x of [-.052,0,.052])slab(f,[x,1.296,.18],[.012,.019,.012],dark);
}

export function drawCastleDetails(castle,frame,{slab,seg,emit,ball}){
  const limestone=[.46,.44,.41,9],edge=[.60,.58,.55,9],iron=[.13,.145,.16,4],cloth=[.115,.134,.16,2];
  for(const p of [...castle.stairs,...castle.columns]){
    const f=frame(p.x,p.z);
    const top=p.tunnel?TUNNEL_ROOF:4.23;
    seg(f,[0,.12,0],[0,top,0],.22,.22,limestone);
    for(const y of [.10,.24,1.89,top-.13,top])slab(f,[0,y,0],[.59,.13,.59],edge);
  }
  for(const {x0,x1,z0,z1} of castle.rails){
    const f=frame((x0+x1)/2,(z0+z1)/2),dx=x1-x0,dz=z1-z0;
    slab(f,[0,CASTLE_GALLERY+.64,0],[dx+.035,.075,dz+.035],edge);
    const length=Math.max(dx,dz),count=Math.max(1,Math.ceil(length/.35));
    for(let i=0;i<=count;i++){
      const u=i/count-.5;
      slab(f,[dx>dz?dx*u:0,CASTLE_GALLERY+.30,dz>dx?dz*u:0],[.052,.60,.052],iron);
    }
  }
  const rung=[.31,.28,.25,6],fastener=[.31,.33,.36,4];
  for(const {x,z,nx,nz} of castle.ladders){
    const f=frame(x+nx*.1,z+nz*.1);
    const size=(width,height,depth)=>nx?[depth,height,width]:[width,height,depth];
    for(const side of [-1,1]){
      slab(f,[side*nz*.30,1.16,side*nx*.30],size(.095,2.30,.10),rung);
      for(const y of [.10,1.65,2.21])slab(f,[side*nz*.30,y,side*nx*.30],size(.113,.11,.14),fastener);
    }
    for(let y=.20;y<2.19;y+=.23)slab(f,[0,y,0],size(.59,.062,.08),rung);
  }
  for(const {x0,x1,z0,z1,y=CASTLE_GALLERY,style=0} of castle.rugs){
    const f=frame((x0+x1)/2,(z0+z1)/2),w=x1-x0,d=z1-z0;
    const trim=style?[.49,.36,.19,10]:[.31,.33,.36,2];
    slab(f,[0,y+.009,0],[w,.014,d],rugColors[style]);
    for(const side of [-1,1]){
      slab(f,[side*(w/2-.075),y+.018,0],[.035,.007,d-.10],trim);
      slab(f,[0,y+.018,side*(d/2-.075)],[w-.12,.007,.035],trim);
    }
    if(style)for(const dz of [0,-d*.28,d*.28]){
      const motif=frame((x0+x1)/2,(z0+z1)/2+dz,Math.PI/4);
      slab(motif,[0,y+.019,0],[.16,.006,.16],trim);
    }
  }
  for(const {x,z} of castle.hearths)drawHearth(frame(x,z),{slab,seg},limestone,edge,iron);
  for(const {x,z,yaw} of castle.armor)drawArmor(frame(x,z,yaw),{slab,seg,ball});
  for(const {x} of castle.windows){
    const f=frame(x,1.07);
    for(const y of [.65,2.48])slab(f,[0,y,0],[.56,.09,.23],edge);
    for(const side of [-1,1]){
      slab(f,[side*.225,3.09,0],[.10,1.12,.22],limestone);
      seg(f,[side*.23,3.64,.007],[0,3.99,.007],.065,.065,edge);
    }
  }
  for(const x of [4,8,12,16]){
    const f=frame(x,1.10);
    slab(f,[0,3.63,.015],[.62,1.18,.028],cloth);
    slab(f,[0,4.18,.035],[.75,.045,.048],iron);
    slab(f,[0,3.66,.037],[.035,.58,.012],edge);
    slab(f,[0,3.77,.037],[.22,.034,.012],edge);
  }
  const brass=[.62,.42,.18,4];
  for(const {x,z,nx,nz} of castle.tunnelWindows){
    const f=frame(x,z,Math.atan2(-nx,nz));
    for(const side of [-1,1]){
      slab(f,[side*.27,2.57,.044],[.075,.69,.085],limestone);
      seg(f,[side*.27,2.89,.044],[0,3.14,.044],.039,.039,edge);
    }
    slab(f,[0,2.24,.053],[.64,.07,.105],edge);
  }
  const flagColors=[[.43,.13,.16,10],[.15,.24,.34,10],[.23,.32,.21,10]];
  for(const {x,z,nx,nz,roomId} of castle.banners){
    const f=frame(x,z,Math.atan2(-nx,nz));
    emit(bannerCloth,f,[0,2.66,.055],[1,1,1],flagColors[roomId%flagColors.length]);
    slab(f,[0,3.13,.058],[.65,.045,.064],brass);
    slab(f,[0,2.66,.061],[.046,.42,.01],brass);
    slab(f,[0,2.72,.061],[.23,.046,.01],brass);
    for(const side of [-1,1]){
      slab(f,[side*.31,3.13,.055],[.042,.068,.075],iron);
      seg(f,[side*.23,2.28,.06],[0,2.11,.06],.012,.012,brass);
    }
  }
  for(const {x,y,z} of castle.lamps){
    const f=frame(x,z);
    slab(f,[0,y-.17,0],[.10,.30,.10],iron);
    slab(f,[0,y-.03,0],[.16,.045,.16],edge);
  }
}

export function drawCastleHatches(castle,time,frame,{slab,subF,rX}){
  const wood=[.25,.23,.21,6],iron=[.13,.15,.17,4];
  for(const hatch of castle.hatches){
    const width=hatch.x1-hatch.x0,length=hatch.z1-hatch.z0;
    const f=subF(frame((hatch.x0+hatch.x1)/2,hatch.z0),[0,CASTLE_GALLERY,0],rX(hatchAngle(hatch,time)));
    for(let i=0;i<6;i++)slab(f,[(i-2.5)*width/6,-.045,length/2],[width/6-.011,.085,length],wood);
    for(const x of [-.32,.32])slab(f,[x,.001,length/2],[.056,.013,length-.09],iron);
    slab(f,[0,.025,length*.80],[.19,.036,.045],iron);
  }
}

export function drawCastleHearthEffects(castle,t,ex,ez,spr){
  for(const {x,z} of castle.hearths){
    if((x-ex)**2+(z-ez)**2>100)continue;
    const time=t+x;
    for(let i=-2;i<=2;i++){
      const a=time*(7+i*.61)+i*1.6;
      const h=(.23-.023*Math.abs(i))*(1+.27*Math.sin(a)+.14*Math.sin(a*2.31));
      spr(x+i*.104+Math.sin(a)*.022,.154+h*.5,z+.397+(i%2)*.038,.2,h,12,1,1,1,.88,1);
    }
    for(let i=0;i<7;i++){
      const lift=(time*(.55+i*.031)+i*.143)%1;
      const side=Math.sin(i*2.39);
      spr(x+side*(.16+.08*lift),.19+.48*lift,z+.49,.03,.036,7,1,.48,.09,.7*(1-lift),1);
      const steam=(time*(.74+i*.019)+i*.143)%1;
      const size=.073+steam*.145;
      spr(x+side*.13+Math.sin(time*2+i)*steam*.075,.79+steam*.31,z+.44+.11*Math.cos(i*2.39),size,size*1.21,7,.84,.81,.74,.62*(1-steam),0);
      const bubble=(time*(1.5+i*.042)+i*.143)%1;
      spr(x+side*.155,.777+bubble*.055,z+.43+.15*Math.cos(i*2.39),.028+bubble*.02,.03,7,.91,.66,.28,.82*(1-bubble),0);
    }
  }
}

// The same procedural skyline is used for the north wall and for the tunnel windows.
function valleyMaterial(tunnelWindow){
  return new THREE.ShaderMaterial({fog:false,side:tunnelWindow?THREE.FrontSide:THREE.DoubleSide,
    defines:tunnelWindow?{TUNNEL_WINDOW:1}:{},
    vertexShader:`varying vec2 vUv;
      #ifdef TUNNEL_WINDOW
      varying vec3 vRay,vNormal;
      #endif
      void main(){
        vUv=uv;
        #ifdef TUNNEL_WINDOW
        vRay=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        vNormal=normalize(mat3(modelMatrix)*normal);
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 vUv;
      #ifdef TUNNEL_WINDOW
      varying vec3 vRay,vNormal;
      #endif
      float hash(float x){return fract(sin(x*45.81)*43758.5453);}
      float noise(float x){float i=floor(x),f=fract(x);return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));}
      void main(){
        #ifdef TUNNEL_WINDOW
        // Sample the landscape by sightline so the view shifts as players pass the opening.
        vec3 tangent=vec3(vNormal.z,0.,-vNormal.x);
        float azimuth=atan(dot(vRay,tangent),max(.01,-dot(vRay,vNormal)));
        float elevation=atan(vRay.y,max(.01,length(vRay.xz)));
        vec2 p=vec2(vUv.x+azimuth*.44,.57+elevation*.89);
        #else
        vec2 p=vec2(vUv.x,(vUv.y-.5)*(32./18.)+.5);
        #endif
        vec3 sky=mix(vec3(.70,.75,.73),vec3(.26,.37,.43),smoothstep(.39,.84,p.y));
        vec3 col=sky+vec3(.12,.09,.051)*exp(-length((p-vec2(.64,.65))*vec2(4.,2.2))*4.);
        for(int i=0;i<5;i++){
          float k=float(i),x=p.x*(13.+k*5.)+k*11.;
          float ridge=.59-k*.052+noise(x)*(.10+k*.012)+noise(x*3.2)*.024+noise(x*10.)*.008;
          vec3 hill=mix(vec3(.47,.55,.55),vec3(.115,.23,.26),k/4.);
          float haze=exp(-abs(p.y-ridge+.10)*15.);
          hill=mix(hill,vec3(.59,.66,.65),haze*(.63-k*.075));
          col=mix(col,hill,1.-smoothstep(ridge-.004,ridge+.003,p.y));
        }
        float fog=sin(p.y*104.+sin(p.x*27.)*.92)*.035+.09;
        col=mix(col,vec3(.66,.70,.69),fog*(1.-smoothstep(.52,.77,p.y)));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
}
let tunnelValleyMaterial;
export function castleTunnelValleyMaterial(){
  return tunnelValleyMaterial??=valleyMaterial(true);
}

export function createCastleValley(){
  const geometry=new THREE.PlaneGeometry(56,32);
  const material=valleyMaterial(false);
  const valley=new THREE.Mesh(geometry,material);
  valley.name='Misty valley';valley.position.set(10,2.5,-9);
  return valley;
}
