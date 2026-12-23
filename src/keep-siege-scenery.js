// Keep Siege scenery (placed by src/keep-siege.js): a sunset sky with clouds and far hills, mottled ground with trodden paths, a road with
// ruts and stone edges, instanced grass, flowers, rocks, shrubs and firs, and the dressing at each end. Look only: nothing here collides
// or changes the rules. Everything is made at load, inside the room's own group, so it is ready when the room is built ahead.
import * as THREE from 'three';
import {mulberry32} from './lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from './lib/math.js';
import * as mats from './lib/materials.js';
import {stillwoodProp,stillwoodPlaceholder,natureMaterial} from './assets/props.js';
import {furnishing} from './assets/furnishings.js';
import {cratePileModel} from './assets/market.js';
import * as K from './keep-siege-rules.js';

export const HAZE=0xb68f8c;   // fog, horizon and the far ground are this one color, so the edge of the field never shows

// shortest distance from a point to a segment on the ground
function segDist(x,z,[ax,az,bx,bz]){
  const dx=bx-ax,dz=bz-az,u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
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

export function keepSiegeScenery({group,seed,gone}){
  const {hw,hd}=K.FIELD,rnd=mulberry32((seed>>>0)+11),noise=noise2((seed>>>0)+5);
  const add=(obj,x=0,y=0,z=0,ry=0)=>{obj.position.set(x,y,z);obj.rotation.y=ry;group.add(obj);return obj};
  const color=new THREE.Color(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),sc=new THREE.Vector3(),UP=THREE.Object3D.DEFAULT_UP;

  // the trodden ways from the door to the pads, the guardhouse and the war tent
  const PATHS=[];
  for(const side of K.SIDES)PATHS.push([0,hd,K.PADS[side].x,K.PADS[side].z]);
  PATHS.push([K.PADS.def.x,K.PADS.def.z,K.BARRACKS.x-1.4,K.BARRACKS.z],[K.PADS.atk.x,K.PADS.atk.z,K.CAMP.x+1.6,K.CAMP.z-0.2]);

  // ---- sky: warm behind the keep (east), cool overhead, haze at the horizon ----------------------------------------------
  {
    const geo=new THREE.SphereGeometry(125,48,32),pos=geo.attributes.position,col=new Float32Array(pos.count*3);
    const haze=new THREE.Color(HAZE),east=[new THREE.Color(0xffb066),new THREE.Color(0xd9828c),new THREE.Color(0x3d5292)],
      west=[new THREE.Color(0x9d8cab),new THREE.Color(0x7282b4),new THREE.Color(0x2f4480)],a=new THREE.Color(),b=new THREE.Color();
    const ramp=(out,set,e)=>e<0.09?out.copy(haze).lerp(set[0],smoothstep(0,0.09,e)):e<0.26?out.copy(set[0]).lerp(set[1],(e-0.09)/0.17):out.copy(set[1]).lerp(set[2],smoothstep(0.26,0.75,e));
    for(let i=0;i<pos.count;i++){
      const e=Math.max(0,pos.getY(i)/125),w=smoothstep(-0.5,0.95,pos.getX(i)/(Math.hypot(pos.getX(i),pos.getZ(i))||1));
      ramp(a,west,e).lerp(ramp(b,east,e),w).toArray(col,i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    const sky=add(new THREE.Mesh(geo,mats.glow({vertexColors:true,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false})));
    sky.renderOrder=-3;
  }
  // soft round blobs, drawn once, for the low sun and the clouds
  const blobs=(w,h,list)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');
    for(const [x,y,r,a] of list){
      const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'rgba(255,255,255,'+a+')');f.addColorStop(0.55,'rgba(255,255,255,'+a*0.6+')');f.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=f;g.fillRect(0,0,w,h);
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  };
  const sprite=(map,tint,opacity,x,y,z,sx,sy,order)=>{
    const s=add(new THREE.Sprite(new THREE.SpriteMaterial({map,color:tint,opacity,transparent:true,depthWrite:false,fog:false,toneMapped:false})),x,y,z);
    s.scale.set(sx,sy,1);s.renderOrder=order;return s;
  };
  const disc=blobs(128,128,[[64,64,64,0.55],[64,64,22,1],[64,64,18,1]]);
  sprite(disc,0xffd9a0,1,112,17,-14,30,30,-2);
  const puffs=blobs(256,96,[[60,62,34,0.7],[105,50,44,0.8],[155,56,40,0.75],[198,64,30,0.6],[128,68,52,0.55]]);
  [[1.2,23,36],[0.55,31,30],[0.15,44,26],[-0.45,27,34],[-1.0,38,30],[-1.7,24,28],[2.0,34,32],[2.7,29,26],[-2.5,42,34],[3.3,22,30]].forEach(([a,y,w],i)=>{
    const warm=Math.cos(a)>0.3;
    sprite(puffs,warm?0xffb392:0xc4b3d4,warm?0.75:0.55,Math.cos(a)*100,y,Math.sin(a)*100,w,w*0.3,-1);
  });
  // two rings of hills, the far one paler
  for(const [R,low,high,base,top,f] of [[104,6,16,0xa88a95,0x8a7598,2],[72,2.5,8,0x86786a,0x5b5874,5]]){
    const n=180,pos=new Float32Array((n+1)*6),col=new Float32Array((n+1)*6),index=[];
    const lo=new THREE.Color(base),hi=new THREE.Color(top),haze=new THREE.Color(HAZE);
    for(let i=0;i<=n;i++){
      const a=i/n*TAU,k=i%n,h=lerp(low,high,clamp(noise(k/n*16*f/2+f*7,f)*1.2-0.1,0,1))+noise(k*0.5,f+9)*0.6;
      pos.set([Math.cos(a)*R,-0.5,Math.sin(a)*R,Math.cos(a)*R,h,Math.sin(a)*R],i*6);
      // the foot of each hill melts into the haze; the sunlit west faces are a touch warmer
      color.copy(lo).lerp(haze,0.35).toArray(col,i*6);
      color.copy(hi).lerp(haze,0.15*Math.max(0,Math.cos(a))).toArray(col,i*6+3);
      if(i<n)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
    }
    const geo=new THREE.BufferGeometry();geo.setIndex(index);
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    add(new THREE.Mesh(geo,mats.glow({vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false})));
  }

  // ---- ground: patches of fresh, deep and dry grass, bare earth on the paths and at the two ends; finer near the field -------
  {
    const geo=new THREE.PlaneGeometry(2,2,170,170).rotateX(-Math.PI/2),pos=geo.attributes.position,col=new Float32Array(pos.count*3);
    const spread=s=>112*(0.34*s+0.66*s**5);
    const deep=new THREE.Color(0x4c7434),fresh=new THREE.Color(0x769c42),dry=new THREE.Color(0xa59a52),earth=new THREE.Color(0x957249),ash=new THREE.Color(0x6e5844);
    for(let i=0;i<pos.count;i++){
      const x=spread(pos.getX(i)),z=spread(pos.getZ(i));pos.setXYZ(i,x,0,z);
      color.copy(deep).lerp(fresh,smoothstep(0.3,0.72,noise(x*0.22,z*0.22)));
      color.lerp(dry,smoothstep(0.55,0.85,noise(x*0.11+31,z*0.11+17))*0.8);
      color.multiplyScalar(0.9+noise(x*0.9+7,z*0.9+3)*0.22);
      let worn=0;
      for(const s of PATHS)worn=Math.max(worn,(1-smoothstep(0.35,1.05,segDist(x,z,s)+(noise(x*1.3,z*1.3)-0.5)*0.5))*0.75);
      worn=Math.max(worn,(1-smoothstep(1.2,2.1,K.nearestRoad(x,z).d))*0.45,(1-smoothstep(1,3.4,Math.hypot(x-17.6,z)))*0.7);
      color.lerp(earth,worn);
      color.lerp(ash,(1-smoothstep(3,8,Math.hypot(x+18.5,z-3)+(noise(x*0.6,z*0.6)-0.5)*3))*0.7);
      color.toArray(col,i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
    add(new THREE.Mesh(geo,mats.stone({vertexColors:true,roughness:1})),0,-0.005,0);
  }

  // ---- road: a dark verge, packed earth, two ruts, and stones along the sides ----------------------------------------------
  {
    const verge=mats.stone({color:0x77673c,roughness:1}),dirt=mats.stone({color:0xb08c5e,roughness:1}),rut=mats.stone({color:0x8c6a45,roughness:1});
    const strip=(mat,w,y,off,i,caps)=>{
      const [ax,az]=K.ROAD[i],[bx,bz]=K.ROAD[i+1],len=Math.hypot(bx-ax,bz-az),ox=-(bz-az)/len*off,oz=(bx-ax)/len*off;
      add(new THREE.Mesh(new THREE.BoxGeometry(len,0.02,w),mat),(ax+bx)/2+ox,y+i*0.0003,(az+bz)/2+oz,Math.atan2(-(bz-az),bx-ax));
      if(caps)add(new THREE.Mesh(new THREE.CylinderGeometry(w/2,w/2,0.02,20),mat),bx,y+0.0035,bz);
    };
    for(let i=0;i<K.ROAD.length-1;i++){strip(verge,2.75,0.004,0,i,true);strip(dirt,2.25,0.018,0,i,true);for(const s of [-0.42,0.42])strip(rut,0.2,0.027,s,i,false)}
    const stones=[];
    for(let s=0.4;s<K.ROAD_LEN-1;s+=0.55)for(const side of [-1,1]){
      if(rnd()<0.28)continue;
      const at=K.pointAt(s+rnd()*0.4,side*(1.18+rnd()*0.22));
      if(K.nearestRoad(at.x,at.z).d<1.12||K.PLOTS.some(t=>Math.hypot(t.x-at.x,t.z-at.z)<1.35))continue;
      stones.push([at.x,at.z,0.06+rnd()*0.09,rnd()*TAU,0.75+rnd()*0.35]);
    }
    const inst=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),mats.stone({color:0xb9ad9c,flatShading:true}),stones.length);
    stones.forEach(([x,z,r,a,shade],i)=>{
      inst.setMatrixAt(i,m.compose(p.set(x,r*0.25,z),q.setFromAxisAngle(UP,a),sc.set(r*1.3,r*0.7,r)));
      inst.setColorAt(i,color.setScalar(shade));
    });
    group.add(inst);
  }

  // ---- plants and rocks ----------------------------------------------------------------------------------------------------
  const busy=(x,z,pad)=>K.nearestRoad(x,z).d<1.55+pad||K.PLOTS.some(t=>Math.hypot(t.x-x,t.z-z)<1.55+pad)||PATHS.some(s=>segDist(x,z,s)<0.8+pad)||
    K.SIDES.some(s=>Math.hypot(K.PADS[s].x-x,K.PADS[s].z-z)<1.5+pad||Math.abs(K.PADS[s].x-x)<1.4+pad&&Math.abs(K.PADS[s].z-1.2-z)<0.6+pad)||
    Math.hypot(K.BARRACKS.x-x,K.BARRACKS.z+1-z)<2.6+pad||Math.hypot(K.CAMP.x+0.6-x,K.CAMP.z+1.4-z)<2.8+pad||
    Math.hypot(x+19.4,z+7.5)<2+pad||Math.hypot(x+15.6,z+10.4)<1.7+pad||x>16.8-pad&&Math.abs(z)<3.8+pad;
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
  const wind={value:0};
  const soft=natureMaterial({Q:1,UT:wind,sway:0.03}),firm=natureMaterial({Q:1,UT:wind,sway:0,bend:0.004});
  // one instanced mesh per prop variant. It starts as the cheap stand-in (so its shaders compile with the room) and takes the baked
  // shape when that lands. size is the height in meters; each instance varies it a little.
  function plant(kind,variant,spots,size,mat){
    if(!spots.length)return;
    const id=kind+variant,first=stillwoodPlaceholder(kind),inst=new THREE.InstancedMesh(first,mat,spots.length);
    const lay=geo=>{
      geo.computeBoundingBox();
      const k=size/Math.max(0.05,geo.boundingBox.max.y);
      spots.forEach(([x,z],i)=>inst.setMatrixAt(i,m.compose(p.set(x,0,z),q.setFromAxisAngle(UP,i*2.4+variant),sc.setScalar(k*(0.7+((i*37)%10)/22)))));
      inst.instanceMatrix.needsUpdate=true;
    };
    lay(first);inst.frustumCulled=false;group.add(inst);
    stillwoodProp(id,seed%3).then(prop=>{
      if(gone())return;
      const geo=prop.far.clone();inst.geometry.dispose();inst.geometry=geo;lay(geo);
    }).catch(()=>{});
  }
  const third=(list,i,n=3)=>list.filter((_,j)=>j%n===i);
  {
    const tufts=[...inside(520,0),...outside(360,0.5,9)];
    for(let v=0;v<3;v++)plant('grass',v,third(tufts,v),0.24,soft);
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
  }

  // ---- dressing: stores and colors at each end, along the fence -------------------------------------------------------------
  const brazier=add(furnishing('brazier'),-hw+0.6,0,2.6);brazier.scale.setScalar(1.2);
  {
    const pole=mats.wood({color:0x6a4a30});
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

  return {update(t){wind.value=t;brazier.userData.pose?.(t)}};
}
