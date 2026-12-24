// Keep Siege scenery (placed by src/keep-siege.js): one themed landscape per map. THEMES is the data (sky, light, ground and road colors,
// weather); buildField lays out sky, hills, ground, road, planting and the two camps for a map from the same code. It is a generator, so a
// map can be built all at once with the room or a few steps a frame while the player is in the lobby. Look only: nothing here collides or
// changes the rules. Everything goes into the `root` it is given.
import * as THREE from 'three';
import {mulberry32} from './lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from './lib/math.js';
import * as mats from './lib/materials.js';
import {bakeSpec,getProp,stillwoodPlaceholder,natureMaterial} from './assets/props.js';
import {furnishing} from './assets/furnishings.js';
import {cratePileModel,cactusModel} from './assets/market.js';
import {siegeBarracksModel,siegeTentModel,siegeGateModel} from './assets/siege.js';
import {siegePineModel,siegeMesaModel,siegeIceShardsModel,siegeBogPoolModel,siegeDeadTreeModel,siegeReedsModel} from './assets/siege-nature.js';
import * as K from './keep-siege-rules.js';

// haze is the fog, the horizon and the far ground in one color, so the edge of the field never shows
export const THEMES={
  meadow:{haze:0xb68f8c,fog:[42,108],bloom:0.3,
    hemi:[0xdde4ff,0x8c7250,1.75],sun:[0xffdcac,2.2,[-14,18,14]],rim:[0xff9a62,0.8,[24,8,-6]],
    west:[0x9d8cab,0x7282b4,0x2f4480],east:[0xffb066,0xd9828c,0x3d5292],disc:[0xffd9a0,[112,17,-14],30],clouds:[[0xffb392,0.75],[0xc4b3d4,0.55]],
    hills:[[104,6,16,0xa88a95,0x8a7598,2],[72,2.5,8,0x86786a,0x5b5874,5]],
    ground:{deep:0x4c7434,fresh:0x769c42,dry:0xa59a52,earth:0x957249,ash:0x6e5844},
    road:{verge:0x77673c,dirt:0xb08c5e,rut:0x8c6a45,stone:0xb9ad9c},plot:[0xb0aa9e,0x87827a]},
  snow:{haze:0x8fa3c4,fog:[34,100],bloom:0.28,
    hemi:[0xd6e6ff,0x6f7ba0,1.35],sun:[0xffe6d4,1.55,[-16,12,10]],rim:[0x8fb8ff,0.9,[24,10,-6]],
    west:[0x7d94c2,0x35508c,0x0b1740],east:[0xffbfae,0x7d80bc,0x13245a],disc:[0xfff0e4,[108,14,26],20],clouds:[[0xdcc0d8,0.4],[0x9fb0d8,0.35]],
    hills:[[104,9,27,0x8d9dc0,0xdfe8f6,2],[72,3,11,0x6c7ea6,0xc6d5ec,5]],
    ground:{deep:0xb4c6de,fresh:0xe2ecf6,dry:0xcbd8e8,earth:0x8f99aa,ash:0x8b8794},
    road:{verge:0x93a3bc,dirt:0x8a8486,rut:0x665f66,stone:0xc4d2e4},plot:[0x9fb0c6,0x6f7d94],aurora:true,weather:'snow'},
  desert:{haze:0xd8a47a,fog:[48,120],bloom:0.2,
    hemi:[0xcfe0ff,0xa05e38,1.15],sun:[0xfff2da,2.4,[8,24,9]],rim:[0xff9050,0.7,[-24,8,-10]],
    west:[0xe2b288,0x6ea6da,0x1f58a8],east:[0xeec090,0x7fb0dc,0x2462b0],disc:[0xffffee,[50,86,54],17],clouds:[[0xfff0dc,0.35],[0xfff6ea,0.3]],
    hills:[[104,8,22,0xc98a68,0xa95a42,2],[72,3,13,0xb06a48,0x8e422c,5]],mesas:true,
    ground:{deep:0xae6238,fresh:0xc47c46,dry:0xdca566,earth:0x8c5034,ash:0x7a5444},
    road:{verge:0x8a4a30,dirt:0xd6a474,rut:0xaa7650,stone:0xb9694a},plot:[0xc59a78,0x99735a],weather:'dust'},
  marsh:{haze:0x5c3a42,fog:[26,90],bloom:0.4,
    hemi:[0xd8c8ec,0x7a6450,2.5],sun:[0xffb890,2.3,[-10,16,12]],rim:[0xff6a34,1.6,[24,6,-6]],
    west:[0x6a4660,0x3a2a4c,0x100c24],east:[0xff7c34,0x9c3236,0x200e2a],disc:[0xff6a38,[112,9,-10],22],clouds:[[0x8a3a3c,0.7],[0x241a2c,0.75]],
    hills:[[104,3,11,0x66404a,0x342436,2],[72,2,7,0x453238,0x241c28,5]],
    ground:{deep:0x44543a,fresh:0x68764a,dry:0x8a7a50,earth:0x72583e,ash:0x54463e},
    road:{verge:0x4c4232,dirt:0xa08262,rut:0x785c46,stone:0xa89e90},plot:[0x8f887e,0x625c56],weather:'ember'},
};
export const themeOf=id=>THEMES[K.MAPS[id].theme]||THEMES.meadow;
/** Where the war camp's way post stands (maps with more than one road). */
export const wayPost=map=>({x:map.camp.x+3,z:map.camp.z-1.7});

// shortest distance from a point to a segment on the ground
function segDist(x,z,[ax,az,bx,bz]){
  const dx=bx-ax,dz=bz-az,u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(x-ax-dx*u,z-az-dz*u);
}
// smooth value noise over the ground, 0..1
function noise2(seed){
  const rnd=mulberry32(seed),v=Float32Array.from({length:64*64},rnd),at=(i,j)=>v[(i&63)*64+(j&63)];
  return (x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),u=smoothstep(0,1,x-i),w=smoothstep(0,1,z-j);
    return lerp(lerp(at(i,j),at(i+1,j),u),lerp(at(i,j+1),at(i+1,j+1),u),w);
  };
}
// soft round blobs, drawn once, for the low sun, the clouds and the flakes
function blobs(w,h,list){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');
  for(const [x,y,r,a] of list){
    const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'rgba(255,255,255,'+a+')');f.addColorStop(0.55,'rgba(255,255,255,'+a*0.6+')');f.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=f;g.fillRect(0,0,w,h);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}

const MEADOW_GRASS=230;

export function* buildField({root,map,seed,gone}){
  const T=themeOf(map.id),theme=map.theme,{hw,hd}=K.FIELD;
  const salt=(seed>>>0)+K.MAP_IDS.indexOf(map.id)*131,rnd=mulberry32(salt+11),noise=noise2(salt+5);
  const add=(obj,x=0,y=0,z=0,ry=0)=>{obj.position.set(x,y,z);obj.rotation.y=ry;root.add(obj);return obj};
  const color=new THREE.Color(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),sc=new THREE.Vector3(),UP=THREE.Object3D.DEFAULT_UP;
  const ticks=[];

  // the trodden ways from the door to the pads and the lobby things, and on to the guardhouse and the war tent
  const PATHS=[];
  for(const side of K.SIDES)PATHS.push([0,hd,K.PADS[side].x,K.PADS[side].z]);
  PATHS.push([K.PADS.def.x,K.PADS.def.z,map.barracks.x-1.4,map.barracks.z],[K.PADS.atk.x,K.PADS.atk.z,map.camp.x+1.6,map.camp.z-0.2],
    [0,hd-1.4,K.TABLE.x,K.TABLE.z],[0,hd-1.4,K.RACK.x,K.RACK.z]);

  // ---- sky: two ramps, one for the east behind the keep and one for the west, haze at the horizon ----------------------------
  {
    const geo=new THREE.SphereGeometry(125,48,32),pos=geo.attributes.position,col=new Float32Array(pos.count*3);
    const haze=new THREE.Color(T.haze),east=T.east.map(c=>new THREE.Color(c)),west=T.west.map(c=>new THREE.Color(c)),a=new THREE.Color(),b=new THREE.Color();
    const ramp=(out,set,e)=>e<0.09?out.copy(haze).lerp(set[0],smoothstep(0,0.09,e)):e<0.26?out.copy(set[0]).lerp(set[1],(e-0.09)/0.17):out.copy(set[1]).lerp(set[2],smoothstep(0.26,0.75,e));
    for(let i=0;i<pos.count;i++){
      const e=Math.max(0,pos.getY(i)/125),w=smoothstep(-0.5,0.95,pos.getX(i)/(Math.hypot(pos.getX(i),pos.getZ(i))||1));
      ramp(a,west,e).lerp(ramp(b,east,e),w).toArray(col,i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    add(new THREE.Mesh(geo,mats.glow({vertexColors:true,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false,unique:true}))).renderOrder=-3;
  }
  const sprite=(map,tint,opacity,x,y,z,sx,sy,order)=>{
    const s=add(new THREE.Sprite(new THREE.SpriteMaterial({map,color:tint,opacity,transparent:true,depthWrite:false,fog:false,toneMapped:false})),x,y,z);
    s.scale.set(sx,sy,1);s.renderOrder=order;return s;
  };
  sprite(blobs(128,128,[[64,64,64,0.55],[64,64,22,1],[64,64,18,1]]),T.disc[0],1,...T.disc[1],T.disc[2],T.disc[2],-2);
  const puffs=blobs(256,96,[[60,62,34,0.7],[105,50,44,0.8],[155,56,40,0.75],[198,64,30,0.6],[128,68,52,0.55]]);
  [[1.2,23,36],[0.55,31,30],[0.15,44,26],[-0.45,27,34],[-1.0,38,30],[-1.7,24,28],[2.0,34,32],[2.7,29,26],[-2.5,42,34],[3.3,22,30]].forEach(([a,y,w],i)=>{
    const [tint,opacity]=T.clouds[Math.cos(a)>0.3?0:1];
    sprite(puffs,tint,opacity,Math.cos(a)*100,y,Math.sin(a)*100,w,w*0.3,-1);
  });
  if(T.aurora){
    // ribbons of cold light over the north, brightest along their lower edge
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,fog:false,toneMapped:false,blending:THREE.AdditiveBlending});
    [[118,24,20,0x3cf0a8,-2.7,2.2,0],[112,34,14,0x4ab8ff,-2.2,1.9,2.1],[115,19,9,0x9a6aff,-1.3,1.5,4.4]].forEach(([R,y,h,hex,from,span,ph])=>{
      const n=90,pos=[],col=[],idx=[];
      color.setHex(hex);
      for(let i=0;i<=n;i++){
        const u=i/n,a=from+span*u,wave=Math.sin(u*17+ph)*2.6+Math.sin(u*41+ph*3)*1.1,fade=Math.sin(u*Math.PI)*(0.45+0.55*Math.max(0,Math.sin(u*29+ph*2)));
        const x=Math.cos(a)*R,z=Math.sin(a)*R;
        pos.push(x,y+wave-2,z,x,y+wave,z,x*0.93,y+wave+h,z*0.93);
        col.push(0,0,0,color.r*fade*0.85,color.g*fade*0.85,color.b*fade*0.85,0,0,0);
        if(i<n)for(const k of [0,1]){const v=i*3+k;idx.push(v,v+3,v+1,v+1,v+3,v+4)}
      }
      const geo=new THREE.BufferGeometry();geo.setIndex(idx);
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
      const ribbon=add(new THREE.Mesh(geo,mat));ribbon.renderOrder=-2;
      ticks.push(t=>{ribbon.rotation.y=Math.sin(t*0.05+ph)*0.08;ribbon.scale.y=1+Math.sin(t*0.22+ph)*0.07});
    });
  }
  // two rings of hills, the far one paler
  for(const [R,low,high,base,top,f] of T.hills){
    const n=180,pos=new Float32Array((n+1)*6),col=new Float32Array((n+1)*6),index=[];
    const lo=new THREE.Color(base),hi=new THREE.Color(top),haze=new THREE.Color(T.haze);
    for(let i=0;i<=n;i++){
      const a=i/n*TAU,k=i%n;
      let h=lerp(low,high,clamp(noise(k/n*16*f/2+f*7,f)*1.2-0.1,0,1))+noise(k*0.5,f+9)*0.6;
      // canyon walls stand in flat-topped steps, snow peaks in sharp ones
      if(T.mesas)h=Math.ceil(h/3.4)*3.4;
      else if(theme==='snow')h+=Math.abs((k*f/7)%2-1)*(high-low)*0.3;
      pos.set([Math.cos(a)*R,-0.5,Math.sin(a)*R,Math.cos(a)*R,h,Math.sin(a)*R],i*6);
      // the foot of each hill melts into the haze; the sunlit west faces are a touch warmer
      color.copy(lo).lerp(haze,0.35).toArray(col,i*6);
      color.copy(hi).lerp(haze,0.15*Math.max(0,Math.cos(a))).toArray(col,i*6+3);
      if(i<n)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
    }
    const geo=new THREE.BufferGeometry();geo.setIndex(index);
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    add(new THREE.Mesh(geo,mats.glow({vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false,unique:true})));
  }
  yield;

  // ---- ground: patches of three shades, bare earth on the paths and at the two ends; finer near the field -------------------
  {
    const geo=new THREE.PlaneGeometry(2,2,170,170).rotateX(-Math.PI/2),pos=geo.attributes.position,col=new Float32Array(pos.count*3);
    const spread=s=>112*(0.34*s+0.66*s**5);
    const C=Object.fromEntries(Object.entries(T.ground).map(([k,v])=>[k,new THREE.Color(v)]));
    for(let i=0;i<pos.count;i++){
      const x=spread(pos.getX(i)),z=spread(pos.getZ(i));pos.setXYZ(i,x,0,z);
      color.copy(C.deep).lerp(C.fresh,smoothstep(0.3,0.72,noise(x*0.22,z*0.22)));
      color.lerp(C.dry,smoothstep(0.55,0.85,noise(x*0.11+31,z*0.11+17))*0.8);
      color.multiplyScalar(0.9+noise(x*0.9+7,z*0.9+3)*(theme==='snow'?0.14:0.22));
      // the canyon floor is laid down in wavy bands
      if(theme==='desert')color.multiplyScalar(0.92+0.16*smoothstep(0.35,0.65,noise(x*0.05+z*0.02,z*0.55+x*0.08)));
      let worn=0;
      for(const s of PATHS)worn=Math.max(worn,(1-smoothstep(0.35,1.05,segDist(x,z,s)+(noise(x*1.3,z*1.3)-0.5)*0.5))*0.75);
      worn=Math.max(worn,(1-smoothstep(1.2,2.1,K.nearestRoad(map,x,z).d))*0.45,(1-smoothstep(1,3.4,Math.hypot(x-17.6,z)))*0.7);
      color.lerp(C.earth,worn);
      color.lerp(C.ash,(1-smoothstep(3,8,Math.hypot(x-map.camp.x+0.5,z-map.camp.z+2.2)+(noise(x*0.6,z*0.6)-0.5)*3))*0.7);
      color.toArray(col,i*3);
      if(i%1900===1899)yield;
    }
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
    add(new THREE.Mesh(geo,mats.stone({vertexColors:true,roughness:1,unique:true})),0,-0.005,0);
  }
  yield;

  // ---- road: a dark verge, packed earth, two ruts, and stones along the sides ----------------------------------------------
  {
    const flat=c=>mats.stone({color:c,roughness:1,unique:true});
    const verge=flat(T.road.verge),dirt=flat(T.road.dirt),rut=flat(T.road.rut);
    const segs=[],seen=new Set();
    for(const road of map.roads)for(const g of road.segs){const key=[g.ax,g.az,g.bx,g.bz].join();if(!seen.has(key)){seen.add(key);segs.push(g)}}
    const unit=new THREE.BoxGeometry(1,0.02,1),disc=new THREE.CylinderGeometry(1,1,0.02,20);
    segs.forEach((g,i)=>{
      const yaw=Math.atan2(-g.dz,g.dx),cx=(g.ax+g.bx)/2,cz=(g.az+g.bz)/2,lift=(i%12)*0.0003;
      const strip=(mat,w,y,off)=>add(new THREE.Mesh(unit,mat),cx-g.dz*off,y+lift,cz+g.dx*off,yaw).scale.set(g.len,1,w);
      const cap=(mat,w,y)=>add(new THREE.Mesh(disc,mat),g.bx,y+lift+0.0035,g.bz).scale.set(w/2,1,w/2);
      strip(verge,2.75,0.004,0);cap(verge,2.75,0.004);strip(dirt,2.25,0.018,0);cap(dirt,2.25,0.018);
      for(const s of [-0.42,0.42])strip(rut,0.2,0.027,s);
    });
    const stones=[];
    map.roads.forEach((road,r)=>{
      for(let s=0.4;s<road.len-1;s+=0.55)for(const side of [-1,1]){
        if(rnd()<0.28)continue;
        const at=K.pointAt(map,r,s+rnd()*0.4,side*(1.18+rnd()*0.22));
        if(K.nearestRoad(map,at.x,at.z).d<1.12||map.plots.some(t=>Math.hypot(t.x-at.x,t.z-at.z)<1.35))continue;
        stones.push([at.x,at.z,0.06+rnd()*0.09,rnd()*TAU,0.75+rnd()*0.35]);
      }
    });
    const inst=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),mats.stone({color:T.road.stone,flatShading:true,unique:true}),stones.length);
    stones.forEach(([x,z,r,a,shade],i)=>{
      inst.setMatrixAt(i,m.compose(p.set(x,r*0.25,z),q.setFromAxisAngle(UP,a),sc.set(r*1.3,r*0.7,r)));
      inst.setColorAt(i,color.setScalar(shade));
    });
    root.add(inst);
  }
  // tower plots: a stone seat each
  {
    const outer=new THREE.CylinderGeometry(1.05,1.18,0.12,8),inner=new THREE.CylinderGeometry(0.62,0.62,0.02,8);
    const a=mats.stone({color:T.plot[0],roughness:0.95,unique:true}),b=mats.stone({color:T.plot[1],roughness:1,unique:true});
    for(const at of map.plots){add(new THREE.Mesh(outer,a),at.x,0.05,at.z,0.4);add(new THREE.Mesh(inner,b),at.x,0.12,at.z,0.4)}
  }
  yield;

  // ---- the guardhouse, the war camp and the gates ----------------------------------------------------------------------------
  add(siegeBarracksModel(),map.barracks.x,0,map.barracks.z+1.5);
  add(siegeTentModel(),map.camp.x,0,map.camp.z+2.1);
  map.tents.forEach((t,i)=>add(siegeTentModel(),t.x,0,t.z,i?-0.4:-1.1).scale.setScalar(t.r/1.75));
  for(const g of map.gates)add(siegeGateModel(),g.x,0,g.z,g.yaw);
  {
    const x=map.camp.x+1.4,z=map.camp.z+0.8;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.14,1.7,0.14),mats.wood({color:0x4a3020,unique:true})),x,0.85,z);
  }
  yield;

  // ---- plants and rocks ----------------------------------------------------------------------------------------------------
  const post=wayPost(map),solids=K.structures(map);
  const busy=(x,z,pad)=>K.nearestRoad(map,x,z).d<1.55+pad||map.plots.some(t=>Math.hypot(t.x-x,t.z-z)<1.55+pad)||PATHS.some(s=>segDist(x,z,s)<0.8+pad)||
    K.SIDES.some(s=>Math.hypot(K.PADS[s].x-x,K.PADS[s].z-z)<1.5+pad||Math.abs(K.PADS[s].x-x)<1.4+pad&&Math.abs(K.PADS[s].z-1.2-z)<0.6+pad)||
    solids.some(o=>o.r!==undefined?Math.hypot(o.x-x,o.z-z)<o.r+0.4+pad:Math.abs(o.x-x)<o.w+0.6+pad&&Math.abs(o.z-z)<o.d+0.8+pad)||
    Math.hypot(map.barracks.x-x,map.barracks.z-z)<1.2+pad||Math.hypot(map.camp.x-x,map.camp.z-z)<1.6+pad||Math.hypot(post.x-x,post.z-z)<0.8+pad;
  // n spots inside the fence, or in a band outside it
  const inside=(n,pad)=>{const out=[];for(let i=0;i<n*4&&out.length<n;i++){const x=(rnd()*2-1)*(hw-0.4),z=(rnd()*2-1)*(hd-0.4);if(!busy(x,z,pad))out.push([x,z])}return out};
  const outside=(n,from,to)=>{
    const out=[];
    for(let i=0;i<n;i++){
      const d=from+rnd()*(to-from),u=rnd()*2-1,side=i%4;
      const x=side<2?(side?1:-1)*(hw+d):u*(hw+to),z=side<2?u*(hd+from):(side===2?-1:1)*(hd+d);
      // keep the way in through the south fence clear
      if(side===3&&Math.abs(x)<3)continue;
      out.push([x,z]);
    }
    return out;
  };
  const third=(list,i,n=3)=>list.filter((_,j)=>j%n===i);
  const wind={value:0};
  const soft=natureMaterial({Q:1,UT:wind,sway:0.03}),firm=natureMaterial({Q:1,UT:wind,sway:0,bend:0.004});
  ticks.push(t=>{wind.value=t});
  // one instanced mesh per prop variant. It starts as the cheap stand-in (so its shaders compile with the room) and takes the baked
  // shape when that lands. size is the height in meters; each instance varies it a little.
  function plant(kind,variant,spots,size,mat,tint,gain=1){
    if(!spots.length)return;
    const id=kind+variant,first=stillwoodPlaceholder(kind),inst=new THREE.InstancedMesh(first,mat,spots.length);
    const lay=geo=>{
      geo.computeBoundingBox();
      const k=size/Math.max(0.05,geo.boundingBox.max.y);
      spots.forEach(([x,z],i)=>inst.setMatrixAt(i,m.compose(p.set(x,0,z),q.setFromAxisAngle(UP,i*2.4+variant),sc.setScalar(k*(0.7+((i*37)%10)/22)))));
      inst.instanceMatrix.needsUpdate=true;
    };
    lay(first);inst.frustumCulled=false;root.add(inst);
    if(tint!==undefined)spots.forEach((_,i)=>inst.setColorAt(i,color.setHex(tint).multiplyScalar(gain)));
    // The meadow is sown with hundreds of tufts seen from meters away, so its grass is baked leaner than the woods' (lean only gives the bake
    // its own cache key: the key does not look at budgets). The other maps have fewer, and their tufts break apart when trimmed.
    const spec=bakeSpec(seed%3)[id],opts=kind==='grass'&&theme==='meadow'?{...spec.opts,budget:{far:MEADOW_GRASS},lean:MEADOW_GRASS}:spec.opts;
    getProp(spec.bake,spec.pseed,opts).then(prop=>{
      if(gone())return;
      const geo=prop.far.clone();inst.geometry.dispose();inst.geometry=geo;lay(geo);
    }).catch(()=>{});
  }
  // one instanced mesh per part of a catalog model: spots are [x,z,scale?,turn?,y?]
  function scatter(model,spots){
    if(!spots.length)return;
    model.traverse(part=>{
      if(!part.isMesh)return;
      const inst=new THREE.InstancedMesh(part.geometry,part.material,spots.length);
      spots.forEach(([x,z,s,a,y],i)=>inst.setMatrixAt(i,m.compose(p.set(x,y||0,z),q.setFromAxisAngle(UP,a??i*2.4),sc.setScalar(s??0.75+((i*37)%10)/20))));
      root.add(inst);
    });
  }
  const pebbles=(spots,hex,low,high)=>{
    const inst=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),mats.stone({color:hex,flatShading:true,unique:true}),spots.length);
    spots.forEach(([x,z],i)=>{const r=low+rnd()*(high-low);inst.setMatrixAt(i,m.compose(p.set(x,r*0.3,z),q.setFromAxisAngle(UP,i*2.1),sc.set(r*1.2,r*0.75,r)));inst.setColorAt(i,color.setScalar(0.8+rnd()*0.35))});
    root.add(inst);
  };
  if(theme==='meadow'){
    const tufts=[...inside(520,0),...outside(360,0.5,9)];
    for(let v=0;v<3;v++){plant('grass',v,third(tufts,v),0.24,soft);yield}
    // flowers grow in little clumps
    for(const [kind,v] of [['daisy',0],['tulip',0]]){
      const clumps=[];
      for(const [x,z] of inside(16,0.5))for(let i=0;i<5;i++){const cx=x+rnd()-0.5,cz=z+rnd()-0.5;if(!busy(cx,cz,0))clumps.push([cx,cz])}
      plant(kind,v,clumps,0.24,soft);
    }
    const rocks=[...inside(34,0.3),...outside(30,0.4,8)];
    plant('mossrock',0,third(rocks,0,2),0.22,firm);plant('mossrock',1,third(rocks,1,2),0.3,firm);
    const shrubs=outside(90,0.8,7);
    plant('shrub',0,third(shrubs,0,2),0.75,firm);plant('shrub',1,third(shrubs,1,2),0.6,firm);
    const firs=outside(72,2.8,17);
    plant('fir',0,third(firs,0),5,firm);plant('fir',1,third(firs,1),4.4,firm);
    plant('oak',0,third(firs,2),4.6,firm);
  }else if(theme==='snow'){
    scatter(siegePineModel(),[...outside(120,2.2,19),...outside(20,1.4,4)].filter(([x,z])=>!(z>hd&&Math.abs(x)<18&&z<hd+9)));
    yield;
    // drifts, dry stalks poking through, ice and grey rock
    const drifts=[...inside(46,0.5),...outside(90,0.2,9)];
    const snow=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),mats.stone({color:0xe6eef8,roughness:0.85,unique:true}),drifts.length);
    drifts.forEach(([x,z],i)=>{const r=i<46?0.2+rnd()*0.35:0.35+rnd()*0.7;snow.setMatrixAt(i,m.compose(p.set(x,-r*0.06,z),q.setFromAxisAngle(UP,rnd()*TAU),sc.set(r*1.5,r*0.2,r)))});
    root.add(snow);
    plant('grass',0,inside(90,0),0.2,soft,0xc0a882);
    scatter(siegeIceShardsModel(),[...inside(18,0.6).map(([x,z])=>[x,z,0.5+rnd()*0.4]),...outside(30,0.4,7).map(([x,z])=>[x,z,1+rnd()])]);
    yield;
    pebbles([...inside(26,0.3),...outside(28,0.4,7)],0x8894a8,0.1,0.32);
    // frozen puddles
    const ice=new THREE.MeshStandardMaterial({color:0xa6cce6,roughness:0.08,metalness:0.35,emissive:0x14304a});
    const disc=new THREE.CircleGeometry(1,20).rotateX(-Math.PI/2);
    for(const [x,z] of inside(12,1)){const r=0.3+rnd()*0.55;add(new THREE.Mesh(disc,ice),x,0.006+rnd()*0.004,z,rnd()*TAU).scale.set(r*1.4,1,r)}
    // snow lying along the fence rails
    const cap=mats.stone({color:0xf0f6fd,roughness:0.9,unique:true});
    for(const [w,d,x,z] of [[hw*2,0.13,0,-hd],[hw-1,0.13,-(hw+1)/2,hd],[hw-1,0.13,(hw+1)/2,hd],[0.13,hd*2,-hw,0],[0.13,hd*2,hw,0]])
      add(new THREE.Mesh(new THREE.BoxGeometry(w,0.05,d),cap),x,0.99,z);
  }else if(theme==='desert'){
    // mesas stand back from the fence, and none between the door and the sky
    const spots=[];
    for(let i=0;i<70&&spots.length<34;i++){
      const a=i*2.399,d=9+rnd()*34,x=Math.cos(a)*(hw+d),z=Math.sin(a)*(hd+d);
      if(Math.abs(x)<hw+7&&z>0&&z<hd+22)continue;
      if(Math.abs(x)<hw+5&&Math.abs(z)<hd+5)continue;
      spots.push([x,z,0.55+rnd()*0.9+d*0.018,rnd()*TAU]);
    }
    for(let v=0;v<3;v++){scatter(siegeMesaModel(v),third(spots,v));yield}
    const cacti=[[0,3.2],[1,0.65],[2,0.8],[3,2.2]];
    const out=outside(72,0.8,9),near=inside(30,0.8);
    cacti.forEach(([kind,h],i)=>{
      const model=cactusModel({kind:['saguaro','barrel','pear','organ'][kind],seed:salt%97+i,height:h});
      // only the low ones grow inside the fence, so nothing hides a soldier
      const here=third(out,i,4).map(([x,z])=>[x,z,0.7+rnd()*0.55]);
      if(kind===1||kind===2)here.push(...third(near,i-1,2).map(([x,z])=>[x,z,0.55+rnd()*0.35]));
      scatter(model,here);
    });
    yield;
    plant('shrub',1,[...inside(36,0.4),...outside(24,0.4,6)],0.34,firm,0xd8a070);
    plant('grass',1,inside(110,0),0.2,soft,0xffd080);
    pebbles([...inside(60,0.2),...outside(50,0.3,9)],0xb4603c,0.07,0.34);
    // boulders heaped against the outside of the fence
    pebbles(outside(64,0.9,4).filter(([x,z])=>!(z>hd&&Math.abs(x)<12)),0x9c4a30,0.5,1.5);
  }else{
    const pool=siegeBogPoolModel();
    const near=inside(18,1).map(([x,z])=>[x,z,0.4+rnd()*0.5]),far=outside(40,0.9,9).map(([x,z])=>[x,z,0.8+rnd()*1.3]);
    scatter(pool,[...near,...far]);
    const reeds=[];
    for(const [x,z,s] of [...near,...far])for(let i=0;i<5;i++){const a=rnd()*TAU,cx=x+Math.cos(a)*s*1.15,cz=z+Math.sin(a)*s*1.15;if(!busy(cx,cz,-0.2)&&!(Math.abs(cz)>hd-6&&Math.abs(cz)<hd&&Math.abs(cx)<11))reeds.push([cx,cz])}
    scatter(siegeReedsModel(),reeds.map(([x,z],i)=>[x,z,(Math.abs(x)<hw&&Math.abs(z)<hd?0.45:0.75)+((i*29)%10)/(Math.abs(x)<hw&&Math.abs(z)<hd?40:16)]));
    yield;
    const dead=[...outside(56,1.6,14)].filter(([x,z])=>!(z>hd&&Math.abs(x)<14));
    for(let v=0;v<3;v++)scatter(siegeDeadTreeModel(v),third(dead,v).map(([x,z],i)=>[x,z,0.75+((i*31)%10)/18]));
    plant('shrub',0,outside(50,0.6,7),0.6,firm,0x6a5a3a);
    plant('grass',2,[...inside(260,0),...outside(150,0.5,8)],0.26,soft,0x8c9060);
    plant('mossrock',0,[...inside(20,0.3),...outside(24,0.4,8)],0.24,firm);
  }
  yield;

  // ---- weather ------------------------------------------------------------------------------------------------------------
  if(T.weather){
    const snow=T.weather==='snow',ember=T.weather==='ember';
    const n=snow?800:ember?220:420,tall=ember?7:11,pos=new Float32Array(n*6);
    // every mote is there twice, one box-height apart, so sliding the whole cloud by up to one height never shows a gap
    for(let i=0;i<n;i++){
      const x=(rnd()*2-1)*26,y=rnd()*tall*(snow||ember?1:0.4),z=(rnd()*2-1)*17;
      pos.set([x,y,z,x,snow||ember?y+tall:y,z+(snow||ember?0:0.01)],i*6);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const points=new THREE.Points(geo,new THREE.PointsMaterial({map:blobs(32,32,[[16,16,15,1],[16,16,9,1]]),color:snow?0xffffff:ember?0xff8a30:0xffdcae,
      size:snow?0.11:ember?0.09:0.07,transparent:true,opacity:snow?0.9:ember?0.95:0.55,depthWrite:false,toneMapped:false,
      blending:ember?THREE.AdditiveBlending:THREE.NormalBlending}));
    points.frustumCulled=false;root.add(points);
    ticks.push(t=>{
      if(snow)points.position.set(Math.sin(t*0.4)*0.7,-(t*0.9%tall),0);
      else if(ember)points.position.set(Math.sin(t*0.6)*0.4,t*0.45%tall-tall,0);
      else points.position.set((t*1.7%12)-6,Math.sin(t*0.7)*0.25,Math.sin(t*0.3)*1.5);
    });
  }

  // ---- dressing: stores and colors at each end, along the fence -------------------------------------------------------------
  const brazier=add(furnishing('brazier'),-hw+0.6,0,2.6);brazier.scale.setScalar(1.2);
  {
    const pole=mats.wood({color:0x6a4a30,unique:true});
    for(const [side,tint] of [[-1,0x9c2a20],[1,0x2e5c9e]]){
      for(const z of [-6.5,-1.8,9.5]){
        add(new THREE.Mesh(new THREE.BoxGeometry(0.12,3.2,0.12),pole),side*(hw-0.05),1.6,z);
        add(furnishing('banner',{color:tint}),side*(hw-0.14),0,z,-side*Math.PI/2);
      }
      for(const [x,z] of [[hw-0.4,6.4],[hw-0.45,7.15],[hw-0.95,6.6],[hw-0.4,-10]])add(furnishing('barrel'),side*x,0,z);
      add(cratePileModel({seed:side+4}),side*(hw-0.85),0,side<0?10.6:8.7,side*0.3);
      add(cratePileModel({seed:side+9}),side*(hw-0.9),0,-11.4,-side*0.5);
    }
    add(furnishing('anvil'),hw-0.8,0,4.9,-Math.PI/2);
  }
  return {update(t){for(const f of ticks)f(t);brazier.userData.pose?.(t)}};
}
