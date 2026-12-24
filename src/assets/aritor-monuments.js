// Aritor's monuments and wiverwells, in the mesh format of docs/aritor.md (front -z). The figures are sculpted: a distance field with real
// proportions (body and drapery, head with a face, hands with fingers), meshed once and kept, then dressed in stone, bronze or gadinium.
// monumentSteps({form,seed,lod}) is a generator (slices); monument(o) runs it at once. MONUMENTS and WELLS list the forms.
import {Kit,MAT} from './aritor-kit.js';
import {lifeParts} from './aritor-life.js';
import {sculptGen,simplifyGen,sdEllipsoid,sdRoundCone,sdSphere,sdBox,smin,ssub,sdCapsule} from '../sculpt.js';
import {mulberry32} from '../lib/rng.js';
import {TAU,clamp,lerp} from '../lib/math.js';

export const GODS=['eloyan','gado','kalon','tega','vando','tomah','fraya'];
export const MONUMENTS=[...GODS,'giekin','warking','sercie','gladiator','scholar','basodor','bruskav','rider','fallen','obelisk','relief','bust','shrine'];
export const WELLS=['village','noble','roofed','trough','stepped'];
// how much ground each takes: a round solid's radius and height
export const FOOT={giekin:[1.3,5],warking:[1.3,5.6],sercie:[1,4],gladiator:[1,4],scholar:[1,4],basodor:[2.6,3.6],bruskav:[2.2,3.6],rider:[2.2,4.6],fallen:[2,1.4],obelisk:[1.2,9],relief:[2.4,3],bust:[1.1,2.6],shrine:[0.7,2.2],
  village:[1.5,1.1],noble:[2,1.2],roofed:[1.6,3.2],trough:[1.4,2],stepped:[2.6,0.8]};
for(const g of GODS)FOOT[g]=[1.5,6];

/* ---------- sculpting ---------- */
const cache=new Map();
function*bake(key,sdf,bounds,cell,target){
  if(cache.has(key))return cache.get(key);
  const raw=yield*sculptGen(sdf,bounds,cell,{tick:31}),m=yield*simplifyGen(raw,target),P=m.P,n=P.length/3,N=new Float32Array(n*3),A=new Float32Array(n),e=cell*0.5;
  for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let a=sdf(x+e,y,z)-sdf(x-e,y,z),b=sdf(x,y+e,z)-sdf(x,y-e,z),c=sdf(x,y,z+e)-sdf(x,y,z-e);const l=Math.hypot(a,b,c)||1;a/=l;b/=l;c/=l;
    N.set([a,b,c],i*3);
    // the shade that sits in folds, under the chin and in the eye sockets
    const d=cell*5;A[i]=clamp(0.35+0.65*sdf(x+a*d,y+b*d,z+c*d)/d,0.35,1);
    if((i&127)===127)yield}
  const out={P,N,A,T:m.T};cache.set(key,out);return out;
}
// a sculpted mesh into the kit: at(p) places a point, dir(n) turns a normal
function put(k,m,at=p=>p,dir=n=>n){
  const base=k.count,{P,N,A,T}=m,ao=k.ao;
  for(let i=0;i<A.length;i++){const p=at([P[i*3],P[i*3+1],P[i*3+2]]),n=dir([N[i*3],N[i*3+1],N[i*3+2]]);k.ao=A[i]*ao;k.vert(p[0],p[1],p[2],n[0],n[1],n[2],p[0],p[1])}
  k.ao=ao;for(let i=0;i<T.length;i+=3)k.face(base+T[i],base+T[i+1],base+T[i+2]);
}
const cone=(a,b,r1,r2)=>(x,y,z)=>sdRoundCone(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],r1,r2);
const ball=(c,r)=>(x,y,z)=>sdSphere(x-c[0],y-c[1],z-c[2],r);
const egg=(c,r)=>(x,y,z)=>sdEllipsoid(x-c[0],y-c[1],z-c[2],r[0],r[1],r[2]);
// a hanging cloth: an oval tube flaring downward, creased; front/back: which side of z it covers
function drape(o){const {y0,y1,x0,x1,z0,z1,folds=11,deep=0.16,twist=1.7,back=false,thick=0}=o;
  return (x,y,z)=>{const t=clamp((y1-y)/(y1-y0),0,1),rx=lerp(x0,x1,t),rz=lerp(z0,z1,t),a=Math.atan2(z,x),
      f=1+deep*(0.15+0.85*t)*(Math.sin(a*folds+Math.sin(a*3+y*twist)*1.8)*0.6+Math.sin(a*5-y*3)*0.25);
    let d=(Math.hypot(x/rx,z/rz)-f)*Math.min(rx,rz)*0.8;
    if(thick)d=Math.max(Math.abs(d+thick)-thick,back?0.02-z:-1);
    return Math.max(d,y-y1,y0-y)}}
// the body, 1.8 m tall, without head and hands
function bodySDF(o){
  const arms=o.arms,parts=[],add=(f,k=0.035)=>parts.push([f,k]),robe=o.dress==='robe',bare=o.dress==='bare';
  add(egg([0,0.96,0],[0.165,0.12,0.115]));add(cone([0,0.98,0],[0,1.17,0],0.12,0.128),0.06);
  add(egg([0,1.3,0.004],[0.175,0.175,0.115]),0.07);
  for(const s of [-1,1]){add(egg([s*0.075,1.345,-0.06],[0.085,0.062,0.06]),0.045);add(cone([0,1.47,0.01],[s*0.185,1.415,0.005],0.065,0.064),0.05)}
  add(cone([0,1.44,0.012],[0,1.57,0],0.06,0.048),0.035);
  for(const s of [-1,1]){
    const hip=[s*0.092,0.93,0],knee=[s*0.105+(o.stride||0)*s*0.03,0.5,s<0?-0.05:-0.005],ankle=[s*0.115,0.09,s<0?-0.04:0.03];
    add(cone(hip,knee,0.084,0.05),0.03);add(cone(knee,ankle,0.05,0.033),0.02);add(egg([(knee[0]+ankle[0])/2,0.37,(knee[2]+ankle[2])/2+0.02],[0.052,0.11,0.055]),0.03);
    add(cone(ankle,[s*0.13,0.035,ankle[2]-0.15],0.045,0.03),0.025);
    const [el,hd]=arms[s<0?0:1],sh=[s*0.195,1.41,0.005];
    add(cone(sh,el,0.064,0.04),0.028);add(cone(el,hd,bare?0.042:0.046,0.026),0.018);add(ball(sh,0.066),0.03);
    if(robe)add(cone(sh,[lerp(sh[0],el[0],0.95),lerp(sh[1],el[1],0.95),lerp(sh[2],el[2],0.95)],0.072,0.068),0.02),
      add(cone(el,[lerp(el[0],hd[0],0.45),lerp(el[1],hd[1],0.45)-0.04,lerp(el[2],hd[2],0.45)],0.06,0.045),0.03);
  }
  if(robe){add(drape({y0:0.02,y1:1.13,x0:0.15,x1:0.27,z0:0.125,z1:0.235}),0.025);
    // the mantle: over one shoulder and across to the other hip, in folds
    for(let i=0;i<4;i++){const d=i*0.033;add((x,y,z)=>sdCapsule(x,y,z,-0.17+d,1.47,-0.05,0.14+d*0.3,1.02-d*0.8,-0.13,0.022),0.012);add((x,y,z)=>sdCapsule(x,y,z,-0.17+d,1.47,0.07,0.13,1.0-d,0.11,0.024),0.012)}
    add(cone([-0.16,1.4,0.08],[-0.2,0.45,0.2],0.07,0.05),0.04);
    add((x,y,z)=>Math.hypot(Math.hypot(x/1.1,z/0.82)-0.142,y-1.1)-0.022,0.008)}
  else if(!bare){ // a breastplate and the strips of a war skirt
    add(egg([0,1.27,-0.005],[0.19,0.2,0.13]),0.02);add(drape({y0:0.56,y1:1.05,x0:0.155,x1:0.22,z0:0.125,z1:0.17,folds:18,deep:0.13,twist:0}),0.012);
    add((x,y,z)=>Math.hypot(Math.hypot(x,z/0.8)-0.158,y-1.06)-0.025,0.006);for(const s of [-1,1]){add(egg([s*0.205,1.43,0],[0.09,0.065,0.085]),0.008);add(cone([s*0.108,0.47,-0.02],[s*0.114,0.13,-0.01],0.064,0.046),0.006)}}
  else add(drape({y0:0.6,y1:1.03,x0:0.15,x1:0.2,z0:0.12,z1:0.15,folds:8,deep:0.2}),0.015);
  if(o.cloak)add(drape({y0:0.12,y1:1.45,x0:0.2,x1:0.42,z0:0.14,z1:0.33,folds:13,deep:0.14,back:true,thick:0.018}),0.02);
  return (x,y,z)=>{let d=1e9;for(const [f,k] of parts)d=smin(d,f(x,y,z),k);return d};
}
// the head, its own origin between the ears, facing -z
function headSDF({hair='short',beard=0,fem=false}){
  const skull=egg([0,0.018,0.012],[0.078,0.098,0.096]),jaw=egg([0,-0.038,-0.016],[fem?0.054:0.062,0.072,0.07]);
  return (x,y,z)=>{
    const ax=Math.abs(x);let d=smin(skull(x,y,z),jaw(x,y,z),0.035);
    d=smin(d,sdSphere(x,y+0.092,z+0.062,fem?0.018:0.024),0.025);d=smin(d,sdSphere(ax-0.043,y+0.022,z+0.064,0.022),0.028);
    d=smin(d,sdCapsule(ax,y,z,0.01,0.025,-0.083,0.052,0.022,-0.068,fem?0.009:0.013),0.018);
    d=ssub(d,sdEllipsoid(ax-0.03,y-0.002,z+0.092,0.023,0.016,0.022),0.012);
    d=smin(d,sdSphere(ax-0.029,y,z+0.07,0.013),0.004);
    d=smin(d,sdCapsule(ax,y,z,0.016,0.009,-0.082,0.042,0.008,-0.077,0.0055),0.006);d=smin(d,sdCapsule(ax,y,z,0.018,-0.009,-0.08,0.041,-0.006,-0.077,0.0045),0.006);
    d=smin(d,sdRoundCone(x,y,z,0,0.014,-0.083,0,-0.033,-0.101,0.0075,0.012),0.01);d=smin(d,sdSphere(ax-0.012,y+0.037,z+0.089,0.0075),0.007);
    d=smin(d,sdCapsule(ax,y,z,0,-0.056,-0.087,0.02,-0.059,-0.078,0.0062),0.006);d=smin(d,sdCapsule(ax,y,z,0,-0.07,-0.084,0.016,-0.069,-0.077,0.0068),0.006);
    d=ssub(d,sdCapsule(ax,y,z,0,-0.0635,-0.094,0.024,-0.063,-0.082,0.0028),0.003);
    d=smin(d,sdEllipsoid(ax-0.08,y+0.008,z-0.012,0.011,0.028,0.019),0.008);
    d=smin(d,sdRoundCone(x,y,z,0,-0.06,0.015,0,-0.17,0.02,0.047,0.052),0.025);
    const a=Math.atan2(x,z),wave=Math.sin(a*34+Math.sin(y*60)*1.5)*0.0035+Math.sin(y*150+a*7)*0.0015;
    if(hair!=='bald'){let h=sdEllipsoid(x,y-0.026,z-0.02,0.092,0.11,0.108)+wave;h=Math.max(h,-sdEllipsoid(x,y+0.035,z+0.085,0.072,0.092,0.075));
      if(hair==='short')h=Math.max(h,-(y+0.045));d=smin(d,h,0.008);
      if(hair==='long')d=smin(d,Math.max(sdRoundCone(x,y*1,z*1.5,0,0,0.06,0,-0.25,0.075,0.085,0.11)*0.7+wave*1.6,-sdEllipsoid(x,y+0.05,z+0.08,0.07,0.12,0.09)),0.012)}
    if(beard){let b=sdRoundCone(x,y,z,0,-0.075,-0.05,0,-0.09-beard*0.11,-0.06,0.046,0.012+beard*0.012);b=smin(b,sdCapsule(ax,y,z,0.008,-0.05,-0.09,0.055,-0.075,-0.06,0.009),0.012);b=smin(b,sdCapsule(ax,y,z,0.03,-0.085,-0.058,0.07,-0.03,-0.02,0.016),0.015);
      d=smin(d,b+Math.sin(x*420+Math.sin(y*70))*0.0022,0.008)}
    return d};
}
// a right hand hanging from the wrist at the origin, palm toward -z
function handSDF(grip){
  return (x,y,z)=>{let d=sdBox(x,y+0.045,z,0.038,0.042,0.015,0.013);
    for(let i=0;i<4;i++){const fx=-0.028+i*0.0187,len=i===3?0.8:i===0?0.92:1;
      d=smin(d,grip?Math.min(sdCapsule(x,y,z,fx,-0.082,0,fx,-0.106,-0.032,0.0092),sdCapsule(x,y,z,fx,-0.106,-0.032,fx,-0.08,-0.048,0.0083))
        :sdRoundCone(x,y,z,fx,-0.083,0,fx*1.15,-0.083-0.07*len,-0.012,0.0095,0.007),0.004)}
    return smin(d,sdRoundCone(x,y,z,-0.03,-0.025,0,grip?-0.035:-0.066,-0.082,-0.03,0.015,0.0085),0.012)};
}
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

/* ---------- who stands where: arms are [[elbow,hand],[elbow,hand]] left (-x) then right ---------- */
const DOWN=s=>[[s*0.27,1.12,0.02],[s*0.29,0.86,-0.04]],OPEN=s=>[[s*0.33,1.16,-0.05],[s*0.5,1.06,-0.24]],UP=s=>[[s*0.36,1.62,-0.05],[s*0.3,1.9,-0.08]],
  FORE=s=>[[s*0.26,1.13,-0.02],[s*0.13,1.17,-0.27]],CHEST=s=>[[s*0.3,1.15,-0.06],[s*0.05,1.28,-0.22]],OVER=s=>[[s*0.27,1.66,-0.02],[s*0.05,1.93,-0.04]],OUT=s=>[[s*0.45,1.42,-0.04],[s*0.68,1.5,-0.14]];
const FIG={
  eloyan:{dress:'robe',hair:'long',beard:1.3,arms:[OPEN(-1),OPEN(1)]},
  gado:{dress:'robe',cloak:1,hair:'short',beard:0.5,arms:[DOWN(-1),UP(1)],hold:[null,'sun']},
  kalon:{dress:'war',cloak:1,hair:'long',beard:0.3,arms:[OUT(-1),UP(1)],hold:['flame','sword']},
  tega:{dress:'bare',hair:'short',beard:0.8,arms:[OVER(-1),OVER(1)],hold:['rock',null],open:1},
  vando:{dress:'robe',hair:'long',fem:1,hood:1,arms:[FORE(-1),DOWN(1)],hold:['orb',null],open:1},
  tomah:{dress:'robe',cloak:1,hair:'long',beard:0,arms:[FORE(-1),DOWN(1)],hold:['moon','shield']},
  fraya:{dress:'robe',hair:'long',fem:1,arms:[OUT(-1),UP(1)],open:1,wings:1},
  ari:{dress:'robe',hair:'long',fem:1,arms:[FORE(-1),FORE(1)],hold:['bowl',null]},
  giekin:{dress:'robe',cloak:1,hair:'long',beard:0.7,crown:1,arms:[FORE(-1),DOWN(1)],hold:['scroll','staff']},
  warking:{dress:'war',cloak:1,hair:'short',beard:0.5,crown:1,arms:[OVER(-1),OVER(1)],hold:[null,'sword']},
  sercie:{dress:'robe',cloak:1,hair:'short',hood:1,arms:[DOWN(-1),UP(1)],hold:[null,'stone']},
  gladiator:{dress:'war',hair:'short',beard:0,stride:1,arms:[FORE(-1),OUT(1)],hold:['shield','spear']},
  scholar:{dress:'robe',hair:'bald',beard:0.9,arms:[FORE(-1),CHEST(1)],hold:['book',null],open:1},
  rider:{dress:'war',cloak:1,hair:'short',beard:0.4,arms:[FORE(-1),OUT(1)],hold:[null,'spear']},
};
const BONE={stone:[0.5,0.45,0.36],warm:[0.62,0.56,0.45],white:[0.72,0.69,0.63],bronze:[0.085,0.13,0.09],dark:[0.2,0.19,0.17],gilt:[0.78,0.56,0.2]};
function skin(k,name,seed){if(name==='bronze')k.mat(MAT.WIVER,{color:BONE.bronze,seed});else if(name==='gilt')k.mat(MAT.GADINIUM,{color:BONE.gilt,seed});else k.mat(name==='stone'||name==='dark'?MAT.STONE:MAT.MARBLE,{color:BONE[name],seed})}
// a whole figure into the kit at the origin, feet on y=0, 1.8 m at scale 1
function*figure(k,who,{lod=0,stone='white',seed=0.4,sit=false}={}){
  const o=FIG[who],trim=()=>skin(k,stone==='gilt'?'bronze':'gilt',seed),main=()=>skin(k,stone,seed);
  main();
  const bounds=[-0.82,-0.02,-0.5,0.82,2.05,0.5];
  const body=yield*bake('b.'+who+(lod?1:0),bodySDF(o),bounds,lod?0.04:0.017,lod?800:3200);put(k,body);
  const hk=`h.${o.hair}.${o.beard||0}.${o.fem||0}.${lod?1:0}`,head=yield*bake(hk,headSDF(o),[-0.14,-0.3,-0.14,0.14,0.15,0.18],lod?0.016:0.0062,lod?300:1800);
  put(k,head,p=>[p[0]*1.04,p[1]*1.04+1.668,p[2]*1.04-0.006]);
  if(!lod)for(const s of [-1,1]){const [el,hd]=o.arms[s<0?0:1],grip=!o.open&&!!o.hold?.[s<0?0:1],m=yield*bake('hand'+(grip?1:0),handSDF(grip),[-0.09,-0.18,-0.08,0.07,0.01,0.03],0.0055,380);
    // fingers run on from the forearm, the palm turned to the front and in
    const down=norm([hd[0]-el[0],hd[1]-el[1],hd[2]-el[2]]),Y=down.map(v=>-v);let Z=Math.abs(Y[2])>0.92?[0,1,0]:[0,0,1];const X=norm(cross(Y,Z));Z=cross(X,Y);
    const turn=v=>[0,1,2].map(i=>X[i]*v[0]*s+Y[i]*v[1]+Z[i]*v[2]);
    const base=k.ni;put(k,m,p=>{const q=turn(p);return [q[0]+hd[0],q[1]+hd[1],q[2]+hd[2]]},turn);
    if(s<0)for(let i=base;i<k.ni;i+=3){const t=k.I[i+1];k.I[i+1]=k.I[i+2];k.I[i+2]=t}
  }
  const S=lod?6:12;
  if(o.crown){trim();k.lathe([[0.096,1.73],[0.1,1.79],[0.088,1.8]],S*2);for(let i=0;i<8;i++){const a=TAU*i/8,c=Math.cos(a),s=Math.sin(a);k.tube([[c*0.095,1.78,s*0.095],[c*0.108,1.86,s*0.108]],t=>0.016*(1-t)+0.003,{seg:4})}main()}
  if(o.hood){main();const rows=[];for(let i=0;i<=8;i++){const v=i/8;rows.push(Array.from({length:13},(_,j)=>{const a=-0.75*Math.PI+1.5*Math.PI*j/12,y=1.82-v*v*0.42,r=0.02+Math.sin(Math.min(1,v*1.4)*Math.PI/2)*0.11+v*v*0.07;return [Math.sin(a)*r,y,Math.cos(a)*r+0.015]}))}k.sheet(rows)}
  if(o.wings)for(const s of [-1,1])for(let row=0;row<3;row++){const n=lod?5:11-row*2;for(let i=0;i<n;i++){const t=(i+0.5)/n,root=[s*(0.1+t*0.62),1.36+Math.sin(t*2.4)*0.4-row*0.06,0.13+row*0.022],len=(0.5-row*0.12)*(0.55+Math.sin(t*2.6)*0.6+t*0.5),dx=s*(0.1+t*t*0.55),end=[root[0]+dx*len,root[1]-len*(1-t*0.45),root[2]+0.08],mid=[(root[0]+end[0])/2+s*0.03,(root[1]+end[1])/2+0.02,root[2]+0.05],w=0.055-row*0.008;
    k.sheet([[[root[0]-w*0.6,root[1],root[2]],[root[0]+w*0.6,root[1],root[2]]],[[mid[0]-w,mid[1],mid[2]],[mid[0]+w,mid[1],mid[2]]],[[end[0]-w*0.12,end[1],end[2]],[end[0]+w*0.12,end[1],end[2]]]]);
    if(!lod&&row===0)k.tube([root,mid,end],t2=>0.012*(1-t2)+0.003,{seg:4})}
    if(!row)k.tube([[s*0.09,1.33,0.12],[s*0.3,1.7,0.13],[s*0.55,1.82,0.14],[s*0.78,1.7,0.15]],t2=>0.05*(1-t2)+0.015,{seg:6})}
  for(const s of [-1,1]){const h=o.hold?.[s<0?0:1];if(!h)continue;const [x,y,z]=o.arms[s<0?0:1][1],up=(o.arms[s<0?0:1][1][1]>o.arms[s<0?0:1][0][1]?1:-1);
    trim();
    if(h==='sword'){const two=who==='warking',bx=two?0:x,by=y+(two?0.05:0.1);k.box(bx-0.028,by+0.08,z-0.012,bx+0.028,by+0.92,z+0.006,{bevel:0.011});k.box(bx-0.14,by+0.05,z-0.03,bx+0.14,by+0.09,z+0.02,{bevel:0.012});k.tube([[bx,by-0.16,z-0.02],[bx,by+0.06,z-0.01]],0.022,{seg:6});k.sphere(bx,by-0.18,z-0.02,0.035,0.035,0.035,{seg:8,rings:5})}
    else if(h==='spear'||h==='staff'){const fx=x+s*0.02,top=h==='staff'?Math.max(y+0.5,1.75):Math.max(y+0.75,2.25),bot=who==='rider'?y-0.8:0.02;k.tube([[fx,bot,z-0.035],[fx,top,z-0.035]],0.022,{seg:6});if(h==='spear')k.lathe([[0.015,0],[0.06,0.1],[0.001,0.34]],4,{x:fx,y:top,z:z-0.035});else k.sphere(fx,top+0.06,z-0.035,0.075,0.075,0.075,{seg:S,rings:S-4})}
    else if(h==='shield'){const cy=who==='tomah'?0.72:y-0.05,cz=z-0.13,cx=x+s*0.03;for(const [r,dz] of [[0.34,0],[0.29,-0.02],[0.12,-0.05],[0.06,-0.085]]){const rows=[0,1].map(i=>Array.from({length:25},(_,j)=>{const a=TAU*j/24,q=i?0.001:r;return [cx+Math.cos(a)*q,cy+Math.sin(a)*q,cz+dz-(i?0.035:0)]}));k.sheet(rows,{double:false});}k.tube(Array.from({length:25},(_,j)=>[cx+Math.cos(TAU*j/24)*0.34,cy+Math.sin(TAU*j/24)*0.34,cz]),0.022,{seg:5,caps:false})}
    else if(h==='sun'||h==='moon'){const cy=y+(up>0?0.24:0.14),r=h==='sun'?0.14:0.12;k.sphere(x,cy,z-0.04,r,r,h==='sun'?0.06:r,{seg:S+4,rings:S});
      if(h==='sun')for(let i=0;i<16;i++){const a=TAU*i/16,l=i&1?0.28:0.4;k.tube([[x+Math.cos(a)*0.15,cy+Math.sin(a)*0.15,z-0.04],[x+Math.cos(a)*l,cy+Math.sin(a)*l,z-0.04]],t=>0.022*(1-t)+0.002,{seg:4})}
      else k.tube(Array.from({length:17},(_,j)=>{const a=-2.3+j*0.29;return [x+Math.cos(a)*0.18,cy+Math.sin(a)*0.18,z-0.04]}),t=>0.004+0.022*Math.sin(t*Math.PI),{seg:5})}
    else if(h==='flame'){k.mat(MAT.FADDRAS,{color:[1,0.22,0.04],seed,y:0.8});for(let i=0;i<5;i++){const a=i*2.4,q=i?0.05:0,h2=i?0.18+i*0.025:0.42;k.lathe([[0.02,0],[0.06,h2*0.3],[0.001,h2]],7,{x:x+Math.cos(a)*q,y:y+0.02,z:z+Math.sin(a)*q})}trim();k.lathe([[0.03,-0.03],[0.11,0.04],[0.09,0.05]],S,{x,y,z})}
    else if(h==='rock'){main();k.sphere(0,y+0.2,z,0.34,0.24,0.27,{seg:11,rings:8,noise:(a,b,c)=>1+Math.sin(a*7+c*5)*0.08+Math.sin(b*9+a*4)*0.09})}
    else if(h==='orb'){k.mat(MAT.GLASS,{color:[0.05,0.12,0.2],seed});k.sphere(x,y+0.1,z-0.02,0.095,0.095,0.095,{seg:S+4,rings:S});trim();k.lathe([[0.02,0],[0.07,0.03],[0.05,0.05]],S,{x,y:y-0.01,z:z-0.02})}
    else if(h==='stone'){k.mat(MAT.FADDRAS,{color:[0.5,0.7,1],seed,y:0.4});k.lathe([[0.001,0],[0.065,0.07],[0.001,0.19]],6,{x,y:y+(up>0?0.04:0.02),z})}
    else if(h==='bowl'){k.lathe([[0.03,0],[0.15,0.07],[0.17,0.1],[0.14,0.1]],S+6,{x:0,y:y-0.01,z:z-0.05});k.mat(MAT.WATER,{color:[0.02,0.14,0.2]});k.disc(0,y+0.075,z-0.05,0.145,S)}
    else if(h==='book'){k.push({x:x+s*-0.02,y:y+0.02,z:z-0.04});for(const q of [-1,1]){k.box(q<0?-0.17:0.005,0,-0.11,q<0?-0.005:0.17,0.045,0.11,{bevel:0.008})}main();k.box(-0.155,0.045,-0.095,0.155,0.06,0.095);k.pop()}
    else if(h==='scroll'){main();k.tube([[x-0.13,y+0.03,z-0.04],[x+0.13,y+0.03,z-0.04]],0.035,{seg:8});trim();for(const q of [-1,1])k.sphere(x+q*0.145,y+0.03,z-0.04,0.03,0.03,0.03,{seg:6,rings:4})}
    yield}
}

/* ---------- plinths and settings ---------- */
function plinth(k,w,h,seed,{color='warm',steps=2,bronze=true}={}){
  let y=0;skin(k,'stone',seed);k.box(-w-0.3,-1.2,-w-0.3,w+0.3,0.02,w+0.3);
  for(let i=0;i<steps;i++){const q=w+0.3-i*0.16;k.box(-q,y,-q,q,y+0.18,q,{bevel:0.03});y+=0.18}
  skin(k,color,seed);k.box(-w,y,-w,w,y+0.2,w,{bevel:0.06});k.box(-w*0.82,y+0.2,-w*0.82,w*0.82,h-0.18,w*0.82,{bevel:0.025});
  k.box(-w*0.9,h-0.18,-w*0.9,w*0.9,h-0.08,w*0.9,{bevel:0.04});k.box(-w,h-0.08,-w,w,h,w,{bevel:0.025});
  // a carved tablet on each face, its lines of lettering worn to strokes
  const r=mulberry32(seed*9973|0),m=(y+0.2+h-0.18)/2,th=(h-y-0.38)*0.32;
  for(let f=0;f<4;f++){k.push({yaw:f*Math.PI/2});const z=-w*0.82;skin(k,'stone',seed);k.box(-w*0.6,m-th,z-0.015,w*0.6,m+th,z+0.01,{bevel:0.008});
    if(bronze){skin(k,'gilt',seed);if(f===0)for(let i=0;i<3;i++){let x=-w*0.5;while(x<w*0.46){const l=0.025+r()*0.06;k.box(x,m+th*0.5-i*th*0.5-0.02,z-0.022,Math.min(w*0.5,x+l),m+th*0.5-i*th*0.5+0.025,z-0.012);x+=l+0.022}}
      else k.tube(Array.from({length:21},(_,j)=>[Math.cos(TAU*j/20)*th*0.6,m+Math.sin(TAU*j/20)*th*0.6,z-0.02]),0.02,{seg:4,caps:false})}
    k.pop()}
}
// lifeParts' beasts, stood still and turned to bronze
function beast(k,name,seed,stone,s){
  k.push({scale:s});
  for(const p of lifeParts(name,{seed:(seed*97|0)%3+1})){const g=p.geometry,n=k.count;k.push(p.pivot?{x:p.pivot[0],y:p.pivot[1],z:p.pivot[2]}:null);k.add(g);k.pop();
    skin(k,stone,seed);const [,,,C,T]=k.A;for(let i=n;i<k.count;i++){T[i*4]=k.id;T[i*4+1]=0;T[i*4+2]=seed;C.set(k.color,i*3)}}
  k.pop();
}
function lamp(k,x,y,z,seed){skin(k,'dark',seed);k.cyl(x,y,z,0.05,0.07,0.06,8);k.mat(MAT.FADDRAS,{color:[1,0.16,0.07],seed,y:0.9});k.sphere(x,y+0.12,z,0.04,0.065,0.04,{seg:6,rings:5})}

function*build(k,form,seed,lod){
  const R=mulberry32(seed*131+7),r=R(),stones=['white','bronze','warm','gilt'];
  if(FIG[form]&&GODS.includes(form)){
    const h=1.9,s=1.95,stone=form==='gado'?'gilt':form==='kalon'||form==='tega'?'warm':form==='tomah'?'bronze':'white';
    plinth(k,1.15,h,r,{steps:3});k.push({y:h,scale:s});yield*figure(k,form,{lod,stone,seed:r});k.pop();
    if(!lod)for(const x of [-0.9,0.9])lamp(k,x,0.54,-1.32,r);
  }else if(form==='giekin'||form==='warking'){const h=2.2;plinth(k,0.95,h,r);k.push({y:h,scale:1.6});yield*figure(k,form,{lod,stone:form==='giekin'?'white':'bronze',seed:r});k.pop()}
  else if(form==='sercie'||form==='gladiator'||form==='scholar'){const h=1.35;plinth(k,0.68,h,r,{steps:1});k.push({y:h,scale:1.35});yield*figure(k,form,{lod,stone:form==='gladiator'?'bronze':form==='scholar'?'warm':stones[r*3|0],seed:r});k.pop()}
  else if(form==='basodor'||form==='bruskav'){const s=form==='basodor'?0.42:0.85;
    skin(k,'stone',r);k.box(-1.35,-1.2,-2,1.35,0.3,2,{bevel:0.06});skin(k,'warm',r);k.box(-1.15,0.3,-1.8,1.15,0.95,1.8,{bevel:0.05});k.box(-1.25,0.95,-1.9,1.25,1.1,1.9,{bevel:0.03});
    k.push({y:1.08});beast(k,form,r,'bronze',s);k.pop()}
  else if(form==='rider'){skin(k,'stone',r);k.box(-1.25,-1.2,-1.9,1.25,0.3,1.9,{bevel:0.06});skin(k,'white',r);k.box(-0.95,0.3,-1.6,0.95,1.7,1.6,{bevel:0.05});k.box(-1.15,1.7,-1.8,1.15,1.9,1.8,{bevel:0.04});
    k.push({y:1.9});beast(k,'bruskav',r,'bronze',0.95);k.pop();
    // astride: the same man, hips on the beast's back, his legs inside its flanks
    k.push({y:2.45,z:0.1,scale:1.15});yield*figure(k,'rider',{lod,stone:'bronze',seed:r});k.pop()}
  else if(form==='fallen'){ // an old colossus come down: the head on its cheek, half in the earth, the drum of a column and a hand
    const hm=yield*bake('h.short.1.0.'+(lod?1:0),headSDF({hair:'short',beard:1}),[-0.14,-0.3,-0.14,0.14,0.15,0.18],lod?0.016:0.0062,lod?300:1800);
    skin(k,'stone',r);const c=Math.cos(1.05),sn=Math.sin(1.05),rot=v=>[v[0]*c-v[1]*sn,v[0]*sn+v[1]*c,v[2]];
    put(k,hm,p=>{const q=rot(p);return [q[0]*7,q[1]*7+0.36,q[2]*7]},rot);
    k.push({x:1.5,y:0.05,z:0.5,yaw:0.7});k.tube([[0,0.2,-0.5],[0.1,0.34,0.7]],0.42,{seg:14});k.pop();
    for(let i=0;i<9;i++){const a=R()*TAU,q=1+R()*1.1,s=0.12+R()*0.25;k.push({x:Math.cos(a)*q,z:Math.sin(a)*q,yaw:R()*3});k.box(-s,-0.1,-s*0.7,s,s*0.8,s*0.7,{bevel:s*0.3});k.pop()}
    // grass and weeds grown up about it: tufts of thin blades
    k.mat(MAT.LEAVES,{color:[0.09,0.12,0.035],y:0.01,seed:r});for(let i=0;i<(lod?8:44);i++){const a=R()*TAU,q=0.35+R()*1.7,x=Math.cos(a)*q,z=Math.sin(a)*q;for(let j=0;j<(lod?3:7);j++){const b=R()*TAU,l=0.1+R()*0.22,c=Math.cos(b),sn=Math.sin(b);k.tube([[x+c*0.03,-0.02,z+sn*0.03],[x+c*0.08,l*0.8,z+sn*0.08],[x+c*(0.08+l*0.5),l,z+sn*(0.08+l*0.5)]],t=>0.012*(1-t)+0.001,{seg:3,caps:false})}}}
  else if(form==='obelisk'){skin(k,'stone',r);k.box(-1.3,-1.2,-1.3,1.3,0.25,1.3,{bevel:0.04});k.box(-1,0.25,-1,1,0.5,1,{bevel:0.04});skin(k,'warm',r);k.box(-0.75,0.5,-0.75,0.75,1.5,0.75,{bevel:0.06});
    const ring=(a,y)=>[[-a,y,-a],[a,y,-a],[a,y,a],[-a,y,a]],lo=ring(0.52,1.5),hi=ring(0.33,7.8);
    for(let i=0;i<4;i++){const j=(i+1)%4;k.quad(lo[j],lo[i],hi[i],hi[j])}skin(k,'gilt',r);for(let i=0;i<4;i++){const j=(i+1)%4;k.tri(hi[j],hi[i],[0,8.6,0])}
    if(!lod)for(let f=0;f<4;f++){k.push({yaw:f*Math.PI/2});for(let y=2;y<7.2;y+=0.34){const a=lerp(0.52,0.33,(y-1.5)/6.3);const x=(R()-0.5)*a*0.5;k.box(x-0.04-R()*0.08,y,-a-0.012,x+0.04+R()*0.08,y+0.06+R()*0.1,-a+0.02)}k.pop()}}
  else if(form==='relief'){ // a length of wall with three figures standing half out of it
    skin(k,'stone',r);k.box(-2.3,-1.2,-0.3,2.3,0.45,0.3,{bevel:0.04});skin(k,'warm',r);k.box(-2.2,0.45,-0.1,2.2,2.75,0.25);for(const x of [-2.2,-0.72,0.72,2.2])k.column({x,y:0.45,z:-0.14,h:2.3,r:0.11,order:'doric',seg:8,flutes:0});k.box(-2.45,2.75,-0.4,2.45,3,0.4,{bevel:0.05});
    const who=['scholar','giekin','sercie','gladiator','vando','eloyan'],from=seed%3;
    for(let i=0;i<3;i++){k.push({x:(i-1)*1.45,y:0.45,z:-0.1,scale:[1.15,1.15,0.42]});yield*figure(k,who[(from+i*2)%who.length],{lod,stone:'white',seed:r});k.pop()}}
  else if(form==='bust'){skin(k,'stone',r);k.box(-1.15,-1.2,-0.4,1.15,0.3,0.4,{bevel:0.04});skin(k,'warm',r);k.box(-1,0.3,-0.05,1,2.3,0.3);k.box(-1.2,2.3,-0.25,1.2,2.5,0.4,{bevel:0.04});
    for(const x of [-0.5,0.5]){skin(k,'dark',r);const P=[[x-0.34,1.05,-0.06]];for(let i=0;i<=10;i++){const a=Math.PI*(1-i/10);P.push([x+Math.cos(a)*0.34,1.75+Math.sin(a)*0.34,-0.06])}P.push([x+0.34,1.05,-0.06]);k.poly([P[0],P.at(-1),...P.slice(1,-1).reverse()],[0,0,-1]);
      skin(k,'warm',r);k.tube(P,0.055,{seg:5});k.box(x-0.4,0.96,-0.28,x+0.4,1.06,0.05,{bevel:0.02});
      const who=x<0?'eloyan':(seed&1?'vando':'scholar'),o=FIG[who],hm=yield*bake(`h.${o.hair}.${o.beard||0}.${o.fem||0}.${lod?1:0}`,headSDF(o),[-0.14,-0.3,-0.14,0.14,0.15,0.18],lod?0.016:0.0062,lod?300:1800);
      skin(k,seed%3?'white':'bronze',r);k.lathe([[0.13,0],[0.1,0.1],[0.11,0.13]],10,{x,y:1.06,z:-0.16});k.sphere(x,1.3,-0.14,0.24,0.14,0.11,{seg:12,rings:8});put(k,hm,p=>[p[0]*1.55+x,p[1]*1.55+1.62,p[2]*1.55-0.16])}}
  else if(form==='shrine'){skin(k,'stone',r);k.box(-0.55,-1,-0.4,0.55,0.25,0.4,{bevel:0.04});k.box(-0.3,0.25,-0.22,0.3,0.95,0.22,{bevel:0.03});skin(k,'warm',r);k.box(-0.48,0.95,-0.34,0.48,1.05,0.34,{bevel:0.02});
    k.box(-0.42,1.05,0.1,0.42,1.9,0.24);for(const x of [-0.42,0.34])k.box(x,1.05,-0.24,x+0.08,1.9,0.1);k.mat(MAT.TILE,{color:[0.36,0.12,0.055],seed:r});k.gable(-0.5,-0.3,0.5,0.3,1.9,0.34,{over:0.1,end:{id:MAT.MARBLE,color:BONE.warm}});
    k.push({y:1.05,scale:0.42});yield*figure(k,GODS[seed%7],{lod,stone:seed%2?'white':'bronze',seed:r});k.pop();
    if(!lod){for(const x of [-0.3,0.3])lamp(k,x,1.05,-0.18,r);k.mat(MAT.PAINT,{color:[0.5,0.05,0.06],seed:r});for(let i=0;i<14;i++)k.sphere((R()-0.5)*0.6,1.07,-0.24-R()*0.08,0.022,0.018,0.022,{seg:5,rings:3})}}
}

/* ---------- wiverwells ---------- */
const BLUE=[0.28,0.4,0.55];
function water(k,y,r,S){k.mat(MAT.WATER,{y:1,color:[0.015,0.11,0.16]});k.disc(0,y,0,r,S)}
function wiver(k,r,y,S,seed){k.mat(MAT.WIVER,{color:BLUE,seed});k.lathe([[r+0.012,y+0.07],[r-0.025,y+0.02],[r-0.012,y-0.06],[r+0.012,y-0.1]],S)}
function bucket(k,x,y,z,seed,lod){k.mat(MAT.TIMBER,{color:[0.26,0.16,0.08],seed});k.lathe([[0.001,0],[0.12,0],[0.165,0.27],[0.145,0.27],[0.11,0.04],[0.001,0.04]],lod?6:12,{x,y,z});
  if(!lod){k.mat(MAT.PAINT,{color:[0.05,0.045,0.04]});for(const [q,h] of [[0.13,0.06],[0.157,0.22]])k.lathe([[q,h],[q+0.012,h+0.012],[q,h+0.025]],12,{x,y,z});k.tube([[x-0.15,y+0.26,z],[x-0.1,y+0.38,z],[x,y+0.42,z],[x+0.1,y+0.38,z],[x+0.15,y+0.26,z]],0.008,{seg:4})}}
// the flags round the foot darken and shine where water is spilt: soft-edged splashes, the thickest by the kerb
function wet(k,R,r0,r1,n){for(let i=0;i<n;i++){const a=TAU*(i+R()*0.8)/n,t=R(),q=lerp(r0,r1,t*t),x=Math.cos(a)*q,z=Math.sin(a)*q,s=(0.07+R()*0.15)*(1.25-t*0.7),f=R()*TAU;
  k.mat(MAT.PAINT,{color:[0.2,0.145,0.09].map(v=>v*(0.85+t*0.5)),seed:0.4});const p=[];for(let j=0;j<18;j++){const b=-TAU*j/18,m=s*(1+Math.sin(b*3+f)*0.22+Math.sin(b*5-f)*0.12);p.push([x+Math.cos(b)*m*1.2,0.028+i*0.0004,z+Math.sin(b)*m*0.8])}k.poly(p,[0,1,0])}}
function*well(k,form,seed,lod){
  const R=mulberry32(seed*71+3),r=R(),S=lod?12:32;
  if(form==='village'){ // a ring of rough blocks, each its own
    const n=lod?9:13;for(let row=0;row<3;row++)for(let i=0;i<n;i++){const a=TAU*(i+row*0.5)/n;k.mat(MAT.ROCK,{color:[0.3,0.25,0.18].map(v=>v*(0.85+R()*0.3)),seed:r});k.push({x:Math.cos(a)*1.02,y:row*0.26,z:Math.sin(a)*1.02,yaw:-a});k.box(-0.19-R()*0.03,0,-0.22,0.17+R()*0.03,0.25+R()*0.02,0.22,{bevel:0.05});k.pop()}
    k.mat(MAT.STONE,{color:[0.2,0.17,0.13]});k.lathe([[0.86,0.8],[0.86,0.1]],S);wiver(k,0.85,0.68,S,r);water(k,0.55,0.87,S);
    if(!lod){bucket(k,-0.98,0.78,-0.28,r,lod);bucket(k,1.35,0.03,0.6,R(),lod);wet(k,R,1.35,2.2,16)}}
  else if(form==='noble'){
    k.mat(MAT.MARBLE,{color:[0.66,0.62,0.55],seed:r});k.cyl(0,-0.6,0,2,2,0.72,8,{smooth:false,phase:Math.PI/8});
    k.lathe([[1.55,0.12],[1.55,0.22],[1.42,0.28],[1.42,0.84],[1.56,0.92],[1.56,1.02],[1.14,1.02],[1.14,0.3]],8,{smooth:false});
    if(!lod)for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8;k.push({x:Math.cos(a)*1.32,z:Math.sin(a)*1.32,yaw:-a});k.mat(MAT.GADINIUM,{color:[0.8,0.6,0.24],seed:r});k.tube(Array.from({length:17},(_,j)=>[0.025,0.56+Math.sin(TAU*j/16)*0.19,Math.cos(TAU*j/16)*0.19]),0.022,{seg:5,caps:false});k.sphere(0.02,0.56,0,0.05,0.09,0.09,{seg:8,rings:5});k.pop()}
    wiver(k,1.13,0.86,S,r);water(k,0.72,1.15,S);
    if(!lod){k.mat(MAT.GADINIUM,{color:[0.8,0.6,0.24]});k.lathe([[0.001,0],[0.17,0.02],[0.07,0.3],[0.14,0.5],[0.09,0.58],[0.11,0.62]],16,{x:-1.05,y:1.02,z:-0.75});wet(k,R,2.05,2.6,20)}}
  else if(form==='roofed'){
    k.mat(MAT.STONE,{color:[0.46,0.39,0.29],seed:r});k.lathe([[1.22,0],[1.14,0.1],[1.08,0.82],[1.18,0.88],[1.18,0.98],[0.84,0.98],[0.84,0.2]],S,{smooth:false});wiver(k,0.83,0.82,S,r);water(k,0.62,0.85,S);
    k.mat(MAT.TIMBER,{color:[0.2,0.12,0.06],seed:r});for(const x of [-1.3,1.3]){k.box(x-0.09,-0.2,-0.1,x+0.09,2.5,0.1,{bevel:0.02});if(!lod)for(const z of [-0.5,0.5])k.tube([[x,1.95,0],[x,2.45,z]],0.045,{seg:5})}
    k.box(-1.45,2.38,-0.08,1.45,2.52,0.08);k.mat(MAT.TILE,{color:[0.38,0.13,0.06],seed:r});k.gable(-1.45,-0.85,1.45,0.85,2.52,0.6,{over:0.2,end:{id:MAT.TIMBER,color:[0.24,0.15,0.08]}});
    // the winch: a drum, its crank, the rope and the bucket on it
    k.mat(MAT.TIMBER,{color:[0.3,0.2,0.1],seed:r});k.tube([[-1.3,1.86,0],[1.3,1.86,0]],0.085,{seg:8});
    k.mat(MAT.PAINT,{color:[0.05,0.045,0.04]});k.tube([[1.3,1.86,0],[1.52,1.86,0],[1.52,1.6,0],[1.7,1.6,0]],0.022,{seg:5});
    k.mat(MAT.CLOTH,{color:[0.45,0.34,0.18],y:0,seed:r});for(let i=0;i<(lod?3:8);i++)k.tube(Array.from({length:11},(_,j)=>{const a=TAU*j/10;return [-0.16+i*0.045+j*0.0045,1.86+Math.cos(a)*0.1,Math.sin(a)*0.1]}),0.016,{seg:4,caps:false});
    k.tube([[0.1,1.8,-0.09],[0.1,1.42,-0.09]],0.014,{seg:4});bucket(k,0.1,1.02,-0.09,r,lod);
    if(!lod){bucket(k,-0.55,0.98,-0.82,R(),lod);wet(k,R,1.4,2.1,14)}}
  else if(form==='trough'){ // set against its own length of wall, a spout of wiver feeding it
    k.mat(MAT.STONE,{color:[0.44,0.38,0.28],seed:r});k.box(-1.35,-1,0.2,1.35,1.75,0.55,{bevel:0.03});k.mat(MAT.MARBLE,{color:[0.62,0.57,0.48],seed:r});k.box(-1.45,1.75,0.1,1.45,1.92,0.65,{bevel:0.04});
    k.box(-1.15,-0.6,-0.6,1.15,0.2,0.2);k.box(-1.15,0.2,-0.6,1.15,0.72,-0.46,{bevel:0.03});for(const x of [-1.15,1.01])k.box(x,0.2,-0.46,x+0.14,0.72,0.2,{bevel:0.03});
    k.mat(MAT.WIVER,{color:BLUE,seed:r});k.box(-1.01,0.46,-0.465,1.01,0.6,-0.44);k.box(-1.01,0.46,0.16,1.01,0.6,0.2);k.box(-0.13,0.95,0.14,0.13,1.3,0.2,{bevel:0.03});k.tube([[0,1.15,0.18],[0,1.13,-0.06],[0,1.05,-0.16]],0.05,{seg:8});
    k.mat(MAT.WATER,{y:1,color:[0.015,0.11,0.16]});k.quad([-1.01,0.57,0.16],[1.01,0.57,0.16],[1.01,0.57,-0.46],[-1.01,0.57,-0.46]);
    k.mat(MAT.WATER,{color:[0.35,0.5,0.6]});k.tube([[0,1.04,-0.17],[0,0.9,-0.22],[0,0.57,-0.25]],t=>0.028*(1-t*0.4),{seg:6,caps:false});
    if(!lod){bucket(k,-0.6,0.72,-0.53,r,lod);bucket(k,1.55,0.02,-0.3,R(),lod);k.mat(MAT.PAINT,{color:[0.17,0.125,0.08],seed:r});for(let i=0;i<14;i++){k.disc((R()-0.5)*2.4,0.025+i*0.0006,-0.8-R()*0.8,0.1+R()*0.2,9)}wet(k,R,1.6,2.0,9)}}
  else{ // stepped: up three treads to the rim, then stairs going down to the water
    k.mat(MAT.STONE,{color:[0.45,0.38,0.28],seed:r});k.lathe([[2.55,-0.5],[2.55,0.17],[2.2,0.17],[2.2,0.34],[1.85,0.34],[1.85,0.52],[1.72,0.56],[1.5,0.56]],S,{smooth:false});
    k.mat(MAT.MARBLE,{color:[0.64,0.6,0.52],seed:r});k.lathe([[1.5,0.56],[1.5,0.42],[1.24,0.42],[1.24,0.28],[0.98,0.28],[0.98,0.02]],S,{smooth:false});wiver(k,1.49,0.53,S,r);wiver(k,0.97,0.25,S,r);water(k,0.2,1.23,S);
    if(!lod){for(let i=0;i<4;i++){const a=TAU*i/4+Math.PI/4;k.mat(MAT.MARBLE,{color:[0.66,0.62,0.55],seed:r});k.push({x:Math.cos(a)*1.74,z:Math.sin(a)*1.74,yaw:-a});k.box(-0.14,0.4,-0.14,0.14,1.05,0.14,{bevel:0.03});k.sphere(0,1.15,0,0.12,0.12,0.12,{seg:8,rings:6});k.pop()}
      bucket(k,1.55,0.56,0.1,r,lod);bucket(k,-0.6,0.34,-1.95,R(),lod);wet(k,R,2.75,3.1,22)}}
}
export function*monumentSteps({form='eloyan',seed=1,lod=0}={}){
  const k=new Kit();
  if(lod>=2){const [r,h]=FOOT[form];k.mat(MAT.STONE,{color:BONE.warm});if(WELLS.includes(form))k.cyl(0,0,0,r*0.8,r*0.7,0.8,6);else{k.box(-r*0.5,0,-r*0.5,r*0.5,h*0.35,r*0.5);k.cyl(0,h*0.35,0,r*0.28,r*0.1,h*0.6,4)}return k.build()}
  if(WELLS.includes(form))yield*well(k,form,seed,lod);else yield*build(k,form,seed,lod);
  return yield*k.buildSteps();
}
export const monument=o=>{const it=monumentSteps(o);for(;;){const s=it.next();if(s.done)return s.value}};
