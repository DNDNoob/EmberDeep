// A lifelike person's own arms and hands, seen from their own eyes: the very hands, sleeves and cuffs of the body that everybody else sees them
// in (shared-person.js), so skin, build, sex and clothes match without a second model to keep in step. The fingers are closed round whatever is
// held, by its thickness, and the arm is bent from the shoulder to it.
//
//   createOwnArms(recipe) -> arms   recipe: as sharedPersonModel() takes it (personRecipe(look), and a `finish` for the scene's light)
//     arms.group                    add to the scene; put it where the eye is, looking along its own +z (x is then to the person's left)
//     arms.ready                    there is something to show; until then, and where bodies can't load, nothing is
//     arms.pose({r,l,walk,t})       each hand: null, or {p:[x,y,z],dir,edge?,r,...}: p where the middle of the grip is, from the eye, in meters;
//                                   dir which way the thing points from the thumb side; edge which way the knuckles look (left out for a round
//                                   shaft, which then turns to suit the wrist); r how thick it is there. slant: how steeply it crosses the palm.
//                                   elbow: a direction it is held out in, instead of down. hook: three fingers on a string or a strap instead of a fist round a shaft.
//                                   fist: shut on nothing
//     arms.dispose()
// The hands get what a hand has at arm's length and a figure across a street does not need: nails, creases over the joints, veins, pores, and
// skin that is redder where it is thin. All of it is worked out from where the joints are, once a body.
import * as THREE from 'three';
import {sharedArms} from './shared-person.js';
import {clamp,smoothstep as ss} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

const V=(...a)=>new THREE.Vector3(...a),Q=()=>new THREE.Quaternion(),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const FINGERS=['index','middle','ring','pinky'],THICK=[0.0088,0.0090,0.0085,0.0074];   // (a finger's half width, of a hand 0.105 m from wrist to knuckle)

/* ---------- the skin, close to ---------- */
// aSkin: how much of a nail this is, where along a joint's creases (0 none), how much the back of the hand; aAt: where on the hand, in meters
export function detail(mesh,side,rig,tips){
  const g=mesh.geometry;if(g.attributes.aSkin)return;
  const n=g.attributes.position.count,S=new Float32Array(n*4),A=new Float32Array(n*3),v=V(),q=V(),s=side==='l'?1:-1,h=rig.at('hand_'+side),k=rig.at('middle_01_'+side),len=h.distanceTo(k),u=len/0.105;
  const parts=[...FINGERS,'thumb'].map(f=>{const j=['01','02','03'].map(i=>rig.at(f+'_'+i+'_'+side)),end=tips[f+'_'+side],dir=end.clone().sub(j[2]),l=dir.length();dir.normalize();
    const up=(f==='thumb'?V(s*0.62,0.1,0.78):V(s,0,0.05));up.addScaledVector(dir,-up.dot(dir)).normalize();return {f,j,end,dir,l,up,across:V().crossVectors(dir,up)}});
  const N=g.attributes.normal,nq=Q(),nv=V();
  for(let i=0;i<n;i++){
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);A.set([v.x-h.x,v.y-h.y,v.z-h.z],i*3);
    let nail=0,crease=0,red=0;
    for(const p of parts){
      q.copy(v).sub(p.end);const a=-q.dot(p.dir)/u,b=q.dot(p.across)/u,c=q.dot(p.up)/u,w=p.f==='thumb'?0.0078:p.f==='pinky'?0.0050:0.0062,L=p.f==='thumb'?0.0155:0.0125;
      if(a>-0.004&&a<0.03&&Math.abs(b)<0.02&&Math.abs(c)<0.02){nail=Math.max(nail,(1-ss(0.86,1.12,Math.hypot((a-L*0.52)/(L*0.62),b/w)))*ss(0.0005,0.0022,c));red=Math.max(red,1-ss(0,0.016,a))}
      for(let z=p.f==='thumb'?1:0;z<3;z++){const d=v.distanceTo(p.j[z])/u,r=z?0.0125:0.017;if(d<r*1.4){const m=1-ss(r*0.5,r*1.4,d);red=Math.max(red,m*(z?0.75:0.55));if(z||p.f==='thumb'){const along=q.copy(v).sub(p.j[z]).dot(z===2?p.dir:q.clone().copy(p.j[2]).sub(p.j[1]).normalize())/u;if(m>crease%2){crease=m*0.98;S[i*4+3]=along}}}}
    }
    const down=(h.y-v.y)/len;
    S[i*4]=nail;S[i*4+1]=crease;S[i*4+2]=red;
    if(!crease)S[i*4+3]=down*0.1;
  }
  g.setAttribute('aSkin',new THREE.BufferAttribute(S,4));g.setAttribute('aAt',new THREE.BufferAttribute(A,3));
}
const SKIN=`varying vec4 vSkinK;varying vec3 vSkinAt;
float ohHash(vec3 p){p=fract(p*0.3183099+vec3(0.71,0.113,0.419));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ohNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(ohHash(i),ohHash(i+vec3(1,0,0)),f.x),mix(ohHash(i+vec3(0,1,0)),ohHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(ohHash(i+vec3(0,0,1)),ohHash(i+vec3(1,0,1)),f.x),mix(ohHash(i+vec3(0,1,1)),ohHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// a crease every millimeter and a half or so over a joint, none quite straight
float ohCrease(vec3 p,vec4 k){float a=k.w*1000.0+1.1*(ohNoise(p*260.0)-0.5)+0.5*(ohNoise(p*700.0)-0.5),r=exp(-a*a*0.35)+0.7*exp(-(a-2.3)*(a-2.3)*0.8)+0.6*exp(-(a+2.1)*(a+2.1)*0.9)+0.35*exp(-(a-4.4)*(a-4.4));return clamp(r,0.0,1.0)*smoothstep(0.35,0.95,k.y);}
float ohSkin(vec3 p,vec4 k){float bare=1.0-k.x;return bare*(-0.00032*ohCrease(p,k)*uOwnAge+0.00013*ohNoise(p*1500.0)+0.00016*ohNoise(p*520.0))+0.00045*smoothstep(0.25,0.8,k.x);}
`;
function closeSkin(q,age){
  const before=q.onBeforeCompile,key=q.customProgramCacheKey.bind(q),old={value:age};
  q.onBeforeCompile=(sh,r)=>{before.call(q,sh,r);sh.uniforms.uOwnAge=old;
    sh.vertexShader=sh.vertexShader.replace('void main() {','attribute vec4 aSkin;attribute vec3 aAt;varying vec4 vSkinK;varying vec3 vSkinAt;\nvoid main() {\nvSkinK=aSkin;vSkinAt=aAt;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform float uOwnAge;\n'+SKIN+'\nvoid main() {')
      .replace('#include <color_fragment>',`#include <color_fragment>
	{float c=ohCrease(vSkinAt,vSkinK)*(1.0-vSkinK.x),m=ohNoise(vSkinAt*75.0)*0.6+ohNoise(vSkinAt*210.0)*0.4,nail=smoothstep(0.2,0.7,vSkinK.x);
	diffuseColor.rgb*=mix(vec3(1.0),vec3(1.05,0.80,0.74),0.55*vSkinK.z*(1.0-nail)+0.22*(m-0.5));
	diffuseColor.rgb*=1.0-0.30*c;
	diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.0,0.98)+vec3(0.055,0.026,0.024),nail);
	diffuseColor.rgb*=1.0-0.30*smoothstep(0.12,0.3,vSkinK.x)*(1.0-smoothstep(0.4,0.65,vSkinK.x));}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n\troughnessFactor=mix(roughnessFactor+0.10*(ohNoise(vSkinAt*420.0)-0.5),0.34,smoothstep(0.3,0.8,vSkinK.x));')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
	{vec3 sx=dFdx(vSkinAt),sy=dFdy(vSkinAt);vec4 kx=dFdx(vSkinK),ky=dFdy(vSkinK);
	float near=1.0-smoothstep(0.0006,0.0020,length(sx)+length(sy)),h0=ohSkin(vSkinAt,vSkinK);
	vec2 dh=vec2(ohSkin(vSkinAt+sx,vSkinK+kx)-h0,ohSkin(vSkinAt+sy,vSkinK+ky)-h0)*near;
	vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
	normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2));}`);
  };
  q.customProgramCacheKey=()=>key()+'|own';
}

// An arm held up lets its sleeve slip back: cloth on the forearm goes toward the elbow, all of it at the cuff and none at the elbow.
const SLIP=0.026;
function slide(m,side,rig){
  const g=m.geometry;if(g.userData.slid)return;g.userData.slid=true;
  const h=rig.at('hand_'+side),e=rig.at('lowerarm_'+side),d=e.clone().sub(h),l=d.length(),P=g.attributes.position,to=new Float32Array(P.count*3),v=V(),B=new THREE.Matrix4(),S=new THREE.Matrix4(),J=g.attributes.skinIndex,W=g.attributes.skinWeight,sum=new THREE.Matrix4();d.normalize();
  for(let i=0;i<P.count;i++){
    sum.elements.fill(0);for(let k=0;k<4;k++){const w=W.getComponent(i,k);if(!w)continue;B.multiplyMatrices(m.skeleton.bones[J.getComponent(i,k)].matrixWorld,m.skeleton.boneInverses[J.getComponent(i,k)]);for(let c=0;c<16;c++)sum.elements[c]+=B.elements[c]*w}
    S.multiplyMatrices(sum,m.bindMatrix);v.fromBufferAttribute(P,i).applyMatrix4(S);const t=1-clamp(v.clone().sub(h).dot(d)/l,0,1);v.addScaledVector(d,SLIP*ss(0,0.75,t)).applyMatrix4(S.invert()).toArray(to,i*3);
  }
  g.setAttribute('position',new THREE.BufferAttribute(to,3));
}

// where each finger ends: the middle of the last of its skin
export function fingerTips(A){
  const tips={},v=V();
  for(const side of ['l','r'])for(const m of A.arms[side]){if(m.material.name!=='handskin')continue;
    const J=m.geometry.attributes.skinIndex,W=m.geometry.attributes.skinWeight;for(const f of [...FINGERS,'thumb']){const n=f+'_03_'+side,b=m.skeleton.bones.findIndex(q=>q.name===n),j=A.rig.at(n),d=j.clone().sub(A.rig.at(f+'_02_'+side)).normalize(),L=[];let far=0,c=0;const sum=V();
      for(let i=0;i<J.count;i++)for(let k=0;k<4;k++)if(J.getComponent(i,k)===b&&W.getComponent(i,k)>0.6){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);const l=v.clone().sub(j).dot(d);L.push([l,v.clone()]);far=Math.max(far,l)}
      for(const [l,p] of L)if(l>far-0.007){sum.add(p);c++}tips[f+'_'+side]=c?sum.multiplyScalar(1/c):j.clone().addScaledVector(d,0.022)}}
  return tips;
}

/* ---------- the hands' own measures, and a grip ---------- */
const near=(p,a,b)=>{const d=b.clone().sub(a),t=clamp(p.clone().sub(a).dot(d)/d.lengthSq(),0,1);return p.distanceTo(d.multiplyScalar(t).add(a))};
export function measures(rig,tips,side){
  const s=side==='l'?1:-1,at=n=>rig.at(n+'_'+side),h=at('hand'),k=at('middle_01'),f0=k.clone().sub(h),len=f0.length();
  return {side,s,h,f0,len,u:len/0.105,palm:V(-s,0,0),up:rig.at('upperarm_'+side),low:rig.at('lowerarm_'+side),
    fingers:FINGERS.map((f,i)=>({name:f,r:THICK[i]*len/0.105,j:[...['01','02','03'].map(q=>at(f+'_'+q)),tips[f+'_'+side]].map(p=>p.clone().sub(h))})),
    thumb:{r:0.0098*len/0.105,j:[...['01','02','03'].map(q=>at('thumb_'+q)),tips['thumb_'+side]].map(p=>p.clone().sub(h))}};
}
// how the fingers lie round a shaft of radius r that crosses the palm at `slant` from the line of the hand. Everything from the wrist, hand hanging
export function gripOf(H,r,slant,{hook=false,loose=0,fist=false}={}){
  const {s,f0,u,palm}=H,f=f0.clone().normalize(),axis=f.clone().multiplyScalar(Math.cos(slant)).addScaledVector(Z,Math.sin(slant)).normalize();
  const at=f0.clone().multiplyScalar(hook?1.36:0.86).addScaledVector(palm,(hook?0.024:0.0115)*u+r);   // (just short of the knuckles; a string lies in the first joints)
  const off=p=>V().crossVectors(V().subVectors(p,at),axis).length(),turns={},laid=[],qa=Q(),qs=Q();
  const fan=F=>{const d=F.j[1].clone().sub(F.j[0]);return Math.atan2(d.dot(Z),d.dot(f))},mid=fan(H.fingers[1]);
  H.fingers.forEach((F,i)=>{
    // (the fingers close side by side: whatever they fan out from the middle one in the file is taken back first)
    const bend=[],pts=[F.j[0].clone()],shut=Q().setFromAxisAngle(X,(fan(F)-mid)*(hook?0.6:0.85));qs.copy(shut);
    if(hook&&i===3){bend.push(0.9,1.2,0.7)}else if(fist)bend.push(1.30,1.52,0.62)
    for(let k=0;k<3;k++){
      const bone=F.j[k+1].clone().sub(F.j[k]),max=[1.62,1.88,1.25][k],rr=(r+F.r*(k===0?0.98:k===1?0.86:0.70));let a=bend[k]??(k?0.12:0);
      if(bend[k]===undefined){for(;a<max;a+=0.03){qa.setFromAxisAngle(Z,-s*a).multiply(qs);const e=bone.clone().applyQuaternion(qa);let d=9;for(const t of [0.35,0.6,0.85,1])d=Math.min(d,off(e.clone().multiplyScalar(t).add(pts[k])));if(d<rr){a=Math.max(k?0.08:0,a-0.03);break}}
        a*=1-loose;bend.push(Math.min(a,max))}
      qs.premultiply(qa.setFromAxisAngle(Z,-s*bend[k]));if(!k)laid.first=(laid.first||[]).concat([qs.clone()]);pts.push(bone.applyQuaternion(qs).add(pts[k]));
    }
    turns[F.name]=bend;bend.first=laid.first[i];laid.push(pts);
  });
  // the thumb: round the other side, its tip on the first fingers; found by trying
  const T=H.thumb,rnd=mulberry32(5),e=new THREE.Euler(),bones=[0,1,2].map(k=>T.j[k+1].clone().sub(T.j[k])),over=laid[0][1].clone().lerp(laid[0][2],0.75).lerp(laid[1][1].clone().lerp(laid[1][2],0.7),0.35);
  const out=over.clone().sub(at);out.addScaledVector(axis,-out.dot(axis)).normalize();
  // (round something thicker than the fingers can close on it lies against the near side, across from them)
  // (a fist's lies across the middle joints of the first two fingers)
  const goal=fist?laid[0][1].clone().lerp(laid[0][2],0.55).lerp(laid[1][1].clone().lerp(laid[1][2],0.55),0.62).addScaledVector(palm,(H.fingers[0].r+T.r)*0.80):r>0.022?at.clone().addScaledVector(palm,0.80*(r+T.r)).addScaledVector(f,-0.60*(r+T.r)).addScaledVector(axis,0.022*u):hook?laid[0][0].clone().addScaledVector(palm,0.016*u).addScaledVector(f,0.01):over.clone().addScaledVector(out,(H.fingers[0].r+T.r)*0.86);
  const fk=c=>{const q=Q(),p=[T.j[0].clone()];for(let k=0;k<3;k++){qa.setFromEuler(e.set(c[k*3],c[k*3+1],c[k*3+2]));if(fist)q.multiply(qa);else q.premultiply(qa);p.push(bones[k].clone().applyQuaternion(q).add(p[k]))}return p};
  const cost=c=>{const p=fk(c);let w=p[3].distanceToSquared(goal)*9;
    for(let k=0;k<3;k++)for(const t of k?[0.3,0.65,1]:[0.7,1]){const m=p[k].clone().lerp(p[k+1],t);if(!fist)w+=Math.max(0,r+T.r*0.92-off(m))**2*60;
      if(!(k===2&&t===1))for(const L of laid.slice(0,2))for(let j=0;j<3;j++)w+=Math.max(0,(T.r+H.fingers[0].r)*0.80-near(m,L[j],L[j+1]))**2*40}
    for(let k=0;k<9;k++)w+=c[k]*c[k]*(k<3?0.000022:k%3===1?0.00007:0.00003);return w};
  let best=[0,0,0,0,0,0,0,0,0],bc=cost(best);for(let i=0,step=0.5;i<1500;i++){if(i%300===299)step*=0.5;const c=best.map((v,k)=>clamp(v+(rnd()-0.5)*step,k<3?-1.1:-1.15,k<3?1.1:1.15)),w=cost(c);if(w<bc){bc=w;best=c}}
  return {at,axis,f,palm,turns,thumb:best};
}

/* ---------- the arms ---------- */
export function createOwnArms(recipe,{age=0.3}={}){
  const group=new THREE.Group(),body=new THREE.Group();group.add(body);group.visible=false;let A=null,gone=false;const H={},grips=new Map(),was={l:null,r:null},scale=recipe.scale||1;
  const finish=recipe.finish,own=[];
  sharedArms({...recipe,finish:(q,m,k)=>{if(k.skin)closeSkin(q,age);finish?.(q,m,k)}}).then(a=>{
    if(!a||gone)return void a?.root.traverse(m=>m.isMesh&&m.material.dispose());
    A=a;body.add(A.root);A.root.updateMatrixWorld(true);
    const tips=fingerTips(A);for(const side of ['l','r'])for(const m of A.arms[side])own.push(m.material);
    for(const side of ['l','r'])for(const m of A.arms[side])if(m.material.name!=='handskin')slide(m,side,A.rig);
    for(const side of ['l','r']){H[side]=measures(A.rig,tips,side);for(const m of A.arms[side]){m.visible=false;if(m.material.name==='handskin')detail(m,side,A.rig,tips)}}
    body.position.copy(A.eye).multiplyScalar(-scale);body.scale.setScalar(scale);
  });
  const sh=V(),qB=Q(),qC=Q(),q1=Q(),q2=Q(),W=Q(),M=new THREE.Matrix4(),a=V(),b=V(),c=V(),p=V(),d=V(),e=V(),u=V(),k=V(),wr=V(),f=V(),el=V();
  const frame=(dir,pole,out)=>{a.copy(dir).normalize();b.copy(pole).addScaledVector(a,-pole.dot(a)).normalize();c.crossVectors(a,b);return out.setFromRotationMatrix(M.makeBasis(a,b,c))};
  function gripFor(side,o){const key=[side,o.r?.toFixed(4),o.slant||1.2,o.hook?1:0,o.fist?1:0,o.loose||0].join();let g=grips.get(key);if(!g)grips.set(key,g=gripOf(H[side],o.r||0.012,o.slant||1.2,o));return g}
  // where the hand is, thing turned by `roll` about itself and the elbow swung by `swing`; leaves W (the hand's turn), wr (the wrist) and el (the elbow)
  function reach(h,g,o,roll,swing){
    d.fromArray(o.dir).normalize();if(o.edge)e.fromArray(o.edge);else e.set(-h.s*0.5,-0.2,1);e.addScaledVector(d,-e.dot(d));if(e.lengthSq()<1e-5)e.set(0,-1,0).addScaledVector(d,d.y);e.normalize().applyAxisAngle(d,roll);
    // the hand hangs with its palm to `palm` and the shaft along `axis`; the knuckles go where the edge looks
    k.copy(g.f).addScaledVector(g.axis,-g.f.dot(g.axis)).normalize();c.crossVectors(g.axis,k);q1.setFromRotationMatrix(M.makeBasis(g.axis,k,c.clone())).invert();
    c.crossVectors(d,e);W.setFromRotationMatrix(M.makeBasis(d,e,c)).multiply(q1);
    p.fromArray(o.p).multiplyScalar(1/scale).add(A.eye);wr.copy(g.at).applyQuaternion(W).negate().add(p);
    const S=sh.copy(h.up),U=h.up.distanceTo(h.low),L=h.low.distanceTo(h.h);u.subVectors(wr,S);let D=Math.max(0.12,u.length());const far=D-(U+L)*0.985;u.normalize();if(far>0){S.addScaledVector(u,far);D-=far}   // (the shoulder goes along with a long reach, as it does)
    
    const ca=clamp((U*U+D*D-L*L)/(2*U*D),-1,1),sa=Math.sqrt(1-ca*ca);if(o.elbow)k.fromArray(o.elbow);else k.set(h.s*0.35,-1,-0.25);k.addScaledVector(u,-k.dot(u)).normalize().applyAxisAngle(u,swing);
    el.copy(u).multiplyScalar(U*ca).addScaledVector(k,U*sa).add(S);f.subVectors(wr,el).normalize();
    // what it costs the wrist: the bend from the line of the forearm, and the twist of the palm against the elbow
    a.copy(g.f).applyQuaternion(W);const bend=Math.acos(clamp(a.dot(f),-1,1));b.copy(g.palm).applyQuaternion(W);b.addScaledVector(f,-b.dot(f)).normalize();c.subVectors(el,S).normalize();c.addScaledVector(f,-c.dot(f)).normalize();
    const twist=Math.acos(clamp(b.dot(c.crossVectors(f,c).multiplyScalar(h.s)),-1,1));
    return bend*bend*1.6+Math.max(0,twist-0.9)**2*0.7+swing*swing*0.25+(o.edge?0:roll*roll*0.03)+Math.max(0,el.z-wr.z)*4+(o.elbow?0:Math.max(0,el.y-S.y+0.05)*3);
  }
  function settle(side,o,g){
    const h=H[side];let w=was[side],best=1e9,br=0,bs=0;const rolls=o.edge?[0]:null;
    if(!w||w.o!==(o.key||0)){for(const r of rolls||Array.from({length:16},(_,i)=>(i-8)/8*Math.PI))for(let s=-1.4;s<1.41;s+=0.35){const q=reach(h,g,o,r,s);if(q<best){best=q;br=r;bs=s}}was[side]=w={roll:br,swing:bs,o:o.key||0}}
    // from frame to frame it only creeps, so nothing jumps
    for(const step of [0.12,0.04,0.015])for(const [r,s] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){if(rolls&&r)continue;const q=reach(h,g,o,w.roll+r*step,w.swing+s*step);if(q<best-1e-7){best=q;br=w.roll+r*step;bs=w.swing+s*step}}
    w.roll+=(br-w.roll)*0.6;w.swing+=(bs-w.swing)*0.6;reach(h,g,o,w.roll,w.swing);
  }
  function arm(side,o){
    const on=!!o&&!!A;for(const m of A.arms[side])m.visible=on;if(!on){was[side]=null;return}
    const h=H[side],g=gripFor(side,o),R=A.rig,n=x=>x+'_'+side;settle(side,o,g);
    const BACK=V(0,0,-1),r0=frame(V().subVectors(h.low,h.up),BACK,Q()).invert(),r1=frame(V().subVectors(h.h,h.low),BACK,Q()).invert();
    // the elbow points where it was swung to; the forearm turns with the hand as well as the wrist does, as a forearm does
    const root=sh.clone(),pole=V().subVectors(el,root).add(V().subVectors(el,wr)).normalize();
    const wrist=wr.clone(),elbow=el.clone(),hand=W.clone();
    frame(V().subVectors(elbow,root),pole,qB).multiply(r0);frame(V().subVectors(wrist,elbow),pole,qC).multiply(r1);
    const line=V().subVectors(wrist,elbow).normalize(),pa=g.palm.clone().applyQuaternion(qC),pb=g.palm.clone().applyQuaternion(hand);for(const q of [pa,pb])q.addScaledVector(line,-q.dot(line)).normalize();
    const tw=Math.atan2(line.dot(V().crossVectors(pa,pb)),clamp(pa.dot(pb),-1,1));qC.premultiply(q2.setFromAxisAngle(line,tw*0.62));
    {const J=R.J[n('upperarm')].b,P0=J.parent,at0=J.userData.own0??=J.position.clone();J.position.copy(at0).add(root.sub(h.up).applyQuaternion(P0.getWorldQuaternion(q1).invert().multiply(group.getWorldQuaternion(q2))).multiplyScalar(1/P0.getWorldScale(V()).x*scale))}
    R.turn(n('upperarm'),q1.copy(qB));R.turn(n('lowerarm'),q1.copy(qB).invert().multiply(qC));R.turn(n('hand'),q1.copy(qC).invert().multiply(hand));
    for(const F of FINGERS)for(let i=0;i<3;i++)R.turn(F+'_0'+(i+1)+'_'+side,i?q1.setFromAxisAngle(Z,-h.s*g.turns[F][i]):g.turns[F].first);
    for(let i=0;i<3;i++)R.turn('thumb_0'+(i+1)+'_'+side,q1.setFromEuler(E.set(...g.thumb.slice(i*3,i*3+3))));
  }
  const E=new THREE.Euler();
  return {group,get ready(){return !!A},
    pose({l=null,r=null}={}){group.visible=!!A&&!!(l||r);if(!group.visible)return;A.rig.reset();arm('l',l);arm('r',r)},
    dispose(){gone=true;group.removeFromParent();for(const m of new Set(own))m.dispose()}};
}
