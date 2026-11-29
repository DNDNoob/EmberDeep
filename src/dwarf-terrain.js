import * as THREE from 'three';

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
  const w=1024,h=512,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const context=canvas.getContext('2d'),pixels=context.createImageData(w,h);
  const normals=new Uint8Array(w*h*4);
  const height=new Float32Array(w*h),albedo=new Float32Array(w*h),random=rng(5291);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=y*w+x;
    const broad=noise(u*8,v*5,8),warp=noise(u*32,v*17,32);
    const ridges=1-Math.abs(2*noise(u*64+warp*1.2,v*35,64)-1);
    const scree=noise(u*256,v*137,256),dust=noise(u*512,v*303,512);
    height[i]=1.6*broad+0.47*warp+0.32*ridges+0.15*scree+0.075*dust;
    albedo[i]=93+25*broad+12*warp+5*ridges+11*scree+5*(dust-.5);
  }

  // Incised floors, slumped walls and broken ejecta share one height field.
  const craters=Array.from({length:310},()=>{
    const x=random()*w,y=25+random()*(h-50),radius=2.6+random()**3.4*29;
    return [x,y,radius,random()*.52,random()*Math.PI*2,random()<.07];
  });
  craters.unshift([98,243,68,.4,1.4,false],[946,330,49,.35,4.2,false],[44,196,46,.29,2.2,true],[811,190,58,.37,0.7,false]);
  for(const [cx,cy,r,depth,phase,deposits] of craters){
    const latitude=(cy/h-.5)*Math.PI,stretch=1/Math.max(.36,Math.cos(latitude));
    const rx=r*stretch,reach=1.58;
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
        const broken=.54+.46*noise(x*.19+phase,y*.16);
        const index=y*w+((x%w)+w)%w;
        height[index]+=r*.079*(.28*rim*broken-bowl+.09*ejecta);
        albedo[index]+=7*rim*broken+4*ejecta-4*bowl;
        if(deposits&&d<.57)albedo[index]+=28*(1-smoothstep(d,.06,.57))*broken;
      }
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,left=y*w+((x+w-1)%w),right=y*w+((x+1)%w);
    const down=Math.min(h-1,y+1)*w+x,up=Math.max(0,y-1)*w+x;
    const slopeX=height[right]-height[left],slopeY=height[down]-height[up];
    const relief=clamp(slopeX*.74+slopeY*.49,-.24,.2);
    const value=albedo[i]*(1+relief*.86);
    const normalLength=Math.hypot(slopeX*.97,slopeY*.97,1);
    normals[i*4]=128-123*slopeX*.97/normalLength;
    normals[i*4+1]=128+123*slopeY*.97/normalLength;
    normals[i*4+2]=128+123/normalLength;
    normals[i*4+3]=255;
    pixels.data[i*4]=value*1.05;
    pixels.data[i*4+1]=value*.99;
    pixels.data[i*4+2]=value*.94;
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
  return -6.8+ridge+rubble+outer*1.5*noise(x*.08,z*.08);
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

export function hangarTerrain(){
  const geometry=new THREE.PlaneGeometry(195,286,105,142);
  geometry.rotateX(-Math.PI/2);geometry.translate(0,0,32);
  const points=geometry.attributes.position,colors=[];
  const base=new THREE.Color(0x70665d),dark=new THREE.Color(0x493f39),color=new THREE.Color();
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    points.setY(i,terrainHeight(x,z));
    color.copy(base).lerp(dark,noise(x*.13+41,z*.13)*.64).multiplyScalar(.76+.35*noise(x*.43,z*.46));
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const terrain=new THREE.Group(),grain=screeTexture();
  terrain.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,map:grain,bumpMap:grain,bumpScale:.16,roughness:1})));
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
    const side=i%2?-1:1,x=side*(9.2+random()**1.5*61),z=-73+random()*130;
    const size=.19+random()**2.4*2.08;
    pose.position.set(x,terrainHeight(x,z)+size*.17,z);
    pose.rotation.set(random()*.42,random()*Math.PI*2,random()*.66);
    pose.scale.set(size*(1+random()*.39),size*.63,size*.88);
    pose.updateMatrix();rubble.setMatrixAt(i,pose.matrix);
    rubble.setColorAt(i,color.copy(dark).lerp(base,random()*.88));
  }
  terrain.add(rubble);return terrain;
}
