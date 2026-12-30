// The classic crawler's hands (src/avatars/player.js): four fingers and a thumb with knuckles and nails, sculpted in the same way as the Keeper's and
// colored from the look chosen at the mirror. One shape a pose, made once by tools/classic_hand_bake.mjs; the other hand is its mirror image.
//   handShape(pose,side,lod)    pose 'grip' (a torch, a hilt), 'cup' (a can, a bottle), 'rest', 'open'; side 1: the thumb is on +z (a left hand, palm down), -1: on -z; lod 0, or 1 for the
//                               one seen across a room (grip, rest). -> Float32Array of nine numbers a corner: place, normal, ruddy, creased, nail.
//                               Frame: the wrist at the origin, fingers along +x, the back of the hand +y; figure meters (REAL times that is life size)
//   gripOf(pose)                {p,d}: a point on the middle of what the fingers are closed round, and which way it runs, for side 1
//   placeHand(o) -> {R,c}       where a hand goes: R (nine numbers, by rows) turns its frame, c is its wrist. With `dir` it is closed round something at o.at
//                               that runs along dir on the thumb's side; without, o.at is the middle of the palm and `back` is where the back of the hand
//                               looks. along: which way the forearm comes in; the fingers follow it as far as the grip lets them. o: {pose,side,size}
//   shade(out,skin,a,b,c)       the color of a corner on that skin
//   classicHandModel({pose,side,skin,sleeve,cuff,scale,length,tilt,glove}) -> THREE.Group, for a scene of its own: life size, a hand in its sleeve (sleeve null: a
//                               bare hand; glove: no nails, all one color); colors [r,g,b] or hex. The shape is shared between hands that are alike
//   handOn({at,dir,along,me,...}) -> the same, closed round something in the scene (at a sword's hilt, a bottle); a right hand unless side is 1
import * as THREE from 'three';
import {painted} from '../lib/materials.js';
import {GRIPS,HANDS} from './classic-hand-data.js';

export const REAL=1/0.608;
const made=new Map();
export function handShape(pose='grip',side=1,lod=0){
  const key=pose+side+lod;if(made.has(key))return made.get(key);
  const raw=atob(HANDS[pose][lod]??HANDS[pose][0]),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
  const D=new DataView(b.buffer),n=D.getUint32(0,true),t=D.getUint32(4,true),s=D.getFloat32(8,true)/32767,P=12,N=P+n*6,T=N+n*3,I=T+n*3,out=new Float32Array(t*27);
  // (the corners of the mirrored hand go round the other way)
  for(let f=0,o=0;f<t;f++)for(let k=0;k<3;k++){const v=D.getUint16(I+(f*3+(side<0?2-k:k))*2,true);for(let j=0;j<3;j++)out[o+j]=D.getInt16(P+(v*3+j)*2,true)*s*(j===2?side:1);if(lod)out[o]=Math.max(out[o],-0.012);for(let j=0;j<3;j++)out[o+3+j]=D.getInt8(N+v*3+j)/127*(j===2?side:1);for(let j=0;j<3;j++)out[o+6+j]=b[T+v*3+j]/255;o+=9}
  made.set(key,out);return out;
}
export const gripOf=(pose='grip',side=1)=>{const g=GRIPS[pose];return g&&{p:[g.p[0],g.p[1],g.p[2]*side],d:[g.d[0],g.d[1],g.d[2]*side]}};
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const across=(v,n,spare)=>{let q=v.map((x,i)=>x-n[i]*dot(v,n));if(Math.hypot(...q)<0.12*Math.hypot(...v))q=q.map((x,i)=>x+spare[i]-n[i]*dot(spare,n));return unit(q)};
export function placeHand({pose='grip',side=1,size=1,at,dir=null,along=[1,0,0],back=null}){
  const g=dir&&gripOf(pose,side),p=g?g.p:[0.045,-0.006,0],a=g?unit(g.d):[1,0,0],b=g?across([1,0,0],a,[0,1,0]):[0,1,0],A=unit(dir||along),B=dir?across(along,A,[1,0,0.2]):across(back||[0,1,0],A,[0,0,1]),c=cross(a,b),C=cross(A,B),R=[];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)R.push(A[i]*a[j]+B[i]*b[j]+C[i]*c[j]);
  return {R,c:[0,1,2].map(i=>at[i]-size*(R[i*3]*p[0]+R[i*3+1]*p[1]+R[i*3+2]*p[2]))};
}
// redder where the skin is thin, darker in the creases, paler and pinker on the nails
export function shade(out,skin,ruddy,crease,nail){
  const k=1-0.20*crease,r=0.5*ruddy*Math.min(1,1.3*skin[1]);
  out[0]=skin[0]*k*(1+0.03*r);out[1]=skin[1]*k*(1-0.17*r);out[2]=skin[2]*k*(1-0.21*r);
  if(nail){out[0]+=(Math.min(1,skin[0]*1.10+0.05)-out[0])*nail;out[1]+=(skin[1]*1.02+0.035-out[1])*nail;out[2]+=(skin[2]*1.03+0.04-out[2])*nail}
  return out;
}
const rgb=c=>Array.isArray(c)?c:new THREE.Color(c).convertLinearToSRGB().toArray();
const geos=new Map();
export function classicHandModel({pose='rest',side=1,skin=[0.86,0.65,0.5],sleeve=[0.36,0.23,0.17],cuff=null,scale=1,length=0.32,tilt=0.19,roughness=0.75,glove=false}={}){
  const S=rgb(skin),W=sleeve&&rgb(sleeve),E=W&&(cuff?rgb(cuff):W.map(v=>v*0.6)),key=JSON.stringify([pose,side,S,W,E,length,tilt,glove]),root=new THREE.Group();
  if(!geos.has(key)){
    const src=handShape(pose,side,0),n=src.length/9,P=[],N=[],C=[],c=[0,0,0],k=new THREE.Color(),g=new THREE.BufferGeometry();
    for(let i=0;i<n;i++){const x=src[i*9]*REAL,q=W&&x<-0.008?Math.min(1,0.034/Math.hypot(src[i*9+1]*REAL,src[i*9+2]*REAL)):1;for(let j=0;j<3;j++){P.push(j?src[i*9+j]*REAL*q:Math.max(-0.032,x));N.push(src[i*9+3+j])}if(glove)S.forEach((v,j)=>{c[j]=v*(1-0.35*src[i*9+7])});else shade(c,S,src[i*9+6],src[i*9+7],src[i*9+8]);k.setRGB(...c,THREE.SRGBColorSpace);C.push(k.r,k.g,k.b)}
    const tube=(a,b,x0,x1,q,open=true)=>{   // (the arm comes in from a little under the hand, or over it when tilt is below 0)
      let t=new THREE.CylinderGeometry(a,b,x1-x0,18,1,open);t.rotateZ(-Math.PI/2);t.translate((x0+x1)/2,0,0);t.scale(1,0.86,1);t.rotateZ(tilt);t=t.toNonIndexed();k.setRGB(...q,THREE.SRGBColorSpace);
      P.push(...t.attributes.position.array);N.push(...t.attributes.normal.array);for(let i=0;i<t.attributes.position.count;i++)C.push(k.r,k.g,k.b)};
    if(W){tube(0.039,0.058,-0.03-length,-0.036,W);tube(0.0425,0.0425,-0.058,-0.026,E);tube(0.0425,0.034,-0.026,-0.0255,E.map(v=>v*0.8))}
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));geos.set(key,g);
  }
  const hand=new THREE.Mesh(geos.get(key),painted({roughness,side:THREE.DoubleSide}));hand.name='hand';root.add(hand);
  root.scale.setScalar(scale);return root;
}
/** A classicHandModel closed round something of its parent's: `at` is a point on the middle of what it holds and `dir` the way that runs, on the thumb's side;
    along is the way the fingers reach before they close (the forearm comes from the other way). me: {cloak,skin}, the avatar's colors. The rest as for classicHandModel. */
export function handOn({at=[0,0,0],dir=[0,1,0],along=[-0.4,0.2,-1],pose='grip',side=-1,scale=1,me=null,sleeve,...o}={}){
  const {R,c}=placeHand({pose,side,size:REAL*scale,at,dir,along}),dull=(q,k)=>q.slice(0,3).map(v=>Math.min(1,v*k)),m=classicHandModel({pose,side,scale,sleeve:sleeve===null?null:sleeve||(me?dull(me.cloak,0.72):undefined),...(me?{skin:me.skin.slice(0,3),cuff:dull(me.cloak,0.42)}:{}),...o});
  m.position.set(...c);m.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(R[0],R[1],R[2],0,R[3],R[4],R[5],0,R[6],R[7],R[8],0,0,0,0,1));return m;
}
