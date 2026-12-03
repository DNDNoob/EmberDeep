import * as THREE from 'three';
import {createKeplerAtmosphere} from './kepler-atmosphere.js';
import {createAureliaBuildings} from './aurelia-buildings.js';
import {createAureliaWildlife} from './aurelia-wildlife.js';
import {worldSign} from './archive-hall.js';
import {stillwoodProp,stillwoodPlaceholder} from './assets/props.js';
import {HASH21,VNOISE2} from './lib/glsl.js';
import {metal as metalMaterial,glow,glass as glassMaterial,lamp,painted} from './lib/materials.js';

const main={name:'Arrivals',x:0,z:29,r:58,h:53};
const garden={name:'Conservatory',x:123,z:38,r:36,h:33};
const observatory={name:'Observatory',x:-123,z:38,r:36,h:36};
const market={name:'Lantern Market',x:0,z:173,r:43,h:39};
const terrace={name:'West Terrace',x:-123,z:173,r:39,h:37};
const skyworks={name:'Skyworks',x:123,z:173,r:40,h:41};
const districts=[main,garden,observatory,market,terrace,skyworks],bridgeZ=38,bridgeHalf=5.2;
const bridges=[
  [main,garden,54,38,91,38],
  [main,observatory,-54,38,-91,38],
  [main,market,0,83,0,134],
  [observatory,terrace,-123,70,-123,138],
  [garden,skyworks,123,70,123,137],
  [market,terrace,-39,173,-88,173],
  [market,skyworks,39,173,87,173]
].map(([from,to,ax,az,bx,bz])=>{
  const span=Math.hypot(bx-ax,bz-az);
  return {from,to,ax,az,bx,bz,span,dx:(bx-ax)/span,dz:(bz-az)/span};
});

function onBridge({ax,az,dx,dz,span},x,z,margin=0,endPad=.25){
  const along=(x-ax)*dx+(z-az)*dz;
  return along>=-endPad&&along<=span+endPad&&Math.abs((z-az)*dx-(x-ax)*dz)<bridgeHalf-margin;
}

export function createOberaDomeCity(parent){
  const time={value:0};
  const up=new THREE.Vector3(0,1,0),delta=new THREE.Vector3(),pose=new THREE.Object3D();
  const parts=new Map(),fixtures=[],plants=new Map();
  const metal=(color,roughness=.66)=>metalMaterial({color,roughness,metalness:.37});
  const shine=color=>glow({color});
  const ivory=metal(0xc6d1ce),hull=metal(0x42606b),trim=metal(0x294454),porcelain=metal(0x9ab0af);
  const sand=metal(0xc69e71),soil=metal(0x527264,.94),gold=shine(0xffc17f),mint=shine(0x89f3ec),pale=shine(0xc5eeeb);
  const pane=(color,opacity)=>glassMaterial({color,opacity,roughness:.2,metalness:.15,side:THREE.DoubleSide,rim:0,streak:0});
  const glass=pane(0x84d9d8,.108),tintedGlass=pane(0x74afc8,.19),platformGlass=pane(0x45aabb,.28);
  const cube=new THREE.BoxGeometry(),tube=new THREE.CylinderGeometry(1,1,1,10);
  const cylinder=new THREE.CylinderGeometry(1,1,1,72),taper=new THREE.CylinderGeometry(1,.47,1,32);
  const rounded=new THREE.SphereGeometry(1,22,12),ringShape=new THREE.TorusGeometry(1,.012,7,88);
  const leaf=new THREE.SphereGeometry(1,9,6);
  const point=(x,y,z)=>new THREE.Vector3(x,y,z);
  function store(geometry,material){
    if(!parts.has(geometry))parts.set(geometry,new Map());
    const batches=parts.get(geometry);
    if(!batches.has(material))batches.set(material,[]);
    pose.updateMatrix();batches.get(material).push(pose.matrix.clone());
  }
  function stamp(geometry,material,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);store(geometry,material);
  }
  function box(material,x,y,z,w,h,d,turn=0){stamp(cube,material,x,y,z,w,h,d,0,turn)}
  function line(material,a,b,radius){
    delta.subVectors(b,a);
    pose.position.copy(a).lerp(b,.5);pose.scale.set(radius,delta.length(),radius);
    pose.quaternion.setFromUnitVectors(up,delta.normalize());store(tube,material);
  }
  function ring(material,x,y,z,r,thick=1){
    stamp(ringShape,material,x,y,z,r,r,thick,Math.PI/2);
  }
  function label(text,x,y,z,w,h,yaw=Math.PI){
    const sign=worldSign(parent,text,x,y,z,w,h,{background:'#19343d',border:'#64a4a6',color:'#e6fff0',
      font:'600 66px "Segoe UI"',subFont:'500 40px "Segoe UI"'});
    sign.rotation.y=yaw;
    return sign;
  }

  const atmosphere=createKeplerAtmosphere(parent,'aurelia');
  createCloudSea(parent,time,atmosphere);
  const animateWildlife=createAureliaWildlife(parent);

  function hullDeck({x,z,r},openFloor=false,level=0){
    if(openFloor){
      const border=new THREE.Mesh(new THREE.RingGeometry(r*.68,r,72),ivory);
      border.rotation.x=-Math.PI/2;border.position.set(x,level,z);parent.add(border);
      const window=new THREE.Mesh(new THREE.CircleGeometry(r*.685,72),platformGlass);
      window.rotation.x=-Math.PI/2;window.position.set(x,level,z);parent.add(window);
    }else{
      stamp(cylinder,ivory,x,level-.49,z,r,.98,r);
      stamp(taper,hull,x,level-4.1,z,r*.995,7.7,r*.995);
      stamp(taper,trim,x,level-9.6,z,r*.51,8.8,r*.51);
    }
    ring(hull,x,level-.88,z,r*.998,47);
    ring(mint,x,level-.58,z,r*.995,4.2);
    ring(porcelain,x,level-.2,z,r*.998,22);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,px=x+Math.cos(a)*r*.86,pz=z+Math.sin(a)*r*.86;
      stamp(taper,hull,px,level-4.1,pz,r*.082,6,r*.082);
      stamp(taper,trim,px,level-7.63,pz,r*.06,3.1,r*.06);
      ring(gold,px,level-8.77,pz,r*.057,11);
      for(const sign of [-1,1])box(sand,px+sign*.47,level-5.3,pz,.32,3.4,1.73,a);
    }
  }

  const shutters=[new THREE.Group(),new THREE.Group()];
  shutters.forEach((group,i)=>{group.name='Aurelia arrivals canopy '+i;parent.add(group)});
  function dome(district,{level=0,airport=false,remote=false}={}){
    const {x,z,r,h}=district,columns=remote?32:72,rows=remote?9:15;
    const regular=[],doors=[[],[]],step=Math.PI*2/columns;
    const at=(row,col)=>{
      const elevation=row/rows*Math.PI/2,angle=col*step;
      const radius=r*Math.cos(elevation);
      return point(x+radius*Math.cos(angle),level+h*Math.sin(elevation),z+radius*Math.sin(angle));
    };
    const portals=bridges.filter(link=>link.from===district||link.to===district);
    const opening=(p,q)=>{
      if(remote||Math.max(p.y,q.y)>8.5)return false;
      const mx=(p.x+q.x)*.5,mz=(p.z+q.z)*.5;
      return portals.some(link=>onBridge(link,mx,mz,-1.15,2));
    };
    function style(a,b,c){
      if(opening(a,c)||opening(a,b))return;
      const px=(a.x+b.x+c.x)/3,pz=(a.z+b.z+c.z)/3;
      const bank=airport&&Math.abs(px)<13.5&&pz>-23&&pz<21?doors[Number(px>0)]:regular;
      bank.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    }
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const a=at(row,col),b=at(row,col+1),c=at(row+1,col),d=at(row+1,col+1);
      style(a,b,c);style(b,d,c);
      if(opening(a,b)||opening(a,c))continue;
      if(airport&&Math.abs(a.x)<14.4&&a.z>-24&&a.z<22)continue;
      const edge=remote?.066:.085;
      if(col%(remote?2:3)===0)line(ivory,a,c,edge*1.61);
      if(row%2===0)line(porcelain,a,b,edge);
      if(!remote&&row%2===0&&col%3===0&&row<rows-2){
        const joint=at(row+2,col+3);
        if(!opening(a,joint)&&(!airport||Math.abs(joint.x)>14.4||joint.z<-24||joint.z>22))line(porcelain,a,joint,edge*.67);
        stamp(rounded,pale,a.x,a.y,a.z,.19,.19,.19);
      }
    }
    function addGlass(array,target,material){
      if(!array.length)return;
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(array,3));geo.computeVertexNormals();
      const shell=new THREE.Mesh(geo,material);target.add(shell);
    }
    addGlass(regular,parent,glass);
    doors.forEach((array,i)=>addGlass(array,shutters[i],tintedGlass));
    if(portals.length){
      for(let i=0;i<columns;i++){
        const a=at(0,i),b=at(0,i+1);
        if(opening(a,b))continue;
        line(ivory,point(a.x,.13,a.z),point(b.x,.13,b.z),.28);
        line(gold,point(a.x,.24,a.z),point(b.x,.24,b.z),.059);
      }
    }else{
      ring(ivory,x,level+.13,z,r-.05,26);
      ring(gold,x,level+.24,z,r-.28,5.1);
    }
    for(let i=0;i<columns;i+=3){
      const a=at(0,i);
      if(opening(a,a))continue;
      stamp(cylinder,trim,a.x,level+.44,a.z,.19,.86,.19);
    }
  }

  function connector(link){
    const {from,to,ax,az,dx,dz,span}=link;
    const yaw=Math.atan2(-dz,dx);
    function part(material,u,y,v,w,h,d){
      box(material,ax+dx*u-dz*v,y,az+dz*u+dx*v,w,h,d,yaw);
    }
    const center=span/2;
    part(trim,center,-.64,0,span,1.27,bridgeHalf*2);
    part(porcelain,center,-.065,0,span,.11,bridgeHalf*2-.12);
    for(const side of [-1,1]){
      const v=side*(bridgeHalf-.24);
      part(tintedGlass,center,1.93,v,span,3.82,.075);
      part(hull,center,.96,v,span,.12,.22);
      part(mint,center,.18,v,span,.11,.11);
      part(gold,center,3.68,v,span,.12,.17);
      part(trim,center,-.035,side*4.2,span,.059,1.57);
      part(sand,center,.004,side*3.34,span,.018,.08);
    }
    part(glass,center,3.85,0,span,.085,bridgeHalf*2);
    const bays=Math.ceil(span/5.8);
    for(let i=0;i<=bays;i++){
      const u=i*span/bays;
      part(ivory,u,3.85,0,.24,.21,bridgeHalf*2);
      for(const side of [-1,1]){
        part(ivory,u,1.73,side*(bridgeHalf-.15),.23,3.57,.23);
        part(pale,u,.022,side*3.58,.085,.024,.62);
      }
    }
    const heading=Math.atan2(dx,dz);
    label([to.name.toUpperCase(),'WALKWAY'],ax+dx*1.28,3.17,az+dz*1.28,4.85,.83,heading+Math.PI);
    label([from.name.toUpperCase(),'WALKWAY'],ax+dx*(span-1.28),3.17,az+dz*(span-1.28),4.85,.83,heading);
  }
  districts.forEach((district,i)=>{
    hullDeck(district,district===observatory);
    dome(district,{airport:i===0});
  });
  bridges.forEach(connector);
  const fleet=[
    [-276,10,43,-37], [284,-72,49,-67], [192,232,47,-54], [-243,242,52,-28],
    [374,169,62,-76], [-399,149,63,-85], [36,343,47,-58], [-186,-138,52,-56]
  ];
  for(const [x,z,r,level] of fleet){
    const satellite={x,z,r,h:r*.68};
    hullDeck(satellite,false,level);dome(satellite,{remote:true,level});
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4,px=x+Math.cos(a)*r*.38,pz=z+Math.sin(a)*r*.36,h=r*(.15+i*.029);
      stamp(cylinder,hull,px,level+h*.45,pz,r*.125,h*.9,r*.125);
      stamp(rounded,porcelain,px,level+h*.97,pz,r*.129,h*.23,r*.129);
      for(const fraction of [.27,.58,.82])ring(i%2?mint:gold,px,level+h*fraction,pz,r*.128,3.4);
    }
  }

  box(trim,0,.011,1,26,.022,38);
  for(const side of [-1,1]){
    box(mint,side*12,.04,1,.105,.026,37);
    for(let z=-16;z<20;z+=5)box(gold,side*11.7,.086,z,.62,.15,.55);
    box(mint,side*1.45,.04,-12,.17,.034,4.3);
    box(sand,side*3.2,.037,28,.14,.045,15.7);
  }
  box(mint,0,.035,-12,2.9,.036,.16);
  for(let i=0;i<5;i++)box(gold,0,.044,23+i*1.53,2.7-i*.21,.025,.16);

  function bench(x,z,yaw){
    box(hull,x,.28,z,3.4,.55,.91,yaw);box(ivory,x,.61,z,3.56,.18,1.05,yaw);
    fixtures.push({x,z,r:1.47});
  }
  function plant(kind,x,y,z,scale){
    if(!plants.has(kind))plants.set(kind,[]);
    plants.get(kind).push({x,y,z,scale});
  }
  function planter(x,z,r,tall=false){
    stamp(cylinder,hull,x,.3,z,r,.6,r);
    stamp(cylinder,sand,x,.58,z,r*1.03,.16,r*1.03);
    stamp(cylinder,soil,x,.67,z,r*.89,.11,r*.89);
    fixtures.push({x,z,r:r*.92});
    plant(tall?'oak0':'shrub0',x,.71,z,tall?.91:1.6);
    for(let i=0;i<5;i++){
      const a=i*2.4;stamp(leaf,i%2?gold:mint,x+Math.cos(a)*r*.66,.82+(i%3)*.029,z+Math.sin(a)*r*.66,.16,.18,.155);
    }
  }
  label(['AURELIA','ATRIUM  /  ARRIVALS'],0,5.1,34,9.4,1.31);
  function pavilion(x,z,r,h){
    fixtures.push({x,z,r:r*.92});
    stamp(cylinder,hull,x,h*.45,z,r,h*.9,r);
    stamp(rounded,porcelain,x,h*.9,z,r*1.01,h*.33,r*1.01);
    ring(sand,x,h*.69,z,r*1.01,14);
    ring(mint,x,h*.31,z,r*1.003,5.5);
    for(let i=0;i<10;i++){
      const a=i*Math.PI*.2,px=x+Math.cos(a)*r*.999,pz=z+Math.sin(a)*r*.999;
      box(ivory,px,h*.51,pz,.21,h*.54,.31,-a);
      box(pale,px,h*.49,pz,.18,h*.14,.39,-a);
    }
  }
  for(const side of [-1,1]){
    box(trim,side*5,2.66,34,.48,5.32,.46);
    box(mint,side*4.78,2.7,33.76,.072,4.81,.054);
    label(side>0?'CONSERVATORY →':'← OBSERVATORY',side*27,3.1,32,6.4,.94);
    planter(side*14,29,3.28,true);planter(side*21,55,3.44,false);
    pavilion(side*38,18,5.28,6.35);
    bench(side*14,24,.1*side);bench(side*23,52,side*Math.PI/2);
    for(let k=0;k<4;k++){
      const x=side*(9+k*9);
      box(porcelain,x,.023,bridgeZ,5.6,.046,2.3);
      box(mint,x,.055,bridgeZ,.17,.026,.92);
    }
  }
  for(let i=0;i<4;i++){
    const r=10.1+i*1.92;
    ring(i%2===0?porcelain:sand,0,.022+i*.001,60,r,.062);
  }
  fixtures.push({x:0,z:60,r:4.3});
  stamp(cylinder,trim,0,.37,60,4.15,.74,4.15);
  stamp(taper,porcelain,0,2.55,60,2.24,3.9,2.24);
  stamp(rounded,mint,0,5.66,60,1.13,2.1,1.13);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    line(ivory,point(3.98*Math.cos(a),.65,60+3.98*Math.sin(a)),point(2.51*Math.cos(a+.42),8.15,60+2.51*Math.sin(a+.42)),.19);
  }
  ring(gold,0,8.15,60,2.78,11);
  ring(mint,0,9.96,60,3.67,8.4);

  label(['CONSERVATORY','CLOUDWATER GARDENS'],113,4.1,30,8.1,1.12);
  for(const [dx,dz,r,large] of [[-7,-10,3.8,true],[11,-10,4.1,true],[17,1,3.4,false],
    [-12,15,3.7,true],[2,19,3.9,true],[16,15,3.2,false],[-15,-12,2.6,false]])planter(garden.x+dx,garden.z+dz,r,large);
  for(const x of [110,119,132,139])bench(x,49,Math.PI);
  const pool=new THREE.Mesh(new THREE.CircleGeometry(5.55,54),lamp({
    color:0x2f969b,emissive:0x237d87,emissiveIntensity:.24,metalness:.57,roughness:.19
  }));
  pool.rotation.x=-Math.PI/2;pool.position.set(126,.31,42);parent.add(pool);
  ring(sand,126,.43,42,5.68,18);ring(mint,126,.46,42,5.39,4.1);
  fixtures.push({x:126,z:42,r:5.55});
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;stamp(rounded,pale,126+3.7*Math.cos(a),.36,42+3.7*Math.sin(a),.44,.065,.36);
  }

  label(['OBSERVATORY','OBERA ATMOSPHERIC ARRAY'],observatory.x,3.9,20,8.3,1.15);
  for(const r of [8,15.8,24.3])ring(porcelain,observatory.x,.019,observatory.z,r,.77);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a);
    line(hull,point(observatory.x+dx*9,-.14,observatory.z+dz*9),point(observatory.x+dx*25,-.14,observatory.z+dz*25),.095);
  }
  for(const [x,z] of [[-143,32],[-134,55],[-114,58],[-109,18]])bench(x,z,.52);
  fixtures.push({x:observatory.x,z:observatory.z,r:4.15});
  stamp(taper,trim,observatory.x,1.06,observatory.z,3.7,2.13,3.7);
  ring(mint,observatory.x,2.2,observatory.z,3.65,8.4);
  const orrery=new THREE.Group();orrery.position.set(observatory.x,6.1,observatory.z);parent.add(orrery);
  const globe=new THREE.Mesh(rounded,metal(0x81d4ba,.28));globe.scale.setScalar(1.85);orrery.add(globe);
  for(let i=0;i<3;i++){
    const orbit=new THREE.Group();orbit.rotation.set(.68+i*.34,.23+i*1.22,.42+i*.48);orrery.add(orbit);
    const r=3.55+i*.71,arc=new THREE.Mesh(ringShape,i%2?gold:mint);
    arc.scale.set(r,r,4.6);orbit.add(arc);
    const moon=new THREE.Mesh(rounded,metal([0xc4e8e8,0x9a9ac2,0xecb798][i],.48));
    moon.scale.setScalar(.35+i*.075);moon.position.set(r,0,0);orbit.add(moon);
    orbit.rotation.z+=i*1.3;
  }

  const asphalt=metal(0x536e79),paving=metal(0x92aba8);
  function avenue(x,z,length,yaw){
    box(asphalt,x,.01,z,length,.02,9.8,yaw);
    const nx=Math.sin(yaw),nz=Math.cos(yaw);
    for(const side of [-1,1]){
      const px=x+side*nx*4.62,pz=z+side*nz*4.62;
      box(paving,px,.021,pz,length,.027,.51,yaw);
      box(sand,x+side*nx*3.86,.023,z+side*nz*3.86,length,.012,.083,yaw);
    }
  }
  function streetLamp(x,z){
    box(trim,x,.16,z,.58,.32,.58);
    box(hull,x,1.9,z,.13,3.7,.13);
    box(pale,x,3.78,z,1.11,.15,.51);
    fixtures.push({x,z,r:.24});
  }
  for(const district of [market,terrace,skyworks]){
    const {x,z,r,name}=district;
    avenue(x,z,2*(r-1),0);
    avenue(x,z,2*(r-1),Math.PI/2);
    box(paving,x,.036,z,9.75,.024,9.75);
    for(const side of [-1,1])for(const direction of [-1,1]){
      const px=x+side*8.9,pz=z+direction*23;
      planter(px,pz,2.03,(side===direction)!==(district===market));
      bench(px+side*4.1,z+direction*7.8,side*Math.PI/2);
      streetLamp(x+side*5.74,z+direction*10.7);
      for(let i=0;i<4;i++){
        const q=side*(5.6+i*.91);
        box(pale,x+q,.046,z+direction*5.0,.44,.015,.10);
        box(pale,x+direction*5.0,.046,z+q,.10,.015,.44);
      }
    }
    label([name.toUpperCase(),district===market?'SHOPS  /  CAFÉ':district===terrace?'RESIDENCES  /  COMMONS':'LAB  /  WORKSHOP'],x,4,z-33,7.2,1.04);
    label(district===market?'ARRIVALS':district===terrace?'OBSERVATORY':'CONSERVATORY',x,3.4,z-33.05,4.1,.62,0);
  }
  for(const side of [-1,1]){
    avenue(side*7.1,60,26,Math.PI/2);
    streetLamp(side*13.25,71);
  }
  avenue(0,78,13,Math.PI/2);
  label(['CITY DISTRICTS','LANTERN MARKET ↑'],0,4.22,77,8.5,1.34);
  const buildings=createAureliaBuildings({box,stamp,label,plant});

  for(const [geo,batches] of parts)for(const [material,matrices] of batches){
    const batch=new THREE.InstancedMesh(geo,material,matrices.length);
    matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));parent.add(batch);
  }
  const foliage=painted({roughness:.91,side:THREE.DoubleSide});
  for(const [kind,locations] of plants){
    function grove(geometry){
      const trees=new THREE.InstancedMesh(geometry,foliage,locations.length);
      locations.forEach(({x,y,z,scale},i)=>{
        pose.position.set(x,y,z);pose.scale.setScalar(scale);pose.rotation.set(0,x*.7+z*.42,0);
        pose.updateMatrix();trees.setMatrixAt(i,pose.matrix);
      });
      trees.layers.mask=parent.layers.mask;parent.add(trees);return trees;
    }
    const placeholder=grove(stillwoodPlaceholder(kind.slice(0,-1)));
    stillwoodProp(kind).then(({near})=>{
      const trees=grove(near);trees.name='Aurelia '+kind;
      placeholder.removeFromParent();placeholder.dispose();placeholder.geometry.dispose();
    }).catch(error=>console.warn('Aurelia conservatory scenery',error));
  }

  function walks(x,z,margin=.25){
    if(districts.some(d=>Math.hypot(x-d.x,z-d.z)<d.r-margin))return true;
    return bridges.some(link=>onBridge(link,x,z,margin));
  }
  function blocked(x,z,feet){
    return !walks(x,z)||buildings.collides(x,z,feet)||fixtures.some(item=>Math.hypot(x-item.x,z-item.z)<item.r+.21);
  }
  function collide(body,offset,origin){
    const feet=body.y+offset;
    if(blocked(body.x,origin.z,feet))body.x=origin.x;
    if(blocked(body.x,body.z,feet))body.z=origin.z;
  }
  return {shape(){},sunlight:atmosphere.update,height:()=>0,walkHeight:()=>0,collide,
    ceilingAt:buildings.ceilingAt,
    cameraBlocked(x,y,z){return !walks(x,z,0)||buildings.cameraBlocked(x,y,z)},
    setApproach(open){shutters.forEach((group,i)=>{group.position.x=(i===0?-1:1)*open*16;group.position.y=open*1.3})},
    advance(seconds){
      time.value=seconds;
      animateWildlife(seconds);
      orrery.rotation.y=seconds*.17;globe.rotation.y=seconds*.23;
    }};
}

function createCloudSea(parent,time,{daylight,twilight}){
  const plane=new THREE.PlaneGeometry(15600,15600,154,154);plane.rotateX(-Math.PI/2);
  const pos=plane.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const roll=Math.sin(x*.008+z*.018)*Math.cos(x*.017-z*.008)+.57*Math.sin(z*.042+x*.026);
    pos.setY(i,-166+7.5*roll);
  }
  const clouds=new THREE.Mesh(plane,new THREE.ShaderMaterial({
    uniforms:{time,daylight,twilight},
    vertexShader:`
      varying vec3 location;
      void main(){location=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 location;
      uniform float time,daylight,twilight;
      ${HASH21}
      ${VNOISE2}
      float billow(vec2 p){
        return .57*vnoise2(p)+.25*vnoise2(p*2.08)+.12*vnoise2(p*4.13)+.06*vnoise2(p*8.7);
      }
      void main(){
        vec2 p=location.xz*.013+time*vec2(.005,.009);
        p+=vec2(vnoise2(p*.63),vnoise2(p*.66+8.))*.78;
        float cover=smoothstep(.23,.76,billow(p));
        float contour=clamp((billow(p)-billow(p+vec2(-.19,.18)))*2.8+.49,0.,1.);
        vec3 cold=vec3(.29,.33,.49),light=vec3(.93,.72,.61);
        vec3 color=mix(cold,light,clamp(cover*.82+contour*.26,0.,1.));
        float haze=1.-exp(-length(location.xz)*.00035);
        color=mix(color,vec3(.59,.48,.53),haze*.86);
        vec3 dark=color*vec3(.11,.16,.27);
        color=mix(dark,mix(color*vec3(.68,.43,.50),color,daylight),max(twilight*.65,daylight));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
  clouds.name='Obera atmospheric cloud sea';parent.add(clouds);
}
