// Aritor's trees and undergrowth. The plan's trees are instances: full ones around the player, lighter ones farther out (both picked on the
// CPU), and a clump of three leaf cards each for the rest of the city, one draw per tile. Ferns, saplings, grass and flowers grow from the
// plan's cover around the player. createTrees() -> {group,shadowGroup,update(eye,cam),addTo(scene,shadowScene),dispose,stats}.
import * as THREE from 'three';
import {HEAD} from '../island/gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from '../island/light.js';
import {TREE,TREE_KINDS} from './plan.js';
import {WORLD,PALETTE} from './config.js';
import {mulberry32,hash2,valueNoise2} from '../lib/rng.js';
import {TAU,clamp} from '../lib/math.js';

/* ---------- the leaf atlas: 4 x 2 cells of clusters, painted once ---------- */
const CELL=256,AW=CELL*4,AH=CELL*2;
// 0 broad leaves, 1 pine needles, 2 cypress sprigs, 3 olive leaves, 4 fern frond, 5 grass, 6 flower heads, 7 a whole clump (far)
function paintAtlas(){
  const data=new Uint8Array(AW*AH*4),R=mulberry32(91);
  for(let i=0;i<AW*AH;i++){data[i*4]=data[i*4+1]=data[i*4+2]=150}
  // a pointed leaf from (x,y) along angle a: length l, half width w, brightness v
  const leaf=(cell,x,y,a,l,w,v)=>{
    const ox=(cell%4)*CELL,oy=(cell/4|0)*CELL,c=Math.cos(a),s=Math.sin(a),x1=x+c*l,y1=y+s*l;
    for(let j=Math.max(2,Math.floor(Math.min(y,y1)-w));j<=Math.min(CELL-3,Math.ceil(Math.max(y,y1)+w));j++)for(let i=Math.max(2,Math.floor(Math.min(x,x1)-w));i<=Math.min(CELL-3,Math.ceil(Math.max(x,x1)+w));i++){
      const t=((i-x)*c+(j-y)*s)/l,q=-(i-x)*s+(j-y)*c;if(t<0||t>1)continue;const hw=w*Math.pow(Math.sin(Math.PI*Math.min(1,t*0.9+0.08)),0.75);if(Math.abs(q)>hw)continue;
      const k=((oy+j)*AW+ox+i)*4,rib=Math.abs(q)<0.9?1.18:q>0?1.0:0.86;data[k]=data[k+1]=data[k+2]=clamp(v*rib*(0.85+0.3*t),0,255);data[k+3]=255;
    }
  };
  const disc=(rx,ry)=>{for(;;){const x=R()*2-1,y=R()*2-1;if(x*x+y*y<=1)return [128+x*rx,128+y*ry]}};
  for(let i=0;i<120;i++){const [x,y]=disc(96,96);leaf(0,x,y,Math.atan2(y-128,x-128)+(R()-0.5)*2,20+R()*15,5+R()*3.5,85+i*1.1+R()*40)}
  for(let t=0;t<34;t++){const [x,y]=disc(82,70),n=26;for(let i=0;i<n;i++){const a=-Math.PI/2+(i/n-0.5)*5.2+(R()-0.5)*0.3;leaf(1,x,y+14,a,28+R()*22,1.6,95+t*3+R()*45)}}
  for(let i=0;i<520;i++){const [x,y]=disc(92,112);leaf(2,x,y+10,-Math.PI/2+(R()-0.5)*0.9+(x-128)*0.004,16+R()*12,3,80+i*0.24+R()*35)}
  for(let i=0;i<330;i++){const [x,y]=disc(102,100);leaf(3,x,y,Math.atan2(y-128,x-128)+(R()-0.5)*2.4,15+R()*12,2.6+R()*1.8,110+i*0.35+R()*50)}
  // the frond runs up its cell: stem and paired pinnae shrinking to the tip
  for(let t=0;t<1;t+=0.016)leaf(4,128,250-t*240,-Math.PI/2,7,2.4,120);
  for(let i=0;i<22;i++){const t=i/22,y=232-t*218,l=(1-t*0.85)*104*Math.min(1,0.45+t*3);for(const s of [-1,1]){leaf(4,128,y,s>0?-0.42:Math.PI+0.42,l,l*0.11+2,135+R()*60+t*40)}}
  for(let i=0;i<80;i++){const x=128+(R()-0.5)*150,a=-Math.PI/2+(x-128)*0.008+(R()-0.5)*0.7;leaf(5,x,250,a,80+R()*150,3+R()*2,90+R()*110)}
  for(let i=0;i<40;i++){const [x,y]=disc(100,70);const cx=x,cy=y-20;for(let p=0;p<6;p++)leaf(6,cx,cy,p*TAU/6+i,11,5,215+R()*40)}
  for(let i=0;i<900;i++){const [x,y]=disc(112,112);leaf(7,x,y,R()*TAU,13+R()*10,5,55+(1-(y/256))*120+R()*55)}
  const t=new THREE.DataTexture(data,AW,AH);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
}

/* ---------- shaders ---------- */
const COMMON=`uniform vec3 uWindV,uCamPos;uniform float uTime;`;
const SWAY=`vec3 sway(vec3 root,vec3 p,float k,float ph){float g=in2(root.xz*0.03-uWindV.xz*uTime*0.2),a=uTime*1.7+ph*6.28+root.x*0.1;
  vec3 o=uWindV*k*(0.05+0.11*g)*(0.7+0.5*sin(a));o.x+=sin(uTime*4.3+p.y*2.1+p.x*1.7)*0.018*k;o.z+=cos(uTime*3.7+p.y*1.9+p.z*1.5)*0.018*k;return o;}`;
const VS=`${NOISE}${COMMON}${SWAY}
in vec3 color;in vec2 aux;in vec4 iA,iB;out vec3 vP,vN,vC;out vec2 vT;out vec4 vA;
void main(){float c=cos(iB.x),s=sin(iB.x);vec3 q=position*iA.w;q.y*=iB.z;q.xz=vec2(c*q.x+s*q.z,c*q.z-s*q.x);vec3 n=normal;n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);
  vec3 p=iA.xyz+q;p+=sway(iA.xyz,p,aux.y,iB.y);vP=p;vN=n;vC=color*mix(vec3(0.76,0.85,0.95),vec3(1.14,1.10,0.9),iB.y);vT=uv;vA=vec4(aux.x,iB.y,position.y,0.0);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
// far: three cards, shaped and colored by kind; instances near the player are left to the full meshes
const FAR_VS=`${NOISE}${COMMON}uniform vec3 uNear;uniform vec4 uShape[${TREE_KINDS.length}];uniform vec3 uTint[${TREE_KINDS.length}];
in vec4 iA,iB;out vec3 vP,vN,vC;out vec2 vT;out vec4 vA;
void main(){if(distance(iA.xz,uNear.xy)<uNear.z){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  int k=int(iB.w+0.5);vec4 S=uShape[k];float a=iB.x+position.z,c=cos(a),s=sin(a);vec3 q;
  if(position.z<9.0){q=vec3(c*position.x*S.x,S.z+position.y*S.y,-s*position.x*S.x);}else{q=vec3(position.x*S.x*0.95,S.z+S.y*0.52,(position.y-0.5)*S.x*0.95);}
  q*=iA.w;vec3 p=iA.xyz+q;vec3 out_=vec3(q.x,(q.y-(S.z+S.y*0.45)*iA.w)*1.2,q.z);vN=normalize(out_+vec3(0.0,0.6,0.0));
  vP=p;vC=uTint[k]*mix(0.8,1.2,iB.y);vT=vec2((3.0+uv.x)*0.25,(1.0+uv.y)*0.5);vA=vec4(1.0,iB.y,position.y*6.0,1.0);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
const FS=`layout(location=0) out vec4 o;${NOISE}${LIGHT}
uniform sampler2D uLeaf,uGlow,uHeight;uniform float uGlowK;in vec3 vP,vN,vC;in vec2 vT;in vec4 vA;
void main(){
  vec3 N=normalize(vN),V=normalize(uCamPos-vP),al=vC,c;float dith=ign(gl_FragCoord.xy);
  vec2 wuv=(vP.xz-vec2(${WORLD.x0.toFixed(1)},${WORLD.z0.toFixed(1)}))/${WORLD.size.toFixed(1)};float hg=vP.y-textureLod(uHeight,wuv,0.0).r;
  if(vA.x>0.5){
    vec4 t=texture(uLeaf,vT);vec2 du=dFdx(vT)*vec2(${AW}.0,${AH}.0),dv=dFdy(vT)*vec2(${AW}.0,${AH}.0);float lod=max(0.5*log2(max(max(dot(du,du),dot(dv,dv)),1e-6)),0.0);
    if(t.a*(1.0+lod*0.3)<0.4)discard;al*=0.45+t.r*1.0;
    float vis=sunVis(vP,V*0.5+uSunDir*0.5,dith)*cloudShade(vP),ao=mix(0.45,1.0,smoothstep(0.0,3.5,hg))*(0.75+0.25*t.r);
    c=shadeLeaf(al,al*vec3(1.15,1.35,0.6),N,V,0.6,ao,vis);
  }else{
    float st=in2(vec2(vT.x*23.0,vT.y*2.3+vA.y*9.0)),sc=ifb(vec2(vT.x*9.0,vT.y*5.0));al*=0.45+0.8*st+0.35*sc;al=mix(al,vec3(0.07,0.09,0.025),smoothstep(0.55,0.75,ifb(vP.xz*1.7+vP.y))*smoothstep(2.5,0.3,hg)*0.7);
    float vis=sunVis(vP,N,dith)*cloudShade(vP);c=shade(al,N,V,0.9,0.02,mix(0.5,1.0,smoothstep(0.0,1.6,hg)),vis);
  }
  c+=al*vec3(${PALETTE.faddras.map(v=>v.toFixed(3))})*textureLod(uGlow,wuv,0.0).r*uGlowK*exp(-max(hg,0.0)/6.5)*0.9;
  o=vec4(min(haze(c,vP),vec3(200.0)),1.0);}`;
const DEPTH_FS=`layout(location=0) out vec4 o;uniform sampler2D uLeaf;in vec2 vT;in vec4 vA;void main(){if(vA.x>0.5&&texture(uLeaf,vT).a<0.4)discard;o=vec4(1.0);}`;

/* ---------- the plants themselves ---------- */
const BARK=[0.13,0.085,0.055],PINEBARK=[0.19,0.10,0.06],OLIVEBARK=[0.16,0.14,0.11];
function mesh(build){
  const P=[],N=[],U=[],C=[],A=[],I=[];
  const v=(p,n,u,col,leaf,wind)=>{P.push(...p);N.push(...n);U.push(...u);C.push(...col);A.push(leaf,wind);return P.length/3-1};
  const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
  // a tapered limb through points; sides around
  const limb=(pts,r0,r1,sides,col,wind=0)=>{
    const base=P.length/3;let len=0;
    pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],t=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
      const s=unit(Math.abs(t[1])>0.95?[t[1],-t[0],0]:[t[2],0,-t[0]]),u=[t[1]*s[2]-t[2]*s[1],t[2]*s[0]-t[0]*s[2],t[0]*s[1]-t[1]*s[0]];
      if(i)len+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);const r=r0+(r1-r0)*i/(pts.length-1)+(i===0?r0*0.45:0);
      for(let j=0;j<=sides;j++){const q=TAU*j/sides,n=[0,1,2].map(k=>s[k]*Math.cos(q)+u[k]*Math.sin(q));v([p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r],n,[j/sides,len*0.5],col,0,wind*i/pts.length)}});
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<sides;j++){const q=base+i*(sides+1)+j,w=q+sides+1;I.push(q,q+1,w,w,q+1,w+1)}
  };
  // a leaf card centered at p, facing f, half width s and half height t, atlas cell; n is the normal it is lit by
  const card=(p,f,s,t,cell,n,col,wind,roll=0)=>{
    const F=unit(f);let r=unit(Math.abs(F[1])>0.95?[1,0,0]:[F[2],0,-F[0]]),u=[F[1]*r[2]-F[2]*r[1],F[2]*r[0]-F[0]*r[2],F[0]*r[1]-F[1]*r[0]];
    const c=Math.cos(roll),sn=Math.sin(roll);[r,u]=[[0,1,2].map(k=>r[k]*c+u[k]*sn),[0,1,2].map(k=>u[k]*c-r[k]*sn)];
    const cx=(cell%4)*0.25,cy=(cell/4|0)*0.5,q=[[-1,-1],[1,-1],[1,1],[-1,1]],base=P.length/3;
    for(const [a,b] of q)v([0,1,2].map(k=>p[k]+r[k]*a*s+u[k]*b*t),n,[cx+(a*0.5+0.5)*0.25,cy+(0.5-b*0.5)*0.5],col,1,wind);
    I.push(base,base+1,base+2,base,base+2,base+3);
  };
  // a strip bending along pts with the given widths, for fronds
  const strip=(pts,wide,cell,col,wind)=>{
    const cx=(cell%4)*0.25,cy=(cell/4|0)*0.5,base=P.length/3;
    pts.forEach((p,i)=>{const t=i/(pts.length-1),b=pts[Math.min(pts.length-1,i+1)],a=pts[Math.max(0,i-1)],d=unit([b[0]-a[0],0,b[2]-a[2]]),s=[-d[2],0,d[0]];
      for(const k of [-1,1])v([p[0]+s[0]*wide*k,p[1],p[2]+s[2]*wide*k],unit([d[0]*0.4,1,d[2]*0.4]),[cx+(k*0.5+0.5)*0.25,cy+(1-t)*0.5],col,1,wind*t)});
    for(let i=0;i<pts.length-1;i++){const q=base+i*2;I.push(q,q+1,q+3,q,q+3,q+2)}
  };
  build({limb,card,strip,v,P,I});
  const g=new THREE.BufferGeometry(),a=(k,x,s)=>g.setAttribute(k,new THREE.Float32BufferAttribute(x,s));
  a('position',P,3);a('normal',N,3);a('uv',U,2);a('color',C,3);a('aux',A,2);g.setIndex(I);return g;
}
// clumps of cards filling an ellipsoid; the light normal points out of the whole crown, so it shades as one round mass.
// `dense` trades card size for card count, so leaves close by stay small
let dense=1;
function crown(card,R,o){
  const {c,r,n:base,size:wide,cell,col,wind=1,core=0.25,up=0.35,aim=null}=o;
  const n=Math.round(base*dense),size=wide/Math.sqrt(dense);
  for(let i=0;i<n;i++){
    let x,y,z,q;do{x=R()*2-1;y=R()*2-1;z=R()*2-1;q=x*x+y*y+z*z}while(q>1||q<core);
    const p=[c[0]+x*r[0],c[1]+y*r[1],c[2]+z*r[2]],nl=Math.hypot(x,y+up,z)||1,f=aim?aim(x,y,z):[x+(R()-0.5)*1.6,y*0.6+(R()-0.2)*1.2,z+(R()-0.5)*1.6],s=size*(0.75+R()*0.5),k=0.62+0.38*(y*0.5+0.5)+(R()-0.5)*0.2;
    card(p,f,s,s,cell,[x/nl,(y+up)/nl,z/nl],col.map(v=>v*k),wind,(R()-0.5)*(aim?0.3:2.4));
  }
}
const GREEN={broad:[0.055,0.118,0.032],broad2:[0.072,0.124,0.03],pine:[0.035,0.085,0.028],cypress:[0.022,0.060,0.026],olive:[0.14,0.19,0.115],bush:[0.060,0.120,0.028],fern:[0.075,0.17,0.028]};
// lod 0 full, 1 light
function treeGeometry(kind,variant,lod){
  const R=mulberry32(701+variant*97+TREE_KINDS.indexOf(kind)*13),ra=(a,b)=>a+(b-a)*R(),sides=lod?3:7;
  return mesh(({limb,card})=>{
    if(kind==='broad'){
      const col=variant?GREEN.broad2:GREEN.broad,th=variant?4.4:3.2,lean=[ra(-0.5,0.5),ra(-0.5,0.5)];
      limb([[0,-0.3,0],[lean[0]*0.3,th*0.5,lean[1]*0.3],[lean[0],th,lean[1]],[lean[0]*1.3,th+2.2,lean[1]*1.3]],variant?0.24:0.34,0.08,sides,BARK,0.2);
      const n=variant?4:5;
      for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.5,0.5),reach=ra(1.6,2.7),y=th+ra(1.0,3.0),end=[lean[0]+Math.cos(a)*reach,y,lean[1]+Math.sin(a)*reach];
        if(!lod)limb([[lean[0]*0.8,th*ra(0.72,1),lean[1]*0.8],[lean[0]+Math.cos(a)*reach*0.5,y-0.8,lean[1]+Math.sin(a)*reach*0.5],end],0.14,0.04,5,BARK,0.4);
        crown(card,R,{c:end,r:[1.7,1.35,1.7],n:lod?4:36,size:lod?1.15:0.58,cell:0,col})}
      crown(card,R,{c:[lean[0],th+3.4,lean[1]],r:[2.6,2.0,2.6],n:lod?9:85,size:lod?1.35:0.62,cell:0,col});
    }else if(kind==='pine'){
      if(!variant){   // the umbrella pine
        const bx=ra(-1,1),bz=ra(-1,1);limb([[0,-0.3,0],[bx*0.25,3,bz*0.25],[bx*0.8,6,bz*0.8],[bx,8.2,bz]],0.3,0.12,sides,PINEBARK,0.15);
        for(let i=0;i<5;i++){const a=i*TAU/5+ra(-0.4,0.4),e=[bx+Math.cos(a)*ra(1.8,2.9),ra(8.6,9.6),bz+Math.sin(a)*ra(1.8,2.9)];
          if(!lod)limb([[bx*0.85,ra(6.2,7.6),bz*0.85],[(bx+e[0])/2,e[1]-0.9,(bz+e[2])/2],e],0.12,0.04,5,PINEBARK,0.3);
          crown(card,R,{c:e,r:[1.8,0.75,1.8],n:lod?4:26,size:lod?1.1:0.62,cell:1,col:GREEN.pine,up:0.8})}
        crown(card,R,{c:[bx,9.7,bz],r:[2.6,0.9,2.6],n:lod?6:40,size:lod?1.3:0.68,cell:1,col:GREEN.pine,up:0.9});
      }else{   // a ragged hill pine, tiers of boughs
        limb([[0,-0.3,0],[0.15,4,0.1],[0,8,0],[0,11,0]],0.26,0.04,sides,PINEBARK,0.25);
        const tiers=lod?4:8;for(let i=0;i<tiers;i++){const t=i/tiers,y=3.2+t*7.6,rr=2.9*(1-t*0.78),m=lod?3:5;
          for(let j=0;j<m;j++){const a=j*TAU/m+i*2.4+ra(-0.3,0.3),e=[Math.cos(a)*rr*0.7,y+ra(-0.3,0.2),Math.sin(a)*rr*0.7];
            if(!lod&&i<5)limb([[0,y+0.3,0],e],0.06,0.02,4,PINEBARK,0.3);
            crown(card,R,{c:e,r:[rr*0.45,0.4,rr*0.45],n:lod?1:7,size:lod?rr*0.62:0.3+rr*0.14,cell:1,col:GREEN.pine,up:0.9})}}
        crown(card,R,{c:[0,11.2,0],r:[0.3,0.6,0.3],n:lod?2:8,size:0.5,cell:1,col:GREEN.pine});
      }
    }else if(kind==='cypress'){
      limb([[0,-0.3,0],[0,2,0],[0,5,0]],0.17,0.06,sides,BARK,0.1);
      const n=lod?14:130;for(let i=0;i<n;i++){const t=(i+R())/n,y=0.6+t*9.2,rr=(0.25+Math.sin(Math.PI*Math.min(1,t*0.86+0.12))*0.82)*(t>0.85?(1-t)*5+0.25:1),a=i*2.4+ra(-0.3,0.3),x=Math.cos(a),z=Math.sin(a),s=lod?0.85:0.4;
        card([x*rr*0.6,y,z*rr*0.6],[x,0.25,z],s*0.8,s*1.6,2,[x*0.9,0.45,z*0.9],GREEN.cypress.map(v=>v*(0.7+t*0.5+ra(-0.1,0.1))),0.25+t*0.5,ra(-0.15,0.15));
        if(!lod&&i%3===0)card([x*rr*0.25,y,z*rr*0.25],[-z,0.1,x],0.45,0.8,2,[x*0.5,0.8,z*0.5],GREEN.cypress.map(v=>v*0.7),0.3)}
    }else if(kind==='olive'){
      const k=ra(-0.4,0.4);limb([[0,-0.3,0],[k,0.6,k*0.5],[-k*0.6,1.3,0.2],[0.1,2.1,0]],0.36,0.14,sides,OLIVEBARK,0.1);
      for(let i=0;i<4;i++){const a=i*TAU/4+ra(-0.5,0.5),e=[Math.cos(a)*ra(1,1.8),ra(2.6,3.7),Math.sin(a)*ra(1,1.8)];
        if(!lod)limb([[-k*0.3,1.3,0.1],[e[0]*0.5,e[1]-0.7,e[2]*0.5],e],0.13,0.03,5,OLIVEBARK,0.3);
        crown(card,R,{c:e,r:[1.25,0.9,1.25],n:lod?3:24,size:lod?0.95:0.48,cell:3,col:GREEN.olive})}
      crown(card,R,{c:[0,3.6,0],r:[1.8,1.1,1.8],n:lod?5:34,size:lod?1.0:0.5,cell:3,col:GREEN.olive});
    }else{   // bush
      crown(card,R,{c:[0,0.55,0],r:[0.85,0.65,0.85],n:lod?5:34,size:lod?0.62:0.33,cell:variant?3:0,col:variant?GREEN.olive:GREEN.bush,core:0.1,up:0.7,wind:0.5});
      if(!lod&&variant===0&&R()<1)crown(card,R,{c:[0,0.75,0],r:[0.9,0.6,0.9],n:5,size:0.2,cell:6,col:[0.6,0.5,0.4],core:0.55,wind:0.5});
    }
  });
}
// undergrowth: 0 fern, 1 sapling, 2 grass, 3 flowers
function smallGeometry(kind){
  const R=mulberry32(31+kind*7),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb,card,strip})=>{
    if(kind===0)for(let i=0;i<9;i++){const a=i*TAU/9+ra(-0.3,0.3),x=Math.cos(a),z=Math.sin(a),l=ra(0.6,1.05),h=ra(0.35,0.75);
      strip([[0,0,0],[x*l*0.3,h*0.8,z*l*0.3],[x*l*0.68,h,z*l*0.68],[x*l,h*0.55,z*l]],l*0.22,4,GREEN.fern.map(v=>v*ra(0.7,1.25)),0.5)}
    else if(kind===1){limb([[0,-0.1,0],[0.08,1.2,0.03],[0,2.6,0]],0.05,0.015,4,BARK,0.6);for(let i=0;i<4;i++)crown(card,R,{c:[ra(-0.3,0.3),1.4+i*0.45,ra(-0.3,0.3)],r:[0.5,0.35,0.5],n:6,size:0.27,cell:0,col:GREEN.broad2,core:0.05})}
    else if(kind===2)for(let i=0;i<4;i++){const a=i*TAU/4+ra(-0.4,0.4),x=ra(-0.45,0.45),z=ra(-0.45,0.45),s=ra(0.26,0.42);card([x,s*0.9,z],[Math.cos(a),0,Math.sin(a)],s,s,5,[0,1,0],[0.11,0.175,0.028].map(v=>v*ra(0.8,1.25)),0.7)}
    else{for(let i=0;i<3;i++){const x=ra(-0.4,0.4),z=ra(-0.4,0.4);card([x,0.2,z],[ra(-1,1),0,ra(-1,1)],0.24,0.22,5,[0,1,0],[0.09,0.15,0.03],0.6)}
      for(let i=0;i<5;i++){const col=[[0.75,0.68,0.55],[0.8,0.55,0.06],[0.55,0.06,0.05],[0.28,0.12,0.6]][i%4?0:(R()*4|0)];card([ra(-0.45,0.45),ra(0.3,0.45),ra(-0.45,0.45)],[0,1,0.3],0.11,0.11,6,[0,1,0],col,0.6,R()*6)}}
  });
}
const farGeometry=()=>{
  const g=new THREE.BufferGeometry(),P=[],U=[],I=[];
  // position.z: a card's turn, or 10 for the flat one that keeps the clump whole from above
  for(const a of [0,Math.PI/2,10]){const b=P.length/3;for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){P.push(x,y,a);U.push(x*0.5+0.5,1-y)}I.push(b,b+1,b+2,b,b+2,b+3)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g;
};
// far clump per kind: half width, height, foot; and its color
const SHAPE=[[3.9,6.6,2.6],[3.9,4.2,6.4],[1.15,10.2,0.2],[2.8,3.8,1.0],[1.15,1.6,-0.1]];

const QUAL={low:{near:38,mid:150,under:22,grass:20,far:0.6},medium:{near:60,mid:240,under:36,grass:30,far:0.85},high:{near:85,mid:320,under:48,grass:40,far:1}};

export function createTrees({P,materials,quality='high'}){
  const DENSE={low:0.9,medium:1.45,high:2.1}[quality]||1.45,Q=QUAL[quality]||QUAL.medium,atlas=paintAtlas(),U={...materials.U,uLeaf:{value:atlas},uNear:{value:new THREE.Vector3(0,0,-1)},
    uShape:{value:SHAPE.map(s=>new THREE.Vector4(...s,0))},uTint:{value:['broad','pine','cypress','olive','bush'].map(k=>new THREE.Vector3(...GREEN[k]))}};
  const mats=[],geos=[];
  const mk=(vs,fs,D={})=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+vs,fragmentShader:HEAD+fs,uniforms:U,defines:{...BODY_DEFS,...D},side:THREE.DoubleSide});mats.push(m);return m};
  const mat=mk(VS,FS),depth=mk(VS,DEPTH_FS),farMat=mk(FAR_VS,FS);
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='trees';group.matrixAutoUpdate=shadowGroup.matrixAutoUpdate=false;
  // an instanced draw with its own buffers over a shared mesh
  const batch=(g,material,cap,into)=>{
    const ig=new THREE.InstancedBufferGeometry();for(const k in g.attributes)ig.setAttribute(k,g.attributes[k]);ig.setIndex(g.index);
    const A=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4),B=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);A.setUsage(THREE.DynamicDrawUsage);B.setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('iA',A);ig.setAttribute('iB',B);ig.instanceCount=0;const m=new THREE.Mesh(ig,material);m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;into.add(m);geos.push(ig);
    return {m,ig,A,B,n:0,cap,tris:g.index.count/3,
      push(d,o){if(this.n>=cap)return;const k=this.n++*4;for(let i=0;i<4;i++){A.array[k+i]=d[o+i];B.array[k+i]=d[o+4+i]}},
      end(){m.visible=this.n>0;ig.instanceCount=this.n;if(this.n){for(const a of [A,B]){a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true}}}};
  };
  // the plan's trees as records: x,y,z,scale, yaw,tint,stretch,kind, then the mesh they use
  const T=P.trees,count=T.length/TREE,D=new Float32Array(count*8),V=new Uint8Array(count);
  const VAR={broad:2,pine:2,cypress:1,olive:1,bush:2},base=[];let nv=0;for(const k of TREE_KINDS){base.push(nv);nv+=VAR[k]}
  const HC=64,hash=new Map(),hkey=(i,j)=>i*4096+j;
  for(let i=0;i<count;i++){
    const o=i*TREE,k=T[i*TREE+4],s=T[o+5],h=hash2(i,17);D.set([T[o],T[o+1]-0.05,T[o+2],T[o+3],s*TAU,hash2(i,5),0.85+0.3*hash2(i,9),k],i*8);
    V[i]=base[k]+(VAR[TREE_KINDS[k]]>1?(h<0.5?0:1):0);
    const key=hkey(Math.floor(T[o]/HC),Math.floor(T[o+2]/HC));if(!hash.has(key))hash.set(key,[]);hash.get(key).push(i);
  }
  const nearB=[],midB=[],shadowB=[];
  for(const k of TREE_KINDS)for(let v=0;v<VAR[k];v++){
    dense=DENSE;const g0=treeGeometry(k,v,0);dense=1;const g1=treeGeometry(k,v,1);geos.push(g0,g1);
    nearB.push(batch(g0,mat,700,group));shadowB.push(batch(g1,depth,900,shadowGroup));midB.push(batch(g1,mat,3500,group));
  }
  const small=[0,1,2,3].map(k=>{const g=smallGeometry(k);geos.push(g);return batch(g,mat,[2000,600,5000,1200][k],group)});
  // the rest of the city: one draw per tile, over the whole plan
  const far=farGeometry(),TS=1280,tiles=new Map();geos.push(far);
  for(let i=0;i<count;i++){const k=hkey(Math.floor((D[i*8]-WORLD.x0)/TS),Math.floor((D[i*8+2]-WORLD.z0)/TS));if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(i)}
  for(const list of tiles.values()){
    list.sort((a,b)=>hash2(a,3)-hash2(b,3));
    const g=new THREE.InstancedBufferGeometry();for(const k in far.attributes)g.setAttribute(k,far.attributes[k]);g.setIndex(far.index);
    const A=new Float32Array(list.length*4),B=new Float32Array(list.length*4),box=new THREE.Box3(),p=new THREE.Vector3();
    list.forEach((i,j)=>{A.set(D.subarray(i*8,i*8+4),j*4);B.set(D.subarray(i*8+4,i*8+8),j*4);box.expandByPoint(p.set(D[i*8]-6,D[i*8+1],D[i*8+2]-6));box.expandByPoint(p.set(D[i*8]+6,D[i*8+1]+16,D[i*8+2]+6))});
    g.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(B,4));g.instanceCount=Math.ceil(list.length*Q.far);
    g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());const m=new THREE.Mesh(g,farMat);m.matrixAutoUpdate=false;group.add(m);geos.push(g);
  }

  // ---- around the player ----
  const center=new THREE.Vector2(1e9,1e9),nearList=[],midList=[];let under=[];
  const path=P.path||[],pathDist=(x,z)=>{let best=1e9;for(let i=2;i<path.length;i+=2){const ax=path[i-2],az=path[i-1],dx=path[i]-ax,dz=path[i+1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t))}return best};
  const cv=[0,0,0,0],rec=new Float32Array(9);
  // one cell of undergrowth, the same every time: appends [x,y,z,s,yaw,tint,stretch,0,kind]
  const grow=(i,j,size,out,cx,cz)=>{
    const h=hash2(i,j*3+1),x=(i+hash2(i,j+11))*size,z=(j+hash2(i+7,j))*size,d=Math.hypot(x-cx,z-cz);
    const c=P.coverAt(x,z,cv),wood=c[2]>0.55,green=c[1]>0.55&&c[0]<0.35;if(!wood&&!green)return;
    const y=P.heightAt(x,z);if(y<1.3)return;
    const gi=Math.floor((x-WORLD.x0)/4),gj=Math.floor((z-WORLD.z0)/4);if(P.road[2*(gj*1920+gi)]>190)return;if(wood&&pathDist(x,z)<(size===4?3.4:1.9))return;
    let kind,s;
    if(size===4){   // bigger things
      if(!wood||d>Q.under)return;kind=h<0.6?0:h<0.72?1:-1;if(kind<0)return;s=0.6+hash2(i+3,j+5)*(kind?0.7:0.9);
    }else{
      if(d>Q.grass)return;const patch=valueNoise2(x/9,z/9,77);
      if(wood){if(h>0.55)return;kind=h<0.07?0:2;s=h<0.07?0.45:0.55+h*0.8}
      else{if(h>0.35+patch*0.6)return;kind=patch>0.62&&h<0.25?3:2;s=0.55+hash2(i+1,j+1)*0.7}
    }
    out.push([x,y-0.03,z,s,h*40,hash2(i,j+31),1,0,kind]);
  };
  const gather=(cx,cz)=>{
    nearList.length=midList.length=0;center.set(cx,cz);U.uNear.value.set(cx,cz,Q.mid);
    const r=Math.ceil(Q.mid/HC),a=Math.floor(cx/HC),b=Math.floor(cz/HC);
    for(let i=a-r;i<=a+r;i++)for(let j=b-r;j<=b+r;j++)for(const t of hash.get(hkey(i,j))||[]){const d=Math.hypot(D[t*8]-cx,D[t*8+2]-cz);if(d<Q.near)nearList.push(t);else if(d<Q.mid)midList.push(t)}
    for(const B of shadowB)B.n=0;
    for(const t of nearList)shadowB[V[t]].push(D,t*8);
    for(const t of midList)if(Math.hypot(D[t*8]-cx,D[t*8+2]-cz)<Q.near+45)shadowB[V[t]].push(D,t*8);
    for(const B of shadowB)B.end();
    under=[];
    for(const [size,R] of [[4,Q.under],[1.6,Q.grass]])for(let i=Math.floor((cx-R)/size);i<=(cx+R)/size;i++)for(let j=Math.floor((cz-R)/size);j<=(cz+R)/size;j++)grow(i,j,size,under,cx,cz);
  };
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere();
  const stats={near:0,mid:0,under:0,tris:0};
  const update=(eye,cam)=>{
    if(Math.hypot(eye.x-center.x,eye.z-center.y)>6)gather(eye.x,eye.z);
    if(cam){pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm)}
    const seen=(x,y,z,r)=>!cam||(sp.center.set(x,y,z),sp.radius=r,fr.intersectsSphere(sp));
    for(const B of nearB)B.n=0;for(const B of midB)B.n=0;for(const B of small)B.n=0;
    for(const [list,batches] of [[nearList,nearB],[midList,midB]])for(const t of list){const o=t*8,s=D[o+3];if(seen(D[o],D[o+1]+5*s,D[o+2],7*s))batches[V[t]].push(D,o)}
    for(const u of under)if(seen(u[0],u[1]+0.6,u[2],2)){rec.set(u);small[u[8]].push(rec,0)}
    stats.tris=0;stats.near=stats.mid=stats.under=0;
    for(const [batches,key] of [[nearB,'near'],[midB,'mid'],[small,'under']])for(const B of batches){B.end();stats[key]+=B.n;stats.tris+=B.n*B.tris}
  };
  return {
    group,shadowGroup,update,stats,materials:[mat,farMat],
    addTo(scene,shadowScene){scene.add(group);shadowScene.add(shadowGroup)},
    dispose(){for(const g of geos)g.dispose();for(const m of mats)m.dispose();atlas.dispose();group.removeFromParent();shadowGroup.removeFromParent()},
  };
}
