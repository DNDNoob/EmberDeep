// The hairstyle a crawler picked, on the full-length person: the lifelike head's own locks (lifelike-head.js, models/lifelike/hair-*.bin), so
// the figure wears what the face page shows. They are moved onto the figure's skull (both are GNM heads, nearly of a size), lifted clear of
// whatever of the person is in the way (skull, ears, collar, shawl), laid on the shoulders where they would pass through them, and hung on the
// head and back bones.
// Two styles are made from others: the buzz cut is the short crop's locks cut to a fuzz, and long hair gets more locks behind, since the
// lifelike head (only ever seen from the front) leaves the nape open.
//   HAIR_CUTS                         the styles a recipe may name ('buzz' and the lifelike meshes)
//   figureHairReady(style)            true when a person with it can be built at once
//   loadFigureHair(style)             fetches what it needs
//   figureHair(model,body,style,pointed,cover) -> geometry (kept for the next person of that body), in the rest pose of `model`'s own skinned meshes
//                                     (cover: aritor-wear.js headCover, a hat that presses the hair under its edge)
//   figureHairSteps(...)              the same as a generator, for lib/slices.js
//   releaseFigureHair(body)           gives that body's hair back to the graphics card (it is kept here, and returns at once)
import * as THREE from 'three';
import {loadLifelikeHead,loadLifelikeHair,lifelikeParts,strandTexture} from './lifelike-head.js';
import {HAIR_STYLES} from '../player-face.js';
import {run} from '../lib/slices.js';
import {smoothstep as ss,clamp,TAU} from '../lib/math.js';

export const HAIR_CUTS=['buzz',...HAIR_STYLES.map(s=>s.mesh).filter(Boolean)];
const meshOf=style=>style==='buzz'?'crop':style,CUT=0.3;   // how much of a crop's length a buzz keeps
export const figureHairReady=style=>!!lifelikeParts()?.worn[meshOf(style)];
export const loadFigureHair=style=>loadLifelikeHead().then(()=>loadLifelikeHair(meshOf(style)));

let material=null;
/** The stuff of the locks, before a person makes it their own: named as the files' hair, so it takes their hair color. */
export function figureHairMaterial(){
  if(!material){material=new THREE.MeshStandardMaterial({name:'hair',map:strandTexture(),vertexColors:true,alphaTest:0.38,alphaToCoverage:true,side:THREE.DoubleSide,roughness:0.66,metalness:0});material.userData.soft=true}
  return material;
}

// ---- what the hair has to stay outside of ----
const SOLID=/^(Head|HairCap|NeckBand|Tunic|Gown|Jerkin|JerkinTrim|Coat|CoatTrim|Shawl|ShawlTrim|Pin|UnderRobe|WearCloak|WearScarf)$/,ROW=0.008,ROUND=72;
// how far out the person reaches from an upright line through the skull, by height and by the way round
function* reach(model,low,high,az){
  const rows=Math.ceil((high-low)/ROW)+1,R=new Float32Array(rows*ROUND),p=new THREE.Vector3(),D=new THREE.Matrix4();
  const solid=[];model.traverse(m=>{if(m.isSkinnedMesh&&m.visible&&SOLID.test(m.name.replace(/_\d+$/,'')))solid.push(m)});
  for(const m of solid){
    D.copy(m.skeleton.bones[0].matrixWorld).multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix);
    const a=m.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      if(!(i%2000))yield;
      p.fromBufferAttribute(a,i).applyMatrix4(D);if(p.y<low||p.y>high||Math.abs(p.x)>0.21)continue;
      const j=Math.round((p.y-low)/ROW),k=(Math.round(Math.atan2(p.x,p.z-az)/TAU*ROUND)+ROUND)%ROUND,r=Math.hypot(p.x,p.z-az);
      if(r>R[j*ROUND+k])R[j*ROUND+k]=r;
    }
  }
  // widened by a bin, so nothing slips between two points
  const out=new Float32Array(R.length);
  for(let j=0;j<rows;j++,yield)for(let k=0;k<ROUND;k++){let v=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const q=j+a;if(q>=0&&q<rows)v=Math.max(v,R[q*ROUND+(k+b+ROUND)%ROUND])}out[j*ROUND+k]=v}
  return (x,y,z)=>{
    const f=clamp((y-low)/ROW,0,rows-1.001),j=Math.floor(f),g=(Math.atan2(x,z-az)/TAU*ROUND+ROUND)%ROUND,k=Math.floor(g),t=f-j,u=g-k,n=(k+1)%ROUND;
    return (out[j*ROUND+k]*(1-u)+out[j*ROUND+n]*u)*(1-t)+(out[j*ROUND+ROUND+k]*(1-u)+out[j*ROUND+ROUND+n]*u)*t;
  };
}

// The locks to build: [first point, points, turn about the upright line, pull toward it]
function locksOf(W,style,az){
  const uv=W.uv.array,L=[];for(let i=0,a=0;i<=W.n;i+=2)if(i===W.n||i>a&&uv[i*2]<uv[i*2-4]){L.push([a,i-a,0,0]);a=i}
  if(style!=='long')return L;
  // locks from behind each ear again, swung round toward the middle of the back, just under the others
  for(const [a,n] of L.slice()){
    const t=(a+n-2)*3,x=W.pos[t],z=W.pos[t+2]-az,round=Math.atan2(x,z),off=Math.PI-Math.abs(round);
    if(W.pos[t+1]<0.2&&off>0.25&&off<1.15)L.push([a,n,Math.sign(round)*off*(0.55+0.45*W.col.array[a*2+1]),0.0015]);
  }
  return L;
}

const made=new Map(),fields=new Map();   // hair by body and style; reach by body
export function releaseFigureHair(body){for(const [k,g] of made)if(k.startsWith(body+':'))g.dispose()}
export function figureHair(model,body,style,pointed,cover=null){return run(figureHairSteps(model,body,style,pointed,cover))}
export function* figureHairSteps(model,body,style,pointed,cover=null){
  // (what of a player's own things lies under the hair changes where it falls)
  let over='';model.traverse(m=>{if(m.isSkinnedMesh&&/^Wear(Cloak|Scarf)/.test(m.name))over+=m.name});
  const key=body+':'+style+(pointed?':p':'')+(cover?':'+cover.id:'')+over;if(made.has(key))return made.get(key);
  const P=lifelikeParts(),W=P.worn[meshOf(style)];
  model.updateMatrixWorld(true);
  let skin=null;model.traverse(m=>{if(m.isSkinnedMesh)skin??=m});
  const names=skin.skeleton.bones.map(b=>b.name),at=n=>model.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const eye=at('eye_l').add(at('eye_r')).multiplyScalar(0.5),shoulder=at('upperarm_l').y;
  // the lifelike head's eyes, and how much smaller the figures' heads are each way
  const from=[0,(P.eyes[0][1]+P.eyes[1][1])/2,(P.eyes[0][2]+P.eyes[1][2])/2],S=[0.95,0.985,0.96];
  const az=eye.z-0.085,seen=body+(pointed?':p':'')+over,out=fields.get(seen)||fields.set(seen,yield* reach(model,eye.y-0.36,eye.y+0.14,az)).get(seen),crown=new THREE.Vector3(0,eye.y+0.02,az),
    head=names.indexOf('head'),neck=names.indexOf('neck_01'),back=names.indexOf('spine_03');
  const locks=locksOf(W,style,-0.01),n=locks.reduce((a,l)=>a+l[1],0),index=[],uvs=new Float32Array(n*2),
    pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),J=new Uint16Array(n*4),Wt=new Float32Array(n*4),
    D=new THREE.Matrix4().copy(skin.skeleton.bones[0].matrixWorld).multiply(skin.skeleton.boneInverses[0]).multiply(skin.bindMatrix),Di=new THREE.Matrix4().copy(D).invert(),N=new THREE.Matrix3().getNormalMatrix(Di),
    p=new THREE.Vector3(),q=new THREE.Vector3(),uv=W.uv.array,lock=W.col.array;
  // each lock's own triangles, so a copy can be drawn with them
  const tris=new Map();{const first=new Int32Array(W.n),x=W.index.array;for(const [a,m] of locks)first.fill(a,a,a+m);for(let t=0;t<x.length;t+=3){const k=first[x[t]];(tris.get(k)||tris.set(k,[]).get(k)).push(x[t],x[t+1],x[t+2])}}
  let o=0;
  let done=0;
  for(const [start,count,turn,under] of locks){
  if(!(++done%12))yield;
  for(const t of tris.get(start)||[])index.push(o+t-start);
  let lift=0;const cos=Math.cos(turn),sin=Math.sin(turn);
  for(let k=0;k<count;k++,o++){
    const i=start+k;p.set(W.pos[i*3],W.pos[i*3+1],W.pos[i*3+2]);
    if(style==='buzz'){const root=start+(k&1);p.set(...[0,1,2].map(c=>W.pos[root*3+c]+(W.pos[i*3+c]-W.pos[root*3+c])*CUT))}
    if(turn){const x=p.x,z=p.z+0.01,in_=1-under/Math.max(0.02,Math.hypot(x,z));p.x=(x*cos+z*sin)*in_;p.z=(z*cos-x*sin)*in_-0.01}
    p.set((p.x-from[0])*S[0],eye.y+(p.y-from[1])*S[1],eye.z+(p.z-from[2])*S[2]);
    uvs[o*2]=uv[i*2];uvs[o*2+1]=uv[i*2+1];
    const layer=(style==='buzz'?0.001:0.0025)+(style==='buzz'?0.002:0.006)*lock[i*2+1];
    // where a lock would run into a shoulder it lies on it: raised until it is only just inside, then laid on top
    let r=Math.hypot(p.x,p.z-az),R=out(p.x,p.y+lift,p.z);
    if(p.y<shoulder+0.14)while(R+layer-r>0.035&&p.y+lift<shoulder+0.14){lift+=0.006;R=out(p.x,p.y+lift,p.z)}
    p.y+=lift;
    if(p.y<eye.y+0.075){const need=R+layer;if(r<need&&r>1e-4){const k=need/r;p.x*=k;p.z=az+(p.z-az)*k}}
    else{   // over the crown the way out is away from the middle of the skull
      q.copy(p).sub(crown);const d=q.length(),side=Math.hypot(q.x,q.z),ring=out(p.x,eye.y+0.075,p.z),dome=1/Math.hypot(side/d/(ring+layer),q.y/d/(0.088+layer));
      if(d<dome)p.copy(crown).addScaledVector(q,dome/d);
    }
    // under a hat the hair keeps close to the skull above the hat's edge
    if(cover&&p.y>eye.y+cover.edge(p.x,p.z-az)-0.008){
      if(p.y<eye.y+0.075){const R=out(p.x,p.y,p.z)+0.006,r=Math.hypot(p.x,p.z-az);if(r>R){p.x*=R/r;p.z=az+(p.z-az)*R/r}}
      else{q.copy(p).sub(crown);const d=q.length(),side=Math.hypot(q.x,q.z),ring=out(p.x,eye.y+0.075,p.z),dome=1/Math.hypot(side/d/(ring+0.006),q.y/d/0.092);if(d>dome)p.copy(crown).addScaledVector(q,dome/d)}
    }
    // (the locks beside the face go where the head goes, or a turned head would pass through them)
    const hang=(1-ss(eye.y-0.17,eye.y-0.05,p.y))*(1-0.8*ss(az+0.005,az+0.055,p.z)),low=ss(shoulder+0.14,shoulder+0.04,p.y);
    J.set([head,neck,back,0],o*4);Wt.set([1-hang,hang*(1-low)*0.6,hang*(low+(1-low)*0.4),0],o*4);
    p.applyMatrix4(Di).toArray(pos,o*3);
    q.fromBufferAttribute(W.nor,i);if(turn){const x=q.x,z=q.z;q.x=x*cos+z*sin;q.z=z*cos-x*sin}q.applyMatrix3(N).normalize().toArray(nor,o*3);
    // darker at the roots and under the other locks, each lock a shade of its own
    const ao=lock[i*2],shade=0.62*(0.82+0.36*lock[i*2+1])*(0.42+0.58*ao*ao);col.set([shade,shade,shade],o*3);
  }}
  const g=new THREE.BufferGeometry();
  for(const [name,a,size] of [['position',pos,3],['normal',nor,3],['color',col,3],['skinWeight',Wt,4]])g.setAttribute(name,new THREE.BufferAttribute(a,size));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(J,4));g.setAttribute('uv',new THREE.BufferAttribute(uvs,2));g.setIndex(index);
  made.set(key,g);return g;
}

/** Long hair for the crowd's light copies, too far off for locks: a curtain from the crown to the shoulders, about 220 triangles, so long reads
 *  as long. names and inverses: the light copy's bones. Painted as the files' hair is, so it takes the hair color. */
export function longHairShape(names,inverses){
  const bone=n=>names.indexOf(n),head=new THREE.Vector3().setFromMatrixPosition(inverses[bone('head')].clone().invert()),
    shoulder=new THREE.Vector3().setFromMatrixPosition(inverses[bone('upperarm_l')].clone().invert()).y,eye=head.y+0.033,az=head.z-0.011;
  // [height, out to the sides, out behind and ahead, half the angle left open at the face]
  const rows=[[eye+0.118,0.008,0.008,0],[eye+0.106,0.052,0.062,0],[eye+0.072,0.084,0.100,0.02],[eye+0.052,0.092,0.108,0.75],[eye,0.096,0.112,1.0],[eye-0.08,0.102,0.106,0.95],[eye-0.15,0.112,0.112,0.85],[shoulder+0.035,0.150,0.128,0.8]];
  const N=17,P=[],C=[],J=[],Wt=[],I=[];
  for(const [y,rx,rz,open] of rows)for(let i=0;i<N;i++){
    const a=open+i/(N-1)*(TAU-2*open),jag=y<shoulder+0.05?0.018*Math.sin(i*2.7):0;
    // (fuller behind, over whatever the body wears pinned up there)
    const full=Math.cos(a)<0&&y<eye+0.06&&y>eye-0.1?0.022*Math.cos(a)**4:0;
    P.push(Math.sin(a)*rx,y+jag,az+Math.cos(a)*rz-full);const c=0.27*(0.8+0.22*Math.sin(i*5.3+y*9));C.push(c,c,c);
    const hang=(1-ss(eye-0.17,eye-0.05,y))*(1-0.8*ss(0.005,0.055,Math.cos(a)*rz));J.push(Math.max(0,bone('head')),Math.max(0,bone('spine_03')),0,0);Wt.push(1-hang,hang,0,0);
  }
  for(let j=0;j+1<rows.length;j++)for(let i=0;i+1<N;i++){const a=j*N+i,b=a+N;I.push(a,b,a+1,a+1,b,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('skinIndex',new THREE.Float32BufferAttribute(J,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(Wt,4));
  return g;
}
