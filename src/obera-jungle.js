import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createJungleWildlife} from './obera-wildlife.js';
import {stillwoodProp} from './stillwood.js';
import {createJunglePlatforms} from './obera-platforms.js';
import {createJungleWater,extendJungleHeight,nearJungleWater,riverCenter} from './obera-waters.js';
import {createJungleTreeArt,sweptWood} from './obera-tree-art.js';

export function createOberaJungle(parent){
  let seed=60219;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const between=(a,b)=>a+(b-a)*random(),{lerp,smoothstep}=THREE.MathUtils;
  const route=z=>Math.sin((z-20)*.026)*6;
  const pond=(x,z)=>Math.hypot((x-27)/16,(z-61)/21);
  function height(x,z){
    const clearing=smoothstep(Math.hypot(x,z),23,38);
    const relief=.75*Math.sin(x*.086+z*.026)+.56*Math.cos(z*.10-x*.037)+.23*Math.sin(x*.27+z*.17);
    const lowland=clearing*(relief*(.32+.68*smoothstep(Math.abs(x-route(z)),4,16))-2.4*(1-smoothstep(pond(x,z),.58,1.15)));
    return extendJungleHeight(x,z,lowland);
  }

  const mesh=new THREE.PlaneGeometry(850,850,280,280);
  mesh.rotateX(-Math.PI/2);
  const vertices=mesh.attributes.position,colors=[];
  const mulch=new THREE.Color(0x524734),moss=new THREE.Color(0x487248),path=new THREE.Color(0x82755a),
    granite=new THREE.Color(0x6c7570),cloudStone=new THREE.Color(0xa7aaa0),color=new THREE.Color();
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),y=height(x,z);
    vertices.setY(i,y);
    const growth=smoothstep(Math.hypot(x,z),22,43)*smoothstep(Math.abs(x-route(z)),3,12);
    color.copy(mulch).lerp(path,1-growth).lerp(moss,growth*between(.28,.97));
    const slope=Math.hypot(height(x+1,z)-y,height(x,z+1)-y);
    color.lerp(granite,Math.max(smoothstep(y,23,123),smoothstep(slope,.46,1.8)));
    color.lerp(cloudStone,smoothstep(y,125,230)*.88);
    color.multiplyScalar(between(.83,1.09));
    colors.push(color.r,color.g,color.b);
  }
  mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();
  const noise=document.createElement('canvas');noise.width=noise.height=128;
  const ctx=noise.getContext('2d');
  ctx.fillStyle='#dfded6';ctx.fillRect(0,0,128,128);
  for(let i=0;i<3900;i++){
    const shade=Math.floor(between(87,215));
    ctx.fillStyle='rgb('+shade+' '+shade+' '+shade+' / 45%)';
    ctx.fillRect(between(0,128),between(0,128),between(.5,4),between(.5,2));
  }
  const map=new THREE.CanvasTexture(noise);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(255,255);map.anisotropy=4;
  parent.add(new THREE.Mesh(mesh,new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.16,vertexColors:true,roughness:.97})));

  const sky=new THREE.Mesh(new THREE.SphereGeometry(2800,20,12),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        float up=smoothstep(-.03,.93,d.y);
        float sun=pow(max(0.,dot(d,normalize(vec3(-.47,.80,.37)))),33.);
        vec3 c=mix(vec3(.30,.43,.29),vec3(.055,.25,.31),up)+sun*vec3(.55,.49,.21);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-10;parent.add(sky);
  const sun=new THREE.DirectionalLight(0xffe0a0,2.4);sun.position.set(-58,96,38);parent.add(sun);
  parent.add(new THREE.HemisphereLight(0xadf5e4,0x67553a,1.2));
  const fog=new THREE.FogExp2(0x608672,.0049);

  const cylinder=new THREE.CylinderGeometry(.65,1,1,16,7),crown=new THREE.IcosahedronGeometry(1,2);
  const trunkVertices=cylinder.attributes.position;
  for(let i=0;i<trunkVertices.count;i++){
    const x=trunkVertices.getX(i),y=trunkVertices.getY(i),z=trunkVertices.getZ(i),a=Math.atan2(z,x);
    const flute=1+.12*Math.sin(a*5+2*y)+.061*Math.cos(a*11-y*7);
    trunkVertices.setXYZ(i,x*flute+.09*Math.sin(Math.PI*(y+.5)),y,z*flute+.06*Math.sin(y*6.2));
  }
  cylinder.computeVertexNormals();
  const leavesPosition=crown.attributes.position;
  for(let i=0;i<leavesPosition.count;i++){
    const x=leavesPosition.getX(i),y=leavesPosition.getY(i),z=leavesPosition.getZ(i);
    const texture=1+.13*Math.sin(x*12+z*5)*Math.cos(y*18-z*14)+.12*Math.cos(z*8+x*17);
    leavesPosition.setXYZ(i,x*texture,y*texture,z*texture);
  }
  crown.computeVertexNormals();
  const stem=new THREE.CylinderGeometry(.7,1,1,6),rock=new THREE.DodecahedronGeometry(1,0);
  const blade=new THREE.BufferGeometry();
  blade.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0,-.26,.12,.35,0,.28,.48, 0,0,0,0,.28,.48,.26,.12,.35,
    -.26,.12,.35,-.24,.05,.7,0,.28,.48, 0,.28,.48,-.24,.05,.7,0,-.13,1,
    0,.28,.48,.24,.05,.7,.26,.12,.35, 0,.28,.48,0,-.13,1,.24,.05,.7
  ],3));blade.computeVertexNormals();
  const shaded=(color,side=THREE.FrontSide)=>new THREE.MeshStandardMaterial({color,roughness:.87,side});
  const {bark,sprig,canopyMap}=createJungleTreeArt();
  const vine=shaded(0x607642),stone=shaded(0x526752),foliarCard=new THREE.PlaneGeometry(1,1);
  const canopy=[0x6d9a57,0x547f55,0x789c59,0x588580,0x948553].map(color=>new THREE.MeshStandardMaterial({
    color,map:canopyMap,roughness:.87,emissive:color,emissiveIntensity:.08
  }));
  const leaves=[0x326b45,0x467f51,0x54865b,0x376d67,0x796d48].map(c=>shaded(c,THREE.DoubleSide));
  const blooms=[0xdb8168,0x885097,0x5ab8af].map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.26,side:THREE.DoubleSide}));
  const batches=new Map(),roots=[],giantWood=[],giantVines=[],pose=new THREE.Object3D(),up=new THREE.Vector3(0,1,0);
  const start=new THREE.Vector3(),end=new THREE.Vector3(),delta=new THREE.Vector3();
  function add(geometry,material,x,y,z,sx,sy,sz,turn=0){
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(0,turn,0);
    batch(geometry,material);
  }
  function batch(geometry,material){
    if(!batches.has(geometry))batches.set(geometry,new Map());
    const materials=batches.get(geometry);
    if(!materials.has(material))materials.set(material,[]);
    pose.updateMatrix();materials.get(material).push(pose.matrix.clone());
  }
  function branch(geometry,material,x,y,z,tx,ty,tz,radius){
    start.set(x,y,z);end.set(tx,ty,tz);delta.subVectors(end,start);
    pose.position.copy(start).lerp(end,.5);pose.scale.set(radius,delta.length(),radius);
    pose.quaternion.setFromUnitVectors(up,delta.normalize());
    batch(geometry,material);
  }
  function tree(x,z,h,radius,featured=false){
    const y=height(x,z),sway=between(-.075,.075)*h,lean=between(-.075,.075)*h;
    roots.push({x,z,r:radius*.9});
    const base=Math.min(y,height(x-radius,z),height(x+radius,z),height(x,z-radius),height(x,z+radius));
    if(featured){
      giantWood.push(sweptWood([
        [x,base-1,z],[x+sway*.036,y+h*.12,z+lean*.041],[x+sway*.24,y+h*.39,z+lean*.20],
        [x+sway*.59,y+h*.69,z+lean*.67],[x+sway,y+h,z+lean]
      ],[radius*1.17,radius*.93,radius*.75,radius*.49,radius*.17],{sides:31,rings:38,phase:x*.31+z}));
    }else{
      branch(cylinder,bark,x,base-.8,z,x+sway*.28,y+h*.55,z+lean*.28,radius);
      branch(cylinder,bark,x+sway*.28,y+h*.54,z+lean*.28,x+sway,y+h,z+lean,radius*.67);
    }
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5+between(-.21,.21),dx=Math.cos(a),dz=Math.sin(a);
      const length=radius*between(2.1,3.7),rx=x+dx*length,rz=z+dz*length;
      if(featured){
        giantWood.push(sweptWood([
          [x+dx*radius*.48,y+radius*2.9,z+dz*radius*.48],
          [x+dx*length*.42,y+radius*1.08,z+dz*length*.42],
          [x+dx*length*.79,height(rx,rz)+radius*.27,z+dz*length*.79],
          [rx+dz*.62,height(rx,rz)-radius*.53,rz-dx*.62]
        ],[radius*.48,radius*.38,radius*.23,.09],{rings:21,sides:17,phase:a,flatten:.68}));
      }else branch(cylinder,bark,x+dx*.63*radius,y+radius*2.1,z+dz*.63*radius,rx,height(rx,rz)-radius*.28,rz,radius*.39);
      const reach=h*between(.13,.28),base=y+h*between(.53,.71),tipY=y+h*between(.76,1.02);
      const tx=x+dx*reach+sway*.5,tz=z+dz*reach+lean*.5;
      const limb=radius*between(.25,.38);
      if(featured){
        const jointX=x+sway*.58+dx*reach*.54,jointZ=z+lean*.58+dz*reach*.52,jointY=base+(tipY-base)*.48;
        giantWood.push(sweptWood([[x+sway*.47,base,z+lean*.44],[jointX,jointY,jointZ],[tx,tipY,tz]],
          [limb*1.24,limb*.69,.12],{rings:17,sides:14,phase:a}));
        const forkX=tx-dz*reach*.34,forkZ=tz+dx*reach*.38;
        giantWood.push(sweptWood([[jointX,jointY,jointZ],[lerp(jointX,forkX,.65),tipY-reach*.15,lerp(jointZ,forkZ,.63)],
          [forkX,tipY+reach*.12,forkZ]],[limb*.61,limb*.34,.07],{rings:12,sides:10,phase:a+.9}));
        for(let k=0;k<4;k++){
          const along=.26+k*.15,px=lerp(jointX,tx,along),pz=lerp(jointZ,tz,along),py=lerp(jointY,tipY,along);
          add(crown,canopy[(i+k)%5],px,py+reach*.067,pz,reach*.31,reach*.14,reach*.29,a+k*1.3);
        }
      }else branch(cylinder,bark,x+sway*.4,base,z+lean*.4,tx,tipY,tz,limb);
      add(crown,canopy[(i+Math.floor(h))%5],tx,tipY,tz,reach*.72,reach*.24,reach*.65,a);
      add(crown,canopy[(i+1)%4],tx-dz*reach*.44,tipY+reach*.12,tz+dx*reach*.33,reach*.58,reach*.19,reach*.55,-a);
      add(crown,canopy[(i+2)%5],tx+dx*reach*.42,tipY-reach*.065,tz+dz*reach*.45,reach*.47,reach*.16,reach*.39,-a);
      if(i%2===0){
        const drop=tipY-reach*.92;
        branch(stem,vine,tx,tipY,tz,tx+1,drop,tz-1,.12);
        for(let k=0;k<3;k++)add(blade,leaves[k],tx+.85,drop+k*reach*.13,tz-.89,2.7,2.3,3.35,a+k*2.3);
      }
      if(h>97&&Math.hypot(x,z)<137){
        const knotY=y+radius*(1+i*.71),ox=x+dx*radius*.79,oz=z+dz*radius*.79;
        add(crown,stone,ox,knotY,oz,radius*.36,radius*.15,radius*.43,a);
        add(crown,blooms[i%3],ox+dx*.28,knotY+.24,oz+dz*.28,radius*.29,radius*.085,radius*.36,a);
        for(let k=0;k<4;k++)add(blade,leaves[k],ox,knotY+.25,oz,1.7,2.5,2.1,a+(k-1.5)*.78);
        if(featured){
          for(let k=0;k<3;k++)add(foliarCard,sprig,ox+dx*.59,knotY+1.05+k*.29,oz+dz*.59,2.45+k*.26,2.7+k*.24,1,a+k*.96);
          const sx=x+dx*radius*.98,sz=z+dz*radius*.98;
          const ex=sx+dx*.78-dz*.49,ez=sz+dz*.78+dx*.49;
          giantVines.push(sweptWood([[sx+dx*1.25,y+19+i*2.6,sz+dz*1.25],[sx-dz*.77,y+13,sz+dx*.77],
            [ex,y+7,ez],[sx+dz*.73,y+2.6,sz-dx*.73]],[.15,.13,.091,.023],{rings:17,sides:7,phase:a}));
          for(let k=0;k<6;k++){
            const f=k/6,px=lerp(sx,ex,Math.sin(f*Math.PI)),pz=lerp(sz,ez,Math.sin(f*Math.PI));
            add(foliarCard,sprig,px+dx*.28,y+4.2+k*2.05,pz+dz*.28,1.56+.29*Math.sin(k*1.6),2.23,1,a+k*1.31);
          }
        }
      }
    }
    add(crown,canopy[2],x+sway,y+h,z+lean,h*.16,h*.067,h*.15);
  }

  // This seed preserves the established tree positions, including the trunks at the platform landings.
  seed=1282612809;
  for(const [x,z,h,r] of [[-16,42,103,3.7],[19,48,125,4.5],[-22,74,143,4.7],[50,70,151,4.2],[-7,117,172,5.3],[26,103,157,4.9],[-38,19,98,3.3],[42,29,116,3.7]])tree(x,z,h,r,true);
  for(let i=0;i<177;i++){
    const x=between(-290,290),z=between(-180,340);
    if(Math.hypot(x,z)<39||pond(x,z)<1.18||nearJungleWater(x,z)||height(x,z)>57||z>20&&z<109&&Math.abs(x-route(z))<8)continue;
    if(z>113&&z<223&&x>-3&&x<49)continue;
    if(roots.some(root=>Math.hypot(x-root.x,z-root.z)<12))continue;
    tree(x,z,between(48,178),between(1.55,4.7));
  }
  function fern(x,z,size,flower){
    const y=height(x,z),phase=between(0,6.28);
    for(let i=0;i<7;i++){
      const a=phase+i*6.28/7;
      add(blade,leaves[(i+1)%4],x,y+.08,z,size*between(.7,1.3),size*.9,size*between(.7,1.3),a);
    }
    if(!flower)return;
    branch(stem,vine,x,y,z,x+.17,y+size*.92,z-.11,size*.047);
    for(let i=0;i<6;i++)add(blade,blooms[flower-1],x+.17,y+size*.91,z-.11,size*.37,size*.55,size*.59,i*6.28/6);
  }
  for(let i=0;i<510;i++){
    const x=between(-118,118),z=between(-52,166);
    if(Math.hypot(x,z)<24||pond(x,z)<.93||nearJungleWater(x,z)||height(x,z)>32||z>18&&Math.abs(x-route(z))<3.8)continue;
    fern(x,z,between(.65,2.9),i%4===0?1+i%3:0);
  }
  for(let z=28;z<=99;z+=4.1)for(const side of [-1,1]){
    const x=route(z)+side*between(5.3,8.9);
    if(nearJungleWater(x,z))continue;
    fern(x,z,between(1.2,2.5),1+Math.floor(z)%3);
    if(Math.floor(z)%3===0)add(rock,stone,x,height(x,z)+.2,z,.86,.62,.64,z);
  }

  const water=new THREE.Mesh(new THREE.CircleGeometry(1,56),new THREE.MeshStandardMaterial({
    color:0x286570,metalness:.31,roughness:.22,transparent:true,opacity:.7,depthWrite:false
  }));
  water.rotation.x=-Math.PI/2;water.position.set(27,-.91,61);water.scale.set(15.2,20,1);parent.add(water);
  const flow=createJungleWater(parent,height);
  const platforms=createJunglePlatforms(parent,height),bridgeX=4,bridgeZ=riverCenter(bridgeX);
  const crossing=[[-17,height(bridgeX,bridgeZ-17)],[-10.8,1.4],[10.8,1.4],[17,height(bridgeX,bridgeZ+17)]];
  for(let i=1;i<crossing.length;i++){
    const [za,ya]=crossing[i-1],[zb,yb]=crossing[i];
    platforms.addWalkway(new THREE.Vector3(bridgeX,ya,bridgeZ+za),new THREE.Vector3(bridgeX,yb,bridgeZ+zb),3.7);
  }
  platforms.flush();
  for(const [x,z,s] of [[-11,64,3.7],[12,73,3.4],[19,94,4.5],[38,89,5.2],[53,79,5.8],[65,91,6.8],[72,99,8],[-23,88,4.8],[-33,99,5.2]]){
    const y=height(x,z),a=between(0,6.3);
    add(rock,stone,x,y+s*.25,z,s,s*.82,s*.74,a);
    add(rock,leaves[1],x+.24,y+s*.72,z+.16,s*.77,s*.37,s*.57,a);
    roots.push({x,z,r:s*.73});
  }
  const outcrops=[[-9,35,1.4],[14,39,1.8],[-7,52,.9],[15,66,1.2],[37,45,2.3],[40,76,2.2],[26,81,1.6]];
  stillwoodProp('mossrock0').then(({near})=>{
    const mossyRock=new THREE.InstancedMesh(near,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}),outcrops.length);
    outcrops.forEach(([x,z,scale],i)=>{
      const rockPose=new THREE.Object3D();
      rockPose.position.set(x,height(x,z),z);rockPose.rotation.y=x;
      rockPose.scale.setScalar(scale);rockPose.updateMatrix();mossyRock.setMatrixAt(i,rockPose.matrix);
    });
    mossyRock.name='Obera II Still Wood outcrops';mossyRock.layers.mask=parent.layers.mask;parent.add(mossyRock);
  }).catch(error=>console.warn('Obera II outcrops',error));
  for(const [geometry,materials] of batches)for(const [material,matrices] of materials){
    const batch=new THREE.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
    parent.add(batch);
  }
  for(const [parts,material] of [[giantWood,bark],[giantVines,vine]]){
    parent.add(new THREE.Mesh(mergeGeometries(parts),material));
    parts.forEach(part=>part.dispose());
  }
  const animate=createJungleWildlife(parent,height);
  function collide(body,offset,origin){
    for(const {x,z,r} of roots){
      if((body.x-x)**2+(body.z-z)**2>(r+.22)**2)continue;
      if((origin.x-x)**2+(body.z-z)**2>(r+.22)**2)body.x=origin.x;
      else if((body.x-x)**2+(origin.z-z)**2>(r+.22)**2)body.z=origin.z;
      else{body.x=origin.x;body.z=origin.z}
    }
    const feet=body.y+offset;
    if(platforms.blocks(body.x,origin.z,feet,origin.x,origin.z))body.x=origin.x;
    if(platforms.blocks(body.x,body.z,feet,origin.x,origin.z))body.z=origin.z;
  }
  return {shape(){},height,walkHeight:(x,z,feet)=>platforms.walkHeight(x,z,feet)??height(x,z),collide,fog,
    advance(time){animate(time);flow(time)}};
}
