import * as THREE from 'three';
import {TAU} from './lib/math.js';

// Keep the original pose IDs readable by archived sightings.
const MODES=['dormant','roam','notice','chase','circle','strike','retreat','tree','wake','settle'];
export const ROOT_WAKE=4.2;
export const ROOT_SETTLE=2.4;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const point=(x,z,a,r)=>({x:x+Math.sin(a)*r,z:z+Math.cos(a)*r});

export const rootwalkerPose=s=>[MODES.indexOf(s.mode),s.x,s.z,s.yaw,s.speed,Math.min(90,s.age)].map(v=>+v.toFixed(3));
export const validRootwalkerPose=p=>Array.isArray(p)&&(p.length===5||p.length===6)&&p.every(Number.isFinite)&&
  Number.isInteger(p[0])&&p[0]>=0&&p[0]<MODES.length&&Math.abs(p[3])<=Math.PI+0.01&&p[4]>=0&&p[4]<=8.5&&
  (p.length===6?p[5]>=0&&p[5]<=90:p[0]<7);

export function createRootwalker(seed){
  return {seed,x:0,z:0,yaw:0,speed:0,mode:'dormant',timer:0,age:0,mark:null,home:null,goal:null,
    scan:0,contact:null,lost:0,pathSide:0,visits:0};
}

export function applyRootwalkerPose(s,p,dt=0){
  if(!validRootwalkerPose(p))return;
  const mode=MODES[p[0]],d=Math.hypot(p[1]-s.x,p[2]-s.z);
  const blend=!dt||s.mode==='dormant'||d>8?1:Math.min(1,dt*12);
  if(!dt||s.mode!==mode){
    s.age=p[5]??0;
    const duration={tree:15,wake:ROOT_WAKE,settle:ROOT_SETTLE,circle:7.1,strike:0.72,notice:0.85,retreat:9.3}[mode]??0;
    s.timer=Math.max(0,duration-s.age);
  }
  s.mode=mode;
  s.x+=(p[1]-s.x)*blend;s.z+=(p[2]-s.z)*blend;
  s.yaw=wrap(s.yaw+wrap(p[3]-s.yaw)*blend);
  s.speed=p[4];
}

function mode(s,name,timer=0){
  s.mode=name;s.timer=timer;s.age=0;
  if(name!=='chase')s.lost=0;
}

function clearPath(from,to,open){
  const d=distance(from,to),n=Math.ceil(d/1.25);
  for(let i=1;i<n;i++)if(!open(from.x+(to.x-from.x)*i/n,from.z+(to.z-from.z)*i/n))return false;
  return true;
}

function move(s,goal,speed,dt,open){
  const d=distance(s,goal);
  if(d<0.12||!speed){s.speed=0;return}
  const bearing=Math.atan2(goal.x-s.x,goal.z-s.z),step=Math.min(d,speed*dt);
  for(const offset of [0,s.pathSide||0.65,-(s.pathSide||0.65),1.22,-1.22,1.84,-1.84]){
    const next=point(s.x,s.z,bearing+offset,step);
    if(!open(next.x,next.z))continue;
    s.x=next.x;s.z=next.z;s.pathSide=offset;s.speed=speed;
    s.yaw=wrap(s.yaw+wrap(bearing+offset-s.yaw)*Math.min(1,dt*8));
    return;
  }
  s.speed=0;
}

function retreat(s,players){
  const nearest=players.reduce((a,p)=>!a||distance(s,p)<distance(s,a)?p:a,null);
  const away=nearest?Math.atan2(s.x-nearest.x,s.z-nearest.z):s.yaw;
  s.goal=point(s.x,s.z,away+0.4,27);
  s.mark=null;
  mode(s,'retreat',9.3);
}

// One simulation owns the creature. Shelter and line of sight come from the
// room so the same rules apply to every player's position.
export function stepRootwalker(s,dt,{players,hollows,open,ground}){
  s.age+=dt;s.timer-=dt;
  if(s.mode==='dormant'){
    if(s.timer>0)return;
    const nearby=hollows.flatMap(tree=>players.filter(p=>distance(p,tree)<39).map(p=>({tree,p})))
      .sort((a,b)=>distance(a.p,a.tree)-distance(b.p,b.tree))[0];
    if(!nearby){s.timer=1.1;return}
    const {tree}=nearby,a0=(s.seed%997)*0.031+s.visits*1.89;
    for(let i=0;i<12;i++){
      const a=a0+i*2.4,q=point(tree.x,tree.z,a,12+i%3*2);
      if(players.some(player=>distance(player,q)<15)||!open(q.x,q.z))continue;
      s.x=q.x;s.z=q.z;s.yaw=wrap(a+1.4);s.home=tree;s.goal=null;s.scan=0;s.contact=null;s.visits++;
      mode(s,'tree');return;
    }
    s.timer=1.1;return;
  }
  if(players.every(p=>distance(p,s)>66)){
    s.speed=0;mode(s,'dormant',5);return;
  }
  if(s.mode==='tree'){
    if(s.timer>0||(s.scan-=dt)>0)return;
    s.scan=0.18;
    let nearest=null;
    for(const p of players){
      const d=distance(p,s);
      if(p.shelter||d>7.5||nearest&&d>=distance(nearest,s)||
        Math.abs(p.y-ground(s.x,s.z))>2.2||!clearPath(s,p,open))continue;
      nearest=p;
    }
    if(nearest){
      s.mark=nearest.id;s.goal=nearest;mode(s,'wake',ROOT_WAKE);
    }
    return;
  }
  if(s.mode==='settle'){
    if(s.timer<=0)mode(s,'tree',15);
    return;
  }
  const mark=players.find(p=>p.id===s.mark);
  if(s.mode==='wake'){
    const target=mark||s.goal;
    if(target&&s.age>ROOT_WAKE*0.64){
      const turn=Math.atan2(target.x-s.x,target.z-s.z);
      s.yaw=wrap(s.yaw+wrap(turn-s.yaw)*Math.min(1,dt*1.9));
    }
    if(s.timer<=0){
      s.scan=0;s.contact=null;
      if(mark?.shelter){s.home=mark.shelter;mode(s,'circle',7.1)}
      else if(target){s.goal=target;mode(s,'chase')}
      else mode(s,'roam',3);
    }
    return;
  }
  if(!s.home){
    const tree=hollows.reduce((a,h)=>!a||distance(s,h)<distance(s,a)?h:a,null);
    if(tree)s.home=tree;
    else {retreat(s,players)}
  }
  if(!s.goal&&s.mode!=='roam'&&s.mode!=='circle'&&s.mode!=='strike'){
    retreat(s,players);
  }
  if((s.mode==='notice'||s.mode==='chase'||s.mode==='strike')&&mark?.shelter){
    s.home=mark.shelter;s.speed=0;mode(s,'circle',7.1);
  }
  s.scan-=dt;
  if(s.scan<=0&&(s.mode==='roam'||s.mode==='chase'||s.mode==='circle')){
    s.scan=s.mode==='roam'?0.26:0.17;
    s.contact=null;
    for(const p of players){
      const d=distance(p,s),turn=wrap(Math.atan2(p.x-s.x,p.z-s.z)-s.yaw);
      if(p.shelter||d>(s.mode==='chase'?23:16)||Math.abs(p.y-ground(s.x,s.z))>2.2||
        s.mode==='roam'&&d>7&&Math.abs(turn)>1.57||s.contact&&d>=distance(s,s.contact)||!clearPath(s,p,open))continue;
      s.contact={...p};
    }
  }
  if(s.mode==='roam'){
    if(s.contact&&s.age>0.8){
      s.mark=s.contact.id;s.goal=s.contact;s.speed=0;mode(s,'notice',0.85);
      return;
    }
    if(s.timer<=0||!s.goal||distance(s,s.goal)<0.75){
      const a=Math.atan2(s.x-s.home.x,s.z-s.home.z)+0.9;
      s.goal=point(s.home.x,s.home.z,a,10+s.visits%4);s.timer=3.4;
    }
    move(s,s.goal,1.7,dt,open);
  }else if(s.mode==='notice'){
    const p=mark||s.goal;
    s.yaw=wrap(s.yaw+wrap(Math.atan2(p.x-s.x,p.z-s.z)-s.yaw)*Math.min(1,dt*9));
    if(s.timer<=0){s.scan=0;s.contact=null;mode(s,'chase')}
  }else if(s.mode==='chase'){
    if(s.contact){
      s.mark=s.contact.id;s.goal=s.contact;s.lost=0;
      const p=players.find(player=>player.id===s.mark);
      if(p&&!p.shelter&&distance(s,p)<1.06&&Math.abs(p.y-ground(s.x,s.z))<1.5){
        s.speed=0;mode(s,'strike',0.72);return;
      }
    }else if((s.lost+=dt)>3.1||!s.goal){retreat(s,players);return}
    move(s,s.goal,7.9,dt,open);
  }else if(s.mode==='circle'){
    if(s.age>1.1&&s.contact&&distance(s.contact,s.home)<6){
      s.mark=s.contact.id;s.goal=s.contact;mode(s,'chase');return;
    }
    if(s.timer<=0){retreat(s,players);return}
    const a=Math.atan2(s.x-s.home.x,s.z-s.home.z)+0.65;
    move(s,point(s.home.x,s.home.z,a,3.35),2.75,dt,open);
  }else if(s.mode==='strike'){
    if(s.timer<=0)retreat(s,players);
  }else if(s.mode==='retreat'){
    move(s,s.goal,Math.min(3,Math.max(0.7,distance(s,s.goal)*1.5)),dt,open);
    if(s.timer<=0||distance(s,s.goal)<0.6){
      s.speed=0;s.scan=0;mode(s,'settle',ROOT_SETTLE);
    }
  }
}

function rootwalkerBark(){
  const width=256,height=384,color=new Uint8Array(width*height*4),heightMap=new Uint8Array(color.length);
  for(let row=0;row<height;row++){
    const y=row/height;
    for(let col=0;col<width;col++){
      const x=col/width*TAU;
      const bend=0.21*Math.sin(y*10+x*3)+0.055*Math.sin(y*36+x*7);
      const warped=11*x+bend*14;
      const strip=Math.floor(warped/TAU),r=Math.sin(strip*8.11);
      const coarse=0.5+0.5*Math.sin(warped);
      const fine=0.5+0.5*Math.sin(29*x+bend*23+y*4);
      const interruptions=0.5+0.5*Math.sin(y*43+2.5*Math.sin(x*11));
      const splits=Math.pow(coarse,9)*(39+30*interruptions)+Math.pow(fine,10)*18;
      const broken=Math.pow(0.5+0.5*Math.sin(y*66+r*8+2*Math.sin(x*17)),15)*Math.pow(coarse,2);
      const fiber=Math.sin(x*72+bend*31+y*19)*6+Math.cos(x*109+y*37)*3;
      const raised=210-splits-broken*26+fiber;
      const weather=13*Math.sin(x*6+y*18)+10*Math.cos(y*30-x*13);
      const lichen=Math.max(0,Math.sin(x*10+y*34)*Math.cos(x*19-y*29)+0.36*Math.sin(x*31+y*11)-0.86);
      const light=THREE.MathUtils.clamp(raised+weather+lichen*68,0,255),i=(row*width+col)*4;
      color[i]=light;color[i+1]=Math.min(255,light*(0.95+lichen*0.2));
      color[i+2]=Math.min(255,light*(0.86+lichen*0.24));color[i+3]=255;
      heightMap[i]=heightMap[i+1]=heightMap[i+2]=THREE.MathUtils.clamp(raised+lichen*17,0,255);
      heightMap[i+3]=255;
    }
  }
  return [color,heightMap].map(pixels=>{
    const map=new THREE.DataTexture(pixels,width,height);
    map.wrapS=THREE.RepeatWrapping;
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    return map;
  });
}

export function rootwalkerModel(){
  const root=new THREE.Group(),chest=new THREE.Group(),base=new THREE.Group(),legs=[],arms=[],eyes=[];
  const crown=new THREE.Group(),facePivot=new THREE.Group(),face=new THREE.Group(),growthRings=new THREE.Group();
  root.add(chest,base);
  chest.add(crown,facePivot,growthRings);facePivot.add(face);
  crown.position.y=3.18;
  facePivot.position.z=0.33;face.position.z=-0.33;
  const [grain,relief]=rootwalkerBark();
  const bark=new THREE.MeshStandardMaterial({color:0x695643,map:grain,bumpMap:relief,bumpScale:0.072,
    emissive:0x594735,emissiveMap:grain,emissiveIntensity:0.15,roughness:0.98});
  const split=new THREE.MeshStandardMaterial({color:0xb29a72,map:grain,bumpMap:relief,bumpScale:0.033,
    emissive:0x715634,emissiveMap:grain,emissiveIntensity:0.13,roughness:0.95});
  const moss=new THREE.MeshStandardMaterial({color:0x627744,roughness:1});
  const mossShade=new THREE.MeshStandardMaterial({color:0x3d512e,roughness:1});
  const leafMoss=moss.clone(),leafShade=mossShade.clone();
  leafMoss.side=leafShade.side=THREE.DoubleSide;
  const crownLeaf=new THREE.MeshStandardMaterial({color:0x81945b,side:THREE.DoubleSide,roughness:0.88});
  const twig=new THREE.MeshStandardMaterial({color:0x61513b,side:THREE.DoubleSide,roughness:0.94});
  const hollow=new THREE.MeshStandardMaterial({color:0x211b17,roughness:1});
  const fungus=new THREE.MeshStandardMaterial({color:0xa78a59,roughness:0.92});
  const core=new THREE.MeshStandardMaterial({color:0x9c6b28,emissive:0xb76e26,emissiveIntensity:0.75});
  const orb=new THREE.IcosahedronGeometry(1,1);
  const chunk=(p,m,x,y,z,sx,sy,sz)=>{
    const o=new THREE.Mesh(orb,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o;
  };
  const limb=(p,a,b,w0,w1,m=bark)=>{
    const x=new THREE.Vector3(...a),y=new THREE.Vector3(...b),d=y.clone().sub(x);
    const o=new THREE.Mesh(new THREE.CylinderGeometry(w1,w0,d.length(),6),m);
    o.position.copy(x).lerp(y,0.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());p.add(o);
  };
  const bentRoot=(parent,points,base,tip,material=bark)=>{
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const rings=points.length*3,sides=7;
    const geo=new THREE.TubeGeometry(curve,rings,1,sides,false);
    const positions=geo.attributes.position,uv=geo.attributes.uv,sample=new THREE.Vector3();
    for(let ring=0;ring<=rings;ring++){
      const t=ring/rings,center=curve.getPointAt(t);
      for(let side=0;side<=sides;side++){
        const i=ring*(sides+1)+side;
        const radius=THREE.MathUtils.lerp(base,tip,t)*(1+0.16*Math.cos(side*TAU*2/sides+t*5));
        sample.fromBufferAttribute(positions,i).sub(center).multiplyScalar(radius).add(center);
        positions.setXYZ(i,sample.x,sample.y,sample.z);
        uv.setXY(i,side/sides,t);
      }
    }
    geo.computeVertexNormals();
    parent.add(new THREE.Mesh(geo,material));
  };
  const frondGeo=new THREE.BufferGeometry();
  frondGeo.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0,-0.31,0.36,0.15,0,0.44,0.36,0.31,0.47,0.17,0.07,1,0.13
  ],3));
  frondGeo.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);
  frondGeo.computeVertexNormals();
  const remember=(transforms,material,object)=>{
    object.updateMatrix();
    if(!transforms.has(material))transforms.set(material,[]);
    transforms.get(material).push(object.matrix.clone());
  };
  const instances=(parent,geometry,transforms)=>{
    for(const [material,matrices] of transforms){
      const cluster=new THREE.InstancedMesh(geometry,material,matrices.length);
      matrices.forEach((matrix,i)=>cluster.setMatrixAt(i,matrix));
      parent.add(cluster);
    }
  };
  const plantFronds=(parent,{transforms,twigs})=>{
    instances(parent,frondGeo,transforms);
    if(twigs.length){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(twigs,3));
      geometry.computeVertexNormals();
      parent.add(new THREE.Mesh(geometry,twig));
    }
  };
  const fronds=(parent,x,y,z,scale,count,turn=0,lit=false,batch=null)=>{
    const {transforms,twigs}=batch??{transforms:new Map(),twigs:[]},leaf=new THREE.Object3D();
    for(let i=0;i<count;i++){
      const a=i*2.4,w=scale*(0.25+0.13*(i%4));
      const material=lit&&i%4===0?crownLeaf:i%3?leafMoss:leafShade;
      leaf.position.set(x+Math.cos(a)*scale*0.48,y+Math.sin(a)*scale*0.23,z+Math.cos(a*2)*scale*0.24);
      leaf.scale.set(w,w*1.45,w);
      leaf.rotation.set(0.21+0.31*Math.sin(a),turn+0.28*Math.cos(a),a);
      remember(transforms,material,leaf);
      if(lit){
        const {x:tipX,y:tipY,z:tipZ}=leaf.position,w=0.009;
        twigs.push(x-w,y,z,x+w,y,z,tipX,tipY,tipZ,
          x,y-w,z-w,x,y+w,z+w,tipX,tipY,tipZ);
      }
    }
    if(!batch)plantFronds(parent,{transforms,twigs});
  };
  const mossPatch=(p,x,y,z,size)=>{
    for(let i=0;i<5;i++){
      const a=i*2.4,v=size*(0.39+0.1*(i%3));
      const tuft=chunk(p,i%3?moss:mossShade,x+Math.cos(a)*size*0.55,y+Math.sin(a)*size*0.37,z+i*0.007,v,v*0.53,v*0.59);
      tuft.rotation.z=a;
    }
  };
  const shelf=(p,x,y,z,size,angle)=>{
    const underside=chunk(p,fungus,x,y,z,size,0.026,size*0.65);
    underside.rotation.y=angle;
    const cap=chunk(p,split,x,y+0.025,z,size*0.98,0.045,size*0.67);
    cap.rotation.y=angle;
  };
  bentRoot(chest,[[0.02,1.40,0],[-0.12,1.78,-0.04],[0.07,2.29,0.06],[0.025,2.78,0.13],[-0.11,3.33,0.20],[-0.22,3.49,0.07]],0.44,0.085,bark);
  bentRoot(chest,[[0.01,2.29,0.03],[0.30,2.51,0],[0.58,2.63,-0.15],[0.77,2.80,-0.28]],0.34,0.083,bark);
  bentRoot(chest,[[0.12,2.26,0.05],[-0.17,2.43,-0.04],[-0.51,2.57,0.04],[-0.72,2.75,-0.10]],0.29,0.086,bark);
  chunk(chest,bark,-0.07,2.98,0.31,0.29,0.37,0.27).rotation.z=0.18;
  chunk(face,split,-0.09,3.04,0.46,0.183,0.26,0.125).rotation.z=0.2;
  chunk(face,hollow,-0.068,2.935,0.575,0.093,0.064,0.021).rotation.z=-0.25;
  bentRoot(face,[[-0.17,2.947,0.574],[-0.104,2.918,0.599],[-0.053,2.925,0.603],[-0.014,2.90,0.58]],0.026,0.007,split);
  bentRoot(face,[[-0.038,3.24,0.54],[-0.075,3.16,0.578],[-0.057,3.11,0.598],[-0.11,2.995,0.599]],0.024,0.009,hollow);
  limb(face,[-0.067,3.157,0.581],[-0.019,3.113,0.607],0.014,0.004,split);
  limb(face,[-0.058,3.113,0.603],[0.006,3.077,0.598],0.008,0.003,hollow);
  for(let i=0;i<5;i++){
    const x=-0.23+i*0.062,y=2.94+0.018*Math.cos(i*2.3);
    bentRoot(face,[[x,y,0.55],[x-0.02,y-0.14,0.52],[x+0.04,y-0.29,0.42],[x-0.035,y-0.36-0.045*(i%3),0.39]],0.035,0.007,i%2?split:bark);
  }
  const boughs=[
    [[-0.13,3.07,0.17],[-0.37,3.43,0.04],[-0.75,3.61,-0.12],[-1.04,3.73,-0.22]],
    [[-0.37,3.43,0.04],[-0.52,3.69,-0.12],[-0.64,3.88,-0.19]],
    [[-0.71,3.60,-0.11],[-0.84,3.70,0.02],[-1.01,3.83,-0.01]],
    [[0.03,2.98,0.14],[0.27,3.36,-0.07],[0.62,3.54,-0.14],[0.91,3.55,-0.32]],
    [[0.29,3.37,-0.07],[0.37,3.63,-0.24],[0.57,3.77,-0.37]],
    [[0.61,3.53,-0.14],[0.77,3.64,-0.04],[1.04,3.68,-0.09]],
  ];
  for(const [i,path] of boughs.entries()){
    bentRoot(chest,path,i%3===0?0.148:0.069,0.009,i%3===0?bark:split);
    const [x,y,z]=path.at(-1);
    fronds(chest,x,y,z,0.26+0.035*(i%3),10,i%2?0.8:0.2,true);
  }
  fronds(chest,-0.53,3.52,-0.055,0.25,8,0.35,true);
  fronds(chest,0.35,3.46,-0.24,0.24,8,0.2,true);
  const crownLeaves={transforms:new Map(),twigs:[]},crownTufts=new Map(),tuft=new THREE.Object3D();
  for(const [i,[x,y,z,size]] of [
    [-0.91,0.71,-0.23,0.82],[-0.54,1.04,0.05,0.73],[0.13,1.35,-0.14,0.81],
    [0.73,0.93,-0.28,0.94],[1.15,0.61,-0.25,0.62],[-0.16,0.81,-0.75,0.89],
    [0.54,0.88,0.47,0.72],[-0.67,0.66,0.55,0.65],
  ].entries()){
    const tip=[x,y,z];
    bentRoot(crown,[[-0.12,0.02,0.10],[x*0.45,y*0.62,z*0.54],tip],0.062,0.009);
    for(let n=0;n<5;n++){
      const a=i*4.1+n*2.4,s=size*(0.23+0.12*Math.sin(a*0.81)**2);
      const cx=x+s*Math.cos(a),cy=y+s*(0.23+0.55*Math.cos(a*1.7)),cz=z+s*Math.sin(a);
      tuft.position.set(cx,cy,cz);tuft.scale.set(s*1.35,s*0.74,s);
      tuft.rotation.set(0.35*Math.sin(a),a,0.23*Math.cos(a));
      remember(crownTufts,(i+n)%4===0?mossShade:moss,tuft);
      fronds(crown,cx,cy+s*0.28,cz,s*1.22,6,a,true,crownLeaves);
    }
  }
  instances(crown,orb,crownTufts);
  plantFronds(crown,crownLeaves);
  bentRoot(base,[[0.03,-0.13,-0.05],[-0.07,0.52,0.04],[0.045,1.03,0.005],[0.015,1.55,0],[0.02,1.73,0]],0.46,0.29);
  for(let i=0;i<6;i++){
    const a=i*2.4,w=0.62+0.22*Math.sin(i*8.1),x=Math.cos(a)*w,z=Math.sin(a)*w;
    bentRoot(base,[[x*0.14,0.61,z*0.14],[x*0.49,0.17,z*0.49],[x,0.02,z],[x*1.17,-0.11,z*1.17]],0.14,0.008);
  }
  const knot=chunk(chest,bark,0.095,2.34,0.365,0.19,0.25,0.072);
  knot.rotation.z=-0.28;
  chunk(chest,bark,0.098,2.33,0.421,0.134,0.185,0.029).rotation.z=-0.29;
  chunk(chest,hollow,0.10,2.325,0.444,0.086,0.132,0.027).rotation.z=-0.32;
  for(const [i,ring] of [[0,0.112],[1,0.145],[2,0.174]]){
    const arc=Array.from({length:10},(_,j)=>{
      const a=-0.55+j*0.5,warp=1+0.075*Math.sin(a*4+i);
      return [0.1+Math.cos(a)*ring*warp,2.335+Math.sin(a)*ring*1.28*warp,0.436-i*0.012+0.008*Math.cos(a)];
    });
    bentRoot(growthRings,arc,0.009,0.005,i%2?bark:split);
  }
  limb(growthRings,[0.21,2.50,0.404],[0.152,2.19,0.409],0.017,0.007,split);
  mossPatch(chest,-0.40,2.60,0.33,0.27);
  mossPatch(chest,0.27,1.97,0.26,0.19);
  mossPatch(chest,-0.23,3.25,0.39,0.14);
  fronds(chest,-0.40,2.60,0.42,0.31,9);
  fronds(chest,0.25,1.98,0.35,0.23,8);
  const spine=[[-0.15,3.19,0.13],[-0.11,2.87,-0.091],[0.14,2.58,-0.253],[0.06,2.19,-0.27],[0.16,1.71,-0.24]];
  bentRoot(chest,spine,0.135,0.035,split);
  for(let i=0;i<5;i++){
    const y=2.78-i*0.18,side=i%2?1:-1;
    bentRoot(chest,[[0.06,y,-0.22],[side*0.19,y+0.05,-0.38],[side*(0.29+i*0.035),y-0.06,-0.42]],0.074-i*0.006,0.007,i%2?split:bark);
  }
  fronds(chest,0.22,2.48,-0.28,0.38,11,Math.PI);
  shelf(chest,-0.24,2.32,-0.215,0.13,-0.52);
  shelf(chest,-0.23,2.23,-0.237,0.088,-0.52);
  for(let i=0;i<3;i++)shelf(chest,0.47+i*0.018,2.46-i*0.11,0.25+i*0.022,0.143-i*0.027,0.42);
  const vine=[[-0.37,2.64,0.36],[-0.28,2.44,0.39],[-0.32,2.25,0.37],[-0.19,2.08,0.32],[-0.21,1.84,0.29]];
  for(let i=0;i<vine.length-1;i++){
    limb(chest,vine[i],vine[i+1],0.019,0.015,mossShade);
    chunk(chest,moss,vine[i][0]-0.032,vine[i][1]-0.06,vine[i][2]+0.022,0.058,0.031,0.014).rotation.z=i%2?0.7:-0.8;
  }
  for(const side of [-1,1]){
    const eye=-0.1+side*0.092,eyeY=3.051+side*0.011;
    const socket=chunk(face,hollow,eye,eyeY,0.596,0.065,0.041,0.025);
    const pupil=chunk(face,core,eye,eyeY,0.618,0.039,0.014,0.012);
    socket.rotation.z=side*0.18;pupil.rotation.z=side*0.24;eyes.push({socket,pupil});
    limb(face,[eye-side*0.057,eyeY+0.023,0.617],[eye+side*0.062,eyeY+0.049,0.573],0.032,0.021,bark);
    bentRoot(face,[[eye+side*0.047,eyeY+0.034,0.601],[eye+side*0.079,eyeY,0.574],[eye+side*0.058,eyeY-0.085,0.571]],0.027,0.008,split);
    limb(chest,[side*0.33,2.45,-0.04],[side*0.83,3.0,-0.20],0.14,0.018,split);
    limb(chest,[side*0.43,2.5,-0.1],[side*0.68,2.67,-0.55],0.12,0.02);
    for(let i=0;i<4;i++){
      const x=side*(0.19+0.09*i);
      limb(chest,[x*0.4,1.63,0.16],[x,2.58+0.055*i,0.35-0.05*i],0.027+i*0.014,0.027,split);
      chunk(chest,moss,x,2.51+Math.sin(i+side)*0.24,-0.025,0.11,0.1,0.12);
    }
    const arm=new THREE.Group();
    arm.position.set(side*0.50,2.47,0.12);chest.add(arm);arms.push(arm);
    bentRoot(arm,[[0,0,0],[side*0.14,-0.19,0.03],[side*0.34,-0.55,-0.04],[side*0.29,-0.84,0.10],[side*0.38,-1.18,0.25]],0.185,0.079,bark);
    limb(arm,[side*0.15,-0.16,0.10],[side*0.38,-0.63,0.105],0.049,0.028,split);
    limb(arm,[side*0.37,-0.59,0.08],[side*0.43,-1.15,0.28],0.039,0.018,bark);
    mossPatch(arm,side*0.33,-0.58,0.087,0.132);
    chunk(arm,bark,side*0.39,-1.19,0.265,0.114,0.126,0.073).rotation.z=side*0.25;
    for(let i=0;i<4;i++){
      const x=side*(0.293+i*0.063),y=-1.27+0.026*Math.abs(i-1);
      const end=[x+side*(i-1)*0.015,y-0.21+0.041*Math.abs(i-1),0.446+0.012*i];
      bentRoot(arm,[[x,y,0.29],[x+side*0.029,y-0.103,0.34+0.008*i],end],0.039-i*0.004,0.011,split);
      limb(arm,end,[end[0]-side*0.014,end[1]-0.032,end[2]+0.061],0.017,0.0028,bark);
    }
    bentRoot(arm,[[side*0.305,-1.16,0.263],[side*0.235,-1.24,0.34],[side*0.254,-1.35,0.397]],0.049,0.01,bark);
    const leg=new THREE.Group();
    leg.position.set(side*0.25,1.43,-0.02);root.add(leg);legs.push(leg);
    bentRoot(leg,[[0,0,0],[side*0.09,-0.29,-0.03],[side*0.18,-0.68,0.18],[side*0.16,-1.0,0.04],[side*0.20,-1.31,-0.08]],0.21,0.085,bark);
    limb(leg,[side*0.08,-0.33,0.22],[side*0.18,-0.74,0.29],0.044,0.023,split);
    limb(leg,[side*0.15,-0.73,0.27],[side*0.25,-1.25,0.04],0.033,0.014,bark);
    mossPatch(leg,side*0.20,-0.76,0.23,0.12);
    for(let i=0;i<3;i++)limb(leg,[side*0.20,-1.29,-0.09],[side*(0.08+i*0.13),-1.39,0.24-i*0.065],0.075,0.012);
  }
  root.userData.pose=(time,pace=0.3,strike=0,awake=1)=>{
    const gait=time*TAU,smooth=THREE.MathUtils.smoothstep;
    const stir=smooth(awake,0,0.40),boughs=smooth(awake,0.10,0.84),sight=smooth(awake,0.32,0.72),rise=smooth(awake,0.52,1);
    const peel=Math.sin(rise*Math.PI);
    chest.position.y=peel*0.095+Math.abs(Math.sin(gait))*pace*0.08;
    chest.rotation.set(0.025+stir*0.045+pace*0.18+strike*0.31,Math.sin(gait)*pace*0.1,Math.cos(gait)*0.065*pace);
    crown.scale.set(1.18-stir*0.30,1-stir*0.13,1.3-stir*0.28);
    crown.rotation.z=(1-rise)*0.048*Math.sin(stir*Math.PI);
    facePivot.scale.z=0.3+sight*0.7;
    growthRings.visible=stir>0.01;
    growthRings.position.z=-0.055*(1-sight);
    base.visible=rise<0.995;
    base.scale.setScalar(Math.max(0.01,1-rise));
    for(let i=0;i<2;i++){
      const side=i*2-1,swing=Math.sin(gait+i*Math.PI)*pace,step=i?peel:peel*0.18;
      legs[i].rotation.set(swing*0.58-step*0.23,0,-side*(1-rise)*0.19);
      legs[i].position.set(side*(0.083+rise*0.167),1.43+Math.max(0,swing)*0.15+step*0.12,-0.14+rise*0.12+step*0.08);
      arms[i].rotation.set(-swing*0.6-strike*1.08-0.08+(1-boughs)*(i?0.5:-0.42),
        (1-boughs)*(i?0.43:0.37),side*(1-boughs)*(i?2.19:2.45));
      const {socket,pupil}=eyes[i];
      socket.visible=pupil.visible=sight>0.02;
      socket.scale.y=0.041*sight;pupil.scale.y=0.014*sight;
    }
    core.emissiveIntensity=sight*(0.63+pace*0.53+strike*0.7);
  };
  root.userData.dispose=()=>{
    const geometries=new Set();
    root.traverse(o=>{
      if(o.isMesh)geometries.add(o.geometry);
      if(o.isInstancedMesh)o.dispose();
    });
    for(const g of geometries)g.dispose();
    grain.dispose();relief.dispose();
    for(const m of [bark,split,moss,mossShade,leafMoss,leafShade,crownLeaf,twig,hollow,fungus,core])m.dispose();
    root.removeFromParent();
  };
  return root;
}
