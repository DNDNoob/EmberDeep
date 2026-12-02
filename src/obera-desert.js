import * as THREE from 'three';
import {sweptWood as sweep} from './obera-tree-art.js';
import {caveStart,caveEnd,caveSection,tintCave,createOberaCaves} from './obera-caves.js';

export function createOberaDesert(parent){
  const {lerp,smoothstep}=THREE.MathUtils;
  let seed=39623;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const mesas=[
    [-172,109,78,82,112],[127,149,96,68,96],[-93,222,83,65,69],
    [87,262,114,66,92],[-221,-86,126,95,83],[179,-146,89,103,94]
  ];
  const canyonCenter=z=>Math.sin(z*.022)*4.8;
  const canyonWidth=z=>37-13*smoothstep(z,19,79)+3*Math.sin(z*.07);
  function height(x,z){
    if(z>=caveStart&&z<=caveEnd){
      const s=caveSection(z);
      if(Math.abs(x-s.center)<=s.width+1.2)return s.floor;
    }
    const clear=smoothstep(Math.hypot(x,z),24,42);
    const floor=(.76*Math.sin(x*.093+z*.051)+.42*Math.cos(z*.096-x*.087))*clear;
    const bend=Math.abs(x-canyonCenter(z))-canyonWidth(z);
    const mesaWall=(1-smoothstep(Math.abs(z-100),168,330))*(
      9*smoothstep(bend,-1,4.5)+14*smoothstep(bend,6,12)+20*smoothstep(bend,15,22.5)
      +24*smoothstep(bend,26,45));
    let table=0;
    for(const [mx,mz,h,rx,rz] of mesas){
      const r=Math.hypot((x-mx)/rx,(z-mz)/rz)+.045*Math.sin(x*.17+z*.06);
      table=Math.max(table,h*(1-smoothstep(r,.42,.99)));
    }
    const strata=mesaWall*.041*(Math.sin(x*.24+z*.15)+Math.sin(x*.57-z*.28)*.28);
    const entrance=1-smoothstep(Math.abs(x),9,15);
    return lerp(floor+mesaWall+strata+table,.15,entrance*smoothstep(z,79,caveStart)*(1-smoothstep(z,caveStart,caveStart+9)));
  }
  const terracotta=new THREE.Color(0xbe6e48),stone=new THREE.Color(0x873b2d),sand=new THREE.Color(0xc89364);
  const sandstone=new THREE.Color(0xf1b97b),tint=new THREE.Color();
  function sandstoneTint(out,x,y,z){
    const shelves=.51+.25*Math.sin(y*.69+Math.sin(x*.058+z*.079)*1.4)+.127*Math.sin(y*1.65+x*.082);
    const crust=.56+.15*Math.sin(y*5.2+z*.54)+.1*Math.sin(x*.26+z*.37);
    return out.copy(terracotta).lerp(stone,shelves*.81).lerp(sandstone,Math.max(0,crust-.61)*1.8)
      .multiplyScalar(.84+.22*Math.sin(z*.17+x*.25)**2);
  }
  const grain=document.createElement('canvas');grain.width=grain.height=128;
  const ctx=grain.getContext('2d'),pixels=ctx.createImageData(128,128);
  for(let y=0,i=0;y<128;y++)for(let x=0;x<128;x++,i+=4){
    const gray=177+random()*50+21*Math.sin(x*.14)*Math.sin(y*.39)+9*Math.sin(x*.66+y*.35);
    pixels.data[i]=gray;pixels.data[i+1]=gray*.958;pixels.data[i+2]=gray*.907;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new THREE.CanvasTexture(grain);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=8;
  const material=new THREE.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.24,vertexColors:true,roughness:1,side:THREE.DoubleSide});
  const caveFloor=new THREE.MeshBasicMaterial({map:texture,vertexColors:true});
  const mesh=new THREE.PlaneGeometry(1000,1000,330,330);mesh.rotateX(-Math.PI/2);
  const points=mesh.attributes.position,uvs=mesh.attributes.uv,colors=[];
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i),y=height(x,z);
    points.setY(i,y);uvs.setXY(i,x*.31,z*.31);
    sandstoneTint(tint,x,y,z);
    const slope=Math.hypot(height(x+.6,z)-y,height(x,z+.6)-y);
    tint.lerp(sand,.72*(1-smoothstep(slope,.31,1.2))*(1-smoothstep(y,2,17)));
    colors.push(tint.r,tint.g,tint.b);
  }
  // The cavern owns the ground below its roof so the exterior never covers a walkable passage.
  const index=mesh.index.array,indices=[];
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const z=(points.getZ(a)+points.getZ(b)+points.getZ(c))/3;
    if(z>caveStart+2&&z<caveEnd){
      const s=caveSection(z),x=(points.getX(a)+points.getX(b)+points.getX(c))/3;
      if(Math.abs(x-s.center)<s.width+2.8)continue;
    }
    indices.push(a,b,c);
  }
  mesh.setIndex(indices);
  mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));mesh.computeVertexNormals();
  const terrain=new THREE.Mesh(mesh,material);terrain.name='Obera III stratified canyon';parent.add(terrain);

  const floorGeo=new THREE.PlaneGeometry(2,2,26,96),floorPosition=floorGeo.attributes.position,floorUv=floorGeo.attributes.uv,col=[];
  floorGeo.rotateX(-Math.PI/2);
  for(let i=0;i<floorPosition.count;i++){
    const z=lerp(caveStart,caveEnd,(floorPosition.getZ(i)+1)*.5),s=caveSection(z);
    const x=s.center+floorPosition.getX(i)*(s.width+2.85);
    const y=s.floor+.033+.026*Math.sin(x*2+z*.89);
    floorPosition.setXYZ(i,x,y,z);floorUv.setXY(i,x*.46,z*.39);
    tintCave(tint,x,y,z);tint.multiplyScalar(.78+.19*Math.cos(x*.66+z*.38)**2);
    col.push(tint.r,tint.g,tint.b);
  }
  floorGeo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));floorGeo.computeVertexNormals();
  parent.add(new THREE.Mesh(floorGeo,caveFloor));

  const sky=new THREE.Mesh(new THREE.SphereGeometry(2850,28,16),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction),s=normalize(vec3(-.59,.28,.76));
        float a=max(dot(d,s),0.);
        float altitude=smoothstep(-.075,.83,d.y);
        vec3 color=mix(vec3(.66,.31,.19),vec3(.083,.159,.258),pow(altitude,.55));
        color+=vec3(.52,.28,.13)*pow(a,17.)+smoothstep(.9996,.9998,a)*vec3(1.3,.98,.56);
        float cloud=sin(d.y*93.+sin(d.x*19.+d.z*6.)*1.95+d.z*4.)*.5+.5;
        color+=vec3(.23,.119,.093)*pow(cloud,6.)*exp(-abs(d.y-.20)*11.)*.48;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-10;parent.add(sky);
  const sun=new THREE.DirectionalLight(0xffd6a1,2.04);
  sun.position.set(-70,50,42);parent.add(sun);
  parent.add(new THREE.HemisphereLight(0xffd8b5,0x6b3c38,.93));

  const barriers=[];
  function arch(name,footA,footB,rise,radii){
    const [ax,az]=footA,[bx,bz]=footB;
    const ya=height(ax,az),yb=height(bx,bz),top=Math.max(ya,yb)+rise;
    const geometry=sweep([
      [ax,ya-2,az],[lerp(ax,bx,.12),ya+rise*.54,lerp(az,bz,.13)-1.8],
      [lerp(ax,bx,.47),top,lerp(az,bz,.46)-2.1],
      [lerp(ax,bx,.77),top-rise*.19,lerp(az,bz,.75)+.78],[bx,yb-2,bz]
    ],radii,{rings:40,sides:22,phase:.94,flatten:.83});
    const points=geometry.attributes.position,uv=geometry.attributes.uv,colors=[];
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
      sandstoneTint(tint,x,y,z);
      tint.multiplyScalar(.87+.12*Math.cos(z*.31+y*.42));
      colors.push(tint.r,tint.g,tint.b);
      uv.setXY(i,(x*.1+z*.18),y*.26);
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const bridge=new THREE.Mesh(geometry,material);bridge.name=name;parent.add(bridge);
    for(const [i,[x,z]] of [footA,footB].entries())barriers.push({x,z,r:radii[i===0?0:radii.length-1]*.72});
  }
  arch('Obera III great sandstone arch',[-16,53],[15,55],23,[4.3,3.8,2.34,2.71,3.9]);
  arch('Obera III split-ridge arch',[-49,101],[-29,81],15,[3.1,2.2,1.78,1.85,2.8]);

  const stoneGeo=new THREE.DodecahedronGeometry(1,1),stonePos=stoneGeo.attributes.position,stoneUV=stoneGeo.attributes.uv,stoneColors=[];
  for(let i=0;i<stonePos.count;i++){
    const x=stonePos.getX(i),y=stonePos.getY(i),z=stonePos.getZ(i);
    const r=.91+.16*Math.sin(x*7+z*5)*Math.cos(z*8+y*3.6);
    stonePos.setXYZ(i,x*r,y*r,z*r);stoneUV.setXY(i,(x+z)*1.62,y*2.1);
    sandstoneTint(tint,x,y*4,z);stoneColors.push(tint.r,tint.g,tint.b);
  }
  stoneGeo.setAttribute('color',new THREE.Float32BufferAttribute(stoneColors,3));stoneGeo.computeVertexNormals();
  const rocks=new THREE.InstancedMesh(stoneGeo,material,360),pose=new THREE.Object3D();
  let count=0;
  function boulder(x,z,r,block){
    pose.position.set(x,height(x,z)+r*.19,z);
    pose.scale.set(r,r*(.58+random()*.35),r*(.66+random()*.26));pose.rotation.set(.16,random()*6.28,.1);pose.updateMatrix();
    rocks.setMatrixAt(count++,pose.matrix);
    if(block)barriers.push({x,z,r:r*.74});
  }
  for(const [x,z,r] of [[-11,32,2.7],[14,36,3.55],[-15,73,4.1],[12,77,5.4],[-13,90,3.48],[13,101,3.4],[-22,100,4.6]])boulder(x,z,r,true);
  for(let i=0;i<345;i++){
    const x=(random()-.5)*274,z=(random()-.29)*240;
    if(Math.hypot(x,z)<26||Math.abs(x-canyonCenter(z))<6||z>=caveStart&&Math.abs(x)<33)continue;
    boulder(x,z,.14+random()**2*2.8,false);
  }
  rocks.count=count;parent.add(rocks);

  const advance=createOberaCaves(parent,material);
  const fog=new THREE.FogExp2(0xc48971,.0028);
  const inside=(x,z,margin=0)=>{
    if(z<caveStart)return true;
    if(z>=caveEnd-.25)return false;
    const s=caveSection(z);
    return Math.abs(x-s.center)<=s.width-margin;
  };
  function collide(body,offset,origin){
    function blocked(x,z){
      if(!inside(x,z,.48))return true;
      return barriers.some(boulder=>Math.hypot(x-boulder.x,z-boulder.z)<boulder.r+.23);
    }
    if(blocked(body.x,origin.z))body.x=origin.x;
    if(blocked(body.x,body.z))body.z=origin.z;
  }
  function ceilingAt(x,z){
    if(z<caveStart||!inside(x,z))return Infinity;
    const s=caveSection(z),side=Math.min(1,Math.abs(x-s.center)/s.width);
    return s.floor+(Math.sqrt(1-side*side)**.66)*s.height*.94;
  }
  return {shape(){},height,walkHeight:height,collide,ceilingAt,fog,advance,
    cameraBlocked(x,y,z){return z>=caveStart&&(!inside(x,z,.065)||y>ceilingAt(x,z)-.13)}};
}
