// What a player can put on over an outfit of Aritor (docs/aritor.md "Dressing rooms"): hood, cloak, felt cap, straw hat, head scarf, neck
// scarf, necklace, satchel and under-robe, made to measure for each of the player bodies from that body's own shape at load time, the way
// aritor-bodies.js makes robes and helmets. Only a body that wears one pays for it: townspeople are built and drawn as before.
//   WEAR_IDS                               every item, in the order of their bits on a light copy
//   wearPieces(body,scene,light) -> {id:piece}   measured on a loaded body (the full person, or with light a crowd's copy), in its rest pose
//   wearMeshes(model,body,ids) -> [{name,geometry,material}]  for the full person's own skeleton (geometry kept a body)
//   wearGeometry(scene,body,part) -> one instanced geometry of every item for a light copy; a person draws the items whose bit they have
//   headCover(ids) -> what presses a picked hairstyle down under a hat (figure-hair.js), or null
//   releaseWear(body)
import * as THREE from 'three';
import {read,rest,piece,headRing} from './aritor-bodies.js';
import {lerp,smoothstep as ss,clamp,TAU} from '../lib/math.js';

export const WEAR_IDS=['hood','cloak','cap','hat','headscarf','scarf','jewels','satchel','underrobe'];
const lin=h=>new THREE.Color(h).toArray();
const RUSSET=lin(0x6e3a24),RUSSET_D=lin(0x4c2415),CLOAK=lin(0x1f4a4a),CLOAK_D=lin(0x17393a),HEM=lin(0xb8862e),GOLD=lin(0xe0b040),STONE=lin(0x9a1f30),
  FELT=lin(0x2c4a34),BAND=lin(0x1d2c22),STRAW=lin(0xc9a353),STRAW_D=lin(0xa98234),RIBBON=lin(0x7a2a22),KERCH=lin(0xa03c34),KERCH_D=lin(0x6c2420),KEDGE=lin(0xe0c98c),
  SAFFRON=lin(0xc8801f),SAFFRON_D=lin(0x9c5c14),LEATHER=lin(0x7a4a26),LEATHER_D=lin(0x4a2a15),SKIRT=lin(0x35405e);
const ARM=/arm|hand|thumb|index|middle|ring|pinky/;
// the files' meshes that are not the body one lays cloth over
const NOT=/^(Hands|Eyes|Lashes|Teeth|Gum|Beard|BeardCap|Mustache|Hair|Twists|HairPin|Rings|Hood|Cloak|Cap|Sword|Jewels|UnderRobe|Wear.*)(_\d+)?$/;

// ---- measuring a body ----
// points all over the cloth and skin of a body in its rest pose, each with the bones that carry it
function measure(body,scene,light){
  const rig=read(scene),samples=[],head=[],meshes=rig.meshes.filter(m=>!light||!/^far/i.test(m.name));
  const neck=rig.at.neck_01.y,armBone=rig.names.map(n=>ARM.test(n));
  for(const m of meshes){
    const name=m.name.replace(/_\d+$/,''),part=m.geometry.attributes._part||m.geometry.attributes._PART;
    if(!light&&NOT.test(name)&&!(name==='UnderRobe'&&body==='robe'))continue;
    const R=rest(m),P=R.P;
    for(let t=0;t<R.index.length;t+=3){
      const T=[R.index[t],R.index[t+1],R.index[t+2]];let skull=name==='Head'||name==='HairCap';
      if(light&&part){const k=part.getX(T[0])|0,slot=k&15,worn=k>>4;
        if(slot===7||worn>2&&!(worn===6&&body==='robe'))continue;skull=(slot===6&&P[T[0]*3+1]>neck+0.1)||(slot===0&&P[T[0]*3+1]>neck)}
      // (plain numbers: tens of thousands of these, on a frame's time)
      const A=T[0]*3,B=T[1]*3,C=T[2]*3,legs=!light&&/^(Trousers|Tail)$/.test(name),span=(i,j)=>Math.hypot(P[i]-P[j],P[i+1]-P[j+1],P[i+2]-P[j+2]);
      const n=clamp(Math.ceil(Math.max(span(A,B),span(B,C),span(C,A))/0.014),1,12);
      for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
        const u=i/n,v=j/n,w=1-u-v,near=T[w>=u&&w>=v?0:u>=v?1:2];
        let arm=0;for(let k=0;k<4;k++)if(armBone[R.J[near*4+k]])arm+=R.W[near*4+k];
        samples.push({x:P[A]*w+P[B]*u+P[C]*v,y:P[A+1]*w+P[B+1]*u+P[C+1]*v,z:P[A+2]*w+P[B+2]*u+P[C+2]*v,arm:arm>0.45,legs:light?(part.getX(near)&15)===4:legs,R,i:near});
      }
      if(skull)for(const i of T)head.push(P[i*3],P[i*3+1],P[i*3+2]);
    }
  }
  const skull={n:head.length/3,P:head};
  let top=0;for(let i=1;i<head.length;i+=3)top=Math.max(top,head[i]);
  const eye=rig.at.eye_l.y;
  // cells of 2 cm, by two of the three axes
  const grid=(ka,kb,keep)=>{const map=new Map();for(const s of samples){if(!keep(s))continue;const k=Math.round(s[ka]/0.02)*4096+Math.round(s[kb]/0.02);(map.get(k)||map.set(k,[]).get(k)).push(s)}
    return (a,b,r,fn)=>{const i0=Math.round(a/0.02),j0=Math.round(b/0.02);let found=null;for(let i=i0-r;i<=i0+r;i++)for(let j=j0-r;j<=j0+r;j++)for(const s of map.get(i*4096+j)||[])found=fn(found,s);return found}};
  const byXY=grid('x','y',s=>!s.arm),byXZ=grid('x','z',s=>s.y>rig.at.upperarm_l.y-0.16&&s.y<neck+0.035&&Math.abs(s.x)<0.25),all=grid('x','y',()=>true);
  const M={rig,samples,skull,top,eye,neck,
    // how far the body reaches ahead (z, up) and behind at a spot seen from the front; null where there is nothing
    front:(x,y,r=1)=>byXY(x,y,r,(v,s)=>v===null||s.z>v?s.z:v),back:(x,y,r=1)=>byXY(x,y,r,(v,s)=>v===null||s.z<v?s.z:v),
    // how high the shoulders stand under a spot seen from above
    over:(x,z,r=1)=>byXZ(x,z,r,(v,s)=>v===null||s.y>v?s.y:v),
    // the bones of the body nearest a point
    weights(x,y,z){let d=1e9,best=null;for(let r=2;r<12&&!best;r*=2)all(x,y,r,(v,s)=>{const q=(s.x-x)**2+(s.y-y)**2+(s.z-z)**2;if(q<d){d=q;best=s}return v});
      if(!best)return [['spine_03',1]];const {R,i}=best,w=[];for(let k=0;k<4;k++)w.push([rig.names[R.J[i*4+k]],R.W[i*4+k]]);return w},
    ring(y,grow=0){const o=headRing([skull],y);return {rx:o.rx+grow,rz:o.rz+grow,cz:o.cz}},
  };
  // the neck's own round, a little over its root
  {let x=0,z0=9,z1=-9;const y=neck+0.025;for(const s of samples){if(s.arm||Math.abs(s.y-y)>0.012||Math.abs(s.x)>0.09)continue;x=Math.max(x,Math.abs(s.x));z0=Math.min(z0,s.z);z1=Math.max(z1,s.z)}
    M.collar=z1<z0?{rx:0.065,rz:0.07,cz:0}:{rx:clamp(x,0.05,0.085),rz:clamp((z1-z0)/2,0.05,0.085),cz:(z0+z1)/2}}
  return M;
}

// a mantle over the shoulders: rings from the neck outward, lying on whatever is under it -> its rows of points (front open by `open` radians)
function mantle(M,q,{col,dark,edge,wide,open:gap,deep=1,lift=0}){
  const C=M.collar,N=34,rows=[];
  for(let j=0;j<=6;j++){const t=j/6;rows.push(Array.from({length:N+1},(_,i)=>{
    const open=gap*(1+0.75*t),a=open+i/N*(TAU-2*open),sa=Math.sin(a),ca=Math.cos(a),side=Math.abs(sa);
    const x=sa*lerp(C.rx+0.036,wide,Math.pow(t,0.9)),z=C.cz+ca*lerp(C.rz+0.036,ca>0?0.135*deep:0.16*deep,t);
    const s=M.over(x,z,1),roll=M.neck+0.018+lift-t*0.05-side*side*t*0.08-Math.max(0,ca)*(0.04+t*0.095*deep);
    let y=Math.max(roll,(s??roll-0.04)+0.022+lift+0.007*Math.sin(a*9)*t);y=Math.min(y,M.neck+0.033+lift-t*0.03-Math.max(0,ca)*0.045);
    let pz=z;if(ca>0.2&&t>0.3){const f=M.front(x,y);if(f!==null)pz=Math.max(z,f+0.022+lift)}if(ca<-0.2&&t>0.3){const b=M.back(x,y);if(b!==null)pz=Math.min(z,b-0.026-lift)}
    return q.point([x,y,pz],j===6||i===0||i===N?edge:j===0?dark:col,M.weights(x,y,pz))}))}
  q.sheet(rows,false);return rows;
}

// ---- the items ----
const SHAPES={
  hood(M,q){
    // a short cape round the shoulders, closed at the throat
    mantle(M,q,{col:RUSSET,dark:RUSSET_D,edge:RUSSET_D,wide:0.205,open:0.07,deep:0.95,lift:0.004});
    // the hood itself: rings up round the head, open for the face, its cloth falling in soft folds to a blunt point behind
    const N=24,o=M.ring(M.eye,0.03),rows=[];
    // [height, how wide, how far back, half the angle left open at the front]
    const R=[[M.neck-0.012,0.93,0.022,0.5],[M.neck+0.03,0.9,0.02,0.72],[M.eye-0.075,1.0,0.014,0.82],[M.eye-0.03,1.05,0.01,0.86],[M.eye+0.02,1.08,0.008,0.84],[M.eye+0.065,1.04,0.012,0.7],[M.eye+0.098,0.94,0.018,0.4],[M.top+0.002,0.76,0.028,0.06],[M.top+0.024,0.54,0.042,0],[M.top+0.036,0.27,0.056,0]];
    for(const [y,w,back,open] of R){const hw=ss(M.neck-0.02,M.eye-0.05,y);rows.push(Array.from({length:N+1},(_,i)=>{const a=open+i/N*(TAU-2*open),ca=Math.cos(a),fold=1+0.045*Math.sin(a*7+y*40)*(1-Math.abs(ca))+0.02*Math.sin(a*13);
      const behind=Math.max(0,-ca)**2,edge=open>0.05&&(i===0||i===N);
      return q.point([Math.sin(a)*o.rx*w*fold,y,o.cz-back*behind*1.6-back*0.3+ca*(o.rz*w+0.006)*fold+(edge?0.008:0)],edge?RUSSET_D:RUSSET,[['head',hw],['spine_03',1-hw]])}))}
    q.sheet(rows,false);
    const last=rows.at(-1),tip=q.point([0,M.top+0.045,o.cz-0.05],RUSSET,'head');for(let i=0;i<N;i++)q.I.push(tip,last[i+1],last[i]);
    // the rolled edge round the face
    const rim=[...rows.map(r=>r[0]).reverse(),...rows.map(r=>r[N])].map(i=>[q.P[i*3],q.P[i*3+1],q.P[i*3+2]]);
    q.sheet(rim.map((c,j)=>{const hw=ss(M.neck-0.02,M.eye-0.05,c[1]);return Array.from({length:7},(_,k)=>{const b=k/6*TAU;return q.point([c[0]+Math.cos(b)*0.008*(c[0]<0?-1:1),c[1]+(c[1]>M.top?Math.cos(b)*0.008:0),c[2]+Math.sin(b)*0.008],RUSSET_D,[['head',hw],['spine_03',1-hw]])})}),false);
  },
  cap(M,q){
    const base=M.eye+0.044,o=M.ring(base,0.016),N=26,rows=[],top=M.top-0.004;
    // a band, then soft felt puffed over it and slouched a little to one side
    for(const [y,k,col,slouch] of [[base,1,BAND,0],[base+0.02,1.015,BAND,0],[base+0.024,1.1,FELT,0.004],[lerp(base,top,0.62),1.16,FELT,0.01],[top,0.95,FELT,0.016],[top+0.016,0.55,FELT,0.02]])
      rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU;return q.point([Math.sin(a)*o.rx*k-slouch,y-slouch*Math.max(0,-Math.sin(a))*0.55,o.cz+Math.cos(a)*o.rz*k],col,'head')}));
    q.sheet(rows);const tip=q.point([-0.022,top+0.022,o.cz],FELT,'head'),last=rows.at(-1);for(let i=0;i<N;i++)q.I.push(tip,last[i],last[(i+1)%N]);
    q.tube([{c:[-0.022,top+0.018,o.cz],rx:0.011,rz:0.011,w:'head',col:BAND},{c:[-0.022,top+0.034,o.cz],rx:0.006,rz:0.006,w:'head',col:BAND}],8);
  },
  hat(M,q){
    const base=M.eye+0.048,o=M.ring(base,0.018),N=28,top=M.top+0.02,c=[];
    const ring=(rx,rz,y,col,drop=0)=>Array.from({length:N},(_,i)=>{const a=i/N*TAU;return q.point([Math.sin(a)*rx,y-drop*Math.sin(a)**2+(drop?0.012*Math.max(0,Math.cos(a)):0),o.cz+Math.cos(a)*rz],col(i),'head')});
    const weave=(a,b)=>i=>i&1?a:b,brim=[[0.105,0.02,0.02,STRAW_D],[0.085,0.008,0.012,STRAW],[0.05,0.001,0.004,STRAW_D],[0.008,0,0,STRAW]];
    for(const [out,down,drop,col] of brim)c.push(ring(o.rx+out,o.rz+out,base-down,weave(col,STRAW),drop));
    q.sheet(c);
    const crown=[ring(o.rx+0.008,o.rz+0.008,base,()=>RIBBON),ring(o.rx+0.007,o.rz+0.007,base+0.028,()=>RIBBON)];q.sheet(crown);
    const up=[crown[1]];for(const [k,h,col] of [[1.0,0.45,STRAW],[0.93,0.75,STRAW_D],[0.78,0.93,STRAW],[0.45,1,STRAW_D]])up.push(ring((o.rx+0.007)*k,(o.rz+0.007)*k,lerp(base+0.028,top,h),weave(col,STRAW)));
    q.sheet(up);const tip=q.point([0,top+0.004,o.cz],STRAW,'head'),last=up.at(-1);for(let i=0;i<N;i++)q.I.push(tip,last[i],last[(i+1)%N]);
  },
  headscarf(M,q){
    const N=30,K=9,rows=[],crown=M.top+0.016,low=a=>{const b=(1-Math.cos(a))/2;return M.eye+lerp(0.066,-0.085,Math.pow(b,0.7))};
    for(let j=0;j<=K;j++){const t=j/K;rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU,y=lerp(low(a),crown,t),o=M.ring(Math.min(y,M.top-0.02),0.019),k=y>M.top-0.05?Math.sqrt(Math.max(0.03,1-((y-(M.top-0.05))/(crown-M.top+0.052))**2)):1;
      return q.point([Math.sin(a)*o.rx*k,y,o.cz+Math.cos(a)*o.rz*k],j===0?KEDGE:j===1?KERCH_D:(i+j)%5===0?KERCH_D:KERCH,'head')}))}
    q.sheet(rows);
    // the knot behind, and its two tails on the nape
    const y=M.eye-0.075,o=M.ring(y,0.022),z=o.cz-o.rz-0.008;
    q.tube([{c:[0,y-0.022,z],rx:0.012,rz:0.01,w:'head',col:KERCH_D},{c:[0,y,z-0.006],rx:0.032,rz:0.022,w:'head',col:KERCH},{c:[0,y+0.022,z],rx:0.012,rz:0.01,w:'head',col:KERCH_D}],9);
    for(const s of [-1,1]){const tail=[];for(let j=0;j<=5;j++){const t=j/5,py=y-0.01-t*0.11,px=s*(0.008+t*0.045),b=M.back(px,py,2),pz=Math.min(z-0.004,(b??z)-0.012),half=0.016+t*0.014,w=[['head',1-ss(0,0.8,t)],['spine_03',ss(0,0.8,t)]];
      tail.push([-1,1].map(e=>q.point([px+e*half,py-e*s*0.012*t,pz],j===5?KEDGE:KERCH,w)))}q.sheet(tail,false)}
  },
  scarf(M,q){
    const C=M.collar,y=M.neck-0.012,N=36;
    // one broad turn of cloth round the throat: thin, creased, dipping at the front
    const rows=[];for(let i=0;i<=N;i++){const a=i/N*TAU,crease=Math.sin(a*11)*0.5+Math.sin(a*5+1),cy=y-0.024*Math.cos(a)+0.004*crease,grow=0.016,cx=Math.sin(a)*(C.rx+grow),cz=C.cz+Math.cos(a)*(C.rz+grow),w=M.weights(cx,cy,cz);
      rows.push([[-0.004,0.032],[0.008,0.02],[0.014,0.006],[0.008,-0.006],[0.02,-0.02],[0.012,-0.03],[0.002,-0.032]].map(([out,up],k)=>{const d=out+0.0025*crease*(k&1?1:-1);
        return q.point([cx+Math.sin(a)*d,cy+up,cz+Math.cos(a)*d],k===3||k===6?SAFFRON_D:SAFFRON,w)}))}
    q.sheet(rows,false);
    for(const [s,len,half] of [[1,0.33,0.034],[-0.25,0.24,0.03]]){const rows=[];
      for(let j=0;j<=9;j++){const t=j/9,py=y-0.03-t*len,px=0.012+s*0.026+s*t*0.02;let f=null;for(const e of [-1,0,1]){const v=M.front(px+e*half,py);if(v!==null&&(f===null||v>f))f=v}
        const z=Math.max((f??C.cz+C.rz)+0.016+(s>0?0.006:0),j<2?C.cz+C.rz+0.03:-9),w=M.weights(px,py,z);
        rows.push([-1,-0.33,0.33,1].map(e=>q.point([px+e*half*(0.8+0.3*t),py,z+Math.abs(e)*-0.004+Math.sin(e*5+t*7)*0.004],j===7?KEDGE:(j+(e>0))%3===0?SAFFRON_D:SAFFRON,w)))}
      q.sheet(rows,false);
      // its fringe
      const last=rows.at(-1);for(let k=0;k<3;k++){const a=last[k],ax=q.P[a*3],ay=q.P[a*3+1],az=q.P[a*3+2],b=last[k+1],bx=q.P[b*3],w=M.weights(ax,ay,az);
        const m=q.point([(ax+bx)/2,ay-0.03,az],SAFFRON_D,w);q.I.push(a,m,b)}}
  },
  jewels(M,q){
    const C=M.collar;
    const strand=(wide,dip,r,col)=>{const N=44,path=[];for(let i=0;i<=N;i++){const a=i/N*TAU,f=Math.max(0,Math.cos(a)),x=Math.sin(a)*lerp(C.rx+0.012,wide,f);let y=M.neck+0.004-dip*f*f,z;
        if(Math.cos(a)>0.05){let s=null;for(const e of [-0.008,0,0.008]){const v=M.front(x+e,y);if(v!==null&&(s===null||v>s))s=v}z=(s??C.cz+C.rz)+0.008}
        else{z=C.cz+Math.cos(a)*(C.rz+0.01);y+=0.012}
        path.push([x,y,z])}
      q.sheet(path.map(c=>[[0,r,0],[0,0,r],[0,-r,0],[0,0,-r],[0,r,0]].map(o=>q.point([c[0]+o[0],c[1]+o[1],c[2]+o[2]],col,M.weights(c[0],c[1],c[2])))),false);return path[0]};
    strand(0.09,0.085,0.0055,GOLD);const at=strand(0.115,0.165,0.007,GOLD),w=M.weights(...at);
    // the stone that hangs from the longer one
    q.tube([{c:[at[0],at[1]-0.004,at[2]+0.004],rx:0.01,rz:0.006,w,col:GOLD},{c:[at[0],at[1]-0.024,at[2]+0.007],rx:0.022,rz:0.011,w,col:GOLD},{c:[at[0],at[1]-0.05,at[2]+0.004],rx:0.004,rz:0.003,w,col:GOLD}],10);
    q.tube([{c:[at[0],at[1]-0.014,at[2]+0.017],rx:0.004,rz:0.002,w,col:STONE},{c:[at[0],at[1]-0.025,at[2]+0.02],rx:0.012,rz:0.004,w,col:STONE},{c:[at[0],at[1]-0.037,at[2]+0.017],rx:0.003,rz:0.002,w,col:STONE}],8);
  },
  satchel(M,q){
    const sh=M.rig.at.upperarm_l,hip=M.rig.at.thigh_l.y,bx=-0.14,by=hip-0.005,half=0.105;
    let f=-9;for(let x=bx-half;x<=bx+half;x+=0.02)for(let y=by-0.09;y<=by+0.1;y+=0.02){const v=M.front(x,y);if(v!==null)f=Math.max(f,v)}
    const bz=f+0.045,hips=[['pelvis',1]];
    // the bag: a soft box with its flap over and a buckle
    const box=(x0,x1,y0,y1,z0,z1,col,round)=>{const rows=[];for(const [y,k] of [[y0,0.86],[y0+round,1],[y1-round,1],[y1,0.9]]){const cx=(x0+x1)/2,cz=(z0+z1)/2,hx=(x1-x0)/2*k,hz=(z1-z0)/2*k;
        rows.push([[-1,-0.6],[-0.8,-1],[0.8,-1],[1,-0.6],[1,0.6],[0.8,1],[-0.8,1],[-1,0.6]].map(([a,b])=>q.point([cx+a*hx,y,cz+b*hz],col,hips)))}
      q.sheet(rows);for(const r of [rows[0],rows[3]])for(let i=1;i<7;i++)q.I.push(r[0],r[i],r[i+1])};
    box(bx-half,bx+half,by-0.095,by+0.075,bz-0.038,bz+0.032,LEATHER,0.025);
    box(bx-half-0.006,bx+half+0.006,by-0.005,by+0.085,bz-0.042,bz+0.042,LEATHER_D,0.014);
    box(bx-0.018,bx+0.018,by-0.022,by+0.012,bz+0.034,bz+0.048,GOLD,0.006);
    // its strap: up across the chest to the other shoulder, over, and down the back
    const ribbon=(ahead)=>{const rows=[],N=18,top=[0.105,sh.y+0.035];
      for(let j=0;j<=N;j++){const t=j/N,x=lerp(bx+(ahead?0.02:-0.02),top[0],t),y=lerp(by+0.07,top[1],t);
        let s=null;for(const e of [-0.018,0,0.018]){const v=ahead?M.front(x+e,y):M.back(x+e,y);if(v!==null&&(s===null||(ahead?v>s:v<s)))s=v}
        const lift=0.017+0.014*ss(0.75,1,t);let z=s===null?(ahead?0.06:-0.06):s+(ahead?lift:-lift);if(j===0)z=ahead?bz:bz-0.05;
        const w=j===0?hips:M.weights(x,y,z);
        rows.push([-1,1].map(e=>q.point([x-e*0.015,y+e*0.012,z],LEATHER_D,w)))}
      q.sheet(rows,false);return rows.at(-1)};
    const a=ribbon(true),b=ribbon(false);
    // over the shoulder
    const mid=[0,1].map(k=>{const x=q.P[a[k]*3],z=(q.P[a[k]*3+2]+q.P[b[k]*3+2])/2,y=Math.max(M.over(x,z,2)??0,q.P[a[k]*3+1])+0.03;return q.point([x,y,z],LEATHER_D,M.weights(x,y,z))});
    q.sheet([a,mid,b],false);
  },
  cloak(M,q){
    const sh=M.rig.at.upperarm_l,knee=M.rig.at.calf_l.y,hip=M.rig.at.thigh_l.y,bottom=knee-0.17,C=M.collar,N=34;
    // the mantle: round the neck and out over the shoulders, open a little at the throat
    const rows=mantle(M,q,{col:CLOAK,dark:CLOAK_D,edge:HEM,wide:0.232,open:0.16});
    // the fall of it down the back, hung from the mantle's own back edge and clear of everything under it
    const hem=rows.at(-1).map(i=>[q.P[i*3],q.P[i*3+1],q.P[i*3+2]]).filter(p=>p[2]<C.cz).sort((a,b)=>a[0]-b[0]),wide=Math.min(0.2,-hem[0][0],hem.at(-1)[0]);
    const onHem=x=>{let i=1;while(i<hem.length-1&&hem[i][0]<x)i++;const a=hem[i-1],b=hem[i],t=clamp((x-a[0])/(b[0]-a[0]||1),0,1);return [lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
    const K=18,W=17,low=new Array(W).fill(null),fall=[];
    for(let j=0;j<=K;j++){const k=j/K;
      fall.push(Array.from({length:W},(_,i)=>{const u=i/(W-1)*2-1,[ty,tz]=onHem(u*wide),y=lerp(ty,bottom,k),x=u*(lerp(wide,0.275,ss(0,0.5,k))+0.035*k);
        let b=null;for(const e of [-0.02,0,0.02]){const v=M.back(x+e,y,2);if(v!==null&&(b===null||v<b))b=v}
        const curve=0.075*u*u*u*u*(1-0.4*k),want=(b??-0.02)-0.028-0.012*k;
        low[i]=low[i]===null?Math.min(want,tz):Math.min(want,low[i]+0.004);
        const z=j===0?tz:low[i]+curve*Math.min(1,j/4)-0.02*k*Math.sin(u*10.5)**2-0.015*ss(0,0.3,k)*(1-Math.abs(u));
        const spine=ss(sh.y-0.12,hip+0.05,y),down=ss(hip+0.08,hip-0.14,y),leg=ss(knee+0.06,knee-0.08,y)*0.55,left=ss(-0.13,0.13,x);
        const w=j<2?M.weights(x,y,z):y>hip+0.1?[['spine_03',1-spine],['spine_02',spine*0.7],['pelvis',spine*0.3]]:[['pelvis',1-down*0.75],['thigh_l',down*0.75*(1-leg)*left],['thigh_r',down*0.75*(1-leg)*(1-left)],['calf_l',down*0.75*leg*left],['calf_r',down*0.75*leg*(1-left)]];
        return q.point([x,y,z],j>=K-1||i===0||i===W-1?HEM:Math.sin(u*10.5)**2>0.8?CLOAK_D:CLOAK,w)}))}
    q.sheet(fall,false);
    // the clasp at the throat
    const a=rows[2][0],b=rows[2][N],p=[0,1,2].map(c=>(q.P[a*3+c]+q.P[b*3+c])/2),f=M.front(0,p[1]),z=Math.max(p[2],(f??p[2])+0.02)+0.006,w=M.weights(0,p[1],z);
    q.tube([{c:[0,p[1]-0.018,z],rx:0.004,rz:0.003,w,col:GOLD},{c:[0,p[1],z+0.004],rx:0.022,rz:0.009,w,col:GOLD},{c:[0,p[1]+0.018,z],rx:0.004,rz:0.003,w,col:GOLD}],12);
    q.tube([{c:[0,p[1]-0.008,z+0.013],rx:0.003,rz:0.002,w,col:STONE},{c:[0,p[1],z+0.015],rx:0.008,rz:0.004,w,col:STONE},{c:[0,p[1]+0.008,z+0.013],rx:0.004,rz:0.002,w,col:STONE}],8);
  },
  underrobe(M,q){
    const hip=M.rig.at.thigh_l.y,knee=M.rig.at.calf_l.y,top=hip+0.1,bottom=0.13,N=30,J=14,cz=-0.012;
    // round whatever is on the legs, ring by ring, never drawing in again on the way down
    const legs=M.samples.filter(p=>p.legs),wide=new Array(N).fill(0),rows=[];
    for(let j=0;j<=J;j++){const k=j/J,y=lerp(top,bottom,k),need=new Array(N).fill(0);
      for(const p of legs){if(Math.abs(p.y-y)>0.05)continue;const i=(Math.round(Math.atan2(p.x,p.z-cz)/TAU*N)+N)%N,r=Math.hypot(p.x,p.z-cz)+0.022;for(const e of [-1,0,1]){const q_=(i+e+N)%N;need[q_]=Math.max(need[q_],r)}}
      rows.push(Array.from({length:N},(_,i)=>{const a=i/N*TAU,sa=Math.sin(a),ca=Math.cos(a),nominal=1/Math.hypot(sa/lerp(0.168,0.3,k),ca/lerp(0.14,0.25,k));
        wide[i]=Math.max(nominal,need[i],wide[i]);const fold=1+0.045*k*Math.sin(a*11),x=sa*wide[i]*fold,z=ca*wide[i]*fold+cz;
        const down=ss(hip+0.08,hip-0.14,y),low=ss(knee+0.06,knee-0.08,y)*0.72,left=ss(-0.13,0.13,x);
        return q.point([x,y,z],j>=J-1?HEM:SKIRT,[['pelvis',1-down],['thigh_l',down*(1-low)*left],['thigh_r',down*(1-low)*(1-left)],['calf_l',down*low*left],['calf_r',down*low*(1-left)]])}))}
    q.sheet(rows);
  },
};

export function wearPieces(body,scene,light=false,ids=WEAR_IDS){
  const M=measure(body,scene,light),out={};
  for(const id of ids){if(!SHAPES[id])continue;const q=piece(M.rig);SHAPES[id](M,q);out[id]=q}
  return out;
}

// a piece as geometry: its points moved from where they stand in the rest pose into the space the skin is bound in
function geometry(q,back){
  const P=new Float32Array(q.P),v=new THREE.Vector3();for(let i=0;i<q.n;i++)v.fromArray(P,i*3).applyMatrix4(back).toArray(P,i*3);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(q.C,3));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint16Array(q.J),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Float32Array(q.W),4));g.setIndex(q.I);g.computeVertexNormals();
  return g;
}
const made=new Map(),stuffs={};
const stuff=metal=>stuffs[metal?1:0]??=new THREE.MeshStandardMaterial({name:metal?'wear-metal':'wear',vertexColors:true,side:THREE.DoubleSide,roughness:metal?0.36:0.86,metalness:metal?0.6:0});
export const meshName=id=>'Wear'+id[0].toUpperCase()+id.slice(1);
export function wearMeshes(model,body,ids){
  // (measuring the body is the dear part, so everything is made for it at once, the first time anything is)
  const missing=ids.some(id=>SHAPES[id]&&!made.has(body+':'+id))?WEAR_IDS.filter(id=>!made.has(body+':'+id)):[];
  if(missing.length){
    let skin=null;model.updateMatrixWorld(true);model.traverse(m=>{if(m.isSkinnedMesh)skin??=m});
    const back=new THREE.Matrix4().copy(skin.skeleton.bones[0].matrixWorld).multiply(skin.skeleton.boneInverses[0]).multiply(skin.bindMatrix).invert();
    const P=wearPieces(body,model,false,missing),names=skin.skeleton.bones.map(b=>b.name),own=read(model).names;
    for(const id of missing){const q=P[id];q.J=q.J.map(j=>Math.max(0,names.indexOf(own[j])));made.set(body+':'+id,geometry(q,back))}
  }
  return ids.filter(id=>SHAPES[id]).map(id=>({name:meshName(id),geometry:made.get(body+':'+id),material:stuff(id==='jewels')}));
}
export function releaseWear(body){for(const [k,g] of made)if(k.startsWith(body+':'))g.dispose()}

export function wearGeometry(scene,body,slot){
  let skin=null;scene.updateMatrixWorld(true);scene.traverse(m=>{if(m.isSkinnedMesh)skin??=m});
  const back=new THREE.Matrix4().copy(skin.skeleton.bones[0].matrixWorld).multiply(skin.skeleton.boneInverses[0]).invert();
  const pieces=wearPieces(body,scene,true),names=skin.skeleton.bones.map(b=>b.name),own=read(scene).names,parts=[],tag=[];
  for(const [i,id] of WEAR_IDS.entries()){const q=pieces[id];q.J=q.J.map(j=>Math.max(0,names.indexOf(own[j])));const g=geometry(q,back);parts.push(g);for(let k=0;k<q.n;k++)tag.push(slot|(i+1)<<4)}
  const count=tag.length,out=new THREE.InstancedBufferGeometry(),index=[];
  for(const [n,size,Type] of [['position',3,Float32Array],['normal',3,Float32Array],['color',3,Float32Array],['skinIndex',4,Uint16Array],['skinWeight',4,Float32Array]]){
    const a=new Type(count*size);let at=0;for(const g of parts){a.set(g.attributes[n].array,at);at+=g.attributes[n].array.length}out.setAttribute(n,new THREE.BufferAttribute(a,size))}
  let at=0;for(const g of parts){for(const j of g.index.array)index.push(at+j);at+=g.attributes.position.count;g.dispose()}
  out.setAttribute('aPart',new THREE.Float32BufferAttribute(tag,1));out.setIndex(index);return out;
}

// hats press the hair under them: inside the hat above its edge, the locks keep within a little of the skull
const HATS={cap:{at:()=>0.036},hat:{at:()=>0.04},headscarf:{at:(x,z)=>{const b=(1-Math.cos(Math.atan2(x,z)))/2;return lerp(0.066,-0.085,Math.pow(b,0.7))}}};
export function headCover(ids){
  const id=ids?.find(i=>HATS[i]);return id?{id,edge:HATS[id].at}:null;
}
