import * as THREE from 'three';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
export const caveStart=94,caveEnd=236;
// Each section gives distance, center, half-width, roof height, and floor height.
const chambers=[
  [94,0,8.9,7.8,.15],[105,2,7,6.5,-.1],[119,10,6.5,6.7,-1.45],
  [134,8,14.8,14,-2.1],[150,10,18.3,19,-2.6],[164,8,14,14,-2.95],
  [177,3,6.6,7,-2.8],[187,-3,8.9,9,-2.65],[201,-8,17.5,15.5,-3.45],
  [218,-10,18.8,17,-3.55],[230,-8,9.4,8,-3.3],[236,-7,3,3.2,-3.2]
];
export function caveSection(z){
  const i=chambers.findIndex(([distance],i)=>i>0&&z<=distance);
  const next=i<0?chambers.length-1:i,a=chambers[next-1],b=chambers[next];
  const t=smoothstep(z,a[0],b[0]);
  return {center:lerp(a[1],b[1],t),width:lerp(a[2],b[2],t),height:lerp(a[3],b[3],t),floor:lerp(a[4],b[4],t)};
}
const cool=new THREE.Color(0x346878),deep=new THREE.Color(0x4c265c),warm=new THREE.Color(0x96563c);
export function tintCave(out,x,y,z){
  const section=caveSection(z);
  const entry=1-smoothstep(z,caveStart,caveStart+12),violet=smoothstep(z,170,193);
  const bands=.83+.16*Math.sin(y*1.86+Math.sin(z*.18)*.73+x*.19)+.073*Math.sin(y*5.8+z*.24);
  const lightStripe=.64+.36*Math.cos(z*.59+Math.sin(x*.44)*.9)**2;
  const canopy=1-.49*smoothstep(y,section.floor+3,section.floor+section.height*.88);
  out.copy(cool).lerp(deep,violet).lerp(warm,entry*.48).multiplyScalar(bands*lightStripe*canopy*(.74+.26*smoothstep(z,112,130)));
  return out;
}

export function createOberaCaves(parent,rockMaterial){
  const rand=seed=>{
    let state=seed;
    return ()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  };
  const random=rand(91733),color=new THREE.Color(),reddish=new THREE.Color(0xb46243),darkRed=new THREE.Color(0x6f352d);
  const inner=new THREE.MeshBasicMaterial({map:rockMaterial.map,vertexColors:true,side:THREE.DoubleSide});
  const ringSteps=44,zSteps=92;
  function point(z,arc,outer){
    const {center,width,height,floor}=caveSection(z);
    const theta=(arc-.5)*Math.PI,shoulder=Math.cos(theta),edge=Math.sin(theta);
    const r=1+.035*Math.sin(z*.37+arc*22)+.024*Math.cos(arc*41-z*.18);
    const spread=outer?width+10.4:width*r;
    const roof=outer?height+13+4*Math.sin(z*.16):height*r;
    return [center+edge*spread,floor+Math.max(0,shoulder)**.66*roof,z];
  }
  function shape(name,rowCount,sample,indicesFor,material,exterior=false){
    const pos=[],uv=[],col=[],indices=[];
    for(let row=0;row<=rowCount;row++)for(let j=0;j<=ringSteps;j++){
      const abc=sample(row,j/ringSteps),[x,y,z]=abc;
      pos.push(...abc);uv.push((x+z*.27)*.14,y*.16+(z*.18));
      if(exterior){
        const layer=.55+.28*Math.sin(y*.67+x*.038)+.13*Math.sin(y*1.57+z*.12);
        color.copy(reddish).lerp(darkRed,layer*.54).multiplyScalar(.87+.17*Math.cos(x*.6+z*.28));
      }else tintCave(color,x,y,z);
      col.push(color.r,color.g,color.b);
      if(row<rowCount&&j<ringSteps){
        const i=row*(ringSteps+1)+j,k=i+ringSteps+1;
        indices.push(...indicesFor(i,k));
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const surface=new THREE.Mesh(geo,material);surface.name=name;parent.add(surface);
  }
  const quad=(i,k)=>[i,i+1,k,i+1,k+1,k];
  shape('Obera III canyon cave roof',zSteps,(row,arc)=>point(lerp(caveStart,caveEnd,row/zSteps),arc,true),quad,rockMaterial,true);
  shape('Obera III cavern walls',zSteps,(row,arc)=>point(lerp(caveStart,caveEnd,row/zSteps),arc,false),quad,inner);
  shape('Obera III cave mouth',7,(row,arc)=>{
    const a=point(caveStart,arc,false),b=point(caveStart,arc,true),t=row/7;
    return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),caveStart-2.1*Math.sin(t*2.6)*Math.sin(arc*14)**2];
  },quad,rockMaterial,true);
  shape('Obera III cave end',9,(row,arc)=>{
    const [x,y,z]=point(caveEnd,arc,false),s=caveSection(z);
    return [x,lerp(s.floor,y,row/9),z];
  },quad,inner);

  const turquoise=0x67f6df,violet=0xe1a0fc;
  const glow=(color,intensity=1)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.48});
  const crystal=glow(0x26bba8,.68),ice=glow(0x79c5ed,.66);
  const stalk=glow(0x4b436e,.22),fungus=glow(0x90378f,.5),gills=glow(0xec9ecf,.75);
  const tendril=glow(0x2dada5,.5),pearl=glow(0xb8ffde,.86);
  const profile=list=>list.map(point=>new THREE.Vector2(...point));
  const prism=new THREE.LatheGeometry(profile([[0,-.5],[.76,-.5],[.88,.08],[.55,.34],[0,.5]]),5);
  const umbrella=new THREE.LatheGeometry(profile([[0,-.16],[.36,-.15],[.82,-.1],[1,-.025],[.91,.2],[.57,.37],[0,.42]]),28);
  const shell=umbrella.attributes.position;
  for(let i=0;i<shell.count;i++){
    const x=shell.getX(i),y=shell.getY(i),z=shell.getZ(i),angle=Math.atan2(z,x);
    shell.setXYZ(i,x*(1+.075*Math.cos(angle*9)),y+.035*Math.cos(angle*9)*Math.hypot(x,z),z*(1+.075*Math.cos(angle*9)));
  }
  umbrella.computeVertexNormals();
  const sphere=new THREE.SphereGeometry(1,16,10);
  const stemGeo=new THREE.CylinderGeometry(.6,1,1,7),parts=new Map();
  const pose=new THREE.Object3D();
  function stamp(geometry,material,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(!parts.has(material))parts.set(material,{geometry,matrices:[]});
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();
    parts.get(material).matrices.push(pose.matrix.clone());
  }
  function cluster(x,z,scale){
    const {floor}=caveSection(z);
    for(let i=0;i<6;i++){
      const a=i*2.4,h=scale*(.34+random()*.89);
      const dx=Math.cos(a)*scale*.26,dz=Math.sin(a)*scale*.35;
      stamp(prism,i%3===0?ice:crystal,x+dx,floor+h*.47,z+dz,h*.36,h,h*.36,.18*Math.sin(a),a,.33*Math.cos(a));
    }
  }
  function cap(x,z,scale){
    const {floor}=caveSection(z);
    stamp(stemGeo,stalk,x,floor+scale*.46,z,scale*.14,scale,scale*.14,0,0,.1);
    stamp(sphere,gills,x-.06,floor+scale*.905,z,scale*.65,scale*.087,scale*.57);
    stamp(umbrella,fungus,x-.08,floor+scale*1.02,z,scale*.75,scale*.69,scale*.66,.035,x);
    for(let i=0;i<7;i++){
      const a=i*2.4,r=scale*(.21+random()*.24);
      stamp(sphere,pearl,x+Math.cos(a)*r,floor+scale*(1.305-r/scale*.14),z+Math.sin(a)*r,scale*.041,scale*.024,scale*.042);
    }
  }
  const spores=[];
  for(let z=126;z<170;z+=3.2){
    const s=caveSection(z);
    for(const side of [-1,1]){
      cluster(s.center+side*s.width*(.56+random()*.29),z+random()*1.6,1.75+random()*2.5);
      const x=s.center+side*s.width*(.29+random()*.42),arc=Math.asin((x-s.center)/s.width)/Math.PI+.5;
      const top=point(z,arc,false)[1]-.34;
      const length=1.25+random()*3.9;
      for(let i=0;i<5;i++){
        const drop=length*(.52+random()*.48),px=x+(i-2)*.33,pz=z+random()*1.4;
        stamp(stemGeo,tendril,px,top-drop*.5,pz,.046,drop,.046,.055,0,.036*(i-2));
        stamp(sphere,pearl,px,top-drop,pz,.109,.18,.108);
      }
    }
    if(z>133&&z<162)for(let i=0;i<5;i++)spores.push([s.center+(random()-.5)*s.width*1.5,-1+random()*8,z+random()*3]);
  }
  for(let z=191;z<229;z+=3.6){
    const s=caveSection(z);
    for(const side of [-1,1]){
      const x=s.center+side*s.width*(.43+random()*.39);
      cap(x,z,1.13+random()*2.85);
      cap(x-side*.91,z+1.05,.68+random()*1.34);
      for(let i=0;i<3;i++)cap(x-side*(1.8+i*.21),z+(i-1)*.81,.2+random()*.39);
    }
    for(let i=0;i<7;i++)spores.push([s.center+(random()-.5)*s.width*1.5,-2+random()*8,z+random()*3]);
  }
  for(const [material,{geometry,matrices}] of parts){
    const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));parent.add(mesh);
  }
  for(const [x,y,z,c] of [[-5,1.9,139,turquoise],[22,1.2,152,turquoise],[4,1.6,201,violet],[-24,2.3,218,violet]]){
    const light=new THREE.PointLight(c,24,15,1.8);light.position.set(x,y,z);parent.add(light);
  }

  const dustGeo=new THREE.BufferGeometry();
  const dustPos=new Float32Array(spores.length*3);
  dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xdaf3e4,size:.108,transparent:true,opacity:.69,
    depthWrite:false,blending:THREE.AdditiveBlending}));
  dust.frustumCulled=false;parent.add(dust);
  const wildlife=createCaveWildlife(parent,sphere);
  function advance(time){
    spores.forEach(([x,y,z],i)=>{
      dustPos[i*3]=x+Math.sin(time*.49+i)*.63;
      dustPos[i*3+1]=y+Math.sin(time*.65+i*1.5)*.8;
      dustPos[i*3+2]=z+Math.sin(time*.29+i*.7)*.51;
    });
    dustGeo.attributes.position.needsUpdate=true;
    wildlife(time);
  }
  advance(0);
  return advance;
}

function createCaveWildlife(parent,sphere){
  const glow=(color,intensity=1)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.45});
  const bell=new THREE.MeshPhysicalMaterial({color:0xa1efe0,emissive:0x369f9d,emissiveIntensity:.46,
    roughness:.24,metalness:.16,transparent:true,opacity:.57,depthWrite:false});
  const core=glow(0xadf5d3,.81),ink=new THREE.MeshStandardMaterial({color:0x532f64,roughness:.42,metalness:.29});
  const rose=glow(0xd941a6,.67),shell=new THREE.IcosahedronGeometry(1,1),needle=new THREE.ConeGeometry(1,1,7);
  const cable=new THREE.CylinderGeometry(.61,1,1,7);
  const up=new THREE.Vector3(0,1,0),v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
  function part(group,geo,mat,x,y,z,sx,sy,sz){
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);group.add(mesh);return mesh;
  }
  function segment(mesh,start,end,r){
    v.subVectors(end,start);mesh.position.copy(start).lerp(end,.5);
    mesh.scale.set(r,v.length(),r);mesh.quaternion.setFromUnitVectors(up,v.normalize());
  }

  function drifter(i){
    const group=new THREE.Group();group.name='Obera III lumen medusa';parent.add(group);
    const canopy=part(group,sphere,bell,0,.24,0,.83,.42,.78);
    part(group,sphere,core,0,.07,0,.39,.17,.38);
    for(let j=0;j<8;j++){
      const angle=j*Math.PI/4;
      part(group,shell,core,Math.cos(angle)*.68,-.035,Math.sin(angle)*.67,.083,.071,.09);
    }
    const tails=Array.from({length:8},()=>Array.from({length:4},()=>part(group,cable,core,0,0,0,1,1,1)));
    group.scale.setScalar(i===0?1.42:.86+i*.23);
    return time=>{
      const t=time*.49+i*2.18;
      const x=8+Math.cos(t)*(4.9+i*.9),z=145.5+Math.sin(t)*(6.8+i*1.8);
      group.position.set(x,.15+i*.98+.8*Math.sin(t*1.39),z);
      group.rotation.set(Math.sin(t)*.18,t*.7,Math.cos(t)*.17);
      const pulse=1+.086*Math.sin(time*3.1+i);
      canopy.scale.set(.83*pulse,.42/pulse,.78*pulse);
      tails.forEach((tail,j)=>{
        const angle=j*Math.PI/4,dx=Math.cos(angle),dz=Math.sin(angle);
        a.set(dx*.57,-.02,dz*.54);
        tail.forEach((mesh,k)=>{
          const bend=.12*Math.sin(time*2.2+j+k*.73)*k;
          b.set(dx*(.56+k*.047)-dz*bend,-.31-k*.31,dz*(.56+k*.053)+dx*bend);
          segment(mesh,a,b,.032-k*.006);a.copy(b);
        });
      });
    };
  }
  function crawler(i){
    const group=new THREE.Group();group.name='Obera III glassback crawler';parent.add(group);
    part(group,shell,ink,0,.61,-.08,.64,.47,1.03);
    part(group,shell,ink,0,.53,.85,.48,.3,.47);
    for(let j=0;j<4;j++){
      part(group,shell,rose,0,.88+Math.sin(j*.8)*.073,j*.35-.56,.37-j*.026,.171,.236);
      for(const side of [-1,1])part(group,sphere,rose,side*.36,.65,1.02-j*.084,.057,.054,.063);
    }
    for(const side of [-1,1]){
      const fang=part(group,needle,rose,side*.26,.49,1.32,.13,.61,.12);fang.rotation.x=1.46;fang.rotation.z=side*.42;
    }
    const legs=[];
    for(const side of [-1,1])for(let j=0;j<4;j++){
      legs.push({side,j,upper:part(group,cable,ink,0,0,0,1,1,1),lower:part(group,cable,rose,0,0,0,1,1,1)});
    }
    group.scale.setScalar(i===0?1.23:.87);
    const knee=new THREE.Vector3(),foot=new THREE.Vector3(),hip=new THREE.Vector3();
    return time=>{
      const angle=time*.47+i*2.37,x=-8+Math.sin(angle)*6.6,z=210+Math.cos(angle)*8.3;
      group.position.set(x,caveSection(z).floor+.035,z);
      group.rotation.y=Math.atan2(Math.cos(angle)*6.6,-Math.sin(angle)*8.3);
      for(const {side,j,upper,lower} of legs){
        const step=time*7.3+j*Math.PI+Number(side>0)*Math.PI+i;
        const swing=Math.sin(step)*.31,lift=Math.max(0,Math.cos(step))*.22,z=.73-j*.45;
        hip.set(side*.4,.58,z);knee.set(side*.96,.50+lift,z+swing*.57);
        foot.set(side*1.09,.04+lift,z+swing);
        segment(upper,hip,knee,.083);segment(lower,knee,foot,.069);
      }
    };
  }
  const actors=[drifter(0),drifter(1),drifter(2),crawler(0),crawler(1)];
  return time=>{for(const actor of actors)actor(time)};
}
