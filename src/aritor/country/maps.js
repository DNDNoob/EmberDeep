// The country's grids as pictures for the shaders: its heights and shore are laid under the city's in the same picture (glsl.js), the rest
// (slopes, cover, roads, fields) are its own. Generators, so that a caller can breathe between their parts.
import * as THREE from 'three';
import {dataTex,onlyOnCard} from '../../island/gpu.js';
import {clamp,smoothstep} from '../../lib/math.js';
import {N,LAND} from '../config.js';
import {ATLAS} from './glsl.js';
import {FIELD} from './plan.js';

const {nx:W,nz:H,cell:C}=LAND,half=THREE.DataUtils.toHalfFloat;
// cityH: the city's heights, cityS: its shore as half floats (ground.js) -> {height,shore} of the whole picture
export function*atlasOf(P,cityH,cityS){
  const K=P.country,height=new Float32Array(ATLAS.w*ATLAS.h).fill(-30),shore=new Uint16Array(ATLAS.w*ATLAS.h*4);
  height.set(cityH);shore.set(cityS);const none=[half(400),half(-30),half(1),0];for(let k=N*N*4;k<shore.length;k++)shore[k]=none[k&3];
  if(!K)return {height,shore};
  yield;
  const S=K.shore,h=K.height,Q=4,E=W/Q,F=H/Q,open=new Float32Array(E*F),dirs=Array.from({length:16},(_,a)=>[Math.cos(a*Math.PI/8),Math.sin(a*Math.PI/8)]);
  // how open each stretch of water is to the lake: the share of sixteen directions with a long reach
  for(let j=0;j<F;j++){for(let i=0;i<E;i++){const x=(i+.5)*Q,y=(j+.5)*Q;if(Math.abs(S[(y|0)*W+(x|0)])>260)continue;let n=0;
      for(const [dx,dy] of dirs){let far=1;for(let d=16;d<=112;d+=6){const a=x+dx*d|0,b=y+dy*d|0;if(a>=0&&b>=0&&a<W&&b<H&&S[b*W+a]>0){far=0;break}}n+=far}
      open[j*E+i]=smoothstep(.1,.34,n/16)}if((j&31)===31)yield}
  for(let j=0;j<H;j++){
    height.set(h.subarray(j*W,j*W+W),(N+j)*N);
    for(let i=0;i<W;i++){const k=j*W+i,o=((N+j)*N+i)*4,u=clamp(i/Q-.5,0,E-1.001),v=clamp(j/Q-.5,0,F-1.001),a=u|0,b=v|0,fu=u-a,fv=v-b,q=b*E+a;let kk=0;
      if(Math.abs(S[k])<60){const dx=h[i<W-1?k+1:k]-h[i?k-1:k],dz=h[j<H-1?k+W:k]-h[j?k-W:k],g=Math.hypot(dx,dz)/(2*C);kk=g<.02?16:Math.min(16,1/g)*(1-smoothstep(.25,.6,g))}
      shore[o]=half(-S[k]);shore[o+1]=half(h[k]);shore[o+2]=half((open[q]*(1-fu)+open[q+1]*fu)*(1-fv)+(open[q+E]*(1-fu)+open[q+E+1]*fu)*fv);shore[o+3]=half(kk)}
    if((j&127)===127)yield}
  return {height,shore};
}
// {grad,cover,line,parcel}: textures over the country's block alone
export function*countryMaps(P){
  const K=P.country,h=K.height,mip={generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:4},near={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter};
  const g=new Uint16Array(W*H*2),line=new Uint16Array(W*H*4);
  for(let j=0;j<H;j++){for(let i=0;i<W;i++){const k=j*W+i;g[k*2]=half((h[i<W-1?k+1:k]-h[i?k-1:k])/(2*C));g[k*2+1]=half((h[j<H-1?k+W:k]-h[j?k-W:k])/(2*C));if(K.line[k*4+3])for(let q=0;q<4;q++)line[k*4+q]=half(K.line[k*4+q])}if((j&255)===255)yield}
  return {grad:onlyOnCard(dataTex(g,W,H,THREE.RGFormat,THREE.HalfFloatType,mip)),cover:dataTex(K.cover,W,H,THREE.RGBAFormat,THREE.UnsignedByteType,mip),
    line:onlyOnCard(dataTex(line,W,H,THREE.RGBAFormat,THREE.HalfFloatType,near)),parcel:dataTex(K.parcel,FIELD.n,FIELD.n,THREE.RGBAFormat,THREE.UnsignedByteType,near)};
}
