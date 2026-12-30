// Aritor's other bodies, made at load time from the four shipped townspeople (no more files, the same pictures and skeleton): children, the two
// guards, the long robe of priests, scholars, sercies and lords, and the gown of ladies. Also the bones that let a long skirt sit.
//
//   DERIVED[body] = {base, child?}                 which shipped body each is made from
//   deriveBody(body, scene, light) -> a new scene  `scene` is the base's loaded file (the full person, or with light=true the crowd's copies)
//   STRIPE_GLSL                                    vec3 aritorStripes(color, rest position, kind): 1 priest, 2 scholar, 3 sercie, 4 gold trim, 5 to 5.4 rags (the fraction: whose)
//
// Everything is worked out in the files' own rest pose (A-pose, meters). Armor is either the cloth's own surface pushed out (so it can never
// show through, however the body moves) or a modeled piece skinned to the bones. A piece is a mesh of its own on the full person (named, so a
// recipe can hide it) and part of the one mesh on a light copy, where _part's high bits say when it is worn: 3 hood, 4 cloak, 5 cap, 6 under-robe,
// 7 sword, 8 jewels, 9 not with an under-robe (the trousers and tunic's skirt it covers), and a fighter's: 10 leather vest, 11 helmet, 12 shield
// and its boss, 13 a steel shoulder.
import * as THREE from 'three';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {lerp,smoothstep as ss,TAU} from '../lib/math.js';
import {run} from '../lib/slices.js';

export const DERIVED={boy:{base:'carter',child:'boy'},girl:{base:'weaver',child:'girl'},guard:{base:'carter',outfit:'guard'},royal:{base:'carter',outfit:'royal'},
  // the arena's (aritor/arena/): one in a jerkin of boiled leather, one bare to the waist but for a studded strap
  fighter:{base:'carter',outfit:'fighter'},brute:{base:'carter',outfit:'brute'},
  robe:{base:'merchant',outfit:'robe'},gown:{base:'weaver',outfit:'gown'},weaver:{base:'weaver'},matron:{base:'matron'},
  // one scholar's own shape each: bald on top and round in the belly; a head of curls, and an apron cut as a scholar's panel
  sage:{base:'merchant',outfit:'robe',bald:true,belly:1},linguist:{base:'weaver',outfit:'gown',curls:true,panel:true},
  // the bard (events/bard-show.js): a long white beard and hair to the shoulders
  bard:{base:'merchant',outfit:'robe',longbeard:true}};
export const WORN={Hood:3,Cloak:4,Cap:5,UnderRobe:6,Sword:7,Jewels:8,Vest:10,Helm2:11,Shield:12,Boss:12,Guard:13};
export const STRIPED=/^(tunic|gown|skirt|coat|flaps)$/;
export const STRIPE_GLSL=`vec3 aritorStripes(vec3 c,vec3 p,float kind){
  if(kind<0.5)return c;int k=int(kind+0.5);float arm=step(0.24,abs(p.x))*step(0.9,p.y),f=mix(fract(atan(p.x,p.z+0.02)*2.228),fract(p.y*7.0),arm);
  if(k==1)return mix(c,vec3(0.012,0.009,0.006),step(f,0.2));
  if(k==2)return mix(mix(c,vec3(0.025,0.07,0.33),step(f,0.15)),vec3(0.72,0.47,0.02),step(0.15,f)*step(f,0.27));
  if(k==3)return mix(c,vec3(0.66,0.69,0.72),step(f,0.11));
  if(k==5){ // rags: sewn-on patches in other cloth, a hem and cuffs gone dark and frayed, old stains
    float w=(kind-5.0)*47.0+0.7,side=p.z>0.0?1.0:2.0,edge=0.5+0.5*sin(p.x*90.0+sin(p.y*70.0)*2.0+w);vec2 q=vec2(p.x*7.5+w,p.y*6.0+w*1.7),g=floor(q),d=abs(fract(q)-0.5);
    float h=fract(sin(dot(vec3(g,side+w),vec3(127.1,311.7,74.7)))*43758.5),h2=fract(h*91.7),in_=step(d.x,0.30+0.12*h2)*step(d.y,0.28+0.14*h)*step(0.62,h);
    vec3 other=mix(vec3(0.10,0.075,0.05),mix(vec3(0.20,0.17,0.13),vec3(0.085,0.10,0.105),step(0.5,h2)),step(0.35,fract(h*37.0)))*(0.86+0.14*sin(q.x*60.0)*sin(q.y*60.0));
    float seam=in_*(1.0-step(d.x,0.27+0.12*h2)*step(d.y,0.25+0.14*h))*step(0.0,sin((q.x+q.y)*46.0));
    float stain=smoothstep(0.25,0.9,sin(p.x*11.0+w*3.0)*sin(p.y*9.0+w)*sin(p.z*13.0+w*2.0)+0.35),low=1.0-smoothstep(0.28,0.62,p.y+edge*0.05),cuff=smoothstep(0.42,0.60,abs(p.x));
    c=mix(mix(c,other,in_*0.92),vec3(0.035,0.028,0.02),seam*0.8);return c*(1.0-0.38*stain)*mix(vec3(1.0),vec3(0.42,0.37,0.31),max(low,cuff*0.7));}
  float band=max(step(abs(p.y-0.56),0.03),step(abs(p.x),0.016)*step(0.02,p.z)*step(p.y,1.45));
  return mix(c,vec3(0.6,0.38,0.08),band);}
`;

const V=THREE.Vector3,v=new V(),lin=h=>new THREE.Color(h).toArray(),DYED=[0.59,0.59,0.59],HAIR=[0.40,0.40,0.40];
const STEEL=lin(0x9aa0a8),MAIL=lin(0x7c828a),GOLD=lin(0xd9a83e),WHITE=lin(0xe4e0d4),RED=lin(0x8e2318),GRAY=lin(0x77787c),BLUE=lin(0x1b3170),LEATHER=lin(0x4a2e1c),WOOD=lin(0x6b4a2a);
const FEMALE={weaver:1,matron:1};

// ---- reading a loaded scene ----
export function read(scene){
  scene.updateMatrixWorld(true);
  const meshes=[];scene.traverse(m=>{if(m.isSkinnedMesh)meshes.push(m)});
  const bones=meshes[0].skeleton.bones,names=bones.map(b=>b.name),B={},at={};
  for(const b of bones){B[b.name]=b;at[b.name]=b.getWorldPosition(new V())}
  return {meshes,bones,names,B,at};
}
// a mesh in the rest pose, in meters: positions, normals, joints by bone index, weights
export function rest(m){
  const g=m.geometry,n=g.attributes.position.count,P=new Float32Array(n*3),N=new Float32Array(n*3),J=new Uint16Array(n*4),W=new Float32Array(n*4);
  const D=new THREE.Matrix4().copy(m.skeleton.bones[0].matrixWorld).multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix),N3=new THREE.Matrix3().getNormalMatrix(D);
  const si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
  for(let i=0;i<n;i++){
    v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(D).toArray(P,i*3);v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(N3).normalize().toArray(N,i*3);
    for(let k=0;k<4;k++){J[i*4+k]=si.getComponent(i,k);W[i*4+k]=sw.getComponent(i,k)}
  }
  return {n,P,N,J,W,D,index:g.index.array};
}

// ---- growing small ----
// each bone's own stretch (across, along its length): the head hardly shrinks, so a child's is large for their height
function childBones(rig){
  const at=rig.at,S={},M=new THREE.Matrix3();
  const axis=(a,b)=>at[b].clone().sub(at[a]).normalize();
  const limb=(d,l,g)=>new THREE.Matrix3().set(g+(l-g)*d.x*d.x,(l-g)*d.x*d.y,(l-g)*d.x*d.z,(l-g)*d.x*d.y,g+(l-g)*d.y*d.y,(l-g)*d.y*d.z,(l-g)*d.x*d.z,(l-g)*d.y*d.z,g+(l-g)*d.z*d.z);
  const box=(x,y,z)=>M.clone().set(x,0,0,0,y,0,0,0,z);
  for(const n of rig.names){
    const s=n.endsWith('_r')?'_r':'_l';
    S[n]=/^(head|eye)/.test(n)?box(0.94,0.94,0.94):/^neck/.test(n)?box(0.72,0.62,0.72):/^(thigh|calf|skirt)/.test(n)?limb(axis('thigh'+s,'foot'+s),0.67,0.72)
      :/^(foot|ball)/.test(n)?box(0.74,0.70,0.72):/^clavicle/.test(n)?box(0.66,0.7,0.74):/^(upperarm|lowerarm)/.test(n)?limb(axis('upperarm'+s,'hand'+s),0.67,0.70)
      :/^(hand|thumb|index|middle|ring|pinky)/.test(n)?box(0.72,0.72,0.72):/^spine_03/.test(n)?box(0.68,0.71,0.72):box(0.71,0.70,0.75);
  }
  const moved={};
  const place=b=>{const n=b.name,p=b.parent;moved[n]=moved[p.name]?at[n].clone().sub(at[p.name]).applyMatrix3(S[p.name]).add(moved[p.name]):at[n].clone().multiply(v.set(0.72,0.70,0.75));
    for(const c of b.children)if(c.isBone)place(c)};
  for(const b of rig.bones)if(!b.parent.isBone)place(b);
  return {S,moved};
}
// The face of a child, round the point between the eyes: a bigger skull over a smaller lower face, a small nose and jaw, full cheeks, big eyes
function childFace(rig){
  const eL=rig.at.eye_l,eR=rig.at.eye_r,E=eL.clone().add(eR).multiplyScalar(0.5);
  return p=>{
    const dy=p.y-E.y,front=ss(E.z-0.07,E.z-0.01,p.z);
    for(const e of [eL,eR]){const d=v.copy(p).sub(e).length(),k=1+0.17*(1-ss(0.016,0.036,d));if(k>1)p.sub(e).multiplyScalar(k).add(e)}
    if(dy<0){const w=ss(0,0.035,-dy);p.y=E.y+dy*lerp(1,0.80,w);p.x*=1-0.13*ss(0.02,0.09,-dy);p.z-=0.016*ss(0.055,0.11,-dy)*front;
      const nose=Math.exp(-((p.x/0.02)**2+((dy+0.032)/0.022)**2))*front;p.z-=0.011*nose;p.y+=0.004*nose;
      const cheek=Math.exp(-(((dy+0.048)/0.028)**2)-(((Math.abs(p.x)-0.042)/0.022)**2))*front;p.z+=0.006*cheek;p.x+=Math.sign(p.x)*0.004*cheek;
    }else{const w=ss(0,0.045,dy);p.y=E.y+dy*lerp(1,1.09,w);p.x*=1+0.06*w;p.z=E.z-0.075+(p.z-(E.z-0.075))*(1+0.04*w)}
    return p;
  };
}

// ---- growing stout ----
// a generous belly: the front of the trunk pushed out, the flanks a little, and what hangs from it falls from its widest
function bellyShape(rig){
  const hip=rig.at.thigh_l.y,arms=new Set(rig.names.map((n,i)=>/arm|hand|thumb|index|middle|ring|pinky|clavicle/.test(n)?i:-1).filter(i=>i>=0));
  return (p,J,W,i)=>{
    let a=0;for(let k=0;k<4;k++)if(arms.has(J[i*4+k]))a+=W[i*4+k];
    const d=p.y-hip-0.15,k=Math.exp(-((d/(d>0?0.15:0.34))**2)-((p.x/0.24)**2))*(1-Math.min(1,a));
    p.z+=0.2*k*ss(-0.06,0.09,p.z);p.x*=1+0.2*k;
  };
}

// ---- pieces ----
// a piece being built: points with a color and the bones that carry them
export function piece(rig){
  const q={P:[],C:[],J:[],W:[],I:[],n:0,uv:null};   // uv: one point of the picture for all of it
  const bone=n=>Math.max(0,rig.names.indexOf(n));
  q.point=(p,c,w)=>{q.P.push(p.x??p[0],p.y??p[1],p.z??p[2]);q.C.push(c[0],c[1],c[2]);const L=(typeof w==='string'?[[w,1]]:w).filter(a=>a[1]>0).slice(0,4),sum=L.reduce((a,b)=>a+b[1],0);
    for(let k=0;k<4;k++){q.J.push(L[k]?bone(L[k][0]):0);q.W.push(L[k]?L[k][1]/sum:0)}return q.n++};
  // rings of points joined into a sheet: rows[j][i]; closed joins the last of a row to the first
  q.sheet=(rows,closed=true)=>{for(let j=0;j+1<rows.length;j++){const a=rows[j],b=rows[j+1],n=a.length;for(let i=0;i<(closed?n:n-1);i++){const k=(i+1)%n;q.I.push(a[i],b[i],a[k],a[k],b[i],b[k])}}};
  // a tube: rings [{c:[x,y,z], rx, rz, w, col}]
  q.tube=(rings,seg=12,caps=true)=>{const rows=rings.map(r=>Array.from({length:seg},(_,i)=>{const a=i/seg*TAU;return q.point([r.c[0]+Math.sin(a)*r.rx,r.c[1],r.c[2]+Math.cos(a)*r.rz],r.col,r.w)}));q.sheet(rows);
    if(caps)for(const [r,row] of [[rings[0],rows[0]],[rings[rings.length-1],rows[rows.length-1]]]){const m=q.point(r.c,r.col,r.w);for(let i=0;i<seg;i++)q.I.push(m,row[i],row[(i+1)%seg])}};
  // the surface of some mesh, pushed out by d, where keep(p) holds. color(p) -> [r,g,b]
  q.shell=(R,keep,d,color,shape)=>{const ok=new Uint8Array(R.n),p=new V();
    for(let i=0;i<R.n;i++)ok[i]=keep(p.fromArray(R.P,i*3))?1:0;
    const made=new Map(),mid=new V();
    for(let t=0;t<R.index.length;t+=3){const T=[R.index[t],R.index[t+1],R.index[t+2]];if(!T.every(i=>ok[i]))continue;
      mid.set(0,0,0);for(const i of T)mid.add(v.fromArray(R.P,i*3));const c=color(mid.divideScalar(3)),tone=c.join();
      for(const i of T){const key=i+':'+tone;let m=made.get(key);if(m===undefined){p.fromArray(R.P,i*3).addScaledVector(v.fromArray(R.N,i*3),d);shape?.(p);const w=[];for(let k=0;k<4;k++)w.push([rig.names[R.J[i*4+k]],R.W[i*4+k]]);made.set(key,m=q.point(p,c,w))}q.I.push(m)}}};
  return q;
}
// the outline of the head at a height, from the head and the hair on it
export function headRing(Rs,y,band=0.012){
  let x=0,z0=9,z1=-9;for(const R of Rs)for(let i=0;i<R.n;i++){if(Math.abs(R.P[i*3+1]-y)>band)continue;const px=Math.abs(R.P[i*3]),pz=R.P[i*3+2];if(px>0.13)continue;x=Math.max(x,px);z0=Math.min(z0,pz);z1=Math.max(z1,pz)}
  return z1<z0?{rx:0.03,rz:0.03,cz:-0.01}:{rx:x,rz:(z1-z0)/2,cz:(z0+z1)/2};
}
// The skirt of a coat as something cloth can be worn under: how near the middle its inside comes at a way round and a height, and the bones
// that carry it there. Cloth put just inside, on the same bones, can never come through it, however the legs go.
const AXIS=-0.012,WAYS=48,BAND=0.025;
function liningOf(R,below){
  const cells=new Map();let hem=9;
  for(let t=0;t<R.index.length;t+=3){
    const T=[R.index[t],R.index[t+1],R.index[t+2]];if(T.every(i=>R.P[i*3+1]>below))continue;
    const edge=(a,b)=>Math.hypot(R.P[a*3]-R.P[b*3],R.P[a*3+1]-R.P[b*3+1],R.P[a*3+2]-R.P[b*3+2]),n=Math.max(1,Math.ceil(Math.max(edge(T[0],T[1]),edge(T[1],T[2]),edge(T[2],T[0]))/0.012));
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
      const k=[1-(i+j)/n,i/n,j/n],at=c=>k[0]*R.P[T[0]*3+c]+k[1]*R.P[T[1]*3+c]+k[2]*R.P[T[2]*3+c],x=at(0),y=at(1),z=at(2)-AXIS;if(y>below)continue;
      const near=T[k[0]>=k[1]&&k[0]>=k[2]?0:k[1]>=k[2]?1:2],key=Math.round(y/BAND)*WAYS+(Math.round(Math.atan2(x,z)/TAU*WAYS)+WAYS)%WAYS,r=Math.hypot(x,z),c=cells.get(key);
      hem=Math.min(hem,y);if(!c||r<c.r)cells.set(key,{r,i:near});
    }
  }
  // at(way, height) -> {r, i}; over the coat's front opening, what is nearest round from it
  const at=(a,y)=>{const j=Math.round(Math.max(y,hem)/BAND),w=Math.round(a/TAU*WAYS);
    for(let far=1;far<=WAYS/2;far++){let best=null;for(let dj=-1;dj<=1;dj++)for(let d=-far;d<=far;d++){const c=cells.get((j+dj)*WAYS+((w+d)%WAYS+WAYS)%WAYS);if(c&&(!best||c.r<best.r))best=c}if(best)return best}
    return null};
  return {hem,at};
}
// a long skirt round the legs: it sits and strides with them. coat: {R, line} a coat it is worn under, which it then stays inside
function underRobe(q,rig,top,bottom,col,r0=[0.158,0.135],r1=[0.305,0.25],coat=null){
  const hip=rig.at.thigh_l.y,knee=rig.at.calf_l.y,rows=[],J=coat?24:12,N=coat?36:28;
  for(let j=0;j<=J;j++){const k=j/J,y=lerp(top,bottom,k),rx=lerp(r0[0],r1[0],k),rz=lerp(r0[1],r1[1],k);
    rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU,fold=1+0.05*k*Math.sin(a*11),x=Math.sin(a)*rx*fold,z=Math.cos(a)*rz*fold;
      const down=ss(hip+0.08,hip-0.14,y),low=ss(knee+0.06,knee-0.08,y)*0.72,left=ss(-0.13,0.13,x);   // (below the knee it hangs between thigh and shin; a robe never bends its knees to sit)
      const own=[['pelvis',1-down],['thigh_l',down*(1-low)*left],['thigh_r',down*(1-low)*(1-left)],['calf_l',down*low*left],['calf_r',down*low*(1-left)]];
      const c=coat?.line.at(a,y);if(!c)return q.point([x,y,z+AXIS],col,own);
      // inside the coat, on the coat's bones; below its hem it flares out again and goes over to its own
      const {R}=coat,theirs=[0,1,2,3].map(n=>[rig.names[R.J[c.i*4+n]],R.W[c.i*4+n]]),under=ss(coat.line.hem+0.02,coat.line.hem-0.05,y),nom=Math.hypot(x,z),inside=Math.min(nom,c.r-0.028),
        r=lerp(inside,Math.max(inside,nom*1.04),ss(coat.line.hem,coat.line.hem-0.04,y));   // (out again at once, round the boot tops)
      const mix=new Map();for(const [L,f] of [[theirs,1-under],[own,under]])for(const [n,w] of L)if(w*f>0)mix.set(n,(mix.get(n)||0)+w*f);
      return q.point([Math.sin(a)*r,y,Math.cos(a)*r+AXIS],col,[...mix].sort((a,b)=>b[1]-a[1]))}))}
  q.sheet(rows);
}
// a cloak from the shoulders down the back
function cloak(q,rig,col,edge,bottom){
  const sh=rig.at.upperarm_l,rows=[];
  for(let j=0;j<=10;j++){const k=j/10,y=lerp(sh.y+0.045,bottom,k),half=lerp(0.15,0.27,ss(0,0.5,k))+0.03*k;
    rows.push(Array.from({length:15},(_,i)=>{const u=i/14*2-1,z=sh.z-0.115-0.085*ss(0,0.3,k)-0.05*k+0.09*u*u*(1-0.6*k)+0.014*k*Math.sin(u*9);
      const hi=ss(0.1,0.28,k),lo=ss(0.45,0.75,k);
      return q.point([u*half,y-(j?0:0.02*u*u),z+(j?0:0.03)],Math.abs(u)>0.92||j===10?edge:col,[['spine_03',1-hi],['spine_02',hi*(1-lo)],['pelvis',lo]])}))}
  q.sheet(rows,false);
}
// a chain or collar lying on the chest
function chain(q,rig,y,rx,rz,cz,col,r=0.007,dip=0.09){
  const rings=Array.from({length:33},(_,i)=>{const a=i/32*TAU,f=Math.max(0,Math.cos(a))**2;return [Math.sin(a)*rx,y-dip*f,cz+Math.cos(a)*rz+0.02*f]});
  q.sheet(rings.map(c=>[[0,r,0],[0,0,r],[0,-r,0],[0,0,-r]].map(o=>q.point([c[0]+o[0],c[1]+o[1],c[2]+o[2]],col,'spine_03'))));
}
// a point given as if the arm hung at the side, moved to where the rest pose has that arm
function hanging(rig,s){const sh=rig.at['upperarm_'+s],d=rig.at['lowerarm_'+s].clone().sub(sh).normalize(),to=new V((s==='l'?1:-1)*0.16,-1,0.02).normalize(),back=new THREE.Quaternion().setFromUnitVectors(to,d);
  return {sh,at:p=>new V(...p).sub(sh).applyQuaternion(back).add(sh),elbow:rig.at['lowerarm_'+s].clone().sub(sh).applyQuaternion(back.clone().invert()).add(sh)}}

// ---- what each wears over the base: {name: [piece, material]} ----
function dressUp(body,rig,R,light){
  const O={},D=DERIVED[body],add=(name,mat='piece')=>(O[name]??=[piece(rig),mat])[0];
  const H=R.Head,head=rig.at.head,eye=rig.at.eye_l.y,hip=rig.at.thigh_l.y,knee=rig.at.calf_l.y,sh=rig.at.upperarm_l,neck=rig.at.neck_01.y;
  let top=0;for(let i=1;i<H.n*3;i+=3)top=Math.max(top,H.P[i]);
  const hairs=[H,R.HairCap].filter(Boolean),ring=(y,grow=0)=>{const o=headRing(hairs,y);return {rx:o.rx+grow,rz:o.rz+grow,cz:o.cz}};
  const dome=(q,from,col,brim,grow=0.012)=>{const rings=[];if(brim){const o=ring(from,grow);rings.push({c:[0,from-0.016,o.cz],rx:o.rx+brim,rz:o.rz+brim,w:'head',col})}
    for(let j=0;j<=5;j++){const y=lerp(from,top,j/5),o=ring(Math.min(y,top-0.012),grow),k=j===5?0.45:1;rings.push({c:[0,y+(j===5?0.022:0),o.cz],rx:o.rx*k,rz:o.rz*k,w:'head',col})}
    q.tube(rings,20,false);const o=rings[rings.length-1],m=q.point([0,top+0.036,o.c[2]],col,'head'),n=q.n-1;for(let i=0;i<20;i++)q.I.push(m,n-20+i,n-20+(i+1)%20)};
  const torso=(lo,hi,out=0.235)=>p=>p.y>lo&&p.y<hi&&Math.abs(p.x)<out;
  const cloth=R.Tunic||R.Gown,belt=(y,col,d)=>add('Belt').shell(cloth,torso(y-0.026,y+0.026,0.2),d,()=>col);
  if(D.child){
    // bare shins under short trousers or a short dress
    const q=add('Legs','handskin'),skin=R.handColor;
    for(const s of ['l','r']){const k=rig.at['calf_'+s],a=rig.at['foot_'+s],ring=(u,r,w)=>({c:[lerp(k.x,a.x,u),lerp(k.y,a.y,u),lerp(k.z,a.z,u)-0.004],rx:r,rz:r*1.08,w,col:skin});
      q.tube([ring(-0.16,0.056,'thigh_'+s),ring(0,0.053,[['thigh_'+s,0.5],['calf_'+s,0.5]]),ring(0.25,0.058,'calf_'+s),ring(0.55,0.047,'calf_'+s),ring(0.82,0.034,'calf_'+s),ring(0.99,0.037,'calf_'+s)],14,false)}
    // a mop of hair of their own, down over the brow
    {const h=add('Mop','hair'),c=headRing(hairs,eye,0.02),boy=D.child==='boy',tuft=p=>{const a=Math.sin(p.x*173+p.z*97)*Math.sin(p.y*151-p.z*131);p.x+=p.x*0.05*(1+a);p.y+=boy?0.006*a:0.002*a};
      // the lower edge is drawn up to one line, so the fringe doesn't follow the triangles
      const line=p=>p.z<c.cz+0.012?eye-(boy?0.025:0.05):eye+0.048+0.009*Math.sin(p.x*140)*(boy?1:0.3),edge=p=>{const l=line(p);if(p.y<l)p.y=l;tuft(p)};
      const on=p=>p.y>head.y-0.06&&p.y>line(p)-0.016;
      h.shell(H,on,0.014,()=>HAIR,edge);if(R.HairCap)h.shell(R.HairCap,on,0.012,()=>HAIR,edge)}
    if(D.child==='boy'){belt(1.06,LEATHER,0.012)}
    else{
      // two braids behind the shoulders
      const q=add('Braids','hair'),o=ring(eye-0.02);
      for(const s of [-1,1]){const rings=[];for(let j=0;j<=14;j++){const u=j/14,r=(0.026-0.012*u)*(1+0.22*Math.sin(j*2.4)),y=eye-0.03-u*0.34,hw=ss(0.2,0.7,u);
          rings.push({c:[s*(o.rx*0.92+0.012*u),y,o.cz-o.rz*0.45-0.02*u],rx:r,rz:r,w:[['head',1-hw],['spine_03',hw]],col:HAIR})}
        rings.push({c:[s*(o.rx*0.92+0.012),eye-0.385,o.cz-o.rz*0.45-0.02],rx:0.018,rz:0.018,w:'spine_03',col:RED});q.tube(rings,8)}
    }
    return O;
  }
  if(D.bald){
    // the files' heads are open under the hair, so the crown is closed with skin first; what is left of his hair is short, round the sides and back
    const S=run(skullOf(R.Head,R.HairCap,rig,light?21:0,light?6:12)),skin=add('Scalp',light?'handskin':'skin'),hair=add('Fringe','hair'),rows=[];
    skin.uv=S.uv;for(const r of S.rows)rows.push(r.map(p=>skin.point(p,R.handColor,'head')));skin.sheet(rows.map(r=>[...r].reverse()));
    const edge=p=>eye+0.040+0.007*Math.sin(p[0]*170+p[2]*90)+0.012*ss(0.03,-0.05,p[2]),front=c=>0.088-0.25*Math.max(0,c[1]-eye);
    const grows=p=>p[1]<edge(p)&&p[1]>eye-0.075&&p[2]<front(p);
    // a close cap of it, then lock by lock, lying down and back
    const cap=S.rows.map(r=>r.map(p=>{const n=S.out(p),h=grows(p)?0.004:-1;return h<0?-1:hair.point([p[0]+n[0]*h,p[1]+n[1]*h,p[2]+n[2]*h],HAIR,'head')}));
    for(let j=0;j+1<cap.length;j++)for(let i=0,n=cap[j].length;i<n;i++){const k=(i+1)%n,a=cap[j][i],b=cap[j+1][i],c=cap[j][k],d=cap[j+1][k];if(a>=0&&b>=0&&c>=0)hair.I.push(a,b,c);if(c>=0&&b>=0&&d>=0)hair.I.push(c,b,d)}
    const lock=(p,len,wide,lift)=>{const n=S.out(p),r=Math.sin(p[0]*911+p[1]*677+p[2]*433),dn=new V(0,-1,-0.35-0.3*r).addScaledVector(v.set(...n),-(-n[1]-(0.35+0.3*r)*n[2])).normalize(),sd=new V().crossVectors(dn,v.set(...n)).normalize();
      const at=(t,h,w)=>[0,1,2].map(i=>p[i]+dn.getComponent(i)*len*t+n[i]*h+sd.getComponent(i)*w),A=hair.point(at(0,0.002,-wide),HAIR,'head'),B=hair.point(at(0,0.002,wide),HAIR,'head'),C=hair.point(at(0.55,lift,-wide*0.8),HAIR,'head'),E=hair.point(at(0.55,lift,wide*0.8),HAIR,'head'),F=hair.point(at(1,lift*0.7,r*wide),HAIR,'head');hair.I.push(A,C,B,B,C,E,C,F,E)};
    const N=light?260:2600,q=[0,0,0];for(let i=0;i<N;i++){const u=(i*0.754877)%1,w=(i*0.569840)%1,j=Math.min(S.rows.length-2,Math.floor(u*(S.rows.length-1))),r=S.rows[j],k=Math.floor(w*r.length),f=u*(S.rows.length-1)-j;for(let c=0;c<3;c++)q[c]=lerp(r[k][c],S.rows[j+1][k][c],f);
      if(q[1]<edge(q)+0.006*Math.sin(i*7.3)&&q[1]>eye-0.08&&q[2]<front(q)+0.004*Math.sin(i*3.1)){const thin=ss(edge(q)+0.006,edge(q)-0.02,q[1]);lock(q,0.014+0.012*thin,light?0.012:0.0042,0.003+0.0045*thin)}}
    // and where the head's own skin is painted with its roots, behind the ears and down the nape
    const H0=R.Head;let m=0;for(let i=0;i<H0.n;i+=light?1:2){const p=[H0.P[i*3],H0.P[i*3+1],H0.P[i*3+2]];if(p[2]>0.03||p[1]<eye-0.082-0.014*Math.sin(p[0]*140)||p[1]>eye+0.05||Math.abs(p[0])>0.078)continue;if(m++%2)continue;lock(p,0.013,light?0.01:0.0036,0.0022)}
    straggle(add('Scraggle','beard'),R,eye,light?34:150,0.075);
  }
  if(D.longbeard){
    // white hair to the collar and a beard to the breast
    straggle(add('Scraggle','beard'),R,eye,light?90:420,0.30,true);
  }
  if(D.curls){
    // a head of curls, full to the shoulders: locks all over the scalp, each a little knot of its own
    const q=add('Curls','hair'),o=ring(eye+0.02),knot=(c,r,w)=>q.tube([{c:[c[0],c[1]-r,c[2]],rx:r*0.45,rz:r*0.45,w,col:HAIR},{c,rx:r,rz:r,w,col:HAIR},{c:[c[0],c[1]+r,c[2]],rx:r*0.45,rz:r*0.45,w,col:HAIR}],6,true);
    for(let j=0;j<11;j++){const y=lerp(eye-0.15,top+0.012,j/10),g=ring(Math.min(Math.max(y,eye-0.02),top-0.014)),wide=y<eye?1.22:1,crown=y>top-0.03?0.55:1,n=26;
      for(let i=0;i<n;i++){const a=(i+(j%2)*0.5)/n*TAU,x=Math.sin(a),z=Math.cos(a),jit=Math.sin(j*37.1+i*91.7);
        // the face is left clear, up to the hairline
        if(z>0.35&&y<eye+0.066||z>-0.1&&y<eye-0.04&&Math.abs(x)<0.8)continue;
        const hw=ss(eye-0.02,eye-0.16,y);
        knot([x*(g.rx*wide+0.012)*crown,y+0.008*jit,g.cz+z*(g.rz*wide+0.012)*crown],0.022+0.006*jit,[['head',1-hw*0.6],['neck_01',hw*0.6]])}}
    knot([0,top+0.02,o.cz],0.04,'head');
  }
  if(D.outfit==='fighter'||D.outfit==='brute'){
    const waist=hip+0.11,bare=D.outfit==='brute',tone=(c,p,k=0.12)=>c.map(v=>v*(1-k+2*k*(((Math.sin(p.x*91.7+p.y*63.3+p.z*77.1)*43758.5)%1+1)%1)));
    // along a forearm: how far from elbow to hand a point is, and how far off that line
    const arm=s=>{const e=rig.at['lowerarm_'+s],d=rig.at['hand_'+s].clone().sub(e),l=d.length();d.divideScalar(l);return p=>{v.copy(p).sub(e);const t=v.dot(d);return [t/l,v.addScaledVector(d,-t).length()]}};
    // vambraces of leather with three straps, the left one plated
    for(const s of ['l','r']){const at=arm(s);add('Bracer',s==='l'?'metal':'piece').shell(cloth,p=>{const [t,r]=at(p);return Math.sign(p.x)===(s==='l'?1:-1)&&t>0.10&&t<0.94&&r<0.1},0.012,p=>{const t=at(p)[0];return Math.abs(t-0.2)<0.05||Math.abs(t-0.52)<0.05||Math.abs(t-0.84)<0.05?lin(0x2a1a10):s==='l'?STEEL:LEATHER})}
    belt(waist,lin(0x2c1b10),bare?0.026:0.034);
    if(bare){
      // a broad strap from the right shoulder to the left hip and round the back, with bright studs
      const line=p=>(p.x+0.13)*0.72+(p.y-sh.y-0.02)*0.62,on=p=>p.y>waist-0.02&&Math.abs(p.x)<0.2&&Math.abs(line(p))<0.036;
      const zAt=(x,y,front)=>{let z=null;for(const j of cloth.index){const px=cloth.P[j*3],py=cloth.P[j*3+1],pz=cloth.P[j*3+2];if(Math.abs(py-y)<0.05&&Math.abs(px-x)<0.05&&(z===null||pz*front>z*front))z=pz}return z??front*0.1};
      if(!light)add('Strap').shell(cloth,on,0.012,p=>Math.abs(line(p))>0.027?lin(0x1c110a):lin(0x3a2214));
      // (too few triangles in a light copy to cut it from: a ribbon before and one behind)
      else for(const front of [1,-1]){const q=add('Strap'),rows=[];for(let i=0;i<=8;i++){const y=lerp(sh.y+0.03,waist,i/8),x=-0.13-(y-sh.y-0.02)*0.62/0.72,w=y>sh.y-0.2?'spine_03':'spine_01';rows.push([-1,1].map(s=>q.point([x+s*0.03,y+s*0.026,zAt(x,y,front)+front*0.016],lin(0x3a2214),w)))}q.sheet(rows,false)}
      const q=add('Studs','metal'),T=cloth;for(const front of [1,-1])for(let i=0;i<8;i++){const y=lerp(sh.y-0.01,waist+0.03,i/7),x=-0.13-(y-sh.y-0.02)*0.62/0.72;let z=null;for(const j of T.index){const px=T.P[j*3],py=T.P[j*3+1],pz=T.P[j*3+2];if(Math.abs(py-y)<0.045&&Math.abs(px-x)<0.045&&(z===null||pz*front>z*front))z=pz}
        if(z===null)continue;const c=[x,y,z+front*0.014],r=0.0105,w=y>sh.y-0.2?'spine_03':'spine_01',o=q.point([c[0],c[1],c[2]+front*0.009],STEEL,w),R=[0,1,2,3,4,5].map(k=>q.point([c[0]+Math.cos(k/6*TAU)*r,c[1]+Math.sin(k/6*TAU)*r,c[2]],STEEL,w));for(let k=0;k<6;k++)front>0?q.I.push(o,R[k],R[(k+1)%6]):q.I.push(o,R[(k+1)%6],R[k])}
    }else{
      const V2=add('Vest');V2.shell(cloth,torso(waist-0.055,sh.y+0.035,0.172),0.022,p=>{const seam=Math.abs(p.x)<0.009&&p.z>0||Math.abs(p.y-(waist+0.13))<0.007||p.y<waist-0.03||p.y>sh.y+0.015;return tone(seam?lin(0x22140b):lin(0x54361f),p)});
      // leather strips hanging from the belt
      for(let i=0;i<14;i++){const a=(i+0.5)/14*TAU,x=Math.sin(a),z=Math.cos(a),rows=[0,1,2,3].map(j=>{const y=waist-0.03-j*0.075,r=0.196+j*0.013,low=ss(hip+0.04,hip-0.2,y),l=ss(-0.08,0.08,x);return [-1,1].map(e=>{const b=a+e*0.19;return V2.point([Math.sin(b)*r*1.08,y,Math.cos(b)*r*0.93-0.014],j===3?lin(0x22140b):lin(0x4a2f1b),[['pelvis',1-low*0.9],['thigh_l',low*0.9*l],['thigh_r',low*0.9*(1-l)]])})});V2.sheet(rows,false)}
    }
    // what only some have: a steel shoulder, a plain helmet with a guard down the nose, a round shield in the school's color
    add('Guard','metal').shell(cloth,p=>p.x>0.13&&p.distanceTo(v.set(sh.x+0.015,sh.y,sh.z))<0.115,0.03,p=>tone(STEEL,p,0.08));
    {const q=add('Helm2','metal'),base=eye+0.05;dome(q,base,STEEL,0.010,0.013);const o=ring(base,0.016);q.tube([{c:[0,base-0.006,o.cz],rx:o.rx+0.004,rz:o.rz+0.004,w:'head',col:MAIL},{c:[0,base+0.022,o.cz],rx:o.rx+0.002,rz:o.rz+0.002,w:'head',col:MAIL}],20,false);
      const z=o.cz+o.rz+0.006,rows=[[base+0.01,0.012],[base-0.035,0.009],[base-0.078,0.013]].map(([y,w],j)=>[-w,0,w].map((x,i)=>q.point([x,y,z+(i===1?0.008:0)+j*0.003],STEEL,'head')));q.sheet(rows,false);
      for(const s of [-1,1]){const rows=[[base,1],[eye-0.04,1],[eye-0.085,0.8]].map(([y,k])=>{const o=ring(y,0.014);return [-0.035,0.005,0.04].map(z=>q.point([s*(o.rx+0.003)*(z>0.03?0.95:1),y,o.cz+z*k],MAIL,'head'))});q.sheet(rows,false)}}
    {const g=add('Shield','gown'),bossy=add('Boss','metal'),A=hanging(rig,'l'),E=A.elbow,cy=E.y-0.13,cz=E.z+0.03,x=E.x+0.085,disc=(q,r0,r1,d0,d1,col,n=22)=>{const row=(r,d)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU;return q.point(A.at([x+d,cy+Math.sin(a)*r,cz+Math.cos(a)*r]),col,'lowerarm_l')});q.sheet([row(r0,d0),row(r1,d1)])};
      disc(g,0.075,0.17,0.034,0.026,[0.66,0.66,0.66]);disc(g,0.17,0.262,0.026,0,DYED);disc(g,0.262,0.07,-0.004,0.012,[0.30,0.24,0.18]);
      disc(bossy,0.255,0.285,0.004,-0.004,STEEL);disc(bossy,0.285,0.25,-0.004,-0.012,MAIL);disc(bossy,0.001,0.05,0.075,0.062,STEEL);disc(bossy,0.05,0.085,0.062,0.03,STEEL)}
    return O;
  }
  if(D.outfit==='guard'||D.outfit==='royal'){
    const royal=D.outfit==='royal',waist=hip+0.11;
    const metal=add('Helm','metal'),base=eye+0.038;
    dome(metal,base,royal?lin(0xc9ccd2):STEEL,royal?0.008:0.052);
    const o=ring(base,0.013);metal.tube([{c:[0,base-0.004,o.cz],rx:o.rx+0.003,rz:o.rz+0.003,w:'head',col:royal?GOLD:MAIL},{c:[0,base+0.018,o.cz],rx:o.rx+0.001,rz:o.rz+0.001,w:'head',col:royal?GOLD:MAIL}],20,false);
    if(royal){const q=add('Plume');const t=ring(top-0.03);for(let j=0,prev=null;j<=10;j++){const u=j/10,a=lerp(0.5,-2.1,u),c=[0,top+0.02+0.085*Math.sin(Math.min(1,u*2)*1.57)-0.14*u*u,t.cz+0.11*Math.cos(a)*u+0.04-0.14*u],r=0.012+0.032*Math.sin(u*3.0);
        const row=Array.from({length:8},(_,i)=>{const b=i/8*TAU;return q.point([c[0]+Math.sin(b)*r*0.55,c[1]+Math.cos(b)*r,c[2]],RED,'head')});if(prev)q.sheet([prev,row]);prev=row}
      // cheek plates
      for(const s of [-1,1]){const g=add('Helm','metal'),rows=[[base,1],[eye-0.03,1],[eye-0.075,0.75]].map(([y,k])=>{const o=ring(y,0.012);return [-0.02,0.02,0.055].map(z=>g.point([s*(o.rx+0.002)*(z>0.04?0.93:1),y+(z>0.04&&k<1?0.012:0),o.cz+z*k],STEEL,'head'))});g.sheet(rows,false)}}
    // the collar of mail, lying over shoulders and throat
    const mail=add('Mail','metal'),speck=p=>{const k=0.86+0.07*Math.floor((((Math.sin(p.x*431.7+p.y*689.3+p.z*517.1)*43758.5)%1+1)%1)*5);return (royal?GOLD:MAIL).map(c=>c*k)};
    mail.shell(cloth,p=>p.y>sh.y-0.075&&Math.abs(p.x)<0.21,royal?0.016:0.019,speck);
    if(royal){
      const plate=add('Plate','metal');
      plate.shell(cloth,torso(waist-0.02,sh.y-0.04,0.19),0.026,p=>p.y<waist+0.02||p.y>sh.y-0.075||Math.abs(p.x)<0.014&&p.z>0?GOLD:WHITE);
      plate.shell(cloth,p=>Math.abs(p.x)>0.15&&p.distanceTo(v.set(Math.sign(p.x)*sh.x,sh.y,sh.z))<0.115,0.028,()=>GOLD);
      underRobe(add('Tabard'),rig,waist+0.01,hip-0.2,WHITE,[0.165,0.14],[0.195,0.175]);
      belt(waist,GOLD,0.033);
      cloak(add('Cloak'),rig,BLUE,GOLD,0.2);
    }else{
      const q=add('Tabard'),quarter=p=>(p.x>0)===(p.y>(sh.y+waist)/2)?RED:GRAY;
      // over chest and back, then hanging below the belt, quartered still
      if(!light)q.shell(cloth,torso(waist-0.04,sh.y+0.03,0.142),0.025,quarter);
      else for(const front of [1,-1]){   // a light copy's few triangles can't be cut cleanly: two sheets that follow the chest and back
        const T=R.Tunic,at=(x,y)=>{let z=null;for(const i of T.index){const px=T.P[i*3],py=T.P[i*3+1],pz=T.P[i*3+2];if(Math.abs(py-y)<0.05&&Math.abs(px-x)<0.05&&(z===null||pz*front>z*front))z=pz}return z??front*0.11};
        for(const [x0,x1] of [[-0.14,0],[0,0.14]])for(const [y0,y1] of [[(sh.y+waist)/2,sh.y-0.01],[waist-0.02,(sh.y+waist)/2]]){
          const rows=[0,1,2,3].map(j=>{const y=lerp(y1,y0,j/3);return [0,1,2,3].map(i=>{const x=lerp(x0,x1,i/3),hi=ss(waist,sh.y,y);return q.point([x,y,at(x,y)+front*0.03],quarter(v.set((x0+x1)/2,(y0+y1)/2,0)),[['spine_01',1-hi],['spine_03',hi]])})});q.sheet(rows,false)}}
      for(const front of [1,-1]){const rows=[];for(let j=0;j<=7;j++){const k=j/7,y=lerp(waist,knee+0.04,k),half=lerp(0.138,0.165,k),low=ss(hip+0.05,hip-0.2,y);
          rows.push(Array.from({length:11},(_,i)=>{const u=i/10*2-1,x=u*half,z=front*(lerp(0.162,0.188,k)-0.04*u*u)-0.014,l=ss(-0.08,0.08,x);
            return q.point([x,y,z],(x>0)===front>0?GRAY:RED,[['pelvis',1-low*0.85],['thigh_l',low*0.85*l],['thigh_r',low*0.85*(1-l)]])}))}q.sheet(rows,false)}
      belt(waist,LEATHER,0.033);
      // the city's shield on the left forearm
      const g=add('Shield'),A=hanging(rig,'l'),E=A.elbow,rows=[];
      for(let j=0;j<=10;j++){const k=j/10,y=E.y+0.13-k*0.52,half=0.17*(k<0.45?1:Math.sqrt(Math.max(0.02,1-((k-0.45)/0.56)**2)));
        rows.push(Array.from({length:11},(_,i)=>{const u=i/10*2-1,z=E.z+0.03+u*half,x=E.x+0.085-0.035*u*u;const rim=Math.abs(u)>0.83||j===0||j===10;
          return g.point(A.at([x,y,z]),rim?STEEL:(u>0)===(k<0.42)?RED:GRAY,'lowerarm_l')}))}
      g.sheet(rows,false);
      const boss=add('Helm','metal'),b=[];for(let j=0;j<=3;j++){const a=j/3*1.45,r=0.045*Math.cos(a);b.push(Array.from({length:10},(_,i)=>boss.point(A.at([E.x+0.087+0.028*Math.sin(a),E.y-0.06+Math.sin(i/10*TAU)*r,E.z+0.03+Math.cos(i/10*TAU)*r]),STEEL,'lowerarm_l')))}boss.sheet(b);
    }
    sword(add('Sword'),rig,waist);
    return O;
  }
  const lady=D.outfit==='gown',waist=(lady?R.waist:hip+0.11);
  if(!lady){
    underRobe(add('UnderRobe','gown'),rig,hip+0.1,0.13,DYED,undefined,undefined,R.Flaps&&{R:R.Flaps,line:liningOf(R.Flaps,hip+0.14)});
    // a hood, round the face and down onto the shoulders
    const q=add('Hood','gown'),o=ring(eye,0.024),rows=[];
    // [height, how wide, how far back, half the angle left open at the front]
    for(const [y,w,back,open] of [[sh.y-0.11,0.4,0.085,2.7],[sh.y-0.02,1.45,0.06,1.7],[neck,1.15,0.035,1.2],[head.y,1.02,0.012,1.0],[eye-0.04,1.04,0,0.9],[eye+0.02,1.05,0,0.86],[eye+0.065,1.03,0,0.66],[top-0.025,0.95,0,0.1],[top+0.016,0.66,0.008,0],[top+0.036,0.2,0.016,0]]){
      const hw=ss(neck-0.04,head.y,y);rows.push(Array.from({length:21},(_,i)=>{const a=open+i/20*(TAU-2*open);return q.point([Math.sin(a)*o.rx*w,y,o.cz-back+Math.cos(a)*(o.rz*w+0.006)],DYED,[['head',hw],['spine_03',1-hw]])}))}
    q.sheet(rows,false);
    const cap=add('Cap'),c=ring(eye+0.06,0.024);cap.tube([{c:[0,eye+0.052,c.cz],rx:c.rx+0.004,rz:c.rz+0.004,w:'head',col:lin(0x1d2c22)},{c:[0,top+0.008,c.cz-0.004],rx:c.rx+0.012,rz:c.rz+0.012,w:'head',col:lin(0x23382a)},{c:[0,top+0.05,c.cz-0.012],rx:c.rx*0.72,rz:c.rz*0.72,w:'head',col:lin(0x23382a)}],20);
    sword(add('Sword'),rig,waist);
    chain(add('Jewels','metal'),rig,sh.y+0.035,0.15,0.125,-0.012,GOLD,0.009,0.14);
    cloak(add('Cloak'),rig,lin(0x3a1438),GOLD,0.32);
  }else{
    chain(add('Jewels','metal'),rig,sh.y+0.055,0.085,0.085,0.004,GOLD,0.005,0.085);chain(add('Jewels','metal'),rig,sh.y+0.04,0.12,0.11,-0.008,GOLD,0.006,0.13);
    add('Jewels','metal').shell(cloth,torso(waist-0.012,waist+0.012,0.19),0.016,()=>GOLD);
    cloak(add('Cloak'),rig,lin(0x54121e),GOLD,0.24);
  }
  return O;
}
// a sheathed sword at the left hip
function sword(q,rig,waist){
  const x=rig.at.thigh_l.x+0.11,ring=(y,z,rx,rz,col)=>({c:[x+(waist-y)*0.06,y,z],rx,rz,w:'pelvis',col}),dz=y=>-0.01-(waist-y)*0.32;
  q.tube([ring(waist-0.04,dz(waist-0.04),0.016,0.036,LEATHER),ring(waist-0.55,dz(waist-0.55),0.012,0.027,LEATHER),ring(waist-0.62,dz(waist-0.62),0.004,0.008,STEEL)],8);
  q.tube([ring(waist-0.045,dz(waist)+0.004,0.02,0.085,STEEL),ring(waist-0.025,dz(waist)+0.004,0.02,0.085,STEEL)],8);
  q.tube([ring(waist-0.025,dz(waist),0.016,0.018,WOOD),ring(waist+0.09,dz(waist)+0.03,0.014,0.016,WOOD),ring(waist+0.12,dz(waist)+0.038,0.028,0.028,STEEL)],8);
}

// ---- heads without their hair ----
// A full person whose hair is off (shaved, or under a hood) has the files' head open at the crown: this is the skin that closes it.
// -> {geometry, material, head, bare, clean}: geometry and material make the crown, to add beside the head's mesh (in its bound space); bare
// is the head's own geometry with aShave, how much of the picture there gives way to the clean skin at `clean` (shared-person.js). Kept a body.
const scalps=new Map();
export function scalpOf(model,body){return run(scalpSteps(model,body))}
export function* scalpSteps(model,body){
  yield;
  const rig=read(model),head=rig.meshes.find(m=>plainName(m.name)==='Head'),cap=rig.meshes.find(m=>plainName(m.name)==='HairCap');
  if(!head||!cap||rig.meshes.some(m=>plainName(m.name)==='Scalp'))return null;
  let s=scalps.get(body);
  if(!s){
    yield;const H=rest(head);yield;const C=rest(cap);yield;const S=yield* skullOf(H,C,rig,0,10),q=piece(rig),eye=rig.at.eye_l.y,R=S.rows,n=R[0].length;
    // the hair's cap is lumpy: the crown is smoothed, and its first ring lapped a little down over the head, so no chink shows along the opening's
    // ragged edge
    for(let k=0;k<6;k++)for(let j=1;j+1<R.length;j++)R[j]=R[j].map((p,i)=>p.map((c,a)=>c*0.4+0.15*(R[j][(i+1)%n][a]+R[j][(i+n-1)%n][a]+R[j-1][i][a]+R[j+1][i][a])));
    yield;
    for(let k=0;k<8;k++)R[0]=R[0].map((p,i)=>p.map((c,a)=>c*0.5+0.25*(R[0][(i+1)%n][a]+R[0][(i+n-1)%n][a])));
    const lap=R[0].map((p,i)=>{const o=S.out(p),up=R[1][i];return [0,1,2].map(k=>p[k]-(up[k]-p[k])*1.3+o[k]*0.001)});
    yield;
    q.sheet([lap,...R].map(r=>r.map(p=>q.point(p,[1,1,1],'head'))).reverse());
    const back=new THREE.Matrix4().copy(H.D).invert(),P=new Float32Array(q.P),uv=head.geometry.attributes.uv,flat=new Float32Array(q.n*2);
    for(let i=0;i<q.n;i++){v.fromArray(P,i*3).applyMatrix4(back).toArray(P,i*3);flat[i*2]=uv.getX(S.uv);flat[i*2+1]=uv.getY(S.uv)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',new THREE.BufferAttribute(flat,2));
    g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint16Array(q.J),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Float32Array(q.W),4));g.setIndex(q.I);g.computeVertexNormals();
    yield;
    // and where the head's own picture is painted with the roots (along the brow, the temples, behind the ears, the nape) it takes clean skin
    const bare=new THREE.BufferGeometry(),w=new Float32Array(H.n);for(const k in head.geometry.attributes)bare.setAttribute(k,head.geometry.attributes[k]);
    for(let i=0;i<H.n;i++){if(!(i%3000))yield;const x=Math.abs(H.P[i*3]),y=H.P[i*3+1]-eye,z=H.P[i*3+2],line=Math.max(0.014,0.064-0.05*(x/0.07)**2);
      const top=ss(line-0.008,line+0.006,y),side=ss(0.092,0.072,z)*ss(0.048,0.062,x)*ss(-0.055,-0.035,y),nape=ss(0.04,0.015,z)*ss(-0.1,-0.082,y),ear=ss(0.079,0.088,x)*ss(0.045,0.025,y);
      w[i]=Math.max(top,side,nape)*(1-ear)}
    bare.setAttribute('aShave',new THREE.BufferAttribute(w,1));bare.setIndex(head.geometry.index);bare.morphAttributes=head.geometry.morphAttributes;bare.morphTargetsRelative=head.geometry.morphTargetsRelative;
    const material=head.material.clone();material.normalMap=null;   // (one point of the picture for all of it has no lie of the skin to follow)
    material.name='skin';
    scalps.set(body,s={geometry:g,bare,material,clean:[uv.getX(S.uv),uv.getY(S.uv)]});
  }
  return {...s,head};
}
export function releaseScalp(body){const s=scalps.get(body);if(s){s.geometry.dispose();s.bare.dispose()}}
// The top of a skull over the opening the files leave under the hair: rings from the opening's own edge up to the crown, following the inside of
// the hair's cap. n: points round (0: every one the edge has). {rows, out(p) -> away from the middle, uv: a clean spot of the brow's picture}
function* skullOf(H,cap,rig,n,m){
  const id=new Map(),name=i=>[0,1,2].map(k=>Math.round(H.P[i*3+k]*5e3)).join(),one=new Int32Array(H.n);for(let i=0;i<H.n;i++){const k=name(i);if(!id.has(k))id.set(k,i);one[i]=id.get(k)}
  const E=new Map(),eye=rig.at.eye_l;for(let t=0;t<H.index.length;t+=3)for(let e=0;e<3;e++){const a=one[H.index[t+e]],b=one[H.index[t+(e+1)%3]];if(a===b)continue;const k=a<b?a*1e6+b:b*1e6+a;E.set(k,(E.get(k)||0)+1)}
  yield;
  // the longest open edge above the neck
  const next=new Map();for(const [k,c] of E)if(c===1){const a=Math.floor(k/1e6),b=k%1e6;if(H.P[a*3+1]<eye.y-0.09||H.P[b*3+1]<eye.y-0.09)continue;(next.get(a)||next.set(a,[]).get(a)).push(b);(next.get(b)||next.set(b,[]).get(b)).push(a)}
  let best=[];const seen=new Set();for(const s of next.keys()){if(seen.has(s))continue;const L=[s];seen.add(s);for(let i=0;i<L.length;i++)for(const b of next.get(L[i]))if(!seen.has(b)){seen.add(b);L.push(b)}if(L.length>best.length)best=L}
  yield;
  const C=new V(0,eye.y+0.016,0.045),pole=new V(0,0.78,-0.62).normalize(),side=new V(1,0,0),fwd=new V().crossVectors(side,pole);
  let ring=best.map(i=>new V().fromArray(H.P,i*3)).map(p=>{const d=p.clone().sub(C);return {p,a:Math.atan2(d.dot(side),d.dot(fwd))}}).sort((a,b)=>a.a-b.a);
  if(n){const R2=[];for(let k=0;k<n;k++){const a=(k+0.5)/n*TAU-Math.PI;let q=ring[0];for(const o of ring)if(Math.abs(o.a-a)<Math.abs(q.a-a))q=o;if(R2.at(-1)!==q)R2.push(q)}ring=R2}
  yield;
  // how far out the hair's cap is in a direction, over a small patch of it
  const caps=[];for(let i=0;i<cap.index.length;i+=n?1:7){const p=new V().fromArray(cap.P,cap.index[i]*3).sub(C),r=p.length();caps.push([p.divideScalar(r),r])}
  const reach=d=>{let s=0,w=0;for(const [q,r] of caps){const c=q.dot(d);if(c<0.93)continue;const k=(c-0.93)**2;s+=r*k;w+=k}return w?s/w:0.09};
  yield;
  let lift=0;for(const [i,o] of ring.entries()){if(!(i%8))yield;const d=o.p.clone().sub(C),r=d.length();lift+=(reach(d.divideScalar(r))-r)/ring.length}
  const rows=[];for(let j=0;j<=m;j++){const t=j/m,row=[];for(const [i,o] of ring.entries()){if(!(i%8))yield;const d=o.p.clone().sub(C),r=d.length();d.divideScalar(r);if(!j){row.push(o.p.toArray());continue}const w=d.angleTo(pole),e=d.clone().multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(pole,Math.sin(t*w)/Math.sin(w)).normalize();
    row.push(e.multiplyScalar(lerp(r,reach(e)-Math.max(0.002,Math.min(0.006,lift)),ss(0,0.3,t))).add(C).toArray())}rows.push(row)}
  yield;
  let uv=0,near=9;for(let i=0;i<H.n;i++){const d=Math.hypot(H.P[i*3]-0.012,H.P[i*3+1]-eye.y-0.042,(H.P[i*3+2]-0.16)*0.3);if(d<near){near=d;uv=i}}
  const o=new V();return {rows,uv,out:p=>o.fromArray(p).sub(C).normalize().toArray()};
}
// the hair painted along the top of a brow goes: those points take their color from the clear skin below it
const browLine=(rig,x,y)=>Math.abs(x)<0.1&&y>rig.at.eye_l.y+Math.max(0.014,0.064-0.05*(x/0.07)**2);
function clearBrow(rig,P,uv,from){const out=uv.clone(),u=uv.getX(from),w=uv.getY(from);for(let i=0;i<uv.count;i++)if(browLine(rig,P[i*3],P[i*3+1])&&uv.getX(i)>-0.5)out.setXY(i,u,w);return out}
// thin locks of uneven length out of a beard; long: a beard that falls to the breast, and hair behind to go with it
function straggle(q,R,eye,count,length,long=false){
  const B=R.BeardCap||R.Beard||R.Head,pts=[];for(let i=0;i<B.n;i++){const x=B.P[i*3],y=B.P[i*3+1],z=B.P[i*3+2];if(y<eye-(long?0.055:0.045)&&y>eye-0.15&&z>0.045&&!(Math.abs(x)<0.024&&y>eye-0.09))pts.push(i)}
  if(!pts.length)return;
  for(let i=0;i<count;i++){
    const p=pts[(i*7919)%pts.length],r=k=>{const s=Math.sin(i*12.9+k*78.2)*43758.5;return s-Math.floor(s)},x=B.P[p*3],y=B.P[p*3+1],z=B.P[p*3+2],low=ss(eye-0.05,eye-0.13,y),mid=1-Math.min(1,Math.abs(x)/0.075);
    const L=length*(0.35+0.65*r(1))*(0.35+0.65*Math.max(low,mid)),w=(count<100?0.011:long?0.0062:0.0024)*(0.7+0.6*r(2)),n=long?6:4,rows=[],c=0.93+0.14*r(3);
    for(let j=0;j<=n;j++){const t=j/n,wave=Math.sin(t*(long?7:9)+r(4)*6)*(long?0.012:0.007)*t,px=x*(1-(long?0.42:-0.12)*t)+wave+(r(5)-0.5)*0.03*t,py=y-L*(t*0.96),pz=z+(long?0.03:0.022)*Math.sin(Math.min(1,t*1.5)*1.5)+(r(6)-0.35)*0.02*t+(long?0.012*t:0);
      const hw=long?ss(0.25,0.85,L*t/0.3):0,e=w*(1-t*t*0.92),a=r(7)*0.9-0.45;rows.push([-1,1].map(s=>q.point([px+Math.cos(a)*e*s,py,pz+Math.sin(a)*e*s],long?[0.72*c,0.71*c,0.69*c]:[0.5*c,0.49*c,0.47*c],[['head',1-hw],['spine_03',hw]])))}
    q.sheet(rows,false);
  }
}

// ---- skirts that sit ----
// New bones beside the legs' own: a long skirt's cloth that hung from the hips now hangs from them (skirtP, and skirtPK below the knee), and
// what already followed a thigh below the knee bends there too (skirtTK). At rest and walking nothing changes; sitting turns them like legs.
function skirtBones(rig){
  const made={};
  for(const s of ['l','r']){const hip=rig.at['thigh_'+s],knee=rig.at['calf_'+s];
    const mk=(name,parent,pos)=>{const b=new THREE.Bone();b.name=name;parent.add(b);b.position.copy(parent.worldToLocal(pos.clone()));b.updateMatrixWorld(true);rig.bones.push(b);rig.names.push(name);rig.B[name]=b;rig.at[name]=pos.clone();made[name]=b};
    mk('skirtP_'+s,rig.B.pelvis,hip);mk('skirtPK_'+s,made['skirtP_'+s],knee);mk('skirtTK_'+s,rig.B['thigh_'+s],knee);}
}
function skirtWeights(rig,P,J,W,i){
  const y=P[i*3+1],hip=rig.at.thigh_l.y,knee=rig.at.calf_l.y;if(y>hip+0.06)return;
  const down=ss(hip+0.06,hip-0.12,y),low=ss(knee+0.09,knee-0.07,y),left=ss(-0.07,0.07,P[i*3]),map=new Map(),put=(n,w)=>{if(w>1e-3){const k=typeof n==='number'?n:rig.names.indexOf(n);map.set(k,(map.get(k)||0)+w)}};
  for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const n=rig.names[J[i*4+k]];
    if(n==='pelvis'||n==='spine_01'){put(n,w*(1-down));for(const [s,f] of [['l',left],['r',1-left]]){put('skirtP_'+s,w*down*f*(1-low));put('skirtPK_'+s,w*down*f*low)}}
    else if(n.startsWith('thigh_')){put(n,w*(1-low));put('skirtTK_'+n.slice(-1),w*low)}
    else put(J[i*4+k],w)}
  const L=[...map].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=L.reduce((a,b)=>a+b[1],0)||1;
  for(let k=0;k<4;k++){J[i*4+k]=L[k]?L[k][0]:0;W[i*4+k]=L[k]?L[k][1]/sum:0}
}

// ---- putting a body together ----
const SKIRTED=/^(Gown|Skirt|Apron|ApronTrim)$/,plainName=n=>n.replace(/_\d+$/,'');
const MATS={};
const matOf=(name)=>MATS[name]??=Object.assign(new THREE.MeshStandardMaterial({name,vertexColors:true,side:THREE.DoubleSide,roughness:name==='metal'?0.42:0.86,metalness:name==='metal'?0.55:0}));
const DROP={guard:/^(Jerkin|Flaps|JerkinTrim|FlapTrim|Lace|Buckle|Belt|BeltEnd|Hair)$/,royal:/^(Jerkin|Flaps|JerkinTrim|FlapTrim|Lace|Buckle|Belt|BeltEnd|Hair)$/,
  boy:/^(Jerkin|Flaps|JerkinTrim|FlapTrim|Lace|Buckle|Belt|BeltEnd|BootStraps|Beard|BeardCap|Mustache)$/,girl:/^(Rings|HairPin|Lace|LaceEdge|Twists)$/,gown:/^(Apron|ApronTrim)$/,fighter:/^(Jerkin|Flaps|JerkinTrim|FlapTrim|Lace|Buckle|Belt|BeltEnd)$/,brute:/^(Jerkin|Flaps|JerkinTrim|FlapTrim|Lace|Buckle|Belt|BeltEnd|Cuffs|NeckBand)$/,sage:/^(Hair|HairCap|Twists|Trousers)$/,linguist:/^(HairPin|ApronTrim)$/};
// which triangles of a base mesh stay: a boy's trousers stop at the knee, hair under a helmet goes
function keeps(body,rig,name,part){
  const knee=rig.at.calf_l.y,brow=rig.at.eye_l.y+0.035;
  return y=>!(body==='boy'&&(name==='Trousers'||part===4)&&y<knee-0.09)&&!(body==='boy'&&(name==='Boots'||name==='Soles'||part===8)&&y>0.2&&y<knee+0.1)&&!((body==='guard'||body==='royal')&&(name==='HairShell'||part===6||name==='HairCap')&&y>brow+0.015);
}
// A full person's robe takes its stripes: hook(q,mesh) for sharedPersonModel's `finish`. kind: a look's `stripe` (aritor-people.js); below 0
// they are on the apron alone
export function stripes(kind){
  return (q,m)=>{
    const k=kind<0?(q.name==='apron'?-kind:0):STRIPED.test(q.name)?kind||0:0;if(!k)return;
    const before=q.onBeforeCompile,key=q.customProgramCacheKey.bind(q),rest={value:new THREE.Matrix4()};
    m.skeleton.bones[0].updateWorldMatrix(true,false);rest.value.copy(m.skeleton.bones[0].matrixWorld).multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix);
    // the files' cloth points are packed small; the stripes go by where a point stands in the rest pose, in meters
    q.onBeforeCompile=(sh,r)=>{before.call(q,sh,r);sh.uniforms.uRest=rest;sh.vertexShader=sh.vertexShader.replace('void main() {','uniform mat4 uRest;varying vec3 vRest;\nvoid main() {\nvRest=(uRest*vec4(position,1.0)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('void main() {',`varying vec3 vRest;\n${STRIPE_GLSL}void main() {`).replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb=aritorStripes(diffuseColor.rgb,vRest,${k.toFixed(2)});`)};
    q.customProgramCacheKey=()=>key()+'|stripe'+k;
  };
}
export function deriveBody(body,source,light=false){
  const D=DERIVED[body],scene=cloneSkinned(source),rig=read(scene),female=!!FEMALE[D.base],skirted=female&&body!=='girl';
  const data=new Map(),R={};
  for(const m of rig.meshes){const r=rest(m);data.set(m,r);R[plainName(m.name)]=r}
  const baseBones=rig.bones.length;rig.bones=[...rig.bones];
  if(female)skirtBones(rig);
  if(light){
    // the same parts, picked out of the one mesh by what dyes them
    const mid=rig.meshes.find(m=>!/^far/i.test(m.name)),r=data.get(mid),part=mid.geometry.attributes._part||mid.geometry.attributes._PART;
    const sub=slot=>{const index=[];for(let t=0;t<r.index.length;t+=3){const i=r.index[t],p=part.getX(i);if((p&15)===slot&&(p>>4)!==2&&(p>>4)!==1)index.push(r.index[t],r.index[t+1],r.index[t+2])}return {...r,index}};
    const above=(q,y)=>({...q,index:q.index.filter((_,i)=>r.P[q.index[i-i%3]*3+1]>y)});
    R.Tunic=R.Gown=sub(1);R.Flaps=sub(3);R.Head=above(sub(0),rig.at.neck_01.y);R.HairCap=sub(6);
    R.handColor=HAND;
  }else{
    const hands=rig.meshes.find(m=>plainName(m.name)==='Hands'),col=hands.geometry.attributes.color,c=[0,0,0];
    for(let i=0;i<col.count;i++){c[0]+=col.getX(i);c[1]+=col.getY(i);c[2]+=col.getZ(i)}
    R.handColor=c.map(x=>x/col.count);R.handMat=hands.material;
  }
  R.waist=female?1.085:1.1;
  const pieces=D.child||D.outfit?dressUp(body,rig,R,light):{};
  const C=D.child?childBones(rig):null,face=D.child?childFace(rig):null;
  const headBones=new Set(rig.names.map((n,i)=>/^(head|eye)/.test(n)?i:-1).filter(i=>i>=0));
  const headWeight=(J,W,i)=>{let h=0;for(let k=0;k<4;k++)if(headBones.has(J[i*4+k]))h+=W[i*4+k];return h};
  // a child's shape: the face first, then every bone's stretch
  let floor=0;
  const p=new V(),q=new V(),sum=new V(),hipY=rig.at.thigh_l.y;
  const shape=(out,J,W,i,skirt)=>{
    const h=headWeight(J,W,i);if(h>0){q.copy(out);face(q);out.lerp(q,h)}
    if(skirt&&out.y<hipY)out.y=hipY-(hipY-out.y)*0.66;
    sum.set(0,0,0);let tot=0;for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const n=rig.names[J[i*4+k]];sum.addScaledVector(q.copy(out).sub(rig.at[n]).applyMatrix3(C.S[n]).add(C.moved[n]),w);tot+=w}
    out.copy(sum.multiplyScalar(1/tot));out.y+=floor;
  };
  if(C)floor=rig.at.foot_l.y*0.70-C.moved.foot_l.y;   // feet back on the ground
  const stout=D.belly?bellyShape(rig):null,form=C?shape:stout&&((out,J,W,i)=>stout(out,J,W,i));
  // the skeletons: the same bones for every mesh, moved if they are a child's
  if(C){const world={};for(const n of rig.names){world[n]=C.moved[n].clone().setY(C.moved[n].y+floor)}
    const place=b=>{if(b.parent.isBone||rig.names.includes(b.name)){b.position.copy(b.parent.worldToLocal(world[b.name].clone()))}b.updateMatrixWorld(true);for(const c of b.children)if(c.isBone)place(c)};
    for(const b of rig.bones)if(!b.parent.isBone){b.parent.updateMatrixWorld(true);place(b)}}
  scene.updateMatrixWorld(true);
  const inverses=rig.bones.map(b=>b.matrixWorld.clone().invert()),one=new THREE.Skeleton(rig.bones,inverses);
  const skinned=(name,geometry,material,parent)=>{const m=new THREE.SkinnedMesh(geometry,material);m.name=name;parent.add(m);parent.updateMatrixWorld(true);m.bind(one,new THREE.Matrix4().copy(m.matrixWorld));return m};
  const geom=(P,N,J,W,index)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));if(N)g.setAttribute('normal',new THREE.BufferAttribute(N,3));
    g.setAttribute('skinIndex',new THREE.BufferAttribute(J,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));g.setIndex(index);return g};
  const home=rig.meshes[0].parent;
  if(!light){
    const handMat=R.handMat;
    for(const m of rig.meshes){
      const name=plainName(m.name),r=data.get(m),g=m.geometry,parent=m.parent;
      if(DROP[body]?.test(name)){parent.remove(m);continue}
      const skirt=female&&SKIRTED.test(name);
      if(!form){
        // a grown body keeps its own points (and their memory); only a skirt gets new weights and the new bones
        if(female){
          if(skirt){const J=Uint16Array.from(r.J),W=Float32Array.from(r.W);for(let i=0;i<r.n;i++)skirtWeights(rig,r.P,J,W,i);
            const n=new THREE.BufferGeometry();for(const k in g.attributes)n.setAttribute(k,g.attributes[k]);n.setAttribute('skinIndex',new THREE.BufferAttribute(J,4));n.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));n.setIndex(g.index);n.morphAttributes=g.morphAttributes;n.morphTargetsRelative=g.morphTargetsRelative;m.geometry=n}
          const D0=r.D;m.bind(new THREE.Skeleton(rig.bones,rig.bones.map((b,i)=>i<baseBones?m.skeleton.boneInverses[i]:b.matrixWorld.clone().invert().multiply(D0).multiply(new THREE.Matrix4().copy(m.bindMatrix).invert()))),m.bindMatrix);
        }
        continue;
      }
      // a child: new points in meters
      const P=Float32Array.from(r.P),N=Float32Array.from(r.N),J=Uint16Array.from(r.J),W=Float32Array.from(r.W),keep=keeps(body,rig,name),index=[];
      for(let t=0;t<r.index.length;t+=3)if(keep(r.P[r.index[t]*3+1])&&keep(r.P[r.index[t+1]*3+1])&&keep(r.P[r.index[t+2]*3+1]))index.push(r.index[t],r.index[t+1],r.index[t+2]);
      if(female&&SKIRTED.test(name))for(let i=0;i<r.n;i++)skirtWeights(rig,r.P,J,W,i);
      const morphs=g.morphAttributes.position,targets=morphs?morphs.map(()=>new Float32Array(r.n*3)):null,E=new THREE.Matrix3().setFromMatrix4(r.D);
      if(body==='boy'&&name==='Trousers')hem(rig,r.P,()=>true);
      for(let i=0;i<r.n;i++){
        p.fromArray(r.P,i*3);form(p,J,W,i,female&&SKIRTED.test(name));p.toArray(P,i*3);
        if(morphs){const a=p.clone();for(let k=0;k<morphs.length;k++){v.fromBufferAttribute(morphs[k],i);if(!g.morphTargetsRelative)v.sub(q.fromBufferAttribute(g.attributes.position,i));if(v.lengthSq()<1e-12)continue;
          const d=v.applyMatrix3(E).add(q.fromArray(r.P,i*3)).clone();form(d,J,W,i,female&&SKIRTED.test(name));d.sub(a).toArray(targets[k],i*3)}}
      }
      const n=geom(P,N,J,W,index);for(const k in g.attributes)if(!/^(position|normal|skin)/.test(k))n.setAttribute(k,g.attributes[k]);
      if(D.bald&&name==='Head'){n.setAttribute('uv',clearBrow(rig,r.P,g.attributes.uv,pieces.Scalp[0].uv));R.headMat=m.material;R.headUv=g.attributes.uv}
      if(morphs){n.morphAttributes.position=targets.map(a=>new THREE.BufferAttribute(a,3));n.morphTargetsRelative=true}
      const mat=m.material;if(mat.name==='skin'){const soft=mat.clone();soft.normalScale?.multiplyScalar(0.25);soft.roughness=0.9;soft.name='skin';m.material=soft}
      parent.remove(m);const made=skinned(m.name,n,m.material,parent);if(morphs){made.morphTargetDictionary={...m.morphTargetDictionary};made.morphTargetInfluences=morphs.map(()=>0)}
    }
    // a bare chest: the shirt's own surface with the weave taken out of it
    if(body==='brute')scene.traverse(m=>{if(m.isMesh&&m.material.name==='tunic'){const q=m.material=m.material.clone();q.normalScale?.multiplyScalar(0.22);q.roughness=0.62;q.name='tunic'}});
    // the pieces
    for(const name in pieces){
      const [o,mat]=pieces[name],P=Float32Array.from(o.P),J=Uint16Array.from(o.J),W=Float32Array.from(o.W),index=[...o.I];
      if(form)for(let i=0;i<o.n;i++){p.fromArray(P,i*3);form(p,J,W,i);p.toArray(P,i*3)}
      const g=geom(P,null,J,W,index);g.setAttribute('color',new THREE.Float32BufferAttribute(o.C,3));g.computeVertexNormals();
      if(mat==='skin'){const u=R.headUv,a=new Float32Array(o.n*2);for(let i=0;i<o.n;i++){a[i*2]=u.getX(o.uv);a[i*2+1]=u.getY(o.uv)}g.setAttribute('uv',new THREE.BufferAttribute(a,2))}
      skinned(name,g,mat==='handskin'?handMat:mat==='skin'?R.headMat:matOf(mat),home);
    }
    return scene;
  }
  // ---- a light copy: one mesh at each distance, the pieces part of it ----
  const hidden=C||D.outfit;
  for(const m of rig.meshes){
    const far=/^far/i.test(m.name),r=data.get(m),g=m.geometry,part=g.attributes._part||g.attributes._PART,parent=m.parent;
    const P=[...r.P],N=[...r.N],J=[...r.J],W=[...r.W],U=[],col=[],K=[],index=[],uv=g.attributes.uv,c=g.attributes.color;
    for(let i=0;i<r.n;i++){U.push(uv?uv.getX(i):-1,uv?uv.getY(i):-1);if(far)col.push(c.getX(i),c.getY(i),c.getZ(i));else col.push(1,1,1);K.push(body==='brute'&&part.getX(i)===1&&r.P[i*3+1]<rig.at.thigh_l.y+0.11?2:part.getX(i))}   // (what hangs below a bare man's belt is cloth, not skin)
    const under=D.outfit==='robe',twin=new Map(),from=[];   // (a point both drawn and not is in twice)
    const hide=i=>{let n=twin.get(i);if(n===undefined){twin.set(i,n=K.length);from.push(i);P.push(r.P[i*3],r.P[i*3+1],r.P[i*3+2]);N.push(r.N[i*3],r.N[i*3+1],r.N[i*3+2]);
      for(let k=0;k<4;k++){J.push(r.J[i*4+k]);W.push(r.W[i*4+k])}U.push(U[i*2],U[i*2+1]);col.push(col[i*3],col[i*3+1],col[i*3+2]);K.push(part.getX(i)|9<<4)}return n};
    for(let t=0;t<r.index.length;t+=3){
      const i=r.index[t],slot=part.getX(i)&15,worn=part.getX(i)>>4;
      // a base's own extra layer (jerkin, apron) is not part of an outfit, nor a beard of a child
      if(hidden&&worn===1&&body!=='girl'&&!D.panel)continue;if(D.bald&&slot===6&&worn!==2)continue;if(C&&worn===2)continue;
      const keep=keeps(body,rig,'',slot);if(![0,1,2].every(k=>keep(r.P[r.index[t+k]*3+1])))continue;
      // under a long robe's under-robe the trousers and the tunic's skirt are not drawn (worn 9), or they would come through it in a stride
      const T=[r.index[t],r.index[t+1],r.index[t+2]];
      if(under&&!worn&&(slot===4||slot===1)&&T.every(i=>r.P[i*3+1]<hipY+0.17))index.push(...T.map(hide));else index.push(...T);
    }
    if(D.bald&&!far){const u=new THREE.BufferAttribute(Float32Array.from(U),2),w=clearBrow(rig,r.P,u,pieces.Scalp[0].uv).array;for(let i=0;i<U.length;i++)U[i]=w[i]}
    const J2=Uint16Array.from(J),W2=Float32Array.from(W);
    const skirtSlot=i=>female&&((K[i]&15)===1||(K[i]&15)===2)&&Math.abs(r.P[i*3])<0.34;
    for(let i=0;i<r.n;i++)if(skirtSlot(i))skirtWeights(rig,r.P,J2,W2,i);
    const J3=[...J2],W3=[...W2],skirtFlag=Array.from({length:r.n},(_,i)=>skirtSlot(i));
    for(const name in pieces){
      const [o,mat]=pieces[name],at=K.length,worn=WORN[name]||0,slot=mat==='handskin'?0:mat==='gown'?1:mat==='hair'?6:mat==='beard'?7:8;
      if(far&&(name==='Jewels'||name==='Belt'))continue;
      const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.Float32BufferAttribute(o.P,3));g2.setIndex(o.I);g2.computeVertexNormals();
      P.push(...o.P);N.push(...g2.attributes.normal.array);J3.push(...o.J);W3.push(...o.W);col.push(...o.C);
      for(let i=0;i<o.n;i++){U.push(-1,-1);K.push(slot|worn<<4);skirtFlag.push(false)}
      for(const i of o.I)index.push(at+i);
    }
    const n=K.length,Pa=Float32Array.from(P),Na=Float32Array.from(N),Ja=Uint16Array.from(J3),Wa=Float32Array.from(W3),head=new Float32Array(n);
    const faces=g.morphAttributes.position,targets=faces&&!C?faces.map(()=>new Float32Array(n*3)):null,E=new THREE.Matrix3().setFromMatrix4(r.D);
    if(targets)for(let k=0;k<faces.length;k++)for(let i=0;i<r.n;i++){v.fromBufferAttribute(faces[k],i);if(!g.morphTargetsRelative)v.sub(q.fromBufferAttribute(g.attributes.position,i));v.applyMatrix3(E).toArray(targets[k],i*3)}
    if(stout)for(let i=0;i<n;i++){p.fromArray(Pa,i*3);stout(p,Ja,Wa,i);p.toArray(Pa,i*3)}
    if(C){
      if(body==='boy')hem(rig,Pa,i=>i<r.n&&(K[i]&15)===4);
      for(let i=0;i<n;i++){head[i]=headWeight(Ja,Wa,i);p.fromArray(Pa,i*3);shape(p,Ja,Wa,i,i<r.n&&skirtFlag[i]);p.toArray(Pa,i*3)}
    }
    const g2=geom(Pa,Na,Ja,Wa,index);
    g2.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(U),2));g2.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g2.setAttribute('_part',new THREE.Float32BufferAttribute(K,1));
    if(C)g2.setAttribute('aHead',new THREE.BufferAttribute(head,1));
    if(targets){g2.morphAttributes.position=targets.map(a=>new THREE.BufferAttribute(a,3));g2.morphTargetsRelative=true}
    parent.remove(m);skinned(m.name,g2,m.material,parent);
  }
  if(C){const h=rig.B.head.getWorldPosition(new V());scene.userData.neck=h.toArray()}
  return scene;
}
const hem=(rig,P,which)=>{const y=rig.at.calf_l.y-0.02;for(let i=0;i<P.length/3;i++)if(which(i)&&P[i*3+1]<y)P[i*3+1]=y};
const HAND=[0.79,0.755,0.74];   // the paint of the files' hands, which skin color dyes
