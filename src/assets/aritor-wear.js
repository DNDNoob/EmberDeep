// What a player can put on over an outfit of Aritor (docs/aritor.md "Dressing rooms"): hood, cloak, felt cap, straw hat, head scarf, neck
// scarf, necklace, satchel and under-robe, made to measure for each of the player bodies from that body's own shape at load time, the way
// aritor-bodies.js makes robes and helmets. Only a body that wears one pays for it: townspeople are built and drawn as before.
//   WEAR_IDS                               every item, in the order of their bits on a light copy
//   prepareWear(model,body,ids) -> Promise       builds a body's things a few ms at a time (lib/slices.js), the ones asked for first
//   wearReady(body,ids)                          true when wearMeshes of them costs nothing
//   wearPieces(body,scene,light) -> {id:piece}   measured on a loaded body (the full person, or with light a crowd's copy), in its rest pose
//   wearMeshes(model,body,ids) -> [{name,geometry,material}]  for the full person's own skeleton (geometry kept a body)
//   wearGeometrySteps(scene,body,part)           the same as a generator, for sliced(); wearGeometry runs it at once
//   wearGeometry(scene,body,part) -> one instanced geometry of every item for a light copy; a person draws the items whose bit they have
//   headCover(ids) -> what presses a picked hairstyle down under a hat (figure-hair.js), or null
//   releaseWear(body)
import * as THREE from 'three';
import {read,rest,piece,headRing} from './aritor-bodies.js';
import {run,sliced} from '../lib/slices.js';
import {lerp,smoothstep as ss,clamp,TAU} from '../lib/math.js';

export const WEAR_IDS=['hood','cloak','cap','hat','headscarf','scarf','jewels','satchel','underrobe'];
const lin=h=>new THREE.Color(h).toArray();
const RUSSET=lin(0x6e3a24),RUSSET_D=lin(0x4c2415),CLOAK=lin(0x1f4a4a),CLOAK_D=lin(0x17393a),HEM=lin(0xb8862e),GOLD=lin(0xe0b040),STONE=lin(0x9a1f30),
  FELT=lin(0x2c4a34),BAND=lin(0x1d2c22),STRAW=lin(0xc9a353),STRAW_D=lin(0xa98234),RIBBON=lin(0x7a2a22),KERCH=lin(0xa03c34),KERCH_D=lin(0x6c2420),KEDGE=lin(0xe0c98c),
  SAFFRON=lin(0xc8801f),SAFFRON_D=lin(0x9c5c14),LEATHER=lin(0x7a4a26),LEATHER_D=lin(0x4a2a15),SKIRT=lin(0x35405e);
const mixed=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const ARM=/arm|hand|thumb|index|middle|ring|pinky/;
// the files' meshes that are not the body one lays cloth over
const NOT=/^(Hands|Eyes|Lashes|Teeth|Gum|Beard|BeardCap|Mustache|Hair|Twists|HairPin|Rings|Hood|Cloak|Cap|Sword|Jewels|UnderRobe|Scalp|Wear.*)(_\d+)?$/;

// ---- measuring a body ----
// points all over the cloth and skin of a body in its rest pose, each with the bones that carry it
function* measure(body,scene,light){
  const rig=read(scene),samples=[],seen=new Set(),head=[],meshes=rig.meshes.filter(m=>!light||!/^far/i.test(m.name));
  const neck=rig.at.neck_01.y,armBone=rig.names.map(n=>ARM.test(n));
  for(const m of meshes){
    const name=m.name.replace(/_\d+$/,''),part=m.geometry.attributes._part||m.geometry.attributes._PART;
    if(!light&&NOT.test(name)&&!(name==='UnderRobe'&&body==='robe'))continue;
    const R=rest(m),P=R.P;
    for(let t=0;t<R.index.length;t+=3){
      if(!(t%96))yield;
      const T=[R.index[t],R.index[t+1],R.index[t+2]];let skull=name==='Head'||name==='HairCap';
      if(light&&part){const k=part.getX(T[0])|0,slot=k&15,worn=k>>4;
        if(slot===7||worn>2&&!(worn===6&&body==='robe'))continue;skull=(slot===6&&P[T[0]*3+1]>neck+0.1)||(slot===0&&P[T[0]*3+1]>neck)}
      // (plain numbers: tens of thousands of these, on a frame's time)
      const A=T[0]*3,B=T[1]*3,C=T[2]*3,legs=!light&&/^(Trousers|Tail)$/.test(name),span=(i,j)=>Math.hypot(P[i]-P[j],P[i+1]-P[j+1],P[i+2]-P[j+2]);
      const n=clamp(Math.ceil(Math.max(span(A,B),span(B,C),span(C,A))/0.014),1,12);
      for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
        const u=i/n,v=j/n,w=1-u-v,near=T[w>=u&&w>=v?0:u>=v?1:2];
        let arm=0;for(let k=0;k<4;k++)if(armBone[R.J[near*4+k]])arm+=R.W[near*4+k];
        const y=P[A+1]*w+P[B+1]*u+P[C+1]*v,slot=light&&part.getX(near)&15;   // (a light copy's legs: its trousers and the tunic's skirt)
        const s={x:P[A]*w+P[B]*u+P[C]*v,y,z:P[A+2]*w+P[B+2]*u+P[C+2]*v,arm:arm>0.45,legs:light?slot===4||slot===1&&arm<0.2&&y<rig.at.thigh_l.y+0.12:legs,R,i:near};
        // (one point to a 5 mm cube is as much as anything here can tell apart)
        const cube=((Math.round(s.x*200)+512)*1024+Math.round(s.y*200)+64)*1024+(Math.round(s.z*200)+512),key=cube*4+(s.arm?2:0)+(s.legs?1:0);
        if(!seen.has(key)){seen.add(key);samples.push(s)}
      }
      if(skull)for(const i of T)head.push(P[i*3],P[i*3+1],P[i*3+2]);
    }
  }
  const skull={n:head.length/3,P:head};
  let top=0;for(let i=1;i<head.length;i+=3)top=Math.max(top,head[i]);
  const eye=rig.at.eye_l.y;
  // cells of 2 cm, by two of the three axes
  const grid=function*(ka,kb,keep){const map=new Map();let n=0;for(const s of samples){if(!(++n%2000))yield;if(!keep(s))continue;const k=Math.round(s[ka]/0.02)*4096+Math.round(s[kb]/0.02);(map.get(k)||map.set(k,[]).get(k)).push(s)}
    return (a,b,r,fn)=>{const i0=Math.round(a/0.02),j0=Math.round(b/0.02);let found=null;for(let i=i0-r;i<=i0+r;i++)for(let j=j0-r;j<=j0+r;j++)for(const s of map.get(i*4096+j)||[])found=fn(found,s);return found}};
  const byXY=yield* grid('x','y',s=>!s.arm),byXZ=yield* grid('x','z',s=>s.y>rig.at.upperarm_l.y-0.16&&s.y<neck+0.035&&Math.abs(s.x)<0.25),all=yield* grid('x','y',()=>true);
  // the skull's points by height, so a ring round the head reads only those near it
  const slabs=new Map();for(let i=0;i<skull.n;i++){if(!(i%2000))yield;const k=Math.floor(head[i*3+1]/0.012),b=slabs.get(k)||slabs.set(k,{n:0,P:[]}).get(k);b.n++;b.P.push(head[i*3],head[i*3+1],head[i*3+2])}
  const M={rig,samples,skull,top,eye,neck,
    // how far the body reaches ahead (z, up) and behind at a spot seen from the front; null where there is nothing
    front:(x,y,r=1)=>byXY(x,y,r,(v,s)=>v===null||s.z>v?s.z:v),back:(x,y,r=1)=>byXY(x,y,r,(v,s)=>v===null||s.z<v?s.z:v),
    // how high the shoulders stand under a spot seen from above
    over:(x,z,r=1)=>byXZ(x,z,r,(v,s)=>v===null||s.y>v?s.y:v),
    // the bones of the body nearest a point
    weights(x,y,z){let d=1e9,best=null;for(let r=2;r<12&&!best;r*=2)all(x,y,r,(v,s)=>{const q=(s.x-x)**2+(s.y-y)**2+(s.z-z)**2;if(q<d){d=q;best=s}return v});
      if(!best)return [['spine_03',1]];const {R,i}=best,w=[];for(let k=0;k<4;k++)w.push([rig.names[R.J[i*4+k]],R.W[i*4+k]]);return w},
    ring(y,grow=0){const k=Math.floor(y/0.012),o=headRing([-2,-1,0,1,2].map(d=>slabs.get(k+d)).filter(Boolean),y);return {rx:o.rx+grow,rz:o.rz+grow,cz:o.cz}},
  };
  // the neck's own round, a little over its root
  {let x=0,z0=9,z1=-9;const y=neck+0.025;let n=0;for(const s of samples){if(!(++n%3000))yield;if(s.arm||Math.abs(s.y-y)>0.012||Math.abs(s.x)>0.09)continue;x=Math.max(x,Math.abs(s.x));z0=Math.min(z0,s.z);z1=Math.max(z1,s.z)}
    M.collar=z1<z0?{rx:0.065,rz:0.07,cz:0}:{rx:clamp(x,0.05,0.085),rz:clamp((z1-z0)/2,0.05,0.085),cz:(z0+z1)/2}}
  return M;
}

// a sheet of cloth with a border of even width: G[j][i] = [point, weights, color], emitted with the edge color along the bottom (and the sides),
// each border `f` of the outermost cell wide, its color starting on a line of its own
function bordered(q,G,edge,{f=0.7,sides=false}={}){
  const J=G.length-1,N=G[0].length-1,lerp3=(a,b,t)=>a.map((v,k)=>lerp(v,b[k],t));
  const cuts=(n,lo,hi)=>[...(lo?[[0,true],[f,true],[f,false]]:[[0,false]]),...Array.from({length:n-1},(_,i)=>[i+1,false]),...(hi?[[n-f,false],[n-f,true],[n,true]]:[[n,false]])];
  const down=cuts(J,false,true),across=cuts(N,sides,sides),out=down.map(([y,be])=>across.map(([x,se])=>{
    const j=Math.min(J-1,Math.floor(y)),i=Math.min(N-1,Math.floor(x)),v=y-j,u=x-i,A=G[j][i],B=G[j][i+1],C=G[j+1][i],D=G[j+1][i+1],near=G[Math.round(y)][Math.round(x)];
    return q.point(lerp3(lerp3(A[0],B[0],u),lerp3(C[0],D[0],u),v),be||se?edge:near[2],near[1])}));
  q.sheet(out,false);return out;
}
// each value raised to its neighbors' and then evened out: a smooth line that never goes under the one given (for a hem over a lumpy body)
function evened(a,reach=2,passes=4){
  let b=a.map((_,i)=>Math.max(...a.slice(Math.max(0,i-reach),i+reach+1)));
  for(let k=0;k<passes;k++)b=b.map((v,i)=>i&&i<b.length-1?(b[i-1]+2*v+b[i+1])/4:v);
  return b;
}
// a mantle over the shoulders: rings from the neck outward, lying on whatever is under it -> its rows of points (front open by `open` radians)
function* mantle(M,q,{col,dark,edge,wide,open:gap,deep=1,aft=deep,drop=0,lift=0}){
  const C=M.collar,N=34,J=6,raw=[];
  for(let j=0;j<=J;j++){yield;const t=j/J;raw.push(Array.from({length:N+1},(_,i)=>{
    const open=gap*(1+0.75*t),a=open+i/N*(TAU-2*open),sa=Math.sin(a),ca=Math.cos(a),side=Math.abs(sa);
    const x=sa*lerp(C.rx+0.036,wide,Math.pow(t,0.9)),z=C.cz+ca*lerp(C.rz+0.036,ca>0?0.135*deep:0.16*aft,t);
    const s=M.over(x,z,1),roll=M.neck+0.018+lift-t*0.05-side*side*t*0.08-Math.max(0,ca)*(0.04+t*0.095*deep)-Math.max(0,-ca)*t*0.075*deep-drop*t*t;
    let y=Math.max(roll,(s??roll-0.04)+0.022+lift-drop*t*0.2);y=Math.min(y,M.neck+0.033+lift-t*0.03-Math.max(0,ca)*0.045-Math.max(0,-ca)*t*0.06);
    // (a cape with a drop leaves the top of the shoulders behind and hangs down the back)
    const hang=drop?ss(0.35,0.85,t)*ss(0.25,0.75,-ca):0;y=lerp(y,Math.min(y,roll),hang);
    let out=0;if(ca>0.2&&t>0.3){const f=M.front(x,y);if(f!==null)out=Math.max(0,f+0.022+lift-z)}if(ca<-0.2&&t>0.3){const b=M.back(x,y);if(b!==null){out=z-b+0.026+lift;if(out<0)out*=ss(0.3,1,t)*ss(0.2,0.6,-ca)}}   // (it lies down the back, not out from it)
    return {x,y,z,out,way:Math.sign(ca)}}))}
  // (measured point by point the edge came out ragged: each ring is evened out, height and reach apart)
  const G=[];for(const [j,r] of raw.entries()){const y=evened(r.map(p=>p.y),j?2:0),out=evened(r.map(p=>p.out),3),row=[];
    for(const [i,p] of r.entries()){if(!(i%6))yield;const at=[p.x,y[i],p.z+p.way*out[i]];row.push([at,M.weights(...at),j?col:dark])}G.push(row)}
  bordered(q,G,edge,{sides:true});
  return G.map(r=>r.map(c=>c[0]));
}

// ---- the items ----
const SHAPES={
  *hood(M,q){
    // a short cape round the shoulders, closed at the throat
    yield* mantle(M,q,{col:RUSSET,dark:RUSSET_D,edge:RUSSET_D,wide:0.196,open:0.07,deep:0.95,aft:0.82,drop:0.05,lift:0});
    // the hood itself: a soft round crown over the head, an oval left open for the face, a little loose behind
    const N=30,o=M.ring(M.eye,0.028),apex=M.top+0.034,foot=M.neck-0.012,H=apex-M.eye,mid=M.eye-0.018,half=0.122;
    const weights=y=>{const hw=ss(M.neck-0.02,M.eye-0.05,y);return [['head',hw],['spine_03',1-hw]]};
    // how wide the hood is at a height (1: as at the eyes), and half the angle left open there
    const round=y=>y>M.eye?Math.pow(Math.max(0,1-((y-M.eye)/H)**2.3),1/2.3):lerp(1,0.9,ss(M.eye,M.neck,y));
    const open=y=>y<mid?lerp(0.45,1.0,ss(foot,M.eye-0.075,y)):Math.sqrt(Math.max(0,1-((y-mid)/half)**2));
    const at=(a,y,edge=0)=>{const k=round(y),ca=Math.cos(a),behind=Math.max(0,-ca),loose=0.022*behind*behind*ss(M.neck,M.eye+0.03,y)*ss(apex,M.eye+0.05,y),
      fold=1+0.028*Math.sin(a*7+y*26)*behind*ss(apex,M.eye,y);
      return [Math.sin(a)*(o.rx*k*fold+edge),y,o.cz-0.012+ca*((o.rz+0.008)*k*fold+edge)-loose]};
    const ys=[foot,M.neck+0.022,M.eye-0.085,M.eye-0.06,M.eye-0.035,M.eye-0.008,M.eye+0.02,M.eye+0.046,M.eye+0.068,M.eye+0.085,mid+half-0.012,mid+half,M.eye+0.118,lerp(M.eye+0.118,apex,0.55),apex-0.006];
    const rows=[];for(const y of ys){yield;rows.push(Array.from({length:N+1},(_,i)=>{const b=open(y),a=b+i/N*(TAU-2*b);return q.point(at(a,y),RUSSET,weights(y))}))}
    q.sheet(rows,false);
    const last=rows.at(-1),tip=q.point([0,apex,o.cz-0.014],RUSSET,'head');for(let i=0;i<N;i++)q.I.push(tip,last[i+1],last[i]);
    // the rolled edge round the face: one smooth loop up one side and down the other
    const up=ys.filter(y=>y<=mid+half),loop=[...up.map(y=>[open(y),y]),...[...up].reverse().slice(1).map(y=>[-open(y),y])];
    q.sheet(loop.map(([a,y])=>Array.from({length:7},(_,k)=>{const b=k/6*TAU,p=at(a,y,Math.cos(b)*0.007);return q.point([p[0],p[1],p[2]+Math.sin(b)*0.007],RUSSET_D,weights(y))})),false);
  },
  *cap(M,q){
    const base=M.eye+0.044,o=M.ring(base,0.016),N=26,rows=[],top=M.top-0.004;
    // a band, then soft felt puffed over it and slouched a little to one side
    for(const [y,k,col,slouch] of [[base,1,BAND,0],[base+0.02,1.015,BAND,0],[base+0.024,1.1,FELT,0.004],[lerp(base,top,0.62),1.16,FELT,0.01],[top,0.95,FELT,0.016],[top+0.016,0.55,FELT,0.02]])
      rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU;return q.point([Math.sin(a)*o.rx*k-slouch,y-slouch*Math.max(0,-Math.sin(a))*0.55,o.cz+Math.cos(a)*o.rz*k],col,'head')}));
    q.sheet(rows);const tip=q.point([-0.022,top+0.022,o.cz],FELT,'head'),last=rows.at(-1);for(let i=0;i<N;i++)q.I.push(tip,last[i],last[(i+1)%N]);
    q.tube([{c:[-0.022,top+0.018,o.cz],rx:0.011,rz:0.011,w:'head',col:BAND},{c:[-0.022,top+0.034,o.cz],rx:0.006,rz:0.006,w:'head',col:BAND}],8);
  },
  *hat(M,q){
    const base=M.eye+0.048,o=M.ring(base,0.018),N=28,top=M.top+0.02,c=[];
    const ring=(rx,rz,y,col,drop=0)=>Array.from({length:N},(_,i)=>{const a=i/N*TAU;return q.point([Math.sin(a)*rx,y-drop*Math.sin(a)**2+(drop?0.012*Math.max(0,Math.cos(a)):0),o.cz+Math.cos(a)*rz],col(i),'head')});
    const weave=(a,b)=>i=>i&1?a:b,brim=[[0.105,0.02,0.02,STRAW_D],[0.085,0.008,0.012,STRAW],[0.05,0.001,0.004,STRAW_D],[0.008,0,0,STRAW]];
    for(const [out,down,drop,col] of brim)c.push(ring(o.rx+out,o.rz+out,base-down,weave(col,STRAW),drop));
    q.sheet(c);
    const crown=[ring(o.rx+0.008,o.rz+0.008,base,()=>RIBBON),ring(o.rx+0.007,o.rz+0.007,base+0.028,()=>RIBBON)];q.sheet(crown);
    const up=[crown[1]];for(const [k,h,col] of [[1.0,0.45,STRAW],[0.93,0.75,STRAW_D],[0.78,0.93,STRAW],[0.45,1,STRAW_D]])up.push(ring((o.rx+0.007)*k,(o.rz+0.007)*k,lerp(base+0.028,top,h),weave(col,STRAW)));
    q.sheet(up);const tip=q.point([0,top+0.004,o.cz],STRAW,'head'),last=up.at(-1);for(let i=0;i<N;i++)q.I.push(tip,last[i],last[(i+1)%N]);
  },
  *headscarf(M,q){
    const N=30,K=9,rows=[],crown=M.top+0.016,low=a=>{const b=(1-Math.cos(a))/2;return M.eye+lerp(0.066,-0.085,Math.pow(b,0.7))};
    for(let j=0;j<=K;j++){yield;const t=j/K;rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU,y=lerp(low(a),crown,t),o=M.ring(Math.min(y,M.top-0.02),0.019),k=y>M.top-0.05?Math.sqrt(Math.max(0.03,1-((y-(M.top-0.05))/(crown-M.top+0.052))**2)):1;
      return q.point([Math.sin(a)*o.rx*k,y,o.cz+Math.cos(a)*o.rz*k],j===0?KEDGE:j===1?KERCH_D:(i+j)%5===0?KERCH_D:KERCH,'head')}))}
    q.sheet(rows);
    // the knot behind, and its two tails on the nape
    const y=M.eye-0.075,o=M.ring(y,0.022),z=o.cz-o.rz-0.008;
    q.tube([{c:[0,y-0.022,z],rx:0.012,rz:0.01,w:'head',col:KERCH_D},{c:[0,y,z-0.006],rx:0.032,rz:0.022,w:'head',col:KERCH},{c:[0,y+0.022,z],rx:0.012,rz:0.01,w:'head',col:KERCH_D}],9);
    for(const s of [-1,1]){const tail=[];for(let j=0;j<=5;j++){yield;const t=j/5,py=y-0.01-t*0.11,px=s*(0.008+t*0.045),b=M.back(px,py,2),pz=Math.min(z-0.004,(b??z)-0.012),half=0.016+t*0.014,w=[['head',1-ss(0,0.8,t)],['spine_03',ss(0,0.8,t)]];
      tail.push([-1,1].map(e=>q.point([px+e*half,py-e*s*0.012*t,pz],j===5?KEDGE:KERCH,w)))}q.sheet(tail,false)}
  },
  *scarf(M,q){
    const C=M.collar,y=M.neck-0.012,N=36;
    // one broad turn of cloth round the throat: thin, creased, dipping at the front
    const rows=[];for(let i=0;i<=N;i++){yield;const a=i/N*TAU,crease=Math.sin(a*11)*0.5+Math.sin(a*5+1),cy=y-0.024*Math.cos(a)+0.004*crease,grow=0.016,cx=Math.sin(a)*(C.rx+grow),cz=C.cz+Math.cos(a)*(C.rz+grow),w=M.weights(cx,cy,cz);
      rows.push([[-0.004,0.032],[0.008,0.02],[0.014,0.006],[0.008,-0.006],[0.02,-0.02],[0.012,-0.03],[0.002,-0.032]].map(([out,up],k)=>{const d=out+0.0025*crease*(k&1?1:-1);
        return q.point([cx+Math.sin(a)*d,cy+up,cz+Math.cos(a)*d],k===3||k===6?SAFFRON_D:SAFFRON,w)}))}
    q.sheet(rows,false);
    // its two ends, one longer: flat clean cloth with two bands and a short even fringe
    for(const [s,len,half] of [[1,0.31,0.032],[-0.25,0.23,0.029]]){const K=9,z=[],line=[];
      for(let j=0;j<=K;j++){yield;const t=j/K,py=y-0.03-t*len,px=0.012+s*0.026+s*t*0.016,wide=half*(0.82+0.22*t);let f=null;for(const e of [-1,0,1]){const v=M.front(px+e*wide,py);if(v!==null&&(f===null||v>f))f=v}
        line.push([px,py,wide]);z.push(Math.max((f??C.cz+C.rz)+0.016+(s>0?0.006:0),j<2?C.cz+C.rz+0.03:-9))}
      const Z=evened(z,1,3),G=[];for(const [j,[px,py,wide]] of line.entries()){yield;G.push([-1,-0.33,0.33,1].map(e=>{const p=[px+e*wide,py,Z[j]-Math.abs(e)*0.004];return [p,M.weights(...p),SAFFRON]}))}
      const out=bordered(q,G,SAFFRON_D,{f:0.45});
      // two thin bands above the hem
      for(const at of [0.78,0.87]){const rows=[at,at+0.035].map(t=>{const j=Math.min(K-1,Math.floor(t*K)),v=t*K-j;return G[j].map((c,i)=>{const p=c[0].map((a,k)=>lerp(a,G[j+1][i][0][k],v));p[2]+=0.0015;return q.point(p,SAFFRON_D,c[1])})});q.sheet(rows,false)}
      // its fringe
      const end=G[K],n=9;for(let k=0;k<n;k++){const u=(k+0.5)/n*3,i=Math.min(2,Math.floor(u)),v=u-i,p=end[i][0].map((a,c)=>lerp(a,end[i+1][0][c],v)),w=end[i][1],d=(end[3][0][0]-end[0][0][0])/n*0.3;
        q.I.push(q.point([p[0]-d,p[1]+0.002,p[2]],SAFFRON,w),q.point([p[0],p[1]-0.017,p[2]],SAFFRON,w),q.point([p[0]+d,p[1]+0.002,p[2]],SAFFRON,w))}}
  },
  *jewels(M,q){
    const C=M.collar;
    const strand=function*(wide,dip,r,col){const N=44,path=[];for(let i=0;i<=N;i++){yield;const a=i/N*TAU,f=Math.max(0,Math.cos(a)),x=Math.sin(a)*lerp(C.rx+0.012,wide,f);let y=M.neck+0.004-dip*f*f,z;
        if(Math.cos(a)>0.05){let s=null;for(const e of [-0.008,0,0.008]){const v=M.front(x+e,y);if(v!==null&&(s===null||v>s))s=v}z=(s??C.cz+C.rz)+0.008}
        else{z=C.cz+Math.cos(a)*(C.rz+0.01);y+=0.012}
        path.push([x,y,z])}
      const rows=[];for(const c of path){yield;const w=M.weights(c[0],c[1],c[2]);rows.push([[0,r,0],[0,0,r],[0,-r,0],[0,0,-r],[0,r,0]].map(o=>q.point([c[0]+o[0],c[1]+o[1],c[2]+o[2]],col,w)))}
      q.sheet(rows,false);return path[0]};
    yield* strand(0.09,0.085,0.0055,GOLD);const at=yield* strand(0.115,0.165,0.007,GOLD),w=M.weights(...at);
    // the stone that hangs from the longer one
    q.tube([{c:[at[0],at[1]-0.004,at[2]+0.004],rx:0.01,rz:0.006,w,col:GOLD},{c:[at[0],at[1]-0.024,at[2]+0.007],rx:0.022,rz:0.011,w,col:GOLD},{c:[at[0],at[1]-0.05,at[2]+0.004],rx:0.004,rz:0.003,w,col:GOLD}],10);
    q.tube([{c:[at[0],at[1]-0.014,at[2]+0.017],rx:0.004,rz:0.002,w,col:STONE},{c:[at[0],at[1]-0.025,at[2]+0.02],rx:0.012,rz:0.004,w,col:STONE},{c:[at[0],at[1]-0.037,at[2]+0.017],rx:0.003,rz:0.002,w,col:STONE}],8);
  },
  *satchel(M,q){
    const sh=M.rig.at.upperarm_l,hip=M.rig.at.thigh_l.y,bx=-0.14,by=hip-0.005,half=0.105;
    let f=-9;for(let x=bx-half;x<=bx+half;x+=0.02,yield)for(let y=by-0.09;y<=by+0.1;y+=0.02){const v=M.front(x,y);if(v!==null)f=Math.max(f,v)}
    const bz=f+0.045,hips=[['pelvis',1]];
    // the bag: a soft box with its flap over and a buckle
    const box=(x0,x1,y0,y1,z0,z1,col,round)=>{const rows=[];for(const [y,k] of [[y0,0.86],[y0+round,1],[y1-round,1],[y1,0.9]]){const cx=(x0+x1)/2,cz=(z0+z1)/2,hx=(x1-x0)/2*k,hz=(z1-z0)/2*k;
        rows.push([[-1,-0.6],[-0.8,-1],[0.8,-1],[1,-0.6],[1,0.6],[0.8,1],[-0.8,1],[-1,0.6]].map(([a,b])=>q.point([cx+a*hx,y,cz+b*hz],col,hips)))}
      q.sheet(rows);for(const r of [rows[0],rows[3]])for(let i=1;i<7;i++)q.I.push(r[0],r[i],r[i+1])};
    box(bx-half,bx+half,by-0.095,by+0.075,bz-0.038,bz+0.032,LEATHER,0.025);
    box(bx-half-0.006,bx+half+0.006,by-0.005,by+0.085,bz-0.042,bz+0.042,LEATHER_D,0.014);
    box(bx-0.018,bx+0.018,by-0.022,by+0.012,bz+0.034,bz+0.048,GOLD,0.006);
    // its strap: up across the chest to the other shoulder, over, and down the back
    const ribbon=function*(ahead){const rows=[],N=18,top=[0.105,sh.y+0.035];
      for(let j=0;j<=N;j++){yield;const t=j/N,x=lerp(bx+(ahead?0.02:-0.02),top[0],t),y=lerp(by+0.07,top[1],t);
        let s=null;for(const e of [-0.018,0,0.018]){const v=ahead?M.front(x+e,y):M.back(x+e,y);if(v!==null&&(s===null||(ahead?v>s:v<s)))s=v}
        const lift=0.017+0.014*ss(0.75,1,t);let z=s===null?(ahead?0.06:-0.06):s+(ahead?lift:-lift);if(j===0)z=ahead?bz:bz-0.05;
        const w=j===0?hips:M.weights(x,y,z);
        rows.push([-1,1].map(e=>q.point([x-e*0.015,y+e*0.012,z],LEATHER_D,w)))}
      q.sheet(rows,false);return rows.at(-1)};
    const a=yield* ribbon(true),b=yield* ribbon(false);
    // over the shoulder
    const mid=[0,1].map(k=>{const x=q.P[a[k]*3],z=(q.P[a[k]*3+2]+q.P[b[k]*3+2])/2,y=Math.max(M.over(x,z,2)??0,q.P[a[k]*3+1])+0.03;return q.point([x,y,z],LEATHER_D,M.weights(x,y,z))});
    q.sheet([a,mid,b],false);
  },
  *cloak(M,q){
    const sh=M.rig.at.upperarm_l,knee=M.rig.at.calf_l.y,hip=M.rig.at.thigh_l.y,bottom=knee-0.17,C=M.collar;
    // the mantle: round the neck and out over the shoulders, open a little at the throat
    const rows=yield* mantle(M,q,{col:CLOAK,dark:CLOAK_D,edge:HEM,wide:0.232,open:0.16}),N=rows[0].length-1;
    // the fall of it down the back, hung from the mantle's own back edge and clear of everything under it: drawn in at the shoulders, wider
    // toward the hem, in six upright folds that deepen as they fall, the hem rising and dipping with them
    const hem=rows.at(-1).filter(p=>p[2]<C.cz).sort((a,b)=>a[0]-b[0]),wide=Math.min(0.168,-hem[0][0],hem.at(-1)[0]);
    const onHem=x=>{let i=1;while(i<hem.length-1&&hem[i][0]<x)i++;const a=hem[i-1],b=hem[i],t=clamp((x-a[0])/(b[0]-a[0]||1),0,1);return [lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
    const K=15,W=49,behind=[];
    for(let j=0;j<=K;j++){yield;const k=j/K;behind.push(Array.from({length:W},(_,i)=>{const u=i/(W-1)*2-1,[ty]=onHem(u*wide),y=lerp(ty,bottom,k),x=u*lerp(wide,0.295,Math.pow(k,0.75));
      let b=null;for(const e of [-0.02,0,0.02]){const v=M.back(x+e,y,2);if(v!==null&&(b===null||v<b))b=v}return {u,x,y,b}}))}
    const low=new Array(W).fill(null);
    const G=[];for(const [j,r] of behind.entries()){yield;const k=j/K;
      // (what it hangs over, evened out across, and never drawing in again much on the way down)
      const want=evened(r.map((p,i)=>-((p.b??-0.02)-0.026-0.012*k)),2,3).map(v=>-v);
      G.push(r.map((p,i)=>{const {u,x}=p,[ty,tz]=onHem(u*wide);low[i]=low[i]===null?Math.min(want[i],tz):Math.min(want[i],low[i]+0.004);
        const ridge=0.5+0.5*Math.cos(u*Math.PI*6),deep=ss(0,0.55,k),y=p.y+(j?(0.5-ridge)*0.016*k*k:0),curve=0.07*u*u*u*u*(1-0.4*k);
        const z=j===0?tz:low[i]+curve*Math.min(1,j/4)-ridge*0.046*deep-0.012*ss(0,0.3,k)*(1-Math.abs(u));
        const spine=ss(sh.y-0.12,hip+0.05,y),down=ss(hip+0.08,hip-0.14,y),leg=ss(knee+0.06,knee-0.08,y)*0.55,left=ss(-0.13,0.13,x);
        const w=j<2?M.weights(x,y,z):y>hip+0.1?[['spine_03',1-spine],['spine_02',spine*0.7],['pelvis',spine*0.3]]:[['pelvis',1-down*0.75],['thigh_l',down*0.75*(1-leg)*left],['thigh_r',down*0.75*(1-leg)*(1-left)],['calf_l',down*0.75*leg*left],['calf_r',down*0.75*leg*(1-left)]];
        return [[x,y,z],w,mixed(CLOAK_D,CLOAK,lerp(1,ridge,deep))]}))}
    bordered(q,G,HEM,{f:0.8,sides:true});
    // the clasp at the throat
    const p=[0,1,2].map(c=>(rows[2][0][c]+rows[2][N][c])/2),f=M.front(0,p[1]),z=Math.max(p[2],(f??p[2])+0.02)+0.006,w=M.weights(0,p[1],z);
    q.tube([{c:[0,p[1]-0.018,z],rx:0.004,rz:0.003,w,col:GOLD},{c:[0,p[1],z+0.004],rx:0.022,rz:0.009,w,col:GOLD},{c:[0,p[1]+0.018,z],rx:0.004,rz:0.003,w,col:GOLD}],12);
    q.tube([{c:[0,p[1]-0.008,z+0.013],rx:0.003,rz:0.002,w,col:STONE},{c:[0,p[1],z+0.015],rx:0.008,rz:0.004,w,col:STONE},{c:[0,p[1]+0.008,z+0.013],rx:0.004,rz:0.002,w,col:STONE}],8);
  },
  *underrobe(M,q){
    const hip=M.rig.at.thigh_l.y,knee=M.rig.at.calf_l.y,top=hip+0.1,bottom=0.13,N=30,J=14,cz=-0.012;
    // round whatever is on the legs, ring by ring, never drawing in again on the way down
    const legs=[];{let n=0;for(const p of M.samples){if(!(++n%4000))yield;if(p.legs)legs.push(p)}}
    const wide=new Array(N).fill(0),rows=[];
    for(let j=0;j<=J;j++){yield;const k=j/J,y=lerp(top,bottom,k),need=new Array(N).fill(0);
      for(const p of legs){if(Math.abs(p.y-y)>0.05)continue;const i=(Math.round(Math.atan2(p.x,p.z-cz)/TAU*N)+N)%N,r=Math.hypot(p.x,p.z-cz)+0.022;for(const e of [-1,0,1]){const q_=(i+e+N)%N;need[q_]=Math.max(need[q_],r)}}
      rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU,sa=Math.sin(a),ca=Math.cos(a),nominal=1/Math.hypot(sa/lerp(0.168,0.3,k),ca/lerp(0.14,0.25,k));
        wide[i]=Math.max(nominal,need[i],wide[i]);const fold=1+0.045*k*Math.sin(a*11),x=sa*wide[i]*fold,z=ca*wide[i]*fold+cz;
        // (round the boot tops it goes almost wholly with the shins, or they would show through it in a stride)
        const down=ss(hip+0.08,hip-0.14,y),low=ss(knee+0.06,knee-0.08,y)*(0.72+0.22*ss(0.44,0.32,y)),left=ss(-0.13,0.13,x);
        return q.point([x,y,z],j>=J-1?HEM:SKIRT,[['pelvis',1-down],['thigh_l',down*(1-low)*left],['thigh_r',down*(1-low)*(1-left)],['calf_l',down*low*left],['calf_r',down*low*(1-left)]])}))}
    q.sheet(rows);
  },
};

function* piecesOf(M,ids){
  const out={};for(const id of ids){if(!SHAPES[id])continue;yield;const q=piece(M.rig);yield* SHAPES[id](M,q);out[id]=q}
  return out;
}
export function wearPieces(body,scene,light=false,ids=WEAR_IDS){return run((function*(){return yield* piecesOf(yield* measure(body,scene,light),ids)})())}

// a piece as geometry: its points moved from where they stand in the rest pose into the space the skin is bound in
function geometry(q,back){
  const P=new Float32Array(q.P),v=new THREE.Vector3();for(let i=0;i<q.n;i++)v.fromArray(P,i*3).applyMatrix4(back).toArray(P,i*3);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(q.C,3));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint16Array(q.J),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Float32Array(q.W),4));g.setIndex(q.I);g.computeVertexNormals();
  return g;
}
const made=new Map(),stuffs={},building=new Map();
const stuff=metal=>stuffs[metal?1:0]??=new THREE.MeshStandardMaterial({name:metal?'wear-metal':'wear',vertexColors:true,side:THREE.DoubleSide,roughness:metal?0.36:0.86,metalness:metal?0.6:0});
export const meshName=id=>'Wear'+id[0].toUpperCase()+id.slice(1);
export const wearReady=(body,ids)=>ids.every(id=>!SHAPES[id]||made.has(body+':'+id));
// Measuring the body is the dear part, so everything is made for it at once, the first time anything is: what `next` names, one after another.
function* build(model,body,next){
  let skin=null;model.updateMatrixWorld(true);model.traverse(m=>{if(m.isSkinnedMesh)skin??=m});
  const back=new THREE.Matrix4().copy(skin.skeleton.bones[0].matrixWorld).multiply(skin.skeleton.boneInverses[0]).multiply(skin.bindMatrix).invert();
  const names=skin.skeleton.bones.map(b=>b.name),own=read(model).names,M=yield* measure(body,model,false);
  for(let id;(id=next());){
    const q=(yield* piecesOf(M,[id]))[id];q.J=q.J.map(j=>Math.max(0,names.indexOf(own[j])));yield;
    const g=geometry(q,back);if(made.has(body+':'+id))g.dispose();else made.set(body+':'+id,g);
  }
}
export function prepareWear(model,body,ids){
  if(wearReady(body,ids))return Promise.resolve();
  let B=building.get(body);
  if(!B){
    building.set(body,B={wanted:[],waiting:[]});
    const told=()=>{B.waiting=B.waiting.filter(w=>!wearReady(body,w.ids)||(w.ok(),false))};
    sliced(build(model,body,()=>{told();return [...B.wanted,...WEAR_IDS].find(id=>SHAPES[id]&&!made.has(body+':'+id))}))
      .then(()=>{told();building.delete(body)},e=>{building.delete(body);for(const w of B.waiting)w.fail(e)});
  }
  // (what was asked for last is what somebody is waiting to see)
  B.wanted.unshift(...ids);
  return new Promise((ok,fail)=>B.waiting.push({ids,ok,fail}));
}
export function wearMeshes(model,body,ids){
  if(!wearReady(body,ids))run(build(model,body,()=>WEAR_IDS.find(id=>SHAPES[id]&&!made.has(body+':'+id))));
  return ids.filter(id=>SHAPES[id]).map(id=>({name:meshName(id),geometry:made.get(body+':'+id),material:stuff(id==='jewels')}));
}
export function releaseWear(body){for(const [k,g] of made)if(k.startsWith(body+':'))g.dispose()}

export function* wearGeometrySteps(scene,body,slot){
  let skin=null;scene.updateMatrixWorld(true);scene.traverse(m=>{if(m.isSkinnedMesh)skin??=m});
  const back=new THREE.Matrix4().copy(skin.skeleton.bones[0].matrixWorld).multiply(skin.skeleton.boneInverses[0]).invert();
  const pieces=yield* piecesOf(yield* measure(body,scene,true),WEAR_IDS),names=skin.skeleton.bones.map(b=>b.name),own=read(scene).names,parts=[],tag=[];
  for(const [i,id] of WEAR_IDS.entries()){yield;const q=pieces[id];q.J=q.J.map(j=>Math.max(0,names.indexOf(own[j])));const g=geometry(q,back);parts.push(g);for(let k=0;k<q.n;k++)tag.push(slot|(i+1)<<4)}
  const count=tag.length,out=new THREE.InstancedBufferGeometry(),index=[];
  for(const [n,size,Type] of [['position',3,Float32Array],['normal',3,Float32Array],['color',3,Float32Array],['skinIndex',4,Uint16Array],['skinWeight',4,Float32Array]]){
    yield;const a=new Type(count*size);let at=0;for(const g of parts){a.set(g.attributes[n].array,at);at+=g.attributes[n].array.length}out.setAttribute(n,new THREE.BufferAttribute(a,size))}
  let at=0;for(const g of parts){for(const j of g.index.array)index.push(at+j);at+=g.attributes.position.count;g.dispose()}
  out.setAttribute('aPart',new THREE.Float32BufferAttribute(tag,1));out.setIndex(index);return out;
}
export function wearGeometry(scene,body,slot){return run(wearGeometrySteps(scene,body,slot))}

// hats press the hair under them: inside the hat above its edge, the locks keep within a little of the skull
const HATS={cap:{at:()=>0.036},hat:{at:()=>0.04},headscarf:{at:(x,z)=>{const b=(1-Math.cos(Math.atan2(x,z)))/2;return lerp(0.066,-0.085,Math.pow(b,0.7))}}};
export function headCover(ids){
  const id=ids?.find(i=>HATS[i]);return id?{id,edge:HATS[id].at}:null;
}
