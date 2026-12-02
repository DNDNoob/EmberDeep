import * as THREE from 'three';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
const turn=Math.PI*2;

function lattice(x,y){
  let n=Math.imul(x+31,1597334677)^Math.imul(y+89,3812015801);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function grain(u,v,cols,rows){
  const x=u*cols,y=v*rows,i=Math.floor(x),j=Math.floor(y);
  const fx=smoothstep(x-i,0,1),fy=smoothstep(y-j,0,1);
  const a=i&(cols-1),b=(i+1)&(cols-1),c=j&(rows-1),d=(j+1)&(rows-1);
  return lerp(lerp(lattice(a,c),lattice(b,c),fx),lerp(lattice(a,d),lattice(b,d),fx),fy);
}
function textureCanvas(width,height){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  return {canvas,ctx:canvas.getContext('2d')};
}
function texture(canvas,srgb=false){
  const map=new THREE.CanvasTexture(canvas);
  if(srgb)map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;
  return map;
}

export function createJungleTreeArt(){
  const width=512,height=1024;
  const albedo=textureCanvas(width,height),relief=textureCanvas(width,height);
  const paint=albedo.ctx.createImageData(width,height),depth=relief.ctx.createImageData(width,height);
  const knots=[[.21,.26,.048,.082],[.73,.76,.065,.085],[.49,.53,.029,.061]];
  for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i+=4){
    const u=x/width,v=y/height;
    const broad=grain(u,v,8,4);
    const warp=(grain(u,v,16,8)-.5)*.051+(broad-.5)*.105;
    const strand=Math.abs(Math.sin((u+warp)*turn*16+.27*Math.sin(v*turn*5)));
    const cleft=1-smoothstep(strand,.045,.22);
    const fibers=Math.abs(Math.sin((u+warp)*turn*51+grain(u,v,128,8)*.85));
    const flakes=grain(u+warp,v,128,64),chips=grain(u,v,256,256);
    let knotRing=0;
    for(const [cx,cy,rx,ry] of knots){
      const dx=(u-cx)/rx,dy=(v-cy)/ry,range=dx*dx+dy*dy;
      if(range<1)knotRing=Math.max(knotRing,(1-range)*(.43+.57*Math.cos(range*29+dx*.6)));
    }
    const fissure=Math.max(cleft*.84,knotRing*.79)+(1-fibers)*.14;
    const lichen=smoothstep(grain(u,v,32,16)*.56+grain(u,v,64,32)*.32+flakes*.12,.58,.76);
    const detail=(flakes-.5)*25+(chips-.5)*13;
    const plate=grain(u+warp,v,64,16);
    const light=19+(1-fissure)*63+plate*24+detail;
    paint.data[i]=lerp(light*1.31+17,92+detail,lichen*.77);
    paint.data[i+1]=lerp(light*.93+10,105+detail,lichen*.77);
    paint.data[i+2]=lerp(light*.68+8,65+detail,lichen*.77);
    paint.data[i+3]=255;
    const displacement=clamp(205-fissure*142+detail*.61+lichen*19,0,255);
    depth.data[i]=depth.data[i+1]=depth.data[i+2]=displacement;
    depth.data[i+3]=255;
  }
  albedo.ctx.putImageData(paint,0,0);relief.ctx.putImageData(depth,0,0);
  const bark=new THREE.MeshStandardMaterial({map:texture(albedo.canvas,true),bumpMap:texture(relief.canvas),
    bumpScale:.19,roughness:.94});
  bark.onBeforeCompile=shader=>{
    // Keep the grain close to a constant world scale on both giants and small branches.
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      #ifdef USE_INSTANCING
        float girth=length(instanceMatrix[0].xyz);
        float meters=length(instanceMatrix[1].xyz);
        vec2 tile=vec2(max(1.,floor(girth*1.35+.5)),max(.33,meters*.42));
        vec2 shift=fract(instanceMatrix[3].xz*vec2(.083,.117));
        vMapUv=vMapUv*tile+shift;
        vBumpMapUv=vBumpMapUv*tile+shift;
      #endif
    `);
  };

  const fern=textureCanvas(384,512),c=fern.ctx;
  c.lineCap='round';c.lineWidth=3;c.strokeStyle='#738249';
  c.beginPath();c.moveTo(188,510);c.quadraticCurveTo(162,274,215,37);c.stroke();
  for(let i=0;i<17;i++){
    const t=i/17,baseY=492-i*25,baseX=178+35*t*t,span=(.39+.65*Math.sin(Math.PI*t*.96))*(1-t*.76)*165;
    for(const side of [-1,1]){
      const tipX=baseX+span*side,tipY=baseY-span*(.24+t*.18);
      const grad=c.createLinearGradient(baseX,baseY,tipX,tipY);
      grad.addColorStop(0,i%3===0?'#415e34':'#365b42');
      grad.addColorStop(.65,i%3===0?'#63893d':'#4d8453');
      grad.addColorStop(1,i%3===0?'#91a64b':'#7fac61');
      c.fillStyle=grad;c.beginPath();c.moveTo(baseX,baseY);
      c.bezierCurveTo(baseX+side*span*.35,baseY-9,tipX-side*span*.25,tipY-16,tipX,tipY);
      c.bezierCurveTo(tipX-side*span*.32,tipY+19,baseX+side*span*.42,baseY+15,baseX,baseY);c.fill();
      c.strokeStyle='#a5b96b';c.lineWidth=1.3;
      c.beginPath();c.moveTo(baseX,baseY);c.quadraticCurveTo(baseX+side*span*.65,baseY-3,tipX,tipY);c.stroke();
      c.lineWidth=.8;c.strokeStyle='#77964c';
      for(let k=1;k<6;k++){
        const portion=k/6,px=lerp(baseX,tipX,portion),py=lerp(baseY,tipY,portion);
        c.beginPath();c.moveTo(px,py);
        c.lineTo(px+side*6,py-7*Math.sin(portion*Math.PI));c.stroke();
      }
    }
  }
  const sprig=new THREE.MeshStandardMaterial({map:texture(fern.canvas,true),alphaTest:.44,side:THREE.DoubleSide,
    roughness:.76,emissive:0x101b0d,emissiveIntensity:.32});
  const canopy=textureCanvas(256,256),foliage=canopy.ctx.createImageData(256,256);
  for(let y=0,i=0;y<256;y++)for(let x=0;x<256;x++,i+=4){
    const u=x/256,v=y/256;
    const patch=grain(u+.022*Math.sin(v*turn*7),v,16,16);
    const canopyShade=124+patch*74+grain(u,v,64,64)*33+grain(u,v,128,128)*20;
    foliage.data[i]=canopyShade;foliage.data[i+1]=canopyShade*1.04;
    foliage.data[i+2]=canopyShade*.9;foliage.data[i+3]=255;
  }
  canopy.ctx.putImageData(foliage,0,0);
  return {bark,sprig,canopyMap:texture(canopy.canvas,true)};
}

export function sweptWood(points,radii,{sides=16,rings=18,phase=0,flatten=1}={}){
  const path=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
  const frames=path.computeFrenetFrames(rings,false),length=path.getLength();
  const position=[],uv=[],indices=[];
  const meterU=Math.max(1,Math.round(radii[0]*1.35));
  for(let ring=0;ring<=rings;ring++){
    const t=ring/rings,center=path.getPointAt(t);
    const [normal,binormal]=[frames.normals[ring],frames.binormals[ring]];
    const width=t*(radii.length-1),low=Math.min(Math.floor(width),radii.length-2);
    const radius=lerp(radii[low],radii[low+1],width-low);
    for(let i=0;i<=sides;i++){
      const u=i/sides,a=u*turn;
      const ridges=1+.12*Math.sin(a*5+phase+t*4)+.053*Math.sin(a*9-t*9+phase);
      const x=Math.cos(a)*radius*ridges,z=Math.sin(a)*radius*ridges*flatten;
      position.push(center.x+normal.x*x+binormal.x*z,center.y+normal.y*x+binormal.y*z,center.z+normal.z*x+binormal.z*z);
      uv.push(u*meterU,t*length*.42+phase);
      if(ring<rings&&i<sides){
        const v=ring*(sides+1)+i,next=v+sides+1;
        indices.push(v,v+1,next,v+1,next+1,next);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}
