// The still wood log cabin (cabin-local: door faces +z, y=0 is the floor, terrain is `rise` below the porch front).
// Everything opaque shares one shader program: aP is a fixed cabin-space point for the noise (moving parts never swim),
// aTex is (grain u, grain v, piece seed, surface mode) and aMoss asks for moss. The wood has no shadow maps, so shade is baked in.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {HASH31,VNOISE3} from '../lib/glsl.js';
import {painted,glow as basic} from '../lib/materials.js';
import {drain} from '../sculpt.js';

export const CABIN={w:9.0,d:7.6,wall:0.32,wallH:3.0,ridge:6.2,doorX:-1.3,doorW:1.4,doorH:2.3,porchD:2.6,stepsD:1.8,stepsW:2.2};

const BARK=0,END=1,MORTAR=2,STONE=3,PLANK=4,IRON=5,GLOW=6,CHINK=7;
const WIN={w:1.0,y0:0.95,y1:2.05,front:[1.0,3.0],sideZ:-3.6};
const LOG_TONES=[0xa07a52,0x8f6c47,0xae8a62,0x857054,0x9b7c58,0xb09066,0x968674];
const STONES=[0xaaa294,0x8f8a80,0xbcb09c,0x7b7872,0xa79880,0x999c92];
const SHAKES=[0x85745e,0x74665a,0x94836a,0x665847,0x8d7f6c,0x7a6a52,0x9c8c72];
const LANTERN=[CABIN.doorX+1.15,2.02,0.3];

const v3=(x,y,z)=>new THREE.Vector3(x,y,z);
const tmpC=new THREE.Color();

/* ---------------- geometry buffer ---------------- */
function Buf(rand){
  // one growing interleaved array: position 3, normal 3, color 3, aTex 4, aMoss 1
  const F=14,idx=[];let d=new Float32Array(F*1024),count=0;
  const pick=a=>a[Math.floor(rand()*a.length)];
  function vert(p,n,c,u,v,s,mode,m=0){
    let i=count*F;
    if(i===d.length){const g=new Float32Array(i*2);g.set(d);d=g}
    d[i++]=p.x;d[i++]=p.y;d[i++]=p.z;d[i++]=n.x;d[i++]=n.y;d[i++]=n.z;d[i++]=c.r;d[i++]=c.g;d[i++]=c.b;d[i++]=u;d[i++]=v;d[i++]=s;d[i++]=mode;d[i]=m;
    return count++;
  }
  const shade=(hex,k=1)=>new THREE.Color(hex).multiplyScalar(k);
  // flat polygon, counter-clockwise seen from its front; uAxis is the grain direction
  function poly(pts,c,mode,uAxis,s=rand()*40,m=0){
    const n=v3(0,0,0);
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];n.x+=(a.y-b.y)*(a.z+b.z);n.y+=(a.z-b.z)*(a.x+b.x);n.z+=(a.x-b.x)*(a.y+b.y)}
    n.normalize();
    const u=uAxis?uAxis.clone():v3(1,0,0);u.addScaledVector(n,-u.dot(n));
    if(u.lengthSq()<1e-4)u.set(0,1,0).addScaledVector(n,-n.y);
    u.normalize();const w=v3(0,0,0).crossVectors(n,u);
    const base=pts.map(p=>vert(p,n,c,p.dot(u),p.dot(w),s,mode,m));
    for(let i=1;i<pts.length-1;i++)idx.push(base[0],base[i],base[i+1]);
  }
  // box from a center and three half-axes; the grain runs along the longest one
  function obox(c,ax,ay,az,hex,mode=PLANK,{k=1,m=0,skip=''}={}){
    if(ax.clone().cross(ay).dot(az)<0)az=az.clone().negate();
    const color=shade(hex,k),s=rand()*40,long=[ax,ay,az].reduce((a,b)=>b.lengthSq()>a.lengthSq()?b:a).clone().normalize();
    const P=(i,j,l)=>c.clone().addScaledVector(ax,i).addScaledVector(ay,j).addScaledVector(az,l);
    const faces={X:[P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1)],x:[P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1)],
      Y:[P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1)],y:[P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1)],
      Z:[P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1)],z:[P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1)]};
    for(const f in faces)if(!skip.includes(f))poly(faces[f],color,mode,long,s,m);
  }
  const box=(x,y,z,sx,sy,sz,hex,mode,o)=>obox(v3(x,y,z),v3(sx/2,0,0),v3(0,sy/2,0),v3(0,0,sz/2),hex,mode,o);
  // square-section timber from a to b
  function beam(a,b,w,h,hex,mode,o){
    const d=b.clone().sub(a),l=d.length();d.normalize();
    const side=Math.abs(d.y)>0.98?v3(1,0,0):v3(0,1,0).cross(d).normalize(),up=d.clone().cross(side);
    obox(a.clone().add(b).multiplyScalar(.5),d.multiplyScalar(l/2),up.multiplyScalar(h/2),side.multiplyScalar(w/2),hex,mode,o);
  }
  // a round, slightly crooked log with sawn ends
  function log(a,b,r,{n=10,segs,hex=pick(LOG_TONES),k=1,bend=0.012,rough=0.06,mode=BARK,caps='ab',endHex=0xb89466,m=0,groove=0.4,taper=0}={}){
    const d=b.clone().sub(a),len=d.length();d.normalize();
    const e1=Math.abs(d.y)>0.9?v3(1,0,0):v3(0,1,0).cross(d).normalize(),e2=d.clone().cross(e1).normalize();
    segs=segs??Math.max(1,Math.round(len/0.8));
    const s=rand()*40,color=shade(hex,k*(0.9+rand()*0.2)),ph=rand()*TAU,ph2=rand()*TAU,rings=[],radii=[];
    for(let j=0;j<=segs;j++){
      const f=j/segs,ctr=a.clone().addScaledVector(d,len*f),sw=Math.sin(f*Math.PI)*bend,ring=[];
      ctr.addScaledVector(e1,sw*Math.cos(ph)).addScaledVector(e2,sw*Math.sin(ph));
      const rj=r*(1+(rand()-0.5)*rough*2)*(1-taper*f);radii.push([ctr,rj]);
      for(let i=0;i<=n;i++){
        const t=i/n*TAU,dir=e1.clone().multiplyScalar(Math.cos(t)).addScaledVector(e2,Math.sin(t));
        const lump=1+rough*0.6*Math.sin(t*3+ph2+f*5);
        const c=color.clone().multiplyScalar(1-groove*(dir.y<0?1.25:0.45)*Math.pow(Math.abs(dir.y),2));
        ring.push(vert(ctr.clone().addScaledVector(dir,rj*lump),dir,c,len*f,t*r,s,mode,m));
      }
      rings.push(ring);
    }
    for(let j=0;j<segs;j++)for(let i=0;i<n;i++){
      const p=rings[j][i],q=rings[j][i+1],u=rings[j+1][i+1],w=rings[j+1][i];
      idx.push(p,q,u,p,u,w);
    }
    for(const [end,sign] of [['a',-1],['b',1]]){
      if(!caps.includes(end))continue;
      const [ctr,rj]=radii[end==='a'?0:segs],nn=d.clone().multiplyScalar(sign),ec=shade(endHex,k*(0.85+rand()*0.25)),bark=color.clone().multiplyScalar(0.85);
      const es=rand()*40,edge=[],lip=[];
      const mid=vert(ctr.clone().addScaledVector(nn,0.004),nn,ec,0,0,es,END,m);
      for(let i=0;i<=n;i++){
        const t=i/n*TAU,cs=Math.cos(t),sn=Math.sin(t),lump=1+rough*0.6*Math.sin(t*3+ph2+(end==='a'?0:5));
        const dir=e1.clone().multiplyScalar(cs).addScaledVector(e2,sn),rr=rj*lump;
        edge.push(vert(ctr.clone().addScaledVector(dir,rr*0.86).addScaledVector(nn,0.004),nn,ec,cs*rr*0.86,sn*rr*0.86,es,END,m));
        lip.push(ctr.clone().addScaledVector(dir,rr));
      }
      for(let i=0;i<n;i++){
        if(sign>0)idx.push(mid,edge[i],edge[i+1]);else idx.push(mid,edge[i+1],edge[i]);
        const t=(i+.5)/n*TAU,bn=nn.clone().multiplyScalar(1.6).addScaledVector(e1,Math.cos(t)).addScaledVector(e2,Math.sin(t)).normalize();
        const inner=j=>{const t2=j/n*TAU,rr=rj*(1+rough*0.6*Math.sin(t2*3+ph2+(end==='a'?0:5)))*0.86;return ctr.clone().addScaledVector(e1,Math.cos(t2)*rr).addScaledVector(e2,Math.sin(t2)*rr).addScaledVector(nn,0.004)};
        const q=[lip[i],lip[i+1],inner(i+1),inner(i)].map((p,x)=>vert(p,bn,bark,x<2?0:0.03,(x===1||x===2?i+1:i)/n*TAU*r,s,mode,m));
        if(sign>0)idx.push(q[0],q[1],q[2],q[0],q[2],q[3]);else idx.push(q[0],q[2],q[1],q[0],q[3],q[2]);
      }
    }
  }
  // a fitted fieldstone: an irregular cushion standing out of a face (u across, w up, n out)
  function stone(c,n,w,h,depth,hex=pick(STONES),{m=0,sides=7,k=1}={}){
    const up=Math.abs(n.y)>0.9?v3(0,0,-1):v3(0,1,0),u=up.clone().cross(n).normalize(),wv=n.clone().cross(u);
    const color=shade(hex,k*(0.68+rand()*0.5)),s=rand()*40,ph=rand()*TAU,outer=[],inner=[],base=[];
    for(let i=0;i<sides;i++){
      const t=ph+(i+(rand()-.5)*.75)/sides*TAU,cs=Math.cos(t),sn=Math.sin(t);
      const q=Math.pow(Math.pow(Math.abs(cs),3.5)+Math.pow(Math.abs(sn),3.5),-1/3.5);
      const x=cs*q*w/2*(0.82+rand()*.3),y=sn*q*h/2*(0.84+rand()*.28),at=(f,z)=>c.clone().addScaledVector(u,x*f).addScaledVector(wv,y*f).addScaledVector(n,z);
      base.push(at(1.04,-0.03));outer.push(at(0.95,depth*0.55));inner.push(at(0.62,depth*(0.85+rand()*.3)));
    }
    const top=c.clone().addScaledVector(n,depth*(1+rand()*.25));
    const rows=[base,outer,inner].map((row,r)=>row.map((p,i)=>{
      const nn=p.clone().sub(c);nn.addScaledVector(n,-nn.dot(n)).normalize().multiplyScalar([1,0.75,0.3][r]).addScaledVector(n,[0.15,0.8,1][r]).normalize();
      return vert(p,nn,color.clone().multiplyScalar([0.5,0.9,1][r]),p.dot(u),p.dot(wv),s,STONE,m);
    }));
    const t=vert(top,n,color,top.dot(u),top.dot(wv),s,STONE,m);
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      for(const r of [0,1])idx.push(rows[r][i],rows[r][j],rows[r+1][j],rows[r][i],rows[r+1][j],rows[r+1][i]);
      idx.push(rows[2][i],rows[2][j],t);
    }
  }
  function shadeAll(bake,from,to){
    for(let i=from*F;i<to*F;i+=F){
      const r=bake(d[i],d[i+1],d[i+2],d[i+3],d[i+4],d[i+5],d[i+12]);
      d[i+6]*=r[0];d[i+7]*=r[0];d[i+8]*=r[0];d[i+13]=Math.max(d[i+13],r[1]);
    }
  }
  // the same baking a slice at a time, for a big buffer; geometry() without `bake` then only packs it
  function* shadeSteps(bake){for(let i=0;i<count;i+=4000){shadeAll(bake,i,Math.min(count,i+4000));yield}}
  function geometry(bake){
    const g=new THREE.BufferGeometry(),part=(at,n)=>{
      const a=new Float32Array(count*n);
      for(let i=0,j=at,k=0;i<count;i++,j+=F)for(let c=0;c<n;c++)a[k++]=d[j+c];
      return new THREE.BufferAttribute(a,n);
    };
    if(bake)shadeAll(bake,0,count);
    g.setAttribute('position',part(0,3));g.setAttribute('normal',part(3,3));g.setAttribute('color',part(6,3));
    g.setAttribute('aTex',part(9,4));g.setAttribute('aMoss',part(13,1));g.setAttribute('aP',part(0,3));
    g.setIndex(idx);
    return g;
  }
  return {poly,obox,box,beam,log,stone,geometry,shadeSteps,shade,pick,rand,count:()=>count};
}

/* ---------------- shader ---------------- */
function surfaceMaterial(){
  const m=painted({unique:true,roughness:0.86,metalness:0});
  const uni={uGlow:{value:0.7},uTime:{value:0}};
  m.userData.uni=uni;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uni);
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec4 aTex;attribute vec3 aP;attribute float aMoss;\nvarying vec4 vTex;varying vec3 vP;varying vec2 vMossN;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTex=aTex;vP=aP;vMossN=vec2(aMoss,normal.y);');
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>',`#include <common>
varying vec4 vTex;varying vec3 vP;varying vec2 vMossN;uniform float uGlow;uniform float uTime;
${HASH31}${VNOISE3}
float cbH=0.0,cbR=0.86,cbM=0.0;vec3 cbE=vec3(0.0);
float cbN(float u,float v,float s){return vnoise3(vec3(u,v,s));}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
{
  float md=floor(vTex.w+0.5),u=vTex.x,v=vTex.y,s=vTex.z;
  float px=max(length(fwidth(vP)),1e-4);
  float fine=1.0-smoothstep(0.006,0.03,px);
  vec3 c=diffuseColor.rgb;
  float big=vnoise3(vP*1.3),mid=vnoise3(vP*6.0+s);
  if(md<0.5){
    float warp=cbN(u*1.7,v*9.0,s)*1.6;
    float g=cbN(u*2.6,v*40.0+warp*3.0,s+3.0),g2=cbN(u*11.0,v*110.0,s+9.0);
    float check=smoothstep(0.69,0.75,cbN(u*0.9,v*48.0+warp*1.5,s+17.0))*smoothstep(0.35,0.6,cbN(u*2.3,v*3.0,s+21.0));
    float bk=smoothstep(0.62,0.73,cbN(u*2.0,v*6.0,s+31.0)*0.7+cbN(u*11.0,v*28.0,s)*0.3);
    float ridges=cbN(u*9.0,v*55.0,s+41.0);
    c*=0.84+0.32*g+(g2-0.5)*0.36*fine+(mid-0.5)*0.16;
    c=mix(c,vec3(dot(c,vec3(0.33)))*vec3(0.95,0.97,0.93),smoothstep(0.35,0.75,big)*0.55);
    c=mix(c,vec3(0.085,0.052,0.03)*(0.5+1.2*ridges),bk*0.68);
    c*=1.0-check*0.68;
    cbH=(g*0.006+g2*0.002*fine)-check*0.01+bk*(0.008+ridges*0.012);
  }else if(md<1.5){
    float r=length(vec2(u,v))+cbN(u*18.0,v*18.0,s)*0.012;
    float ring=abs(fract(r*(34.0+fract(s)*22.0)+cbN(u*11.0,v*11.0,s)*1.3+s)-0.5)*2.0;
    float late=smoothstep(0.55,0.95,ring)*(1.0-smoothstep(0.004,0.012,px));
    float a=atan(v,u);
    float crack=smoothstep(0.93,0.99,cbN(a*7.0,r*5.0,s+5.0))*smoothstep(0.01,0.05,r);
    c*=1.0-0.3*late;
    c*=mix(1.12,0.66,smoothstep(0.02,0.16,r+(cbN(u*9.0,v*9.0,s+2.0)-0.5)*0.09));
    c=mix(c,vec3(0.16,0.15,0.13),smoothstep(0.4,0.75,mid)*0.45);
    c*=1.0-crack*0.65;
    cbH=-late*0.0015-crack*0.008;
  }else if(md<2.5){
    float g=vnoise3(vP*22.0);
    c*=0.66+0.6*g*mid+0.36*big;
    cbH=g*0.012+mid*0.02;
  }else if(md<3.5){
    float g=vnoise3(vP*34.0+s),g2=vnoise3(vP*11.0+s*3.0);
    c*=0.66+0.42*mid+0.26*g2+(g-0.5)*0.45*fine;
    float lich=smoothstep(0.62,0.7,vnoise3(vP*4.2+s*7.0)*0.8+g*0.2);
    c=mix(c,mix(vec3(0.34,0.37,0.27),vec3(0.42,0.25,0.07),step(0.82,fract(s*0.37))),lich*0.55);
    cbH=g2*0.018+g*0.004*fine;cbR=0.93;
  }else if(md<4.5){
    float g=cbN(u*2.0,v*42.0+cbN(u*3.0,v*8.0,s)*4.0,s),g2=cbN(u*9.0,v*130.0,s+4.0);
    float split=smoothstep(0.72,0.8,cbN(u*1.3,v*30.0,s+13.0));
    c*=0.7+0.6*g+(g2-0.5)*0.34*fine;
    c=mix(c,vec3(dot(c,vec3(0.33)))*vec3(0.98,1.0,1.02),smoothstep(0.4,0.7,big)*0.5);
    c*=1.0-split*0.45;
    cbH=g*0.006+g2*0.002*fine-split*0.005;
  }else if(md<5.5){
    float rust=smoothstep(0.55,0.75,mid*0.6+vnoise3(vP*40.0)*0.4);
    c=mix(c,vec3(0.14,0.055,0.022),rust*0.7);
    cbR=mix(0.45,0.85,rust);cbM=mix(0.65,0.2,rust);
  }else if(md<6.5){
    float fl=0.9+0.1*sin(uTime*7.3+s*11.0)*sin(uTime*3.1+s);
    float soft=vnoise3(vP*vec3(2.6,1.7,2.6)+s);
    cbE=c*(0.2+soft*soft*2.6)*uGlow*fl*1.5;
    c=vec3(0.03,0.035,0.04)+c*0.08;cbR=0.16;cbH=vnoise3(vP*5.0)*0.004;
  }else{
    float g=vnoise3(vP*48.0),stain=smoothstep(0.42,0.72,vnoise3(vP*vec3(2.6,1.3,2.6)+9.0));
    float crack=smoothstep(0.72,0.8,vnoise3(vP*vec3(38.0,7.0,38.0)+mid*2.0))*smoothstep(0.4,0.7,vnoise3(vP*2.2+3.0));
    c*=0.68+0.48*mid+0.16*big+(g-0.5)*0.4*fine;
    c=mix(c,c*vec3(0.5,0.47,0.38),stain*0.8);
    c*=1.0-crack*0.55;
    cbH=g*0.004+mid*0.012-crack*0.006;cbR=0.96;
  }
  if(md<5.5){
    float mn=vnoise3(vP*3.1)*0.4+vnoise3(vP*13.0)*0.22+vnoise3(vP*1.15+17.0)*0.55-0.08;
    float mo=smoothstep(0.0,0.2,vMossN.x*(1.0+0.35*clamp(vMossN.y,-0.4,1.0))+mn-1.02);
    float tuft=vnoise3(vP*38.0);
    vec3 green=mix(vec3(0.028,0.055,0.01),vec3(0.14,0.2,0.038),vnoise3(vP*9.0)*0.6+tuft*0.4);
    c=mix(c,green,mo*0.93);
    cbH+=mo*(0.012+tuft*0.012*fine);cbR=mix(cbR,1.0,mo);
  }
  diffuseColor.rgb=c;
}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=cbR;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=cbM;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{
  vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);
  float det=dot(sx,r1)*faceDirection;
  vec3 gr=sign(det)*(dFdx(cbH)*r1+dFdy(cbH)*r2);
  vec3 bent=abs(det)*normal-gr;
  if(det*det>1e-30&&dot(bent,bent)>0.01*det*det)normal=normalize(bent); // never normalize a (near) zero vector: NaN blooms into black blocks
}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{
  float md_fill=0.07+0.16*clamp(-dot(normal,normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)),0.0,1.0);
  vec3 ld=vP-vec3(${LANTERN.map(n=>n.toFixed(2)).join(',')});
  totalEmissiveRadiance+=cbE+diffuseColor.rgb*(md_fill)+diffuseColor.rgb*vec3(1.0,0.55,0.2)*uGlow*0.7/(1.0+5.0*dot(ld,ld))*step(-0.05,vP.z);
}`);
  };
  m.customProgramCacheKey=()=>'cabinSurface:1';
  return m;
}

// soft puffs for chimney smoke and door dust: one instanced draw, per-puff alpha
function puffs(count,hex){
  const geo=new THREE.IcosahedronGeometry(1,1),alpha=new THREE.InstancedBufferAttribute(new Float32Array(count),1);
  geo.setAttribute('aAlpha',alpha);
  const mat=basic({unique:true,color:hex,transparent:true,depthWrite:false});
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aAlpha;varying float vA;varying vec3 vN,vV,vQ;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvA=aAlpha;vQ=position+instanceMatrix[3].xyz*3.0;vN=normalize(normalMatrix*mat3(instanceMatrix)*position);vV=-mvPosition.xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vA;varying vec3 vN,vV,vQ;\n${HASH31}${VNOISE3}`)
      .replace('#include <opaque_fragment>','diffuseColor.a*=vA*pow(abs(dot(normalize(vN),normalize(vV))),2.2)*(0.35+1.3*vnoise3(vQ*2.3));\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey=()=>'cabinPuff:1';
  const mesh=new THREE.InstancedMesh(geo,mat,count);
  mesh.frustumCulled=false;mesh.renderOrder=2;
  return {mesh,alpha,geo,mat};
}

/* ---------------- the cabin ---------------- */
// built in one go by logCabinModel, or a piece at a time (one next() per idle slice) from logCabinSteps
export const logCabinModel=opts=>drain(logCabinSteps(opts));
export function* logCabinSteps({low=false,seed=0,rise=0.6}={}){
  const rand=mulberry32((seed*2654435761>>>0)+91);
  const out=Buf(rand),front=Buf(rand),door=Buf(rand),bar=Buf(rand);
  const jit=a=>(rand()-0.5)*2*a;
  const N=low?6:10,C=CABIN,W=C.w/2,D=C.d,P=C.porchD,DX=C.doorX;
  const COURSE=0.27,R=0.155,ground=-rise;

  /* ---- log walls ---- */
  const cut=(a,b,holes)=>{let parts=[[a,b]];for(const [h0,h1] of holes)parts=parts.flatMap(([p,q])=>h1<=p||h0>=q?[[p,q]]:[[p,h0],[h1,q]].filter(([x,y])=>y-x>0.05));return parts};
  const winHoles=(y,list,pad)=>y>WIN.y0-0.09&&y<WIN.y1+0.02?list.map(c=>[c-WIN.w/2-pad,c+WIN.w/2+pad]):[];
  const frontHoles=y=>[...(y<C.doorH+0.05?[[DX-C.doorW/2-0.16,DX+C.doorW/2+0.16]]:[]),...winHoles(y,WIN.front,0.07)];
  // a wall runs along x (axis 'x', at z=c) or along z (at x=c)
  function wall(buf,axis,c,from,to,courses,y0,holes){
    const P3=(t,y)=>axis==='x'?v3(t,y,c):v3(c,y,t);
    for(let i=0;i<courses;i++){
      const y=y0+i*COURSE;
      for(const [a,b] of cut(from+jit(0.05),to+jit(0.05),holes(y))){
        const capA=a<from+0.2,capB=b>to-0.2;
        buf.log(P3(a,y+jit(0.008)),P3(b,y+jit(0.008)),R+jit(0.008),{n:N,segs:Math.max(1,Math.round((b-a)/(low?1.6:0.9))),rough:0.045,caps:(capA?'a':'')+(capB?'b':''),endHex:0xc09a68});
      }
    }
    // chinking: a pale bed recessed behind each joint
    for(let i=0;i<courses-1;i++){
      const y=y0+(i+0.5)*COURSE;
      for(const [a,b] of cut(from+0.27,to-0.27,holes(y))){
        const sz=[b-a,0.11,0.228];
        buf.box(...P3((a+b)/2,y+jit(0.006)).toArray(),...(axis==='x'?sz:[sz[2],sz[1],sz[0]]),0xb3a68c,CHINK,{skip:axis==='x'?'xX':'zZ',k:0.92+rand()*0.14});
      }
    }
  }
  wall(front,'x',-0.16,-W-0.25,W+0.25,11,0.135,frontHoles);
  yield;
  wall(out,'x',-D+0.16,-W-0.25,W+0.25,11,0.135,()=>[]);
  for(const sx of [-1,1]){yield;wall(out,'z',sx*(W-0.16),-D-0.25,0.25,12,0,y=>winHoles(y,[WIN.sideZ],0.07))}
  // wall plates carrying the rafters
  front.box(0,3.04,-0.16,C.w-0.3,0.12,0.26,0x5e452e,PLANK);
  out.box(0,3.04,-D+0.16,C.w-0.3,0.12,0.26,0x5e452e,PLANK);

  yield;
  /* ---- door frame ---- */
  const dl=DX-C.doorW/2,dr=DX+C.doorW/2;
  for(const [x,sx] of [[dl-0.09,-1],[dr+0.09,1]]){
    front.box(x,1.19,-0.16,0.18,2.42,0.42,0x5a3f28,PLANK,{k:1+jit(0.08)});
    for(const y of [0.3,1.2,2.1])front.box(x+sx*0.02,y,0.055,0.04,0.04,0.02,0x2e2c29,IRON);
  }
  front.box(DX,C.doorH+0.12,-0.14,C.doorW+0.56,0.24,0.46,0x4f3722,PLANK);
  front.box(DX,-0.02,-0.1,C.doorW+0.02,0.06,0.56,0x55402c,PLANK,{k:0.9});

  yield;
  /* ---- windows ---- */
  // frame, warm panes and mullions; `n` points out of the wall, `u` runs along it
  function windowAt(buf,c,u,n){
    const at=(a,y,z)=>c.clone().addScaledVector(u,a).addScaledVector(n,z).setY(y);
    const bx=(a,y,z,su,sy,sn,hex,mode,o)=>buf.obox(at(a,y,z),u.clone().multiplyScalar(su/2),v3(0,sy/2,0),n.clone().multiplyScalar(sn/2),hex,mode,o);
    const H=WIN.y1-WIN.y0,cy=(WIN.y0+WIN.y1)/2;
    bx(0,WIN.y0-0.065,0.01,WIN.w+0.28,0.13,0.42,0x6a4c30,PLANK);
    bx(0,WIN.y1+0.075,0.0,WIN.w+0.28,0.15,0.38,0x54391f,PLANK);
    for(const s of [-1,1])bx(s*(WIN.w/2+0.055),cy,0,0.11,H,0.36,0x5a3f28,PLANK);
    for(const a of [-1,1])for(const b of [-1,1])bx(a*0.25,cy+b*H/4,0,0.47,H/2-0.04,0.02,0xffa445,GLOW);
    // tied-back curtains in folds, one layer each side of the glass
    const facing=Math.sign(n.z*u.x-n.x*u.z),folds=low?2:4;
    for(const s of [-1,1])for(const face of [1,-1])for(let i=0;i<folds;i++){
      const f=i/folds,g=(i+1)/folds,w=(k,y,t)=>at(s*(0.5-k*t),y,face*(0.013+0.001*i));
      const shade=buf.shade(0x6e2a1c,i%2?0.42:0.7);
      for(const [y0,y1,t0,t1] of [[cy-0.1,WIN.y1,0.11,0.34],[WIN.y0,cy-0.1,0.19,0.11]]){
        const q=[w(f,y1,t1),w(f,y0,t0),w(g,y0,t0),w(g,y1,t1)];
        buf.poly(s*face*facing>0?q.reverse():q,shade,GLOW,v3(0,1,0));
      }
    }
    bx(0,cy,0,0.05,H,0.06,0x4a3320,PLANK);bx(0,cy,0,WIN.w,0.05,0.064,0x4a3320,PLANK);
    for(const s of [-1,1]){bx(s*(WIN.w/2-0.025),cy,0,0.05,H,0.07,0x4a3320,PLANK);bx(0,cy+s*(H/2-0.025),0,WIN.w-0.1,0.05,0.07,0x4a3320,PLANK)}
  }
  for(const x of WIN.front)windowAt(front,v3(x,0,-0.16),v3(1,0,0),v3(0,0,1));
  for(const s of [-1,1])windowAt(out,v3(s*(W-0.16),0,WIN.sideZ),v3(0,0,-s),v3(s,0,0));

  yield;
  /* ---- shutters: leaves stored shut, swung on the CPU when `shut` changes ---- */
  function shutterSet(windows,inner){
    const buf=Buf(rand),parts=[];
    const mark=(info,f)=>{const a=buf.count();f();parts.push({a,b:buf.count(),...info})};
    for(const {c,u,n} of windows){
      const off=inner?-0.21:0.24,at=(a,y,z)=>c.clone().addScaledVector(u,a).addScaledVector(n,off+z*(inner?-1:1)).setY(y);
      const bx=(a,y,z,su,sy,sn,hex,mode,o)=>buf.obox(at(a,y,z),u.clone().multiplyScalar(su/2),v3(0,sy/2,0),n.clone().multiplyScalar(sn/2),hex,mode,o);
      const lw=0.545,y0=WIN.y0-0.01,y1=WIN.y1+0.03,cy=(y0+y1)/2,H=y1-y0,sign=inner?-1:1;
      for(const s of [-1,1]){
        const fold=!inner&&s<0?0.05:0,hinge=at(s*lw,0,-0.02+fold);   // neighbors' leaves lap, one over the other
        mark({hinge,dir:s*sign*Math.sign(n.z*u.x-n.x*u.z),open:inner?2.95:2.92},()=>{
          const pw=lw/3;
          for(let i=0;i<3;i++)bx(s*(lw-pw*(i+0.5)),cy+jit(0.008),fold,pw-0.008,H+jit(0.02),0.04,inner?0x6b4f33:0x5d6a4e,PLANK,{k:0.85+rand()*0.3});
          for(const y of [y0+0.17,y1-0.17])bx(s*lw/2,y,0.032+fold,lw-0.05,0.11,0.025,inner?0x4e3822:0x4a543e,PLANK);
          if(!inner)for(const y of [y0+0.17,y1-0.17])bx(s*lw/2,y,-0.028+fold,lw-0.07,0.08,0.02,0x4a543e,PLANK);   // the side that shows when open
          buf.beam(at(s*(lw-0.05),y0+0.23,0.028+fold),at(s*0.05,y1-0.23,0.028+fold),0.022,0.08,inner?0x4e3822:0x4a543e,PLANK);
          for(const y of [y0+0.17,y1-0.17]){bx(s*(lw-0.17),y,0.05+fold,0.34,0.035,0.012,0x292724,IRON);bx(s*lw,y,0.028+fold,0.035,0.11,0.04,0x292724,IRON)}
        });
      }
      mark({bar:true},()=>{
        bx(0,cy,0.13,lw*2+0.14,0.11,0.07,0x3f2b19,PLANK);
        for(const s of [-1,1]){bx(s*(lw-0.08),cy-0.02,0.145,0.05,0.17,0.075,0x292724,IRON)}
      });
    }
    return {buf,parts};
  }
  const winFrames=[...WIN.front.map(x=>({c:v3(x,0,-0.16),u:v3(1,0,0),n:v3(0,0,1)})),...[-1,1].map(s=>({c:v3(s*(W-0.16),0,WIN.sideZ),u:v3(0,0,-s),n:v3(s,0,0)}))];
  const shutOut=shutterSet(winFrames,false),shutIn=shutterSet(winFrames.slice(0,2),true);

  yield;
  /* ---- front door (cabin coords; its group pivots at the hinge) ---- */
  const HZ=-0.27,DZ=-0.215;
  {
    const n=6,pw=(C.doorW-0.02)/n;
    for(let i=0;i<n;i++)door.box(dl+0.01+pw*(i+0.5),C.doorH/2+0.01,DZ,pw-0.012,C.doorH-0.03,0.085,0x684a2e,PLANK,{k:0.78+rand()*0.4});
    door.box(DX,C.doorH/2,DZ-0.01,C.doorW-0.06,C.doorH-0.08,0.04,0x23180f,PLANK);
    const front_=DZ+0.05,back=DZ-0.06;
    for(const y of [0.34,1.17,1.98]){
      door.box(dl+0.53,y,front_,1.02,0.085,0.02,0x2b2926,IRON);
      door.poly([v3(dl+1.04,y-0.075,front_+0.011),v3(dl+1.2,y,front_+0.011),v3(dl+1.04,y+0.075,front_+0.011)],door.shade(0x2b2926),IRON);
      door.box(dl+0.04,y,front_,0.09,0.17,0.035,0x262421,IRON);
      for(let x=0.15;x<1.0;x+=0.21)door.box(dl+x,y,front_+0.018,0.032,0.032,0.018,0x55504a,IRON);
      door.box(DX,y,back,C.doorW-0.1,0.16,0.035,0x4a3420,PLANK);
    }
    for(const [a,b] of [[0.34,1.17],[1.17,1.98]])door.beam(v3(dl+0.12,a+0.08,back),v3(dr-0.12,b-0.08,back),0.035,0.13,0x4a3420,PLANK);
    // ring handle on a back plate
    const hx=dr-0.19,hy=1.08;
    door.box(hx,hy+0.04,front_,0.13,0.2,0.016,0x2b2926,IRON);
    for(let i=0;i<10;i++){const a=i/10*TAU,b=(i+1)/10*TAU,q=t=>v3(hx+Math.sin(t)*0.085,hy-0.045+Math.cos(t)*0.085,front_+0.045-Math.cos(t)*0.012);door.log(q(a),q(b),0.016,{n:5,segs:1,mode:IRON,hex:0x3a3631,caps:'',groove:0,bend:0,rough:0})}
    door.box(hx,hy+0.04,front_+0.025,0.035,0.035,0.05,0x3a3631,IRON);
  }
  // the bar dropped across the door from inside
  {
    bar.box(DX,1.28,-0.42,C.doorW+0.52,0.17,0.12,0x4d3520,PLANK);
    for(const x of [dl-0.1,dr+0.1]){
      bar.box(x,1.19,-0.44,0.1,0.05,0.18,0x2b2926,IRON);bar.box(x,1.3,-0.5,0.1,0.24,0.035,0x2b2926,IRON);
      bar.box(x,1.28,-0.38,0.14,0.3,0.03,0x2b2926,IRON);
    }
  }

  yield;
  /* ---- roof ---- */
  const RX=W+0.42,ridgeZ=-D/2,slope=(C.ridge-3.15)/(D/2),EAVE=0.36;
  const sag=(x,v)=>-0.13*Math.cos(clamp(x/RX,-1,1)*Math.PI/2)*(0.25+0.75*v)-0.025*Math.sin(x*2.3+seed)*v;
  // a point on a main slope: v 0 = eave, 1 = ridge; lift is measured off the deck
  const roofAt=(side,x,v,lift=0)=>{
    const z0=side>0?EAVE:-D-EAVE,z=lerp(z0,ridgeZ,v);
    return v3(x,C.ridge-Math.abs(z-ridgeZ)*slope+sag(x,v)+lift,z);
  };
  const PZ=P+0.34,porchAt=(x,v,lift=0)=>v3(x,lerp(2.43,2.87,v)-0.03*Math.cos(x/RX*Math.PI/2)*(1-v)+lift,lerp(PZ,0.02,v));
  function shakes(at,x0,x1,vLen,{moss,valley=0,flip=false,rowH=low?0.52:0.33,wide=low?0.6:0.31}){
    const rows=Math.round(vLen/rowH);
    // deck boards: seen from below, and through the gaps of missing shakes
    const nx=low?5:8,ny=low?3:8;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const a=lerp(x0,x1,i/nx),b=lerp(x0,x1,(i+1)/nx),c=j/ny,d=(j+1)/ny;
      let top=[at(a,c,0),at(b,c,0),at(b,d,0),at(a,d,0)],bot=[at(a,c,-0.06),at(a,d,-0.06),at(b,d,-0.06),at(b,c,-0.06)];
      if(flip){top.reverse();bot.reverse()}
      out.poly(top,out.shade(0x3a2c1e),PLANK,v3(1,0,0),j*7.3+i);
      out.poly(bot,out.shade(0xb8946a,0.66+0.34*((j*0.618+i*0.13)%1)),PLANK,v3(1,0,0),j*7.3+3);
    }
    for(let r=0;r<rows;r++){
      let x=x0-rand()*wide*0.6;
      const v0=r/rows,gone=rand();
      while(x<x1-0.04){
        const w=wide*(0.65+rand()*0.75),a=Math.max(x,x0),b=Math.min(x+w-0.012,x1);x+=w;
        if(b-a<0.06)continue;
        if(r>0&&r<rows-1&&rand()<0.012)continue;
        const slip=rand()<0.025?-0.35:0;
        const lo=v0-(0.008+rand()*0.3-slip*-1)/rows*(r===0?0.5:1),lo2=lo+jit(0.16)/rows,hi=Math.min(1,v0+1.3/rows);
        const lift=0.052+rand()*0.022,curl=rand()<0.12?0.03:0;
        const color=out.shade(out.pick(SHAKES),0.82+rand()*0.34+(gone>0.8?-0.1:0));
        const m=clamp(moss(v0,(a+b)/2)+valley*smoothstep(0.55,0,Math.min((a+b)/2-x0,x1-(a+b)/2)),0,1);
        const mid=lerp(a,b,0.35+rand()*0.3),lm=Math.min(lo,lo2)+jit(0.1)/rows;
        let top=[at(a,lo,lift+curl),at(mid,lm,lift+0.004),at(b,lo2,lift),at(b,hi,0.008),at(a,hi,0.008)];
        let butt=[[at(a,lo,0.004),at(mid,lm,0.004),top[1],top[0]],[at(mid,lm,0.004),at(b,lo2,0.004),top[2],top[1]]];
        let sides=[[at(b,lo2,0.004),at(b,hi,0.004),top[3],top[2]],[at(a,hi,0.004),at(a,lo,0.004),top[0],top[4]]];
        const s=rand()*40,up=top[4].clone().sub(top[0]);
        const emit=(q,c,u)=>out.poly(flip?q.slice().reverse():q,c,PLANK,u,s,m);
        emit(top,color,up);
        const dark=color.clone().multiplyScalar(0.55);
        for(const q of butt)emit(q,dark,v3(1,0,0));
        for(const q of sides)emit(q,dark,up);
      }
    }
  }
  const eaveMoss=side=>(v,x)=>smoothstep(0.5,0,v)*(side<0?0.6:0.4)+0.14+0.32*Math.max(0,Math.sin(x*1.3+side*2+seed)+0.4*Math.sin(x*3.7+side))*(1-v);
  const slopeLen=Math.hypot(D/2+EAVE,(D/2+EAVE)*slope);
  shakes((x,v,l)=>roofAt(1,x,v,l),-RX,RX,slopeLen,{moss:eaveMoss(1),valley:0.2});
  yield;
  shakes((x,v,l)=>roofAt(-1,x,v,l),-RX,RX,slopeLen,{moss:eaveMoss(-1),flip:true});
  yield;
  shakes(porchAt,-W-0.22,W+0.22,PZ,{moss:(v,x)=>0.14+smoothstep(0.4,0,v)*0.2+smoothstep(0.6,1,v)*0.4+0.14*Math.sin(x*2.1+seed),valley:0.25});
  for(let i=0;i<(low?6:11);i++){
    const x=lerp(-W+0.1,W-0.1,i/(low?5:10));
    out.beam(porchAt(x,0.02,-0.11),porchAt(x,0.99,-0.11),0.085,0.1,0x6d5238,PLANK);
  }
  // ridge: lapped cap boards down both sides and a peeled pole on top
  {
    const n=low?12:24;
    for(let i=0;i<n;i++){
      const a=lerp(-RX-0.04,RX+0.04,i/n),b=lerp(-RX-0.04,RX+0.04,(i+1)/n)+0.05;
      for(const side of [1,-1])out.beam(roofAt(side,a,0.955,0.092+jit(0.006)),roofAt(side,b,0.955,0.11),0.46,0.035,out.pick(SHAKES),PLANK,{m:0.25,k:0.75});
    }
    const seg=low?4:8;
    for(let i=0;i<seg;i++){
      const a=lerp(-RX-0.12,RX+0.12,i/seg),b=lerp(-RX-0.12,RX+0.12,(i+1)/seg);
      out.log(roofAt(1,a,1,0.1),roofAt(1,b,1,0.1),0.09,{n:N-2,segs:1,caps:(i?'':'a')+(i===seg-1?'b':''),hex:0x6b533a,bend:0,m:0.35,groove:0});
    }
  }
  // rafter tails, fascia and barge boards
  for(let x=-RX+0.2;x<RX;x+=(2*RX-0.4)/10)for(const side of [-1]){
    const a=roofAt(side,x,0.015,-0.12),b=roofAt(side,x,0.2,-0.12);
    out.log(a,b,0.062,{n:low?5:7,segs:1,caps:'a',hex:0x5d452e,endHex:0xa98458,groove:0});
  }
  for(const x of [-RX+0.02,RX-0.02]){
    for(const side of [1,-1])out.beam(roofAt(side,x,-0.015,0),roofAt(side,x,1.005,0),0.055,0.2,0x55402b,PLANK,{m:0.25});
    out.beam(porchAt(x<0?-W-0.21:W+0.21,-0.01,-0.02),porchAt(x<0?-W-0.21:W+0.21,1,-0.02),0.05,0.16,0x55402b,PLANK,{m:0.2});
    for(const s of [-1,1])out.log(v3(x-Math.sign(x)*0.12,C.ridge-0.3+sag(x,1),ridgeZ+s*0.34),v3(x+Math.sign(x)*0.05,C.ridge-0.3+sag(x,1),ridgeZ+s*0.34),0.07,{n:N-2,segs:1});
  }

  yield;
  /* ---- gables: board and batten with a round attic window ---- */
  for(const s of [-1,1]){
    const X=s*(W-0.16),y0=3.05,top=z=>Math.max(y0,C.ridge-Math.abs(z-ridgeZ)*slope-0.11+sag(X,1-Math.abs(z-ridgeZ)/(D/2+EAVE)));
    const n=low?18:30,bw=(D-0.1)/n;
    for(let i=0;i<n;i++){
      const z0=-D+0.05+bw*i+0.008,z1=z0+bw-0.016,zm=(z0+z1)/2,x=X+s*(0.02+jit(0.012)),x2=x-s*0.09,bot=y0-0.08-rand()*0.07;
      const pts=[[z0,bot],[z1,bot],[z1,top(z1)],[zm,top(zm)],[z0,top(z0)]];
      const f=pts.map(([z,y])=>v3(x,y,z)),b=pts.map(([z,y])=>v3(x2,y,z));
      const color=out.shade(0x9a7e5c,0.75+rand()*0.45);
      out.poly(s>0?f.slice().reverse():f,color,PLANK,v3(0,1,0));
      out.poly(s>0?b:b.slice().reverse(),color,PLANK,v3(0,1,0));
      for(const [j,k] of [[0,1],[1,2],[4,0]]){const q=[f[j],f[k],b[k],b[j]];out.poly(s>0?q:q.reverse(),color,PLANK,v3(0,1,0))}
      if(i&&!low&&top(z0)-y0>0.2&&!(Math.abs(z0-ridgeZ)<0.45))out.box(x+s*0.016,(y0+top(z0)-0.02)/2,z0-0.008,0.022,top(z0)-y0-0.04,0.055,0x55402b,PLANK,{k:0.8+rand()*0.35,skip:s>0?'x':'X'});
    }
    out.log(v3(X+s*0.06,y0-0.02,-D-0.12),v3(X+s*0.06,y0-0.02,0.12),0.11,{n:N,segs:6});
    const cy=4.5,cx=X+s*0.075,m=12,pt=(a,r,d=0)=>v3(cx+s*d,cy+Math.sin(a)*r,ridgeZ+Math.cos(a)*r);
    const disc=Array.from({length:m},(_,i)=>pt(i/m*TAU*-s,0.34,0.01));
    out.poly(disc,out.shade(0xe08a38,0.75),GLOW,v3(0,0,1),3);
    for(let i=0;i<m;i++)out.log(pt(i/m*TAU,0.38,0.03),pt((i+1)/m*TAU,0.38,0.03),0.065,{n:5,segs:1,caps:'',hex:0x4e3823,groove:0,bend:0,rough:0.02});
    out.box(cx+s*0.03,cy,ridgeZ,0.035,0.68,0.045,0x3c2a19,PLANK);out.box(cx+s*0.032,cy,ridgeZ,0.033,0.045,0.68,0x3c2a19,PLANK);
  }

  yield;
  /* ---- porch ---- */
  {
    const n=low?26:40,pw=C.w/n;
    for(let i=0;i<n;i++){
      const x=-W+pw*(i+0.5),end=P+jit(0.045);
      out.box(x,-0.035+jit(0.004),(end+0.0)/2+0.005,pw-0.016-rand()*0.012,0.07,end-0.01,0x80664a,PLANK,{k:0.72+rand()*0.46,m:x>2.5||x<-3.5?0.25:0.08});
    }
    out.log(v3(-W-0.08,-0.17,P-0.14),v3(W+0.08,-0.17,P-0.14),0.11,{n:N,segs:8,m:0.35});
    for(const x of [-W+0.1,W-0.1])out.log(v3(x,-0.18,0),v3(x,-0.18,P-0.05),0.1,{n:N,segs:3,m:0.35});
    // peeled posts, the beam they carry, knee braces
    const PX=[-W+0.14,DX-1.28,DX+1.28,2.05,W-0.14],pz=P-0.14,wood={hex:0xa98a62,endHex:0xc4a276,rough:0.05,mode:PLANK};
    out.log(v3(-W-0.2,2.33,pz),v3(W+0.2,2.33,pz),0.105,{...wood,n:N,segs:8,hex:0x8c7050});
    for(const x of PX){
      out.log(v3(x,-0.04,pz),v3(x,2.27,pz),0.092,{...wood,n:N,segs:4,taper:0.12,caps:'',groove:0,m:0});
      for(const s of [-1,1])if(Math.abs(x+s*0.5)<W&&!(x===DX-1.28&&s>0)&&!(x===DX+1.28&&s<0))out.log(v3(x+s*0.03,1.83+jit(0.03),pz),v3(x+s*0.5,2.29,pz),0.043,{...wood,n:low?5:7,segs:2,bend:0.035,caps:'',groove:0});
      else if(Math.abs(x+s*0.5)<W)out.log(v3(x+s*0.02,1.98,pz),v3(x+s*0.3,2.29,pz),0.04,{...wood,n:low?5:7,segs:2,bend:0.025,caps:'',groove:0});
    }
    // rails with crooked branch balusters, open at the steps
    const rail=(a,b)=>{
      const lift=y=>[a.clone().setY(y),b.clone().setY(y)],len=a.distanceTo(b);
      out.log(...lift(0.93),0.058,{...wood,n:N-2,segs:Math.max(2,Math.round(len)),hex:0x977a55,bend:0.02});
      out.log(...lift(0.14),0.04,{...wood,n:low?5:6,segs:2,hex:0x80684a,bend:0.015,caps:''});
      const k=Math.max(1,Math.round(len/(low?0.4:0.22)));
      for(let i=1;i<k;i++){
        const p=a.clone().lerp(b,i/k);
        out.log(v3(p.x+jit(0.035),0.15,p.z+jit(0.02)),v3(p.x+jit(0.035),0.91,p.z+jit(0.02)),0.025+jit(0.006),{n:5,segs:low?2:3,bend:0.075,rough:0.18,caps:'',mode:PLANK,hex:out.pick([0x8f7250,0x73593d,0x9d8260]),groove:0});
      }
    };
    rail(v3(PX[0],0,pz),v3(PX[1],0,pz));rail(v3(PX[2],0,pz),v3(PX[3],0,pz));rail(v3(PX[3],0,pz),v3(PX[4],0,pz));
    for(const x of [PX[0],PX[4]])rail(v3(x,0,0.06),v3(x,0,pz));
  }

  /* ---- steps: thick planks on two log stringers ---- */
  {
    const n=Math.max(2,Math.ceil(rise/0.2-1e-6)),riser=rise/n,run=C.stepsD/n,sw=C.stepsW;
    for(let i=1;i<=n;i++){
      const y=-riser*i+(i===n?0.025:0),z=P+run*(i-0.5),planks=run>0.45?2:1;
      for(let j=0;j<planks;j++){
        const d=run/planks;
        out.box(DX+jit(0.03),y-0.045,z-run/2+d*(j+0.5),sw+jit(0.04),0.09,d-0.014+(planks>1?0:0.03),0x8d7254,PLANK,{k:0.8+rand()*0.35,m:0.04+0.1*(i/n)});
      }
      for(const s of [-1,0,1])out.box(DX+s*(sw/2-0.1),(y-0.09+ground-0.1)/2,z-0.02,0.14,y-0.09-ground+0.1,run-0.04,0x4c3a29,PLANK,{m:0.35});
      out.box(DX,y-0.09-riser/2+0.02,z-run/2+0.04,sw-0.1,riser-0.05,0.03,0x5d4833,PLANK,{m:0.25});
    }
    for(const s of [-1,1])out.beam(v3(DX+s*(sw/2+0.05),-0.27,P-0.02),v3(DX+s*(sw/2+0.05),ground-0.25,P+C.stepsD-0.02),0.09,0.24,0x5a442e,PLANK,{m:0.3});
  }

  yield;
  /* ---- stone foundation ---- */
  {
    const deep=Math.min(2.1,rise+0.42),big=Math.max(1,Math.sqrt(deep)),courses=Math.ceil((deep-0.1)/((low?0.44:0.27)*big)),ch=(deep-0.1)/courses;
    // a fitted stone face from p0 to p1 (seen from outside, left to right)
    const face=(p0,p1,n,top,skipFrom,skipTo)=>{
      const d=p1.clone().sub(p0),len=d.length();d.normalize();
      for(let c=0;c<courses;c++){
        let t=-rand()*0.2;
        while(t<len-0.08){
          const w=((low?0.62:0.32)+rand()*(low?0.45:0.36))*big,a=Math.max(t,0),b=Math.min(t+w,len);t+=w;
          if(b-a<0.12)continue;
          const p=p0.clone().addScaledVector(d,(a+b)/2),y=top-(c+0.5)*ch+jit(0.025);
          if(skipFrom!==undefined&&p.x>skipFrom&&p.x<skipTo)continue;
          out.stone(p.setY(y),n,b-a-0.02,ch*(0.92+rand()*0.2),0.07+rand()*0.06,undefined,{m:0.1+0.22*smoothstep(ground+0.45,ground,y),sides:low?5:6});
        }
      }
    };
    const block=(x0,x1,z0,z1,y1,skip)=>out.box((x0+x1)/2,(y1-2.2)/2,(z0+z1)/2,x1-x0,y1+2.2,z1-z0,0x56524a,MORTAR,{skip:'y'+(skip||'')});
    block(-W+0.06,W-0.06,-D+0.06,-0.05,-0.12);
    block(-W+0.1,W-0.1,-0.06,P-0.24,-rise-0.25,'z');
    for(const s of [-1,1])block(s>0?W-0.34:-W+0.12,s>0?W-0.12:-W+0.34,-0.05,P-0.14,-0.24);
    face(v3(-W,0,P-0.19),v3(W,0,P-0.19),v3(0,0,1),-0.25,DX-C.stepsW/2+0.2,DX+C.stepsW/2-0.2);
    face(v3(W-0.09,0,P-0.2),v3(W-0.09,0,-0.02),v3(1,0,0),-0.25);
    face(v3(-W+0.09,0,-0.02),v3(-W+0.09,0,P-0.2),v3(-1,0,0),-0.25);
    face(v3(W-0.05,0,-0.02),v3(W-0.05,0,-D+0.02),v3(1,0,0),-0.13);
    face(v3(-W+0.05,0,-D+0.02),v3(-W+0.05,0,-0.02),v3(-1,0,0),-0.13);
    face(v3(W,0,-D+0.05),v3(-W,0,-D+0.05),v3(0,0,-1),-0.13);
  }

  yield;
  /* ---- chimney on the -x wall ---- */
  const CZ=-5.3,CTOP=6.55;
  {
    // [height, center x, half depth (x), half width (z)]
    const prof=[[-2.2,-4.98,0.45,0.82],[2.05,-4.98,0.45,0.82],[3.05,-5.14,0.31,0.48],[CTOP,-5.14,0.27,0.4]];
    const at=y=>{let i=0;while(i<prof.length-2&&y>prof[i+1][0])i++;const a=prof[i],b=prof[i+1],f=clamp((y-a[0])/(b[0]-a[0]),0,1);return [1,2,3].map(j=>lerp(a[j],b[j],f))};
    const ring=y=>{const [x,hx,hz]=at(y);return [v3(x-hx,y,CZ+hz),v3(x+hx,y,CZ+hz),v3(x+hx,y,CZ-hz),v3(x-hx,y,CZ-hz)]};
    for(let i=0;i<prof.length-1;i++){
      const a=ring(prof[i][0]),b=ring(prof[i+1][0]);
      for(let s=0;s<4;s++){const t=(s+1)%4;out.poly([a[s],a[t],b[t],b[s]],out.shade(0xa39a88),MORTAR,v3(1,0,0))}
    }
    const step=low?0.46:0.27;
    for(let y=ground-0.35;y<CTOP-0.12;y+=step){
      const yc=Math.min(CTOP-0.1,y+step/2),[x,hx,hz]=at(yc),lean=(at(yc-0.1)[1]-at(yc+0.1)[1])/0.2;
      const m=0.1+0.55*smoothstep(ground+0.9,ground,yc)+(yc>2&&yc<3.2?0.25:0);
      for(const [nx,nz] of [[0,1],[-1,0],[0,-1],[1,0]]){
        if(nx>0&&yc<3.2)continue;
        const half=nx?hz:hx,n=Math.max(1,Math.round(half*2/(low?0.6:0.41)+jit(0.7)));
        const cuts=[-half-0.03,...Array.from({length:n-1},(_,i)=>-half+half*2*(i+1)/n+jit(0.13)),half+0.03];
        for(let i=0;i<n;i++){
          const w=cuts[i+1]-cuts[i],mid=(cuts[i]+cuts[i+1])/2;
          out.stone(v3(x+(nx?nx*hx:mid),yc+jit(0.055),CZ+(nz?nz*hz:mid)),v3(nx,lean*0.8,nz).normalize(),w+0.005,step*(0.86+rand()*0.3),0.05+rand()*0.045,undefined,{m,sides:low?5:6});
        }
      }
    }
    const [x,hx,hz]=at(CTOP);
    out.box(x,CTOP+0.04,CZ,hx*2+0.2,0.11,hz*2+0.2,0x77736b,STONE);
    out.box(x,CTOP+0.11,CZ,0.3,0.06,0.4,0x14100c,MORTAR);
  }

  yield;
  /* ---- signs of life ---- */
  // antlers over the door
  {
    const bone=(pts,r)=>{for(let i=0;i<pts.length-1;i++)out.log(pts[i],pts[i+1],r*(1-i*0.2),{n:5,segs:1,caps:i===pts.length-2?'b':'',hex:0xd5c6a0,endHex:0xd5c6a0,mode:PLANK,rough:0.04,bend:0,taper:0.22,groove:0,k:0.92})};
    out.box(DX,2.55,0.08,0.2,0.22,0.06,0x4a3320,PLANK);
    for(const s of [-1,1]){
      const p=(x,y,z)=>v3(DX+s*x,y,z);
      bone([p(0.04,2.56,0.14),p(0.24,2.6,0.22),p(0.45,2.66,0.24),p(0.6,2.77,0.22)],0.033);
      bone([p(0.18,2.59,0.2),p(0.2,2.72,0.24),p(0.17,2.8,0.25)],0.021);
      bone([p(0.38,2.64,0.24),p(0.4,2.75,0.25),p(0.37,2.82,0.25)],0.019);
      bone([p(0.1,2.55,0.17),p(0.17,2.53,0.29),p(0.27,2.56,0.32)],0.018);
    }
  }
  // lantern on an iron arm beside the door
  {
    const [x,y,z]=LANTERN;
    out.box(x,y+0.27,0.02,0.07,0.16,0.04,0x2b2926,IRON);out.box(x,y+0.3,z/2,0.028,0.028,z,0x2b2926,IRON);
    out.beam(v3(x,y+0.19,0.02),v3(x,y+0.29,z*0.7),0.018,0.018,0x2b2926,IRON);
    out.box(x,y+0.24,z,0.015,0.1,0.015,0x2b2926,IRON);
    out.box(x,y,z,0.13,0.2,0.13,0xffc266,GLOW);
    out.box(x,y-0.12,z,0.19,0.035,0.19,0x2b2926,IRON);out.box(x,y+0.12,z,0.21,0.035,0.21,0x2b2926,IRON);out.box(x,y+0.16,z,0.11,0.06,0.11,0x2b2926,IRON);
    for(const a of [-1,1])for(const b of [-1,1])out.box(x+a*0.072,y,z+b*0.072,0.016,0.24,0.016,0x2b2926,IRON);
  }
  if(!low){
    // split firewood stacked under the right-hand window
    for(let row=0;row<4;row++)for(let i=0;i<11-row;i++){
      const x=2.55+row*0.075+i*0.15+jit(0.012),y=0.072+row*0.132;
      out.log(v3(x,y,0.05+jit(0.02)),v3(x+jit(0.02),y+jit(0.01),0.48+jit(0.05)),0.074+jit(0.012),{n:5+(i+row)%3,segs:1,caps:'b',endHex:0xd2a96c,rough:0.2,bend:0,hex:0x6a4c32});
    }
    // rocking chair, turned a little toward the steps
    const q=new THREE.Quaternion().setFromAxisAngle(v3(0,1,0),-0.35),p=(x,y,z)=>v3(x,y,z).applyQuaternion(q).add(v3(1.0,0,1.35));
    const stick=(a,b,r=0.028)=>out.log(a,b,r,{n:6,segs:1,hex:0x7a5232,endHex:0xa9805a,groove:0,bend:0,rough:0.03});
    for(const s of [-1,1]){
      const x=s*0.27,arc=[-0.42,-0.22,0,0.22,0.4].map(z=>p(x,0.028+z*z*0.45,z));
      for(let i=0;i<4;i++)stick(arc[i],arc[i+1],0.026);
      stick(p(x,0.05,0.2),p(x,0.66,0.22));stick(p(x,0.05,-0.2),p(x,1.12,-0.34),0.033);
      out.beam(p(x,0.66,0.28),p(x,0.66,-0.26),0.075,0.035,0x87603c,PLANK);
    }
    for(let i=0;i<4;i++)out.beam(p(-0.29,0.44,0.22-i*0.125),p(0.29,0.44,0.22-i*0.125),0.108,0.035,0x87603c,PLANK);
    for(const [y,z] of [[0.72,-0.29],[0.9,-0.315],[1.08,-0.34]])stick(p(-0.27,y,z),p(0.27,y,z),0.035);
    // chopping block and axe beside the steps
    const bx=DX+C.stepsW/2+0.62,bz=P+0.75,by=ground;
    out.log(v3(bx,by-0.25,bz),v3(bx,by+0.46,bz),0.27,{n:12,segs:2,caps:'b',rough:0.1,endHex:0xc39b68,hex:0x5c4430,groove:0,m:0.2});
    out.log(v3(bx-0.02,by+0.53,bz),v3(bx+0.42,by+0.98,bz+0.12),0.026,{n:6,segs:2,mode:PLANK,hex:0xb08a5a,endHex:0xb08a5a,groove:0,bend:0.02});
    out.obox(v3(bx-0.035,by+0.55,bz-0.01),v3(0.05,-0.05,-0.013),v3(0.07,0.07,0.018),v3(-0.008,0,0.034),0x55585a,IRON);
    for(const [dx,dz,a] of [[0.5,0.3,0.4],[0.42,-0.3,2.2]])out.log(v3(bx+dx,by+0.06,bz+dz),v3(bx+dx+Math.cos(a)*0.36,by+0.07,bz+dz+Math.sin(a)*0.36),0.075,{n:6,segs:1,endHex:0xd2a96c,rough:0.2,bend:0});
    // a rain barrel at the left end of the porch
    out.log(v3(-3.75,0,0.55),v3(-3.75,0.34,0.55),0.27,{n:12,segs:1,caps:'',hex:0x6b4c30,groove:0,rough:0.015,taper:-0.14,bend:0});
    out.log(v3(-3.75,0.34,0.55),v3(-3.75,0.72,0.55),0.308,{n:12,segs:1,caps:'b',hex:0x6b4c30,endHex:0x7d5c3a,groove:0,rough:0.015,taper:0.12,bend:0});
    for(const [y,r] of [[0.11,0.297],[0.34,0.322],[0.6,0.304]])out.log(v3(-3.75,y,0.55),v3(-3.75,y+0.045,0.55),r,{n:12,segs:1,caps:'',mode:IRON,hex:0x3a352f,rough:0,bend:0,groove:0});
  }

  yield;
  /* ---- baked shade and damp ---- */
  const bake=(x,y,z,nx,ny,nz,mode)=>{
    if(mode===GLOW)return [1,0];
    let k=1,m=0;
    const inRoom=z<-0.29&&Math.abs(x)<W-0.3&&y>-0.05;
    if(!inRoom){
      // under the porch roof, under the eaves, under the deck
      if(z>-0.25&&y>-0.08&&Math.abs(x)<W+0.35){
        const roof=lerp(2.87,2.43,clamp(z/PZ,0,1));
        if(y<roof-0.03){const deep=smoothstep(PZ,0.1,z);k*=lerp(1,0.92,deep)*(1-0.2*smoothstep(roof-0.6,roof-0.05,y)*(0.4+0.6*deep))}
      }
      if(y>2.45&&y<3.45&&(z<-D+0.4||Math.abs(x)>W-0.45))k*=1-0.22*smoothstep(2.45,3.0,y);
      if(y<-0.09&&z<P-0.25&&z>-0.3)k*=0.6;
      const h=y-ground;
      if(h<0.55){k*=lerp(0.58,1,smoothstep(-0.05,0.55,h));m=0.62*smoothstep(0.65,0,h)}
      if(z>P-0.05&&Math.abs(x-DX)<C.stepsW/2+0.12)m*=0.45;   // the treads get walked on
      if(z<-D+0.3&&y<1.6)m=Math.max(m,0.45*smoothstep(1.6,-0.3,y));
    }
    if((mode===BARK||mode===END)&&y<0.45&&!inRoom)m=Math.max(m,0.22);
    if(mode===STONE||mode===MORTAR)m*=0.55;
    return [k,m];
  };

  yield;
  /* ---- assembly ---- */
  const group=new THREE.Group(),mat=surfaceMaterial(),geos=[];
  const mesh=(buf,name,parent=group,baked=false)=>{const g=buf.geometry(baked?null:bake),o=new THREE.Mesh(g,mat);o.name=name;o.castShadow=o.receiveShadow=true;geos.push(g);parent.add(o);return o};
  yield* out.shadeSteps(bake);
  const outer=mesh(out,'cabin-outer',group,true);
  yield* front.shadeSteps(bake);
  mesh(front,'cabin-front',group,true);yield;
  const hinge=new THREE.Group();hinge.position.set(dl,0,HZ);group.add(hinge);
  const doorMesh=mesh(door,'cabin-door',hinge);doorMesh.position.set(-dl,0,-HZ);
  const barMesh=mesh(bar,'cabin-bar');
  yield;

  const shutter=({buf,parts},name)=>{
    const o=mesh(buf,name),p=o.geometry.attributes.position,n=o.geometry.attributes.normal;
    const p0=p.array.slice(),n0=n.array.slice();let last=-1;
    o.frustumCulled=false;
    return {o,set(shut){
      if(Math.abs(shut-last)<1e-4)return;last=shut;
      for(const part of parts){
        const down=part.bar?smoothstep(0.86,1,shut):0,a=part.bar?0:part.dir*(1-shut)*part.open,cs=Math.cos(a),sn=Math.sin(a),h=part.hinge;
        for(let i=part.a*3;i<part.b*3;i+=3){
          if(part.bar){
            // the bar drops into its brackets once the leaves have met
            if(down<=0){p.array[i]=p.array[i+1]=p.array[i+2]=0;continue}
            p.array[i]=p0[i];p.array[i+1]=p0[i+1]+(1-down)*0.35;p.array[i+2]=p0[i+2];continue;
          }
          const x=p0[i]-h.x,z=p0[i+2]-h.z;
          p.array[i]=h.x+x*cs+z*sn;p.array[i+2]=h.z-x*sn+z*cs;
          n.array[i]=n0[i]*cs+n0[i+2]*sn;n.array[i+2]=-n0[i]*sn+n0[i+2]*cs;
        }
      }
      p.needsUpdate=n.needsUpdate=true;
    }};
  };
  const outShut=shutter(shutOut,'cabin-shutters');
  yield;
  const inShut=shutter(shutIn,'cabin-shutters-inner');

  const smokeN=low?9:18,dustN=low?8:18,smoke=puffs(smokeN,0x989e9b),dust=puffs(dustN,0x67563f);
  group.add(smoke.mesh,dust.mesh);
  const dustAt=Array.from({length:dustN},(_,i)=>i%3===0?[dl+rand()*C.doorW,C.doorH+0.02,rand()]:[i%3===1?dl-0.02:dr+0.02,0.2+rand()*2.1,rand()]);
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=v3(1,1,1),T=v3(0,0,0);
  const place=(mesh_,i,x,y,z,s)=>mesh_.setMatrixAt(i,M.compose(T.set(x,y,z),Q,S.setScalar(s)));

  const pose=(t=0,{open=0,shut=0,glow=0.7,shake=0,smoke:sm=1,inside=false}={})=>{
    mat.userData.uni.uGlow.value=glow;mat.userData.uni.uTime.value=t;
    outer.visible=outShut.o.visible=!inside;
    outShut.set(clamp(shut,0,1));inShut.set(clamp(shut,0,1));
    // blows arrive about twice a second and ring out
    const beat=(t*1.9)%1,kick=shake*Math.exp(-beat*7),buzz=kick*Math.sin(t*61);
    const o=clamp(open,0,1);
    hinge.rotation.y=o*1.72+Math.abs(buzz)*0.035*(1-o);
    hinge.position.set(dl,buzz*0.006,HZ-kick*0.028);
    barMesh.visible=inside&&o<0.05;
    barMesh.position.set(0,buzz*0.012,-kick*0.035);
    inShut.o.position.set(buzz*0.005,0,-kick*0.006);
    smoke.mesh.visible=!inside&&sm>0.01;
    if(smoke.mesh.visible){
      for(let i=0;i<smokeN;i++){
        const life=(t*0.11+i/smokeN)%1,drift=life*life*1.3;
        place(smoke.mesh,i,-5.14+Math.sin(t*0.7+i*1.7)*drift*0.3+drift*0.75,CTOP+0.14+life*3.2,CZ+Math.cos(t*0.55+i*2.3)*drift*0.4,0.13+life*0.7);
        smoke.alpha.array[i]=sm*0.75*Math.min(1,life*9)*(1-life)*(1-life*0.4);
      }
      smoke.mesh.instanceMatrix.needsUpdate=smoke.alpha.needsUpdate=true;
    }
    dust.mesh.visible=shake>0.02;
    if(dust.mesh.visible){
      for(let i=0;i<dustN;i++){
        const [x,y,ph]=dustAt[i],life=(t*1.9+ph*0.12)%1;
        place(dust.mesh,i,x+Math.sin(i*5.1)*life*0.18,y-life*life*0.7,(inside?-0.42:0.1)+(inside?-1:1)*life*(0.15+ph*0.3),0.08+life*0.34);
        dust.alpha.array[i]=Math.min(1,shake)*0.55*(1-life)*Math.min(1,life*14);
      }
      dust.mesh.instanceMatrix.needsUpdate=dust.alpha.needsUpdate=true;
    }
  };
  pose(0);
  group.userData={pose,
    lightSpots:{lantern:LANTERN.slice(),hearth:[-3.4,0.8,CZ]},
    dispose(){for(const g of geos)g.dispose();mat.dispose();for(const p of [smoke,dust]){p.geo.dispose();p.mat.dispose();p.mesh.dispose()}}};
  return group;
}
