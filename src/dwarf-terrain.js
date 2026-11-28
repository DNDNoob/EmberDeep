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

export function dwarfSurface(){
  const w=1024,h=512,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const context=canvas.getContext('2d'),pixels=context.createImageData(w,h);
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
    const relief=clamp((height[right]-height[left])*.74+(height[down]-height[up])*.49,-.24,.2);
    const value=albedo[i]*(1+relief*1.62);
    pixels.data[i*4]=value*1.05;
    pixels.data[i*4+1]=value*.99;
    pixels.data[i*4+2]=value*.94;
    pixels.data[i*4+3]=255;
  }
  context.putImageData(pixels,0,0);
  const surface=new THREE.CanvasTexture(canvas);
  surface.colorSpace=THREE.SRGBColorSpace;surface.anisotropy=4;
  return surface;
}

export function hangarTerrain(){
  const geometry=new THREE.PlaneGeometry(195,286,105,142);
  geometry.rotateX(-Math.PI/2);geometry.translate(0,0,32);
  const points=geometry.attributes.position,colors=[];
  const base=new THREE.Color(0x70665d),dark=new THREE.Color(0x493f39),color=new THREE.Color();
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    const shelf=1-smoothstep(z,-38,-8),rough=1-smoothstep(1-noise(x*.064,z*.067),.12,.8);
    const shoulder=smoothstep(Math.abs(x),13,47),cut=1-smoothstep(Math.abs(x),11,23);
    const ridge=shoulder*(8.7+9.3*rough)*shelf;
    const rubble=noise(x*.19,z*.18)*1.6+noise(x*.57,z*.55)*.53;
    const y=-6.8+ridge+rubble+(1-cut)*1.5*noise(x*.08,z*.08);
    points.setY(i,y);
    color.copy(base).lerp(dark,noise(x*.13+41,z*.13)*.64).multiplyScalar(.76+.35*noise(x*.43,z*.46));
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
}
