/* ---------- The room builder's constructor: a spec (src/room-builder/plan.js) -> a Three.js room, built in phases ----------
   createRoomBuild(spec) returns {group,phases,info,update(t),dispose()}. Nothing is built until a phase runs: phases[i].run() is async, adds its piece
   to `group` (a detached group, origin at the room's center, floor at y=0), and the caller spreads them over time so the player can watch the bar.
   info = {shape,w,d,h,spawn:{x,z,yaw},exit:{x,z},colliders:[{x,z,r}|{x,z,hw,hd}],ceiling:bool,background,fog} is what the walking room reads.
   Models come from the catalog (src/assets/: furnishings, creatures, nature props); the room only places them. */
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';
import {ASSETS} from '../assets/index.js';
import {natureMaterial} from '../nature.js';
import {stillwoodPlaceholder} from '../assets/props.js';
import {roomBuilderDoorModel} from '../assets/room-door.js';
import {PROPS,phasePlan} from './plan.js';

export const POINT_LIGHTS=3;   // always exactly this many point lights, so every built room shares one shader program set
const TAU=Math.PI*2;
// target height (m) for a nature prop, so a baked tree fits whatever room it is placed in
const NATURE_HEIGHT={fir:4.2,oak:4.4,snag:3,shrub:0.95,mossrock:0.8,boulder:0.75,slab:0.45,bigrock:2.6,grass:0.42,reed:1.1,tulip:0.42,daisy:0.42};
const ASSET_SCALE={goose:1,fox:1,bunny:1,bee:0.8,frog:0.9,squirrel:1,moose:0.8,fish:0.6};

// ---- procedural surface patterns, drawn once at load time (grayscale; the material color tints them)
const patternCache=new Map();
function pattern(name){
  if(patternCache.has(name))return patternCache.get(name);
  const S=256,cv=document.createElement('canvas');cv.width=cv.height=S;
  const g=cv.getContext('2d'),rnd=mulberry32(name.length*977+name.charCodeAt(0));
  const shade=(v)=>{const c=Math.max(0,Math.min(255,Math.round(v)));return `rgb(${c},${c},${c})`};
  g.fillStyle=shade(215);g.fillRect(0,0,S,S);
  const speck=(n,amp)=>{for(let i=0;i<n;i++){g.fillStyle=shade(215+(rnd()-0.5)*amp);g.fillRect(rnd()*S,rnd()*S,1+rnd()*3,1+rnd()*3)}};
  if(name==='planks'){   // 8 planks across, each with grain
    for(let i=0;i<8;i++){
      g.fillStyle=shade(200+rnd()*40);g.fillRect(i*32,0,32,S);
      g.strokeStyle=shade(170);g.lineWidth=1;
      for(let k=0;k<7;k++){g.globalAlpha=0.25;g.beginPath();const x=i*32+3+rnd()*26;g.moveTo(x,0);g.bezierCurveTo(x+4,S*0.3,x-4,S*0.6,x+2,S);g.stroke()}
      g.globalAlpha=1;g.fillStyle=shade(120);g.fillRect(i*32,0,2,S);
      const cut=rnd()*S;g.fillStyle=shade(130);g.fillRect(i*32,cut,32,2);
    }
  }else if(name==='bricks'){
    g.fillStyle=shade(120);g.fillRect(0,0,S,S);
    for(let r=0;r<8;r++)for(let c=-1;c<4;c++){
      const x=c*64+(r%2?32:0),y=r*32;g.fillStyle=shade(190+rnd()*55);g.fillRect(x+2,y+2,60,28);
    }
    speck(500,60);
  }else if(name==='tiles'){
    g.fillStyle=shade(110);g.fillRect(0,0,S,S);
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){g.fillStyle=shade(205+rnd()*40);g.fillRect(c*64+2,r*64+2,60,60)}
    speck(200,40);
  }else if(name==='rock'){
    for(let i=0;i<60;i++){g.fillStyle=shade(170+rnd()*80);g.beginPath();g.arc(rnd()*S,rnd()*S,4+rnd()*12,0,TAU);g.globalAlpha=0.22;g.fill()}
    g.globalAlpha=1;speck(500,80);
  }else if(name==='leaves'){
    for(let i=0;i<700;i++){g.fillStyle=shade(130+rnd()*125);g.beginPath();g.ellipse(rnd()*S,rnd()*S,3+rnd()*5,2+rnd()*3,rnd()*3,0,TAU);g.fill()}
  }else{speck(800,50)}
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  patternCache.set(name,t);return t;
}
const PATTERN_FOR={stone:'rock',rock:'rock',hedge:'leaves',grass:'leaves',sand:'none',ice:'none',plaster:'none',metal:'tiles',tile:'tiles',carpet:'none',wood:'planks'};
// one surface material from a spec surface: {kind,color,pattern}
function surfaceMaterial(surf,repeatKey){
  const pat=surf.pattern!=='none'?surf.pattern:PATTERN_FOR[surf.kind]||'none';
  const base={color:surf.color,map:pattern(pat),side:THREE.DoubleSide};
  switch(surf.kind){
    case 'wood':return mats.wood({...base,roughness:0.78});
    case 'metal':return mats.metal({...base,roughness:0.4,metalness:0.55});
    case 'ice':return mats.stone({...base,map:pattern('rock'),roughness:0.12,metalness:0.1,emissive:0x1a3548,emissiveIntensity:0.55});
    case 'tile':return mats.stone({...base,roughness:0.28});
    case 'hedge':case 'grass':return mats.cloth({...base,roughness:0.95});
    case 'plaster':return mats.stone({...base,map:pattern('none'),roughness:0.9});
    default:return mats.stone({...base,roughness:0.92});
  }
}
// a plane whose texture repeats every ~2 m (the uv is scaled, so one cached texture serves every size)
function plane(w,h,mat,tile=2){
  const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/tile,uv.getY(i)*h/tile);
  return new THREE.Mesh(geo,mat);
}

function boxOf(obj){obj.updateMatrixWorld(true);return new THREE.Box3().setFromObject(obj)}
const placeBox=(obj)=>{const b=boxOf(obj),s=new THREE.Vector3();b.getSize(s);return {b,w:s.x,h:s.y,d:s.z}};

export function createRoomBuild(spec){
  const {shape,size:{w,d,h}}=spec;
  const group=new THREE.Group();group.name='Built room';
  const rng=mulberry32(spec.seed>>>0||1);
  const round=shape==='round',R=w/2;
  const info={shape,w,d:round?w:d,h,ceiling:true,spawn:{x:0,z:(round?R:d/2)-1.4,yaw:0},exit:{x:0,z:(round?R:d/2)-0.5},colliders:[],background:0x08080c,fog:spec.light.fog||null,seed:spec.seed};
  const outdoor=!!spec.light.sky;
  info.ceiling=!outdoor;
  info.background=outdoor?spec.light.sky:(spec.light.fog?spec.light.fog.color:0x08080c);
  const D=info.d;
  const animated=[],flicker=[],natureTime={value:0};
  const slots=new Map();       // wall -> intervals taken [a,b]
  const disposables=[];
  let natureMat=null;
  const inWall=(x,z)=>round?Math.hypot(x,z)<R-0.5:Math.abs(x)<w/2-0.5&&Math.abs(z)<D/2-0.5;

  // ---- placement helpers
  const free=(x,z,r)=>{
    if(Math.hypot(x-info.spawn.x,z-info.spawn.z)<1.6+r)return false;             // keep the way in clear
    if(Math.hypot(x-info.exit.x,z-info.exit.z)<1.3+r)return false;
    for(const c of info.colliders){
      if(c.r!==undefined){if(Math.hypot(x-c.x,z-c.z)<c.r+r)return false}
      else if(Math.abs(x-c.x)<c.hw+r&&Math.abs(z-c.z)<c.hd+r)return false;
    }
    return true;
  };
  function scatter(r,tries=40){
    for(let i=0;i<tries;i++){
      let x,z;
      if(round){const a=rng()*TAU,rad=Math.sqrt(rng())*(R-0.8-r);x=Math.cos(a)*rad;z=Math.sin(a)*rad}
      else{x=(rng()*2-1)*(w/2-0.7-r);z=(rng()*2-1)*(D/2-0.7-r)}
      if(inWall(x,z)&&free(x,z,r))return {x,z};
    }
    return null;
  }
  // a spot along a wall for something `len` wide: returns {x,z,yaw} with +z of the model facing the room's middle
  function wallSpot(len,depth){
    const walls=round?[]:[
      {id:'n',len:w-1.2,at:t=>({x:-w/2+0.6+t,z:-D/2}),yaw:0},
      {id:'s',len:w-1.2,at:t=>({x:-w/2+0.6+t,z:D/2}),yaw:Math.PI,avoid:[w/2-2.0,w/2+0.8]},     // the exit door is on this wall, centered
      {id:'w',len:D-1.2,at:t=>({x:-w/2,z:-D/2+0.6+t}),yaw:Math.PI/2},
      {id:'e',len:D-1.2,at:t=>({x:w/2,z:-D/2+0.6+t}),yaw:-Math.PI/2},
    ];
    if(round){
      for(let i=0;i<24;i++){
        const a=rng()*TAU,x=Math.sin(a)*(R-0.05),z=Math.cos(a)*(R-0.05);
        if(Math.hypot(x-info.exit.x,z-info.exit.z)<2)continue;
        const key='r'+Math.round(a*4);if(slots.has(key))continue;slots.set(key,[]);
        return {x,z,yaw:Math.atan2(-x,-z)};
      }
      return null;
    }
    const order=walls.map(x=>({x,k:rng()})).sort((a,b)=>a.k-b.k).map(o=>o.x);
    for(const wall of order){
      const taken=slots.get(wall.id)||[];
      for(let tries=0;tries<20;tries++){
        const t=rng()*Math.max(0,wall.len-len);
        const a=t,b=t+len,span=wall.avoid;
        if(span&&b>span[0]-0.6&&a<span[1]+0.6)continue;
        if(taken.some(([p,q])=>a<q+0.1&&b>p-0.1))continue;
        taken.push([a,b]);slots.set(wall.id,taken);
        const p=wall.at(t+len/2);
        return {x:p.x,z:p.z,yaw:wall.yaw};
      }
    }
    return null;
  }
  const cornerSpots=()=>{
    if(round)return [];
    const m=0.55;return [[-w/2+m,-D/2+m],[w/2-m,-D/2+m],[-w/2+m,D/2-m],[w/2-m,D/2-m]].filter(([x,z])=>Math.hypot(x-info.exit.x,z-info.exit.z)>2).map(([x,z])=>({x,z,yaw:Math.atan2(-x,-z)}));
  };

  // ---- one model of a prop id
  async function makeModel(id,k){
    const spec0=PROPS[id];
    if(spec0.src==='furn')return ASSETS['furn-'+id].build({seed:(spec.seed+k*31)>>>0,...(id==='stalagmite'?{color:spec.surfaces.floor.color}:{})});
    if(spec0.src==='asset')return ASSETS[id].build({variant:k%2,seed:spec.seed+k});
    // nature: a baked {near,far} geometry, or its cheap stand-in when the bake fails
    let near;
    try{near=(await ASSETS[id].build({variant:k%3,seed:spec.seed+(k%3)})).near}catch(e){near=stillwoodPlaceholder(id==='bigrock'||id==='slab'||id==='boulder'||id==='mossrock'?id:id)}
    natureMat??=natureMaterial({UT:natureTime});
    const m=new THREE.Mesh(near,natureMat);const g=new THREE.Group();g.add(m);
    const b=boxOf(g),hgt=Math.max(0.01,b.max.y-b.min.y);
    let s=(NATURE_HEIGHT[id]||1)/hgt;
    if(info.ceiling)s=Math.min(s,(h-0.5)/hgt);
    g.scale.setScalar(s);g.position.y=-b.min.y*s;
    const wrap=new THREE.Group();wrap.add(g);return wrap;
  }

  const addProp=async(p)=>{
    const info0=PROPS[p.id];
    for(let k=0;k<p.count;k++){
      const m=await makeModel(p.id,k);
      if(ASSET_SCALE[p.id])m.scale.setScalar(ASSET_SCALE[p.id]);
      const {w:mw,d:md}=placeBox(m);
      const r=Math.max(0.15,Math.max(mw,md)/2*0.8);
      let spot=null,rot=rng()*TAU;
      const place=info0.place;
      if(place==='ceiling'){
        const sp=k===0?{x:0,z:0}:scatter(0.9);if(!sp)continue;m.position.set(sp.x,h,sp.z);
      }else{
        if(place==='center'&&k===0&&free(0,0,0)){spot={x:0,z:0}}
        else if(place==='ring'){
          // pillars stand in pairs along the long walls, inset from them
          const along=round?null:D>=w;const n=Math.ceil(p.count/2);
          const i=Math.floor(k/2),side=k%2?1:-1;
          if(round){const a=(k/p.count)*TAU+0.3;spot={x:Math.cos(a)*(R-1.2),z:Math.sin(a)*(R-1.2)}}
          else spot=along?{x:side*(w/2-1.1),z:-D/2+1.2+(i+0.5)*((D-3.6)/n)}:{x:-w/2+1.2+(i+0.5)*((w-3.6)/n),z:side*(D/2-1.1)};
          if(spot&&!free(spot.x,spot.z,r*0.6))spot=null;
          spot??=scatter(r);
        }else if(place==='wall'){
          const ws=wallSpot(Math.max(0.5,mw)+0.08,md);
          if(ws){spot=ws;rot=ws.yaw}
          else spot=scatter(r);
        }else if(place==='corner'){
          const cs=cornerSpots().filter(c=>free(c.x,c.z,r*0.7));
          const c=cs.length?cs[Math.floor(rng()*cs.length)]:null;
          if(c){spot=c;rot=c.yaw+(rng()-0.5)*0.6}else spot=scatter(r);
        }else spot=scatter(r);
        if(!spot)continue;
        m.position.set(spot.x,0,spot.z);
        m.rotation.y=place==='wall'?rot:(info0.src==='furn'&&['bed','couch','table','desk','fountain'].includes(p.id)?Math.round(rng()*2)*Math.PI/2:rot);
        const bb=placeBox(m);
        if(place==='wall')info.colliders.push({x:spot.x+Math.sin(spot.yaw)*(md/2),z:spot.z+Math.cos(spot.yaw)*(md/2),hw:Math.abs(Math.cos(spot.yaw))*mw/2+Math.abs(Math.sin(spot.yaw))*md/2,hd:Math.abs(Math.sin(spot.yaw))*mw/2+Math.abs(Math.cos(spot.yaw))*md/2});
        else if(place!=='center'||p.id!=='rug')if(p.id!=='rug')info.colliders.push({x:spot.x,z:spot.z,r:Math.max(0.2,Math.max(bb.w,bb.d)/2*0.75)});
        // fliers and swimmers hover; everything else stands on the floor
        if(p.id==='bee')m.position.y=1.2+rng()*0.8;
      }
      group.add(m);
      if(m.userData.pose)animated.push({m,ph:rng()*10,p:p.id});
    }
  };

  // ---- the phases (names and timing weights come from plan.js so the bar and the work agree)
  const plan=phasePlan(spec);
  const runs=[];
  runs.push(async()=>{   // floor
    const mat=surfaceMaterial(spec.surfaces.floor);disposables.push(mat);
    const f=round?new THREE.Mesh(new THREE.CircleGeometry(R,40),mat):plane(w,D,mat);
    f.rotation.x=-Math.PI/2;
    if(round){const uv=f.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-0.5)*w/2,(uv.getY(i)-0.5)*w/2)}
    group.add(f);
  });
  runs.push(async()=>{   // walls, trim and the exit door
    const mat=surfaceMaterial(spec.surfaces.wall);disposables.push(mat);
    const trim=mats.wood({color:0x2a1c12,roughness:0.7});
    if(round){
      const geo=new THREE.CylinderGeometry(R,R,h,36,1,true),uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.PI*w/2,uv.getY(i)*h/2);
      const wall=new THREE.Mesh(geo,mat);wall.position.y=h/2;group.add(wall);
      const base=new THREE.Mesh(new THREE.TorusGeometry(R-0.02,0.05,6,48),trim);base.rotation.x=Math.PI/2;base.position.y=0.09;group.add(base);
    }else{
      for(const [len,x,z,ry] of [[w,0,-D/2,0],[w,0,D/2,Math.PI],[D,-w/2,0,Math.PI/2],[D,w/2,0,-Math.PI/2]]){
        const m=plane(len,h,mat);m.position.set(x,h/2,z);m.rotation.y=ry;group.add(m);
        const b=new THREE.Mesh(new THREE.BoxGeometry(len,0.18,0.06),trim);b.position.set(x,0.09,z);b.rotation.y=ry;
        b.position.x+=Math.sin(ry)*-0.03;b.position.z+=Math.cos(ry)*0.03;group.add(b);
      }
    }
    // the exit: the door you came in by, at the +z wall's middle, facing into the room
    const door=roomBuilderDoorModel({plain:true});door.position.set(0,0,round?R:D/2);door.rotation.y=Math.PI;group.add(door);
    disposables.push(door);
  });
  runs.push(async()=>{   // ceiling
    if(!info.ceiling)return;
    const mat=surfaceMaterial(spec.surfaces.ceiling);disposables.push(mat);
    const c=round?new THREE.Mesh(new THREE.CircleGeometry(R,40),mat):plane(w,D,mat);
    c.rotation.x=Math.PI/2;c.position.y=h;group.add(c);
    if(!round)for(let i=0;i<Math.floor(D/4);i++){   // beams
      const b=new THREE.Mesh(new THREE.BoxGeometry(w,0.18,0.22),mats.wood({color:0x2a1c12,roughness:0.8}));b.position.set(0,h-0.09,-D/2+2+i*4);group.add(b);
    }
  });
  runs.push(async()=>{   // lights: exactly POINT_LIGHTS point lights, plus a soft hemisphere
    const L=spec.light;
    const hemi=new THREE.HemisphereLight(L.sky?L.sky:L.ambientColor,0x20180f,L.ambient);group.add(hemi);
    const along=D>=w?'z':'x',span=(along==='z'?D:w)*0.5;
    const spots=[[0.0],[0.33],[-0.33]];
    const lh=Math.min(h-0.35,outdoor?4.5:h-0.35);
    const area=round?Math.PI*R*R:w*D;
    const colors=[L.color,L.accent??L.color,L.color];
    for(let i=0;i<POINT_LIGHTS;i++){
      const t=spots[i][0],x=along==='x'?t*span*2:0,z=along==='z'?t*span*2:0;
      const big=Math.max(w,D);
      // the intensity follows how far the light has to reach, not the whole floor
      const reach=Math.min(big,Math.max(w,D)*0.55+4);
      const light=new THREE.PointLight(colors[i],L.intensity*(6+reach*reach*0.34)*(i===0?1:0.8)*(h>4?1.4:1),Math.max(14,big*1.1),2);
      light.position.set(x,lh,z);group.add(light);
      if(L.flicker)flicker.push({light,base:light.intensity,ph:i*2.1});
      // a visible fixture where the light sits (a lamp panel, or nothing outdoors)
      if(!outdoor){const fx=new THREE.Mesh(new THREE.SphereGeometry(0.12,10,8),mats.glow({color:colors[i],fog:false}));fx.position.set(x,lh+0.05,z);group.add(fx)}
    }
    void area;
  });
  spec.props.forEach(p=>runs.push(()=>addProp(p)));
  runs.push(async()=>{});   // final touches: nothing left to build; the pause lets the bar finish
  while(runs.length<plan.length)runs.push(async()=>{});
  const phases=plan.map(([name,weight],i)=>({name,weight,run:runs[i]||(async()=>{})}));

  function update(t){
    natureTime.value=t;
    for(const a of animated)a.m.userData.pose(t+a.ph,{phase:t+a.ph,speed:0});
    for(const f of flicker)f.light.intensity=f.base*(1+0.07*Math.sin(t*9+f.ph)+0.04*Math.sin(t*23+f.ph*3));
  }
  function dispose(){
    group.removeFromParent();
    group.traverse(o=>{o.geometry?.dispose?.()});
    for(const m of disposables){if(m.isMaterial){m.map=null;m.dispose()}}
  }
  return {group,phases,info,update,dispose,spec};
}

// run every phase to the end (a node/test helper and the instant path): resolves with the build
export async function buildAll(spec){
  const b=createRoomBuild(spec);
  for(const p of b.phases)await p.run();
  return b;
}
