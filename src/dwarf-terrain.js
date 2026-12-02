import * as THREE from 'three';
import {heightGrid,makeRock,rockPush,rockSurface} from './rock-walking.js';

const {clamp,smoothstep,lerp}=THREE.MathUtils;
function hash(x,y){
  const key=Math.imul(x+119,1597334677)^Math.imul(y+37,3812015801);
  return (Math.imul(key^(key>>>13),1274126177)>>>0)/4294967295;
}
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
function noise(x,y,period=0){
  let ix=Math.floor(x);const iy=Math.floor(y),u=x-ix,v=y-iy;
  let right=ix+1;
  if(period){ix=((ix%period)+period)%period;right=(ix+1)%period}
  const s=u*u*(3-2*u),t=v*v*(3-2*v);
  return lerp(lerp(hash(ix,iy),hash(right,iy),s),lerp(hash(ix,iy+1),hash(right,iy+1),s),t);
}

let surface;
function dwarfSurface(){
  const w=2048,h=1024,res=w/1024,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const context=canvas.getContext('2d'),pixels=context.createImageData(w,h);
  const normals=new Uint8Array(w*h*4);
  const height=new Float32Array(w*h),albedo=new Float32Array(w*h),province=new Float32Array(w*h),random=rng(5291);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=y*w+x;
    const broad=noise(u*8,v*5,8),warp=noise(u*32,v*17,32);
    const ridges=1-Math.abs(2*noise(u*64+warp*1.2,v*35,64)-1);
    const scree=noise(u*256,v*137,256),dust=noise(u*1024,v*553,1024);
    const iceField=noise(u*7+warp*.41,v*6,7)*.64+noise(u*15,v*8,15)*.36;
    const band=Math.sin((u*5-v*3+warp*.12)*Math.PI*2);
    const cold=smoothstep(iceField+.085*band,.51,.74);
    const oxide=smoothstep(noise(u*8,v*5+warp*.39,8),.42,.80)*(1-cold);
    const lane=smoothstep(band,.25,.87)*smoothstep(cold,.22,.68);
    const groove=Math.cos((u*78+v*66+warp*.44)*Math.PI*2);
    const striae=lane*(Math.max(0,groove)**5-.16);
    province[i]=cold-oxide;
    height[i]=1.6*broad+.47*warp+.32*ridges+.15*scree+.075*dust+.24*striae;
    albedo[i]=91+26*broad+12*warp+5*ridges+11*scree+6*(dust-.5)+19*striae;
  }

  // Incised floors, slumped walls and broken ejecta share one height field.
  const craters=Array.from({length:310},()=>{
    const x=random()*w,y=25*res+random()*(h-50*res),radius=(2.6+random()**3.4*29)*res;
    return [x,y,radius,random()*.52,random()*Math.PI*2,random()<.07];
  });
  const basins=[[98,243,68,.4,1.4,false],[946,330,49,.35,4.2,false],
    [44,196,46,.29,2.2,true],[811,190,58,.37,.7,false]];
  craters.unshift(...basins.map(([x,y,r,depth,phase,deposits])=>[x*res,y*res,r*res,depth,phase,deposits]));
  for(let i=0;i<160;i++)craters.push([random()*w,(.06+.88*random())*h,2+random()*6,.42,random()*6.28,random()<.16]);
  for(const [cx,cy,r,depth,phase,deposits] of craters){
    const latitude=(cy/h-.5)*Math.PI,stretch=1/Math.max(.36,Math.cos(latitude));
    const rx=r*stretch,reach=deposits?1.94:1.58;
    for(let y=Math.max(1,Math.floor(cy-r*reach));y<Math.min(h-1,cy+r*reach);y++){
      for(let x=Math.floor(cx-rx*reach);x<cx+rx*reach;x++){
        const dx=(x-cx)/rx,dy=(y-cy)/r;
        const distance=Math.hypot(dx,dy);
        if(distance>=reach)continue;
        const angle=Math.atan2(dy,dx);
        const d=distance/(1+0.09*Math.cos(angle*3+phase)+0.035*Math.sin(angle*8-phase));
        const rim=smoothstep(d,.68,.98)*(1-smoothstep(d,1.01,1.24));
        const bowl=(1-smoothstep(d,.41,.99))*(.46+depth);
        const ejecta=(1-smoothstep(d,1.02,1.54))*smoothstep(d,.86,1.01);
        const broken=.54+.46*noise(x*.19/res+phase,y*.16/res);
        const index=y*w+((x%w)+w)%w;
        height[index]+=r/res*.079*(.28*rim*broken-bowl+.09*ejecta);
        albedo[index]+=7*rim*broken+4*ejecta-4*bowl;
        if(deposits&&d<.57)albedo[index]+=28*(1-smoothstep(d,.06,.57))*broken;
        if(deposits&&d>1.04)albedo[index]+=26*(1-smoothstep(d,1.12,1.94))*
          Math.max(0,Math.cos(angle*11+phase+2*broken))**12;
      }
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,left=y*w+((x+w-1)%w),right=y*w+((x+1)%w);
    const down=Math.min(h-1,y+1)*w+x,up=Math.max(0,y-1)*w+x;
    const slopeX=(height[right]-height[left])*res,slopeY=(height[down]-height[up])*res;
    const relief=clamp(slopeX*.74+slopeY*.49,-.24,.2);
    const value=albedo[i]*(1+relief*.86);
    const frost=Math.max(0,province[i]),oxide=Math.max(0,-province[i]);
    const normalLength=Math.hypot(slopeX*.97,slopeY*.97,1);
    normals[i*4]=128-123*slopeX*.97/normalLength;
    normals[i*4+1]=128+123*slopeY*.97/normalLength;
    normals[i*4+2]=128+123/normalLength;
    normals[i*4+3]=255;
    pixels.data[i*4]=value*1.035+54*frost+20*oxide;
    pixels.data[i*4+1]=value*.97+68*frost-26*oxide;
    pixels.data[i*4+2]=value*.92+80*frost-38*oxide;
    pixels.data[i*4+3]=255;
  }
  context.putImageData(pixels,0,0);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const normalMap=new THREE.DataTexture(normals,w,h);
  normalMap.flipY=true;
  normalMap.wrapS=THREE.RepeatWrapping;
  normalMap.generateMipmaps=true;
  normalMap.magFilter=THREE.LinearFilter;normalMap.minFilter=THREE.LinearMipmapLinearFilter;
  normalMap.needsUpdate=true;
  return {map,normalMap,normalScale:new THREE.Vector2(.79,.79)};
}

export function createDwarfPlanet(radius,segments=144,rings=92){
  surface??=dwarfSurface();
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,segments,rings),
    new THREE.MeshStandardMaterial({...surface,roughness:.98}));
  mesh.rotation.set(.09,.82,-.15);
  return mesh;
}

function terrainHeight(x,z){
  const shelf=1-smoothstep(z,-38,-8),rough=smoothstep(noise(x*.064,z*.067),.2,.88);
  const shoulder=smoothstep(Math.abs(x),13,47),outer=smoothstep(Math.abs(x),11,23);
  const ridge=shoulder*(8.7+9.3*rough)*shelf;
  const rubble=noise(x*.19,z*.18)*1.6+noise(x*.57,z*.55)*.53;
  const face=-19+7*noise(x*.073,1.2)+3.6*noise(x*.21,6.8)-5*shoulder;
  const escarpment=(24+12*noise(x*.028,9.4)+4.8*noise(x*.17,z*.13))*
    (1-smoothstep(z,face-12,face+5))*smoothstep(z,-135,-43)*
    (1-smoothstep(Math.abs(x),37,92));
  return -6.8+ridge+rubble+escarpment+outer*1.5*noise(x*.08,z*.08);
}

function screeTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const g=canvas.getContext('2d'),pixels=g.createImageData(256,256),data=pixels.data;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=(y*256+x)*4;
    const grain=noise(x/8,y/8,32),fleck=hash(x,y),seam=1-Math.abs(2*noise(x/32,y/32,8)-1);
    const v=255-58*grain-32*fleck-18*seam;
    data[i]=v;data[i+1]=v;data[i+2]=v;data[i+3]=255;
  }
  g.putImageData(pixels,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(31,45);texture.anisotropy=4;
  return texture;
}

export function hangarTerrain(radius){
  const base=new THREE.Color(0x88796e),dark=new THREE.Color(0x4b413c),color=new THREE.Color();
  const random=rng(702),rockGeo=new THREE.IcosahedronGeometry(1,1),shape=rockGeo.attributes.position;
  for(let i=0;i<shape.count;i++){
    const x=shape.getX(i),y=shape.getY(i),z=shape.getZ(i);
    const relief=.84+.29*noise(x*4+z*1.7,y*6-z*2);
    shape.setXYZ(i,x*relief,y*relief,z*relief);
  }
  rockGeo.computeVertexNormals();
  const rubble=new THREE.InstancedMesh(rockGeo,new THREE.MeshStandardMaterial({color:0xffffff,flatShading:true,roughness:1}),180);
  const pose=new THREE.Object3D();
  for(let i=0;i<rubble.count;i++){
    const side=i%2?-1:1,x=side*(9.2+random()**1.5*61),z=-7+random()*78;
    const size=.19+random()**2.4*2.08;
    pose.position.set(x,approachHeight(x,z,radius)-size*.12,z);
    pose.rotation.set(random()*.42,random()*Math.PI*2,random()*.66);
    pose.scale.set(size*(1+random()*.39),size*.63,size*.88);
    pose.updateMatrix();rubble.setMatrixAt(i,pose.matrix);
    rubble.setColorAt(i,color.copy(dark).lerp(base,random()*.88));
  }
  return rubble;
}

// Relief at local, regional, and basin scales is sampled on the same ground.
// The flat approach apron is cut into the terrain, leaving the highlands around it.
const approachCraters=[
  [-1820,5830,2450,380],[3200,2680,1380,172],[-530,-1890,545,82],
  [395,-142,158,25],[-187,420,106,14],[229,735,211,31],
  [13800,30600,11800,1380],[-41200,49100,23800,2320],[-44800,-25900,24700,2250],
  [48400,-32400,14800,1800],[-5720,-10300,6900,744],
];
export function approachHeight(x,z,radius){
  const distance=Math.hypot(x*1.75,z*1.15);
  const curvature=(Math.sqrt(Math.max(0,radius*radius-distance*distance))-radius)/1.2;
  const local=terrainHeight(x,z);
  const gully=1-Math.abs(2*noise(x*.0019,z*.00125)-1);
  const highlands=(noise(x*.00048-14,z*.00062)**2)*1230*gully**2;
  const foothills=noise(x*.007-1,z*.005+17)**2*103;
  const shelf=noise(x*.025,z*.022)**2*14;
  let relief=highlands*smoothstep(distance,220,4300)+foothills*smoothstep(distance,115,630)+shelf;
  for(const [cx,cz,width,depth] of approachCraters){
    if(Math.abs(x-cx)>width*1.42||Math.abs(z-cz)>width*1.42)continue;
    const d=Math.hypot(x-cx,z-cz)/width*(.94+.12*noise(x/width*6,z/width*6));
    relief+=depth*(.51*smoothstep(d,.72,.98)*(1-smoothstep(d,1.02,1.36))-
      (1-smoothstep(d,.46,.94)));
  }
  const settled=1-smoothstep(distance,63000,223000);
  return -6.8+curvature+lerp(local+6.8,relief+10,smoothstep(distance,70,255))*settled;
}

export function approachTerrain(radius){
  const half=110,stride=2*half+1;
  const axis=Float32Array.from({length:stride},(_,i)=>{
    const distance=Math.abs(i-half);
    const coordinate=distance<=24?distance*1.5:36+9.8*(Math.exp((distance-24)*.118)-1);
    return Math.sign(i-half)*coordinate;
  });
  const geometry=new THREE.PlaneGeometry(2,2,stride-1,stride-1);
  const {position,uv}=geometry.attributes,colors=[];
  const silt=new THREE.Color(0x857267),basalt=new THREE.Color(0x474859);
  const oxide=new THREE.Color(0xa06449),frost=new THREE.Color(0xb6bec0),color=new THREE.Color();
  for(let row=0;row<stride;row++)for(let col=0;col<stride;col++){
    const i=row*stride+col,x=axis[col],z=axis[row],distance=Math.hypot(x,z);
    const height=approachHeight(x,z,radius);
    position.setXYZ(i,x,height,z);
    uv.setXY(i,x/7.8,z/7.8);
    const field=noise(x*.002+45,z*.0015+9),strata=noise(x*.023+6,z*.032);
    const frostRidge=1-Math.abs(2*noise(x*.00035-8,z*.00028+12)-1);
    color.copy(silt).lerp(basalt,smoothstep(field,.38,.83)*.77)
      .lerp(oxide,smoothstep(noise(x*.0005,z*.00062),.48,.78)*.65)
      .lerp(frost,smoothstep(frostRidge,.71,.96)*smoothstep(distance,350,3600)*.85)
      .multiplyScalar(.74+.28*strata+.18*noise(x*.13,z*.12)+.09*Math.sin(height*.063+field*4));
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const texture=screeTexture();texture.repeat.set(1,1);
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true,map:texture,bumpMap:texture,bumpScale:.36,roughness:1,
  });
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float deposits = texture2D(map, vMapUv * 0.026).r;
      float weathering = texture2D(map, vMapUv * 0.19).r;
      diffuseColor.rgb *= mix(0.57, 1.32, deposits) * mix(0.76, 1.19, weathering);
    `);
  };
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Emberdeep approach highlands';
  return mesh;
}

export function createSurfacePlume(radius){
  const size=96,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const context=canvas.getContext('2d'),pixels=context.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size-.5,v=y/size-.5,i=(y*size+x)*4;
    const grain=.65*noise(x*.077,y*.077)+.25*noise(x*.19,y*.19)+.1*noise(x*.41,y*.41);
    const weight=1-smoothstep(Math.hypot(u,v)*(1.2-.38*grain),.07,.48);
    const shade=75+153*grain-44*v;
    pixels.data[i]=shade;
    pixels.data[i+1]=shade*.97;
    pixels.data[i+2]=shade*.93;
    pixels.data[i+3]=255*weight*smoothstep(grain,.24,.76);
  }
  context.putImageData(pixels,0,0);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const group=new THREE.Group(),random=rng(321);
  group.name='Distant surface plume';
  const puffs=Array.from({length:18},(_,i)=>{
    const material=new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
    const tuft=new THREE.Sprite(material);
    const offset=random()*Math.PI*2;
    group.add(tuft);return {tuft,phase:(i+random()*.36)/18,offset};
  });
  const x=-115,z=-310,base=approachHeight(x,z,radius)-2;
  function update(time){
    for(const {tuft,phase,offset} of puffs){
      const age=(phase+time*.104)%1;
      const spread=10+age*30,drift=age**1.45;
      tuft.position.set(x+78*drift+Math.sin(age*8+offset)*spread*.24,
        base+169*age,z-48*drift+Math.cos(offset)*spread*.18);
      tuft.scale.set(spread,spread*.87,1);
      tuft.material.rotation=offset+age*.45;
      tuft.material.opacity=.79*smoothstep(age,0,.13)*(1-smoothstep(age,.55,1));
    }
  }
  return {group,update};
}

export function createLandingTerrain(parent,theme){
  const size=2900,steps=208,stride=steps+1,closeSpacing=2.8,closeHalf=78;
  const axis=Float32Array.from({length:stride},(_,i)=>{
    const cell=i-steps/2,d=Math.abs(cell);
    return Math.sign(cell)*(d<=closeHalf?d*closeSpacing:
      closeHalf*closeSpacing+(size-closeHalf*closeSpacing)*((d-closeHalf)/(steps/2-closeHalf))**2);
  });
  const scree=screeTexture();scree.repeat.set(1,1);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2,steps,steps),new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:1,map:scree,bumpMap:scree,bumpScale:.22
  }));
  mesh.name='Asteroid landing terrain';
  mesh.geometry.rotateX(-Math.PI/2);parent.add(mesh);
  const {position:points,uv}=mesh.geometry.attributes;
  const colors=new THREE.Float32BufferAttribute(new Float32Array(points.count*3),3);
  mesh.geometry.setAttribute('color',colors);
  const rockMaterial=new THREE.MeshStandardMaterial({roughness:1,flatShading:true,bumpMap:scree,bumpScale:.13});
  const rocks=Array.from({length:3},(_,variant)=>{
    const geometry=new THREE.IcosahedronGeometry(1,1);
    const points=geometry.attributes.position;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
      const scale=.83+.33*noise(x*3.8+z*2.3+variant*9,y*4.3-z*2);
      points.setXYZ(i,scale*x*(1+variant*.14)+.17*y*variant,scale*y,scale*z);
    }
    geometry.computeVertexNormals();
    const instances=new THREE.InstancedMesh(geometry,rockMaterial,112);parent.add(instances);
    instances.name='Asteroid boulder field';
    return {instances,grid:heightGrid(points.array,null)};
  });
  const pose=new THREE.Object3D(),color=new THREE.Color(),dust=new THREE.Color(),bedrock=new THREE.Color();
  const north=new THREE.Vector3(),nearRocks=[];
  const rampRocks=[[-17,29],[7,35],[17,41]];
  const pal=theme?.dust??[0x9a8978,0x93857e,0xa08b72];
  const rock=theme?.rock??[0x645e60,0x78685e],reliefScale=theme?.relief??1;
  let seedX=0,seedZ=0;

  function cell(value){
    let lo=0,hi=steps;
    while(hi-lo>1){
      const middle=(lo+hi)>>1;
      if(axis[middle]<=value)lo=middle;
      else hi=middle;
    }
    return lo;
  }
  function height(x,z){
    const i=cell(x),j=cell(z),a=j*stride+i;
    const u=clamp((x-axis[i])/(axis[i+1]-axis[i]),0,1);
    const v=clamp((z-axis[j])/(axis[j+1]-axis[j]),0,1);
    const y10=points.getY(a+1),y01=points.getY(a+stride);
    // Use the same diagonal as the rendered grid so boots and rock bases stay on the surface.
    if(u+v<=1)return points.getY(a)*(1-u-v)+y10*u+y01*v;
    return points.getY(a+stride+1)*(u+v-1)+y01*(1-u)+y10*(1-v);
  }

  function shape(normal,right,back){
    seedX=normal.x*840+normal.y*415;seedZ=normal.z*736+normal.y*920;
    const random=rng(Math.round(seedX*8192+seedZ*2048));
    north.set(0,1,0).projectOnPlane(normal);
    if(north.lengthSq()<.001)north.set(0,0,-1).projectOnPlane(normal);
    const turn=Math.atan2(north.dot(back),north.dot(right));
    const cos=Math.cos(turn),sin=Math.sin(turn);
    const cliffAngle=turn+random()*Math.PI*2,xc=Math.cos(cliffAngle),zc=Math.sin(cliffAngle);
    const lip=69+random()*31,relief=18+random()*18,span=122+random()*94,fold=random()*16;
    const craters=Array.from({length:15},(_,i)=>{
      const angle=i===0?cliffAngle+2.15+random()*.81:turn+random()*Math.PI*2;
      const radius=i===0?41+random()*22:12+random()**1.6*(i<7?38:82);
      const range=i===0?108+random()*35:i<7?radius+67+random()*175:270+random()*680;
      return {x:Math.cos(angle)*range,z:Math.sin(angle)*range,radius,
        aspect:.78+random()*.36,depth:radius*(.18+random()*.19),rim:radius*(.065+random()*.085),phase:random()*Math.PI*2};
    });
    dust.setHex(pal[Math.floor(random()*pal.length)]);
    bedrock.setHex(random()<.5?rock[0]:rock[1]);

    function sample(x,z){
      const distance=Math.hypot(x,z),unpadded=smoothstep(distance,24,53);
      if(!unpadded)return 0;
      const east=x*cos+z*sin,north=-x*sin+z*cos;
      const ground=noise(east*.007+seedX,north*.008+seedZ)*11+
        noise(east*.045+seedZ,north*.046+seedX)*2.1-4;
      const hills=smoothstep(distance,104,270)*smoothstep(noise(east*.0039+seedZ,north*.0041-seedX),.35,.8)*36;
      const along=z*xc-x*zc;
      const scarp=x*xc+z*zc-lip-Math.sin(along*.023+fold)*12-6*(noise(along*.14+seedX,fold)-.5);
      const profile=(1-smoothstep(Math.abs(along),span*.52,span))*(1-smoothstep(scarp,59,195));
      const cliff=profile*relief*(.74*smoothstep(scarp,-3,6)+.20*smoothstep(scarp,15,26)+.06*smoothstep(scarp,42,49));
      let impacts=0;
      for(const crater of craters){
        const dx=(x-crater.x)/crater.radius,dz=(z-crater.z)/(crater.radius*crater.aspect);
        if(Math.abs(dx)>1.48||Math.abs(dz)>1.48)continue;
        const angle=Math.atan2(dz,dx);
        const d=Math.hypot(dx,dz)/(1+.075*Math.cos(angle*3+crater.phase)+.037*Math.sin(angle*7));
        const bowl=1-smoothstep(d,.3,1.01);
        const rim=smoothstep(d,.71,.95)*(1-smoothstep(d,.98,1.19));
        const debris=smoothstep(d,1,1.14)*(1-smoothstep(d,1.17,1.42));
        const eroded=.63+.37*noise(east*.095+crater.phase,north*.09);
        impacts+=crater.rim*(rim*eroded+debris*.16)-crater.depth*bowl;
      }
      return unpadded*((ground+hills+cliff+impacts)*reliefScale-distance*distance/940000);
    }
    for(let i=0;i<points.count;i++){
      const x=axis[i%stride],z=axis[Math.floor(i/stride)];
      points.setXYZ(i,x,sample(x,z),z);
      uv.setXY(i,x/13,z/13);
    }
    mesh.geometry.computeVertexNormals();
    const normals=mesh.geometry.attributes.normal;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
      const steep=smoothstep(1-normals.getY(i),.13,.68);
      const layer=.5+.5*Math.sin(y*1.7+x*.043+z*.021+1.6*noise(x*.052+seedX,z*.055+seedZ));
      const mottling=noise(x*.065+seedX,z*.078+seedZ);
      color.copy(dust).lerp(bedrock,.14+mottling*.16+steep*.51).multiplyScalar(.82+mottling*.29+steep*(layer-.62)*.28);
      colors.setXYZ(i,color.r,color.g,color.b);
    }
    points.needsUpdate=colors.needsUpdate=uv.needsUpdate=true;
    mesh.geometry.computeBoundingSphere();

    nearRocks.length=0;
    const clusters=Array.from({length:6},(_,i)=>{
      const angle=cliffAngle+(i+.32)*Math.PI/3;
      const distance=i<3?40+random()*20:101+random()*99;
      return {x:Math.cos(angle)*distance,z:Math.sin(angle)*distance};
    });
    for(const [variant,{instances:rubble,grid}] of rocks.entries()){
      let count=0;
      for(let i=0;i<112;i++){
        const angle=turn+random()*Math.PI*2;
        const spread=random();
        const cluster=clusters[(i+variant*2)%clusters.length];
        const distance=i<60?spread**.8*36:42+spread**1.8*1200;
        const [x,z]=i===0?rampRocks[variant]:[
          Math.cos(angle)*distance+(i<60?cluster.x:0),Math.sin(angle)*distance+(i<60?cluster.z:0)];
        const scale=i===0?1.13:i<8?2.6+random()*4.7:.21+random()**2.5*(i<60?2.9:6.5);
        if(Math.hypot(x,z)<25+scale)continue;
        if(i>0&&rampRocks.some(([rx,rz])=>Math.hypot(x-rx,z-rz)<1.5+scale))continue;
        const ground=height(x,z);
        if(Math.abs(height(x+scale,z)-ground)>scale*1.05||Math.abs(height(x,z+scale)-ground)>scale*1.05)continue;
        pose.position.set(x,ground-scale*.18,z);
        const heightScale=scale*((i===0?.42:.62)+variant*.14);
        pose.scale.set(scale,heightScale,scale);
        pose.rotation.set(0,angle,0);
        pose.updateMatrix();rubble.setMatrixAt(count,pose.matrix);
        rubble.setColorAt(count++,color.copy(dust).lerp(bedrock,.36+random()*.46).multiplyScalar(.7+random()*.42));
        if(Math.hypot(x,z)<390&&scale>.29)nearRocks.push(makeRock(grid,{
          x,z,rot:angle,sxz:scale,sy:heightScale,y0:ground,yo:-scale*.18
        }));
      }
      rubble.count=count;rubble.instanceMatrix.needsUpdate=rubble.instanceColor.needsUpdate=true;
      rubble.computeBoundingSphere();
    }
  }
  function walkHeight(x,z){
    let floor=height(x,z);
    for(const rock of nearRocks){
      if((x-rock.cx)**2+(z-rock.cz)**2>rock.rb**2)continue;
      floor=Math.max(floor,rockSurface(rock,x,z));
    }
    return floor;
  }
  function collide(body,offset){
    for(let pass=0;pass<3;pass++){
      let pushed=false;
      for(const rock of nearRocks){
        const point=rockPush(rock,body.x,body.z,body.y+offset);
        if(point){[body.x,body.z]=point;pushed=true}
      }
      if(!pushed)break;
    }
  }
  return {shape,height,walkHeight,collide};
}
