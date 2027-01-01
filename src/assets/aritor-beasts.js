// The two hoofed beasts of Aritor's streets: the bruskav (a woolly draft beast, 1.9 m at the hump) and the horse (1.55 m at the withers). Each is one
// smooth skin over bones, sculpted once from distance fields: `soft` part lists of aritor-life.js, whose vertices follow two bones each.
//   bruskav(p,r,lod,{bare}) / horse(p,r,lod,{coat,bare}) -> the part list, as every maker in aritor-life.js; generators, so a bake can be spread
//                         over frames. bare: at grass, with no harness or saddle on
//   poseBruskav / poseHorse(P,t,speed,state)   state: 'walk' | 'trot' | 'canter' (t is then the stride, 0..1) | 'idle' | 'graze' | 'toss' | 'tied'
//                         | 'harnessed' (a bruskav standing with its reins in somebody's hands)
//   STRIDES[kind][gait]   meters of ground one stride covers: a beast moved v m/s advances its stride by v/that a second, and its hooves stand still
//   saddleAt(gait,t,out)  how the horse's seat moves in the stride: [up, forward, pitch] (aritor-life.js poses, crowd riders)
//   COATS                 the horse's colors. coat null leaves the color to each instance (material.js reads COAT_GLSL)
// A hoof is planted, rolls over its toe and swings: the leg is solved from the hoof up, never the other way (tools/aritor_beast_test.mjs).
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {sway,blink} from '../lib/anim.js';
import {sdEllipsoid,sdRoundCone,smin,smax,noise,setSeed,getSeed,sculptGen,simplifyGen} from '../sculpt.js';
import {Geo,loft,ball,sheet,hit,mix,tone,rgb,add,unit,cross,dif} from './aritor-life.js';

const TIMBER=4,GOLD=5,CLOTH=6,GLASS=7,SKIN=14,PAINT=15,FUR=19;   // material ids of the mesh format (docs/aritor.md)
// mt.y of FUR: above 0 a card of hair cut into strands, below 0 a coat lying on the skin; beyond +-1.5 the color is the instance's own
const LOCKS=1,WOOL=-1,FELT=-0.6,HIDE=-0.5,OWNLOCKS=2,OWNHIDE=-2;
export const PELTLOCKS=3,PELTHIDE=-3,PELTSKIN=3;   // (the color out of PELTS)

/* ---------- bones ---------- */
const V=(o,a)=>[o[0]*a[0],a[1],a[2]];
// front leg: point of the shoulder, elbow, carpus, fetlock, toe. hind leg: hip, stifle, hock, fetlock, toe. x is the left side's distance out
export const FRAMES={
  bruskav:{body:[0,1.15,0.2],neck:[0,1.28,-0.86],head:[0,1.17,-1.27],jaw:[0,0.98,-1.42],tail:[[0,1.32,1.12],[0,1.02,1.25],[0,0.74,1.27]],
    fore:[[0.27,1.30,-0.62],[0.31,0.80,-0.46],[0.295,0.45,-0.56],[0.29,0.17,-0.555],[0.29,0,-0.66]],
    hind:[[0.22,1.24,0.76],[0.31,0.84,0.52],[0.275,0.50,0.88],[0.27,0.17,0.82],[0.27,0,0.715]]},
  horse:{body:[0,1.15,0.1],neck:[0,1.30,-0.60],head:[0,1.80,-1.09],jaw:[0,1.70,-1.15],tail:[[0,1.36,0.86],[0,1.12,1.0],[0,0.84,1.02]],
    fore:[[0.155,1.28,-0.45],[0.165,0.90,-0.36],[0.15,0.52,-0.425],[0.145,0.19,-0.405],[0.145,0,-0.52]],
    hind:[[0.13,1.26,0.50],[0.18,0.93,0.28],[0.145,0.56,0.68],[0.14,0.19,0.61],[0.14,0,0.49]]},
  // the animals of the farms and streets go on the same bones (aritor-fauna.js)
  skotter:{body:[0,0.95,0.15],neck:[0,1.10,-0.80],head:[0,0.98,-1.22],jaw:[0,0.78,-1.40],tail:[[0,1.20,1.14],[0,0.95,1.26],[0,0.68,1.27]],
    fore:[[0.27,1.10,-0.62],[0.31,0.72,-0.48],[0.29,0.42,-0.57],[0.285,0.16,-0.56],[0.285,0,-0.66]],
    hind:[[0.24,1.10,0.72],[0.32,0.76,0.50],[0.29,0.45,0.84],[0.28,0.16,0.79],[0.28,0,0.69]]},
  goat:{body:[0,0.60,0.05],neck:[0,0.68,-0.30],head:[0,0.93,-0.50],jaw:[0,0.845,-0.55],tail:[[0,0.72,0.43],[0,0.77,0.50],[0,0.80,0.57]],
    fore:[[0.085,0.62,-0.24],[0.095,0.44,-0.19],[0.085,0.25,-0.225],[0.08,0.085,-0.215],[0.08,0,-0.265]],
    hind:[[0.075,0.64,0.28],[0.10,0.46,0.17],[0.085,0.27,0.35],[0.08,0.085,0.315],[0.08,0,0.265]]},
  dog:{body:[0,0.44,0.04],neck:[0,0.52,-0.24],head:[0,0.66,-0.36],jaw:[0,0.610,-0.41],tail:[[0,0.52,0.33],[0,0.56,0.45],[0,0.68,0.55]],
    fore:[[0.07,0.47,-0.20],[0.078,0.33,-0.16],[0.068,0.17,-0.175],[0.065,0.055,-0.165],[0.065,0,-0.205]],
    hind:[[0.06,0.48,0.22],[0.082,0.34,0.12],[0.07,0.19,0.275],[0.066,0.055,0.235],[0.066,0,0.195]]},
  cat:{body:[0,0.21,0.02],neck:[0,0.245,-0.13],head:[0,0.300,-0.185],jaw:[0,0.276,-0.210],tail:[[0,0.245,0.170],[0,0.245,0.300],[0,0.300,0.440]],
    fore:[[0.034,0.220,-0.105],[0.040,0.155,-0.085],[0.034,0.082,-0.095],[0.033,0.028,-0.088],[0.033,0,-0.110]],
    hind:[[0.030,0.225,0.115],[0.044,0.165,0.060],[0.036,0.095,0.145],[0.034,0.028,0.122],[0.034,0,0.100]]},
  panther:{body:[0,1.00,0.05],neck:[0,1.15,-0.62],head:[0,1.405,-0.99],jaw:[0,1.345,-1.150],tail:[[0,1.135,0.84],[0,0.985,1.45],[0,0.900,2.05]],
    fore:[[0.150,1.06,-0.54],[0.185,0.74,-0.43],[0.160,0.40,-0.465],[0.155,0.135,-0.415],[0.155,0,-0.505]],
    hind:[[0.135,1.08,0.56],[0.200,0.78,0.30],[0.165,0.46,0.73],[0.160,0.135,0.61],[0.160,0,0.50]]},
  // (and those of aritor-fauna-wild.js)
  pig:{body:[0,0.45,0.05],neck:[0,0.50,-0.36],head:[0,0.50,-0.50],jaw:[0,0.395,-0.57],tail:[[0,0.58,0.49],[0,0.57,0.55],[0,0.52,0.585]],
    fore:[[0.11,0.48,-0.29],[0.130,0.31,-0.245],[0.115,0.175,-0.275],[0.110,0.060,-0.265],[0.110,0,-0.305]],
    hind:[[0.10,0.50,0.32],[0.135,0.33,0.20],[0.115,0.200,0.360],[0.110,0.060,0.330],[0.110,0,0.290]]},
  rabbit:{body:[0,0.125,0.03],neck:[0,0.150,-0.070],head:[0,0.182,-0.108],jaw:[0,0.158,-0.128],tail:[[0,0.125,0.128],[0,0.138,0.143],[0,0.150,0.155]],
    fore:[[0.026,0.130,-0.065],[0.031,0.092,-0.052],[0.026,0.052,-0.062],[0.025,0.018,-0.058],[0.025,0,-0.078]],
    hind:[[0.034,0.130,0.070],[0.047,0.098,0.012],[0.041,0.054,0.100],[0.038,0.015,0.078],[0.038,0,0.028]]},
  deer:{body:[0,0.82,0.06],neck:[0,0.94,-0.36],head:[0,1.29,-0.57],jaw:[0,1.225,-0.63],tail:[[0,0.965,0.51],[0,0.905,0.555],[0,0.840,0.565]],
    fore:[[0.090,0.90,-0.29],[0.100,0.645,-0.235],[0.086,0.370,-0.270],[0.082,0.125,-0.260],[0.082,0,-0.312]],
    hind:[[0.085,0.92,0.33],[0.115,0.675,0.190],[0.092,0.415,0.445],[0.086,0.125,0.395],[0.086,0,0.340]]},
  donkey:{body:[0,0.80,0.08],neck:[0,0.92,-0.42],head:[0,1.20,-0.715],jaw:[0,1.115,-0.765],tail:[[0,0.955,0.60],[0,0.790,0.685],[0,0.590,0.695]],
    fore:[[0.110,0.88,-0.32],[0.120,0.625,-0.260],[0.108,0.360,-0.305],[0.104,0.130,-0.290],[0.104,0,-0.360]],
    hind:[[0.095,0.88,0.36],[0.130,0.650,0.205],[0.106,0.390,0.480],[0.100,0.130,0.430],[0.100,0,0.350]]},
};
const FORE=['arm','fore','shin','hoof'],HIND=['thigh','gaskin','cannon','heel'];
export const LEGS=[['L','fore'],['R','fore'],['L','hind'],['R','hind']];
export const boneOf=(side,end,i)=>(end==='fore'?FORE:HIND)[i]+side;
// the part list with all bones; the first part holds the whole skin
function skeleton(p,F){
  const g=p('body',F.body);p('neck',F.neck,'body');p('head',F.head,'neck');p('jaw',F.jaw,'head');
  for(const s of ['L','R']){p('ear'+s,F.ear?.map((v,i)=>i?v:v*(s==='L'?-1:1))||[0,0,0],'head');p('lid'+s,[0,0,0],'head')}
  F.tail.slice(0,2).forEach((q,i)=>p('tail'+(i+1),q,i?'tail1':'body'));p('wool',[0,1.05,0.1],'body');
  for(const [s,end] of LEGS){const x=s==='L'?-1:1,J=F[end];for(let i=0;i<4;i++)p(boneOf(s,end,i),[J[i][0]*x,J[i][1],J[i][2]],i?boneOf(s,end,i-1):null)}
  g.rig=[];g.names=p.list.map(q=>q.name);return g;
}
// bone(s) for every vertex added since the last call: a name, or f(point) -> [a,b,share of a]
function bind(g,to){
  const id=n=>{const i=g.names.indexOf(n);if(i<0)throw new Error('no bone '+n);return i};
  for(let i=g.rig.length/3;i<g.count;i++){const q=[g.p[i*3],g.p[i*3+1],g.p[i*3+2]],b=typeof to==='function'?to(q):[to,to,1];g.rig.push(id(b[0]),id(b[1]),b[2])}
}
const mirror=(J,s)=>J.map(q=>[q[0]*s,q[1],q[2]]);
// how far past each joint of a chain a point is; [bone index, next, share of the first]
function along(J,q,soft){
  for(let i=1;i<J.length-1;i++){
    const a=unit(dif(J[i],J[i-1])),b=unit(dif(J[i+1],J[i])),n=unit(add(a,b)),d=dif(q,J[i]),s=d[1]*n[1]+d[2]*n[2],r=soft*(i===J.length-2?0.6:1);
    if(s<-r)return [i-1,i,1];if(s<r)return [i-1,i,1-ss(-r,r,s)]}
  return [J.length-2,J.length-2,1];
}
// the skin's own bones: legs by what muscle a point lies on, then down the leg; the neck by how far along it; the lower jaw below the mouth
function skinner(F,legs,trunk,{soft,mouth,inner,blend=0.07}){
  const N=[[0,1.2,0.4],F.neck,F.head,add(F.head,[0,-0.35,-0.35])];
  return q=>{
    const s=q[0]<0?-1:1,side=s<0?'L':'R';let best=1e9,end='fore';for(const e of ['fore','hind']){const d=legs(q[0],q[1],q[2],e);if(d<best){best=d;end=e}}
    const m=ss(-blend,blend,trunk(q[0],q[1],q[2])-best)*ss(inner*0.35,inner,Math.abs(q[0]));   // (the skin between the legs stays with the trunk)
    if(m>0.02&&q[2]>N[1][2]+0.0){const [i,j,k]=along(mirror(F[end],s),q,soft);if(i===0&&m<0.98)return ['body',boneOf(side,end,0),1-m];if(m<0.5)return ['body',boneOf(side,end,i),1-m];return [boneOf(side,end,i),boneOf(side,end,j),k]}
    if(mouth&&mouth(q))return ['jaw','jaw',1];
    const n=(a,b)=>{const d=unit(dif(b,a));return [d,a]},[d1,p1]=n(F.neck,F.head),s1=dif(q,p1),t=(s1[1]*d1[1]+s1[2]*d1[2])/Math.hypot(...dif(F.head,F.neck));
    if(t<0.45){const k=ss(-0.55,0.45,t);return ['body','neck',1-k]}const k=ss(0.72,1.12,t);return ['neck','head',1-k];
  };
}

/* ---------- building ---------- */
const El=(x,y,z,c,r)=>sdEllipsoid(x-c[0],y-c[1],z-c[2],r[0],r[1],r[2]),Co=(x,y,z,a,b,r1,r2)=>sdRoundCone(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],r1,r2);
const SHAPES=new Map();
// aritor-life's sculpted(), a slice at a time. look(q,n) -> [color, mt.y, material id]; run(q,n): meters along the hair, for the strands
function* skin(g,key,sdf,bounds,cell,target,look,run,reach){
  let S=SHAPES.get(key);
  if(!S){const seed=getSeed();setSeed(911);const each=function*(it){for(;;){const r=it.next();if(r.done)return r.value;const now=getSeed();setSeed(seed);yield;setSeed(now===undefined?911:now)}};
    const raw=yield*each(sculptGen(sdf,bounds,cell,{tick:31})),m=yield*each(simplifyGen(raw,target)),e=cell*0.5,n=m.P.length/3,N=new Float32Array(n*3),A=new Float32Array(n);
    for(let i=0;i<n;i++){if((i&255)===255){setSeed(seed);yield;setSeed(911)}const x=m.P[i*3],y=m.P[i*3+1],z=m.P[i*3+2],d=unit([sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)]);N.set(d,i*3);
      let occ=0,w=1;for(let k=1;k<=4;k++){const h=reach*k/4;occ+=w*Math.max(0,h-sdf(x+d[0]*h,y+d[1]*h,z+d[2]*h))/reach;w*=0.7}A[i]=clamp(1-0.7*occ,0.3,1)}
    setSeed(seed);S={P:m.P,T:m.T,N,A};SHAPES.set(key,S)}
  const b=g.count,{P,T,N,A}=S;
  for(let i=0;i<P.length/3;i++){const q=[P[i*3],P[i*3+1],P[i*3+2]],n=[N[i*3],N[i*3+1],N[i*3+2]],[c,par,id]=look(q,n);g.v(q,n,run&&q[1]>0.9?q[1]+Math.abs(q[0]):q[2]+Math.abs(q[0]),run?run(q):q[1],c,id,par,A[i])}
  for(let i=0;i<T.length;i++)g.i.push(b+T[i]);
}
// A card of hair from root: way is where it grows, then it hangs; n shades it as the body under it. Seen from both sides, cut into strands by the shader
function hair(g,root,n,way,len,wide,c0,c1,{fall=0.5,rows=3,par=LOCKS,ao=0.6,turn=0,strands=78,tips=0,clear}={}){
  const w=unit(way),side=unit(cross(unit(n),w)),s=[side[0]*Math.cos(turn)+n[0]*Math.sin(turn),side[1]*Math.cos(turn)+n[1]*Math.sin(turn),side[2]*Math.cos(turn)+n[2]*Math.sin(turn)],b=g.count,N=unit(n),u0=Math.floor(noise(root[0]*91,root[1]*77,root[2]*83)*900);
  for(let i=0;i<=rows;i++){const t=i/rows,q=[0,1,2].map(k=>root[k]+w[k]*len*t*(1-fall*t*0.5)+(k===1?-len*fall*t*t*0.62:0)),k=wide*(1-0.25*t)/2;
    if(clear&&i)for(let j=0;j<3;j++){const d=clear(q[0],q[1],q[2])-0.008-0.012*t;if(d<0){q[0]-=N[0]*d;q[2]-=N[2]*d*0.3}}   // lies on the body, not in it
    for(const e of [-1,1])g.v([q[0]+s[0]*k*e,q[1]+s[1]*k*e,q[2]+s[2]*k*e],unit([N[0],N[1]+0.25*(1-t),N[2]]),u0+(e+1)/2*wide*strands,t,mix(c0,c1,ss(0.1,1,t)+tips),FUR,par,lerp(ao,1,ss(0,0.7,t)))}
  for(let i=0;i<rows;i++){const k=b+i*2;g.i.push(k,k+1,k+3,k,k+3,k+2,k,k+3,k+1,k,k+2,k+3)}
}
// a strap laid round a body in the plane through c with axes u and v: q(angle) meets the field from outside
function strap(g,sdf,c,u,v,from,to,n,lift,w,t,color,mat=SKIN,o={}){const st=[];
  for(let i=0;i<=n;i++){const a=lerp(from,to,i/n),d=add([u[0]*Math.cos(a),u[1]*Math.cos(a),u[2]*Math.cos(a)],v,Math.sin(a)),q=hit(sdf,add(c,d,1.6),[-d[0],-d[1],-d[2]],2.2);if(q)st.push([...add(q,d,lift),w,t])}
  if(st.length>1)loft(g,st,{seg:g.low?3:6,color,mat,...o});return st}
const eyeball=(g,s,c,r,iris,hi,ax=[0.05,0,-0.02])=>{ball(g,[s*c[0],c[1],c[2]],[r,r,r],rgb(0x120a06),{seg:hi?12:4,rings:hi?8:3,mat:GLASS});
  if(hi){ball(g,[s*(c[0]+r*0.40),c[1],c[2]-r*0.10],[r*0.68,r*0.64,r*0.74],iris,{seg:10,rings:6,mat:PAINT});ball(g,[s*(c[0]+r*0.56),c[1],c[2]-r*0.12],[r*0.56,r*0.36,r*0.62],rgb(0x050302),{seg:10,rings:6,mat:GLASS})}};
// a lid: the upper half of a shell a little larger than the eye, turned down over it about the eye's own line by lid.r[2]
function lid(g,s,c,r,color,lash){const R=r*1.13,rows=[];for(let i=0;i<=4;i++){const a=lerp(0.50,1.95,i/4),row=[];for(let j=0;j<=6;j++){const b=lerp(-1.35,1.35,j/6);row.push([s*(c[0]+Math.cos(a)*Math.cos(b)*R),c[1]+Math.sin(a)*R*(0.55+0.45*Math.cos(b))+R*0.12,c[2]+Math.sin(b)*R*1.12])}rows.push(s>0?row:row.reverse())}
  sheet(g,rows,(u)=>u<0.2?lash:color,{mat:SKIN,thick:0.0016})}

/* ---------- the bruskav ---------- */
const WOOLLY={deep:0x1c130d,coat:0x3f2e21,rust:0x58402b,sun:0x6d573d,hide:0x3d2f28,muzzle:0x4d3e36,nose:0x17110f,horn:0xa8987a,hornDark:0x2b2119,hoof:0x1c1613};
export function* bruskav(p,r,lod,{bare:loose=false}={}){
  const hi=!lod,F=FRAMES.bruskav,C=Object.fromEntries(Object.entries(WOOLLY).map(([k,v])=>[k,rgb(v)])),EYE=[0.2,1.055,-1.66],R=0.037;
  p.frame={...F,ear:[0.235,1.235,-1.40]};const g=skeleton(p,p.frame);p('rein',[0,1.6,0.9],'body');g.names=p.list.map(q=>q.name);for(const s of ['L','R'])p.list.find(q=>q.name==='lid'+s).pivot=[(s==='L'?-1:1)*EYE[0],EYE[1],EYE[2]];
  // clumps of wool, longer than wide, on everything but the face and the feet
  const wool=(x,y,z)=>(noise(x*9,y*3.2,z*9)-0.5)*0.055+(noise(x*21,y*7,z*21)-0.5)*0.026;
  const trunk=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.13,0.12],[0.43,0.43,0.80]);d=smin(d,El(x,y,z,[0,1.50,-0.52],[0.21,0.42,0.42]),0.30);d=smin(d,El(x,y,z,[0,1.30,0.72],[0.33,0.29,0.42]),0.22);
    d=smin(d,El(x,y,z,[0,1.04,-0.72],[0.33,0.42,0.33]),0.20);d=smin(d,Co(x*0.92,y,z,[0,1.34,-0.78],[0,1.17,-1.30],0.33,0.235),0.20);
    d=smin(d,El(x,y,z,[0,0.80,-1.02],[0.10,0.26,0.24]),0.16);   // dewlap
    d=smin(d,El(a,y,z,[0.24,0.86,0.10],[0.15,0.24,0.62]),0.14);  // the skirt's bulk
    return d};
  const legs=(x,y,z,end)=>{const a=Math.abs(x),J=F[end];let d;
    if(end==='fore'){d=El(a,y,z,[0.25,1.14,-0.56],[0.165,0.36,0.25]);d=smin(d,Co(a,y,z,J[1],J[2],0.125,0.085),0.10);d=smin(d,Co(a,y,z,J[2],J[3],0.082,0.076),0.05)}
    else{d=El(a,y,z,[0.23,1.10,0.70],[0.155,0.34,0.31]);d=smin(d,Co(a,y,z,J[1],J[2],0.155,0.080),0.12);d=smin(d,El(a,y,z,[J[2][0],J[2][1]+0.01,J[2][2]+0.02],[0.07,0.10,0.075]),0.05);d=smin(d,Co(a,y,z,J[2],J[3],0.076,0.074),0.05)}
    return smin(d,Co(a,y,z,J[3],[J[3][0],0.09,J[4][2]+0.075],0.082,0.088),0.05)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.09,-1.50],[0.215,0.24,0.27]);d=smin(d,Co(x*0.9,y,z,[0,1.05,-1.62],[0,0.79,-1.98],0.185,0.118),0.12);d=smin(d,El(x,y,z,[0,0.765,-2.03],[0.145,0.10,0.105]),0.07);d=smin(d,El(x,y,z,[0,0.70,-1.90],[0.095,0.060,0.15]),0.05);
    d=smin(d,El(a,y,z,[0.125,0.93,-1.58],[0.095,0.15,0.17]),0.09);d=smin(d,El(a,y,z,[0.165,1.125,-1.655],[0.075,0.04,0.09]),0.05);d=smin(d,El(a,y,z,[0.15,1.0,-1.72],[0.05,0.03,0.12]),0.05);   // jowl, brow, cheekbone
    d=smin(d,El(a,y,z,[0.095,0.80,-2.06],[0.055,0.052,0.055]),0.03);                                                  // the nostrils' flare
    d=smax(d,-El(a,y,z,[0.112,0.795,-2.125],[0.026,0.020,0.055]),0.018);
    return smax(d,-Co(a,y,z,[0,0.715,-2.16],[0.145,0.745,-1.86],0.007,0.007),0.010)};
  const bare=(y,z)=>ss(-1.74,-1.88,z-(y-0.8)*0.25);
  const shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.09);d=smin(d,face(x,y,z),0.10);return d+wool(x,y,z)*ss(0.16,0.40,y)*(1-bare(y,z))*(1-0.75*ss(-1.42,-1.56,z))};
  const col=(q,k=1)=>{const [x,y,z]=q,n=noise(x*6,y*2.6,z*6),m=noise(x*2.3,y*2.3,z*2.3);let c=mix(C.coat,C.rust,ss(0.3,0.8,m)*0.55+ss(1.35,1.85,y)*0.45);c=mix(c,C.deep,ss(0.95,0.55,y)*0.55+ss(-1.3,-1.7,z)*0.35);return tone(c,k*(0.72+0.6*n))};
  const look=(q)=>{const [x,y,z]=q,b=bare(y,z),a=Math.abs(x),e=Math.hypot(a-EYE[0],y-EYE[1],(z-EYE[2])*0.8);
    if(y<0.075&&z>-1.2)return [C.hoof,0,SKIN];
    if(z<-2.055&&y>0.745&&y<0.855)return [tone(C.nose,0.8+0.5*noise(x*90,y*90,z*90)),0,PAINT];
    let c=mix(col(q),tone(C.muzzle,0.75+0.5*noise(x*40,y*40,z*40)),b);c=mix(c,C.hide,ss(0.085,0.05,e));return b>0.45||e<0.06?[c,FELT,FUR]:[c,WOOL,FUR]};
  EYE[0]=hit(face,[0.6,EYE[1],EYE[2]],[-1,0,0],0.6)[0]-0.012;for(const s of ['L','R'])p.list.find(q=>q.name==='lid'+s).pivot[0]=(s==='L'?-1:1)*EYE[0];
  yield*skin(g,'bruskav'+lod,(x,y,z)=>smax(shape(x,y,z),0.055-y,0.01),[-0.62,0.0,-2.24,0.62,2.02,1.30],hi?0.030:0.085,hi?9000:560,look,null,0.22);
  const own=skinner(F,(x,y,z,e)=>legs(x,y,z,e),(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.075,inner:0.16,mouth:q=>q[2]<-1.70&&q[1]<0.725+Math.max(0,q[2]+2.16)*0.10&&q[1]>0.5});
  bind(g,own);yield;
  // hooves: two heavy toes with the horn's edge, and the dewclaws behind
  for(const [sd,end] of LEGS){const s=sd==='L'?-1:1,T=F[end][4],b=boneOf(sd,end,3);
    for(const k of hi?[-1,1]:[0]){const x=s*T[0]+k*0.050,w=k?0.050:0.095,z=T[2]+0.075,b_=hi?1:0;loft(g,[[x,0.002,z,w*1.10,0.092],[x,0.035,z+0.004*b_,w*1.06,0.086],[x,0.085,z+0.023*b_,w*0.90,0.072],[x,0.115,z+0.035*b_,w*0.72,0.055]],{seg:hi?12:5,color:(i,a)=>tone(mix(C.hoof,C.horn,i===1?0.22:i===3?0.05:0.10),0.85+0.25*noise(a*4,i,x*9)),mat:SKIN,round:0.1})}
    if(hi)for(const k of [-1,1])ball(g,[s*T[0]+k*0.045,0.125,T[2]+0.20],[0.021,0.030,0.020],C.hoof,{seg:7,rings:5});bind(g,b)}
  // the head's hard parts
  const ring=(i,n)=>tone(mix(C.hornDark,C.horn,ss(0,n*0.55,i)*(1-0.35*ss(n*0.75,n,i))),i&1?0.80:1.08);
  {const N=hi?18:4,st=[];for(let i=0;i<=N;i++){const t=i/N,a=-0.35+t*1.25,q=[0,0.88+t*0.40+0.02*t*t,-1.965-Math.sin(clamp(a+0.35,0,1.6)*1.25)*0.185+t*t*0.085];st.push([...q,lerp(0.094,0.012,Math.pow(t,0.85))*(1+(hi&&i&1?0.035:0))*(i===0?1.12:1),lerp(0.105,0.012,Math.pow(t,0.85)),ring(i,N)])}loft(g,st,{seg:hi?12:5,mat:SKIN,round:0.8})}
  loft(g,[[0,1.06,-1.80,0.060,0.075,C.hornDark],[0,1.12,-1.845,0.048,0.058,ring(3,8)],[0,1.185,-1.868,0.030,0.036,ring(6,8)],[0,1.225,-1.870,0.010,0.012,ring(8,8)]],{seg:hi?10:4,mat:SKIN,round:0.8});bind(g,'head');
  for(const s of [-1,1]){const n=s<0?'L':'R',N=hi?16:3,st=[];
    // horns out of the woolly poll: out, down a little, then forward and up
    for(let i=0;i<=N;i++){const t=i/N,x=0.10+0.42*Math.sin(Math.min(1,t*1.25)*Math.PI/2)+0.02*t,y=1.265-0.075*Math.sin(t*Math.PI*0.95)+0.21*Math.pow(t,3),z=-1.43-0.20*t*t;st.push([s*x,y,z,lerp(0.080,0.010,Math.pow(t,0.8))*(1+(hi&&i&1?0.03:0)),lerp(0.070,0.010,Math.pow(t,0.8)),ring(i,N)])}
    loft(g,st,{seg:hi?11:4,mat:SKIN,round:0.8});eyeball(g,s,EYE,R,rgb(0x3a1f0c),hi);bind(g,'head');
    if(hi){const st=[];for(let i=0;i<=14;i++){const a=i/14*TAU;st.push([s*(EYE[0]+0.012-0.006*Math.cos(a)**2),EYE[1]+Math.sin(a)*R*0.86,EYE[2]+Math.cos(a)*R*1.12,0.009,0.011])}loft(g,st,{seg:6,color:tone(C.hide,0.55),cap0:false,cap1:false});bind(g,'head');lid(g,s,EYE,R,tone(C.hide,0.8),C.deep);bind(g,'lid'+n);
      for(let i=0;i<7;i++)hair(g,[s*(EYE[0]+0.026),EYE[1]+0.026,EYE[2]-0.03+i*0.010],[s,0.3,0],[s,-0.35,-0.15+i*0.05],0.045,0.014,C.deep,C.coat,{fall:0.35,strands:320});bind(g,'head')}
    // ears under the horns, hanging a little, with their tufts
    const E=p.frame.ear,rows=[],m=hi?5:2;for(let i=0;i<=m;i++){const t=i/m,w=0.062*Math.sin(Math.PI*Math.min(0.97,0.22+t*0.75)),row=[];for(let j=0;j<=4;j++){const a=(j/4-0.5)*2;row.push([s*(E[0]+0.225*t),E[1]-0.055*t+0.02*Math.sin(t*3)+a*w,E[2]-0.018*(1-a*a)*(1-t)*2+0.03*t])}rows.push(s>0?row:row.reverse())}
    sheet(g,rows,(u,v,k)=>k>0?tone(C.coat,0.9):tone(C.hide,1.1),{mat:SKIN,thick:0.006});
    if(hi)for(let i=0;i<9;i++){const t=0.15+i*0.095;hair(g,[s*(E[0]+0.225*t),E[1]-0.055*t-0.02,E[2]-0.012],[s*0.3,0.1,-1],[s*0.5,-1,0],0.12+r()*0.05,0.06,C.coat,C.sun,{fall:0.3})}bind(g,'ear'+n)}
  yield;
  // wool: tier over tier from the skirt's hem to the hump, each card rooted on the skin and hanging over the one below
  if(hi){
    const grow=(q,n,way,len,w,o={})=>{const c=col(q);const from=g.count,root=add(q,n,-0.012);hair(g,root,n,way,len,w,o.hang?tone(mix(c,C.deep,0.35),0.9):c,mix(c,o.sun?C.sun:C.rust,o.k??0.55),{...o,turn:(r()-0.5)*0.5});
      const b=own(root);bind(g,o.hang?v=>v[1]<root[1]-len*0.3?['wool',b[2]>=0.5?b[0]:b[1],0.55*ss(0.3,1,(root[1]-v[1])/len)]:b:()=>b);return from};
    const normal=q=>{const e=0.03;return unit([shape(q[0]+e,q[1],q[2])-shape(q[0]-e,q[1],q[2]),shape(q[0],q[1]+e,q[2])-shape(q[0],q[1]-e,q[2]),shape(q[0],q[1],q[2]+e)-shape(q[0],q[1],q[2]-e)])};
    const tier=function*(n,y0,y1,z0,z1,len,w,o){for(let i=0;i<n;i++){if((i&31)===31)yield;const s=i&1?1:-1,z=lerp(z0,z1,((i>>1)+r())/(n>>1)),y=lerp(y0,y1,r()),q=hit(shape,[s*1.3,y,z],[-s,0,0],1.4);if(!q)continue;const N=normal(q);grow(q,N,[N[0]*(o.hang?0.45:0.75),-1,N[2]*0.2+0.18],len*(0.7+0.55*r()),w*(0.8+0.5*r()),o)}};
    yield*tier(150,0.74,0.90,-0.98,1.02,0.38,0.17,{hang:true,fall:0.15,k:0.3});yield;
    yield*tier(120,0.92,1.08,-1.05,1.10,0.34,0.17,{hang:true,fall:0.2,k:0.45});yield;
    yield*tier(110,1.08,1.28,-1.15,1.08,0.28,0.16,{fall:0.25,k:0.55,ao:0.85});yield;
    yield*tier(100,1.28,1.52,-1.10,0.98,0.24,0.15,{fall:0.3,k:0.5,sun:true,ao:0.9});yield*tier(70,1.52,1.80,-0.86,-0.20,0.22,0.14,{fall:0.35,k:0.6,sun:true,ao:0.9});yield;
    // chest and dewlap, rump, the hump's mane, the poll's mop and the beard
    const front=(n,x1,y0,y1,from,dir,len,w,o,way=[0,-1,0])=>{for(let i=0;i<n;i++){const x=(r()*2-1)*x1,y=lerp(y0,y1,r()),q=hit(shape,[x,y,from],[0,0,dir],2.2);if(!q)continue;const N=normal(q);grow(q,N,[way[0]+x*0.4,way[1],way[2]+N[2]*0.35],len*(0.7+0.5*r()),w,o)}};
    front(26,0.26,1.00,1.34,2.2,-1,0.30,0.16,{fall:0.2,k:0.4});
    yield;for(let i=0;i<46;i++){const s=i&1?1:-1,z=-1.28+r()*0.44,y=0.72+r()*0.42,q=hit(shape,[s*0.9,y,z],[-s,0,0],1);if(q){const N=normal(q);grow(q,N,[N[0]*0.3,-1,-0.12],0.30+r()*0.12,0.15,{hang:true,fall:0.15,k:0.3})}}
    yield;for(let i=0;i<70;i++){const x=(r()-0.5)*0.40,z=-1.02+r()*1.25,q=hit(shape,[x,2.4,z],[0,-1,0],1.6);if(q){const N=normal(q);grow(q,N,[x*2.2,0.30,0.9],0.24+r()*0.10,0.15,{fall:0.75,k:0.55,sun:true,ao:0.9})}}
    yield;for(let i=0;i<80;i++){const x=(r()-0.5)*0.38,z=-1.56+r()*0.38,q=hit(shape,[x,1.8,z],[0,-1,0],1.2);if(q){const N=normal(q);grow(q,N,[x*2.4,0.25,-0.85],0.20+r()*0.10,0.12,{fall:0.9,k:0.4,ao:0.85})}}
    yield;for(let i=0;i<34;i++){const x=(r()-0.5)*0.20,z=-1.86+r()*0.40,q=hit(shape,[x,0.35,z],[0,1,0],0.8);if(q)grow(q,[x*3,-0.3,-0.6],[x*1.5,-1,0.10],0.20+r()*0.16,0.10,{fall:0.1,k:0.3})}
    for(const s of [-1,1])for(let i=0;i<16;i++){const q=hit(shape,[s*0.6,0.86+r()*0.24,-1.42-r()*0.20],[-s,0,0],0.7);if(q)grow(q,normal(q),[s*0.25,-1,0.25],0.15+r()*0.05,0.11,{fall:0.25,k:0.35})}
    yield;
    // breeches and feathered feet
    for(const [sd,end] of LEGS){const s=sd==='L'?-1:1,J=mirror(F[end],s);
      for(let i=0;i<44;i++){const u=i/44,k=u<0.5?1:2,a=r()*TAU,t=u<0.5?u*2*0.9:(u-0.5)*2,A=J[k],B=J[k+1],q=[lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t)],d=[Math.cos(a),0,Math.sin(a)],h=hit((x,y,z)=>legs(x,y,z,end),add(q,d,0.4),[-d[0],0,-d[2]],0.5);if(!h)continue;
        const len=k===1?0.22+r()*0.08:Math.min(0.17,h[1]-0.045)*(0.75+r()*0.3);const c=tone(col(h),0.85);hair(g,add(h,d,-0.015),d,[d[0]*0.35,-1,d[2]*0.35],len,0.11,tone(c,0.8),mix(c,C.sun,k===2?0.35:0.25),{fall:0.12,turn:(r()-0.5)*0.4});bind(g,()=>own(h))}yield}
  }
  // the harness: a padded collar round the neck's root with its wooden hames, a girth and back pad, breeching, and the traces to the shafts
  const L=rgb(0x2c170c),L2=rgb(0x43240f),brass=rgb(0xb98d3c),ash=rgb(0x6d4a2a);
  if(!loose){
  {const c=[0,1.17,-0.96],u=[1,0,0],v=unit([0,1,0.26]),n=hi?26:8,wrap=(x,y,z)=>shape(x,y,z)-0.02;
    strap(g,wrap,c,u,v,0,TAU,n,0.035,hi?0.055:0.07,0.075,(i,a)=>tone(L2,0.85+0.3*noise(a*3,i,1)),SKIN,{cap0:false,cap1:false});
    if(hi){for(const s of [-1,1]){const st=[];for(let i=0;i<=12;i++){const a=lerp(-1.05,1.38,i/12),d=[Math.cos(a)*s,Math.sin(a)*v[1],Math.sin(a)*v[2]],q=hit(wrap,add(c,d,1.6),[-d[0],-d[1],-d[2]],2.2);if(q)st.push([...add(add(q,d,0.095),[0,0,-0.028]),0.020,0.028])}
        const top=st.at(-1);st.push([top[0]+s*0.035,top[1]+0.05,top[2]+0.02,0.016,0.020]);loft(g,st,{seg:7,color:(i,a)=>tone(ash,0.8+0.4*noise(i*0.7,a*3,s)),mat:TIMBER});ball(g,[st.at(-1)[0],st.at(-1)[1]+0.012,st.at(-1)[2]],[0.024,0.024,0.024],brass,{seg:8,rings:6,mat:GOLD});
        const m=st[3];loft(g,[[m[0],m[1]-0.05,m[2],0.016],[m[0]+s*0.028,m[1],m[2]+0.015,0.018],[m[0],m[1]+0.05,m[2],0.016]],{seg:6,color:brass,mat:GOLD})}}
    bind(g,q=>['body','neck',0.62]);
    yield;
    // back pad and girth
    const pad=[0,1.15,0.02],z=[0,0,1];strap(g,wrap,pad,[1,0,0],[0,1,0],0,TAU,hi?28:8,0.026,0.045,0.016,L,SKIN,{cap0:false,cap1:false});
    if(hi){const rows=[];for(let i=0;i<=10;i++){const row=[];for(let j=0;j<=20;j++){const a=lerp(0.35,Math.PI-0.35,j/20),d=[Math.cos(a),Math.sin(a),0],q=hit(wrap,add([0,1.15,0.02+(i/10-0.5)*0.46],d,1.5),[-d[0],-d[1],0],2);row.push(add(q||[0,1.6,0],d,0.046+0.016*Math.sin(i/10*Math.PI)))}rows.push(row)}sheet(g,rows,(a,b)=>a<0.05||a>0.95||b<0.04||b>0.96?rgb(0x7a5a2a):rgb(0x40100d),{mat:CLOTH,par:-0.002,thick:0.010});
      for(const s of [-1,1])for(const a of [0.75,1.15]){const d=[Math.cos(a)*s,Math.sin(a),0],q=hit(wrap,add([0,1.15,0.02],d,1.5),[-d[0],-d[1],0],2);if(q)ball(g,add(q,d,0.062),[0.020,0.020,0.020],brass,{seg:8,rings:5,mat:GOLD})}}
    yield;
    // traces: collar to the shaft's tug by the girth, on past the haunch, and the breeching round the rump
    for(const s of [-1,1]){const st=[];for(let i=0;i<=(hi?12:3);i++){const t=i/(hi?12:3),zz=lerp(-0.86,1.10,t),yy=1.08-0.05*Math.sin(t*Math.PI),q=hit(wrap,[s*1.4,yy,zz],[-s,0,0],1.4);st.push([(q?q[0]:s*0.35)+s*0.040,yy,zz,0.007,0.018])}loft(g,st,{seg:hi?5:3,color:L,mat:SKIN})}
    if(hi){const st=[];for(let i=0;i<=18;i++){const a=lerp(-1.32,1.32,i/18),d=[Math.sin(a),0,Math.cos(a)],q=hit(wrap,add([0,1.03,0.35],d,1.6),[-d[0],0,-d[2]],2);if(q)st.push([...add(q,d,0.035),0.013,0.030])}loft(g,st,{seg:5,color:L,mat:SKIN});
      for(const s of [-1,1]){const st=[];for(let i=0;i<=6;i++){const y=lerp(1.05,1.62,i/6),q=hit(wrap,[s*1.3,y,0.80-i*0.03],[-s,0,0],1.4);if(q)st.push([q[0]+s*0.03,y,q[2],0.022,0.010])}if(st.length>2)loft(g,st,{seg:5,color:L,mat:SKIN})}}
    bind(g,'body');
    // headstall: a noseband behind the nose horn, cheek straps, a brow strap under the mop, a ring for the lead
    if(hi){const f=(x,y,z)=>face(x,y,z)-0.004,band=(c,v,b0,b1,k)=>strap(g,f,c,[1,0,0],unit(v),b0,b1,18,0.007,0.006,0.017,L2,SKIN,k);band([0,0.88,-1.79],[0,0.82,-0.57],0,TAU,{cap0:false,cap1:false});band([0,1.05,-1.55],[0,0.93,0.37],0,TAU,{cap0:false,cap1:false});
      for(const s of [-1,1]){const st=[];for(let i=0;i<=6;i++){const t=i/6,y=lerp(0.90,1.10,t),zz=lerp(-1.80,-1.545,t),q=hit(f,[s*0.6,y,zz],[-s,0,0],0.7);if(q)st.push([q[0]+s*0.009,y,zz,0.006,0.015])}loft(g,st,{seg:5,color:L2,mat:SKIN});const q=st[0];ball(g,[q[0]+s*0.008,q[1],q[2]],[0.010,0.022,0.022],brass,{seg:8,rings:5,mat:GOLD})}bind(g,'head')}}
  // the reins, back over the shoulders to whoever drives (bone 'rein': put away when nobody does)
  for(const s of [-1,1]){const st=[],n=hi?14:4,A=[s*0.20,0.90,-1.78],B=[s*0.40,1.42,-0.95],Z=[s*0.10,1.64,1.84];for(let i=0;i<=n;i++){const t=i/n,k=t<0.35?t/0.35:(t-0.35)/0.65,[a,b]=t<0.35?[A,B]:[B,Z];st.push([lerp(a[0],b[0],k),lerp(a[1],b[1],k)-(t<0.35?0.05:0.09)*Math.sin(k*Math.PI)+(t>=0.35?0.13*Math.sin(Math.min(1,k*1.7)*Math.PI):0),lerp(a[2],b[2],k),0.006,0.011])}
    loft(g,st,{seg:hi?5:3,color:L2,cap0:false,cap1:false});bind(g,q=>['rein','head',ss(-1.72,-0.95,q[2])])}
  }
  // the tail: a bare rope of a tail with a heavy brush
  {const T=F.tail;loft(g,[[...T[0],0.055],[lerp(T[0][0],T[1][0],0.5),1.18,1.225,0.038],[...T[1],0.030],[0,0.86,1.265,0.024],[...T[2],0.018]],{seg:hi?8:3,color:(i)=>tone(C.coat,0.8)});const tb=q=>q[1]>1.10?['body','tail1',ss(1.28,1.40,q[1])]:['tail1','tail2',ss(0.90,1.12,q[1])];bind(g,tb);
    for(let i=0;i<(hi?22:3);i++){const a=r()*TAU,d=[Math.cos(a),0,Math.sin(a)];hair(g,add([0,0.92-r()*0.20,1.262],d,0.012),d,[d[0]*0.35,-1,d[2]*0.35],0.34+r()*0.10,hi?0.08:0.16,C.deep,C.coat,{fall:0.1,rows:2,par:hi?LOCKS:LOCKS})}bind(g,'tail2')}
  return p.done('bruskav');
}

/* ---------- the horse ---------- */
// base, points (mane, tail, lower legs, muzzle), how white the marks are, how far the points climb the legs
export const COATS=[
  {name:'bay',base:[0.135,0.056,0.026],points:[0.016,0.011,0.009],white:0.55,socks:0.4},
  {name:'chestnut',base:[0.185,0.076,0.032],points:[0.300,0.125,0.050],white:0.95,socks:0.9},
  {name:'black',base:[0.022,0.018,0.017],points:[0.010,0.009,0.009],white:0.35,socks:0.0},
  {name:'gray',base:[0.420,0.410,0.400],points:[0.130,0.130,0.135],white:0.15,socks:0.0},
  {name:'dun',base:[0.400,0.250,0.120],points:[0.035,0.025,0.018],white:0.25,socks:0.0},
  {name:'liver',base:[0.095,0.042,0.022],points:[0.420,0.330,0.210],white:0.75,socks:0.6},
];
// (points, white, shade) of the mesh to a color; the shader's own copy of this reads the coat from the instance
export const coatColor=(k,[pt,wh,sh])=>{const c=COATS[k%COATS.length],w=clamp((wh-(1-c.white))*6,0,1);return tone(mix(mix(c.base,c.points,pt),[0.62,0.58,0.52],w),sh*2)};
const f4=v=>v.toFixed(4),vec=c=>`vec3(${c.map(f4)})`;
export const COAT_GLSL=`vec3 beastCoat(vec3 m,float tint){int k=int(fract(tint)*${COATS.length}.0);const vec3 cb[${COATS.length}]=vec3[](${COATS.map(c=>vec(c.base))}),cp[${COATS.length}]=vec3[](${COATS.map(c=>vec(c.points))});const float cw[${COATS.length}]=float[](${COATS.map(c=>f4(c.white))});
  return mix(mix(cb[k],cp[k],m.x),vec3(0.62,0.58,0.52),clamp((m.y-(1.0-cw[k]))*6.0,0.0,1.0))*m.z*2.0;}`;
// the same for the animals of the farms, streets and woods, whose vertices are marked PELTLOCKS or PELTHIDE (PELTSKIN on bare skin): rows of one
// table, PELT[kind] the first row and how many. A region with a subspecies of its own gives it rows here, or a maker's option for its shape
export const PELTS=[
  {base:[0.560,0.510,0.430],points:[0.470,0.400,0.310],white:0.20},{base:[0.200,0.108,0.052],points:[0.034,0.024,0.018],white:0.50},{base:[0.034,0.029,0.027],points:[0.360,0.300,0.230],white:0.40},{base:[0.480,0.430,0.360],points:[0.130,0.062,0.028],white:0.90},
  {base:[0.340,0.196,0.088],points:[0.052,0.036,0.026],white:0.60},{base:[0.130,0.074,0.040],points:[0.024,0.018,0.015],white:0.75},{base:[0.250,0.238,0.226],points:[0.075,0.074,0.078],white:0.50},{base:[0.500,0.400,0.270],points:[0.300,0.190,0.096],white:0.30},
  {base:[0.430,0.205,0.066],points:[0.270,0.096,0.028],white:0.65},{base:[0.210,0.186,0.160],points:[0.050,0.044,0.040],white:0.55},{base:[0.019,0.017,0.018],points:[0.011,0.010,0.011],white:0.45},{base:[0.560,0.505,0.440],points:[0.090,0.075,0.066],white:0.85},
  // pigs, rabbits, deer, donkeys, and the small wild dragons (points: the wings and the back)
  {base:[0.560,0.330,0.270],points:[0.430,0.220,0.180],white:0.20},{base:[0.050,0.042,0.040],points:[0.030,0.026,0.025],white:0.75},{base:[0.230,0.108,0.050],points:[0.130,0.058,0.030],white:0.30},{base:[0.520,0.370,0.300],points:[0.052,0.044,0.042],white:0.20},
  {base:[0.230,0.165,0.105],points:[0.105,0.074,0.048],white:0.62},{base:[0.170,0.130,0.095],points:[0.072,0.055,0.042],white:0.55},{base:[0.310,0.205,0.110],points:[0.160,0.096,0.050],white:0.66},
  {base:[0.190,0.100,0.050],points:[0.072,0.044,0.028],white:0.70},{base:[0.150,0.096,0.060],points:[0.058,0.040,0.029],white:0.62},
  {base:[0.250,0.225,0.205],points:[0.040,0.034,0.032],white:0.72},{base:[0.165,0.105,0.066],points:[0.034,0.025,0.021],white:0.72},{base:[0.400,0.355,0.300],points:[0.110,0.080,0.060],white:0.76},
  {base:[0.078,0.128,0.050],points:[0.030,0.062,0.034],white:0.50},{base:[0.215,0.060,0.032],points:[0.105,0.022,0.018],white:0.50},{base:[0.070,0.108,0.150],points:[0.028,0.044,0.080],white:0.50},{base:[0.040,0.036,0.044],points:[0.074,0.026,0.040],white:0.40},{base:[0.290,0.200,0.080],points:[0.160,0.078,0.032],white:0.55},{base:[0.110,0.064,0.122],points:[0.052,0.026,0.074],white:0.50},
  // the skizats of the desert: dun, olive, rust, ash (points: the back and its bars)
  {base:[0.330,0.225,0.115],points:[0.105,0.066,0.036],white:0.62},{base:[0.165,0.170,0.078],points:[0.048,0.060,0.034],white:0.60},{base:[0.255,0.110,0.052],points:[0.078,0.032,0.022],white:0.58},{base:[0.235,0.215,0.180],points:[0.070,0.062,0.056],white:0.60},
];
export const PELT={goat:[0,4],dog:[4,4],cat:[8,4],pig:[12,4],rabbit:[16,3],deer:[19,2],donkey:[21,3],dragon:[24,6],skizat:[30,4]};
export const peltTint=(kind,u)=>{const [a,n]=PELT[kind];return (a+Math.min(n-1,Math.floor(u*n))+0.5)/PELTS.length};
export const peltColor=(k,[pt,wh,sh])=>{const c=PELTS[k%PELTS.length],w=clamp((wh-(1-c.white))*6,0,1);return tone(mix(mix(c.base,c.points,pt),[0.62,0.58,0.52],w),sh*2)};
export const PELT_GLSL=`vec3 beastPelt(vec3 m,float tint){int k=int(fract(tint)*${PELTS.length}.0);const vec3 cb[${PELTS.length}]=vec3[](${PELTS.map(c=>vec(c.base))}),cp[${PELTS.length}]=vec3[](${PELTS.map(c=>vec(c.points))});const float cw[${PELTS.length}]=float[](${PELTS.map(c=>f4(c.white))});
  return mix(mix(cb[k],cp[k],m.x),vec3(0.62,0.58,0.52),clamp((m.y-(1.0-cw[k]))*6.0,0.0,1.0))*m.z*2.0;}`;
export function* horse(p,r,lod,{coat=null,bare:loose=false}={}){
  const hi=!lod,F=FRAMES.horse,EYE=[0.076,1.735,-1.235],R=0.0215,own=coat===null,paint=(pt,wh=0,sh=0.5)=>own?[pt,wh,sh]:coatColor(coat,[pt,wh,sh]),LK=own?OWNLOCKS:LOCKS,HD=own?OWNHIDE:HIDE;
  p.frame={...F,ear:[0.050,1.865,-1.085]};const g=skeleton(p,p.frame);for(const s of ['L','R'])p.list.find(q=>q.name==='lid'+s).pivot=[(s==='L'?-1:1)*EYE[0],EYE[1],EYE[2]];
  p('rein',[0,1.72,-0.35],'body');p('tie',[0,1.46,-1.50],'head');g.names=p.list.map(q=>q.name);
  const trunk=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.13,0.06],[0.265,0.305,0.60]);d=smin(d,El(x,y,z,[0,1.12,-0.42],[0.215,0.31,0.30]),0.14);d=smin(d,El(x,y,z,[0,1.36,-0.36],[0.075,0.165,0.28]),0.16);   // ribs, chest, withers
    d=smin(d,El(x,y,z,[0,1.31,0.52],[0.205,0.20,0.36]),0.14);d=smin(d,El(a,y,z,[0.095,1.12,-0.70],[0.095,0.12,0.09]),0.09);                                                                                 // croup, breast
    d=smin(d,El(x,y,z,[0,1.02,0.38],[0.17,0.17,0.24]),0.12);
    d=smin(d,Co(x*1.62,y,z,[0,1.24,-0.55],[0,1.735,-1.02],0.245,0.128),0.12);d=smin(d,Co(x*1.9,y,z,[0,1.50,-0.50],[0,1.86,-0.99],0.10,0.075),0.10);return d};
  const legs=(x,y,z,end)=>{const a=Math.abs(x),J=F[end];let d;
    if(end==='fore'){d=El(a,y,z,[0.150,1.18,-0.44],[0.085,0.27,0.175]);d=smin(d,El(a,y,z,[0.165,0.96,-0.375],[0.070,0.15,0.095]),0.08);d=smin(d,Co(a,y,z,J[1],[J[2][0],J[2][1]+0.05,J[2][2]+0.008],0.068,0.043),0.05);d=smin(d,El(a,y,z,[J[2][0],J[2][1],J[2][2]-0.002],[0.043,0.058,0.046]),0.025);
      d=smin(d,Co(a,y,z,[J[2][0],0.47,J[2][2]+0.008],[J[3][0],0.23,J[3][2]+0.002],0.031,0.029),0.03)}
    else{d=El(a,y,z,[0.120,1.19,0.54],[0.112,0.29,0.255]);d=smin(d,El(a,y,z,[0.150,0.99,0.40],[0.080,0.165,0.155]),0.09);d=smin(d,Co(a,y,z,[0.16,0.90,0.36],[J[2][0],0.66,0.635],0.102,0.046),0.08);d=smin(d,Co(a,y,z,[J[2][0],0.70,0.675],[J[2][0],0.60,0.715],0.018,0.026),0.05);
      d=smin(d,El(a,y,z,[J[2][0],0.555,0.683],[0.038,0.070,0.052]),0.03);d=smin(d,Co(a,y,z,[J[2][0],0.50,0.678],[J[3][0],0.23,0.618],0.034,0.031),0.03)}
    d=smin(d,El(a,y,z,[J[3][0],J[3][1]+0.005,J[3][2]+0.006],[0.039,0.044,0.046]),0.02);return smin(d,Co(a,y,z,J[3],[J[3][0],0.085,J[4][2]+0.062],0.033,0.040),0.025)};
  const face=(x,y,z)=>{const a=Math.abs(x),k=1.18;let d=Co(x*k,y,z,[0,1.765,-1.135],[0,1.47,-1.435],0.112,0.056);d=smin(d,El(a,y,z,[0.040,1.665,-1.125],[0.042,0.108,0.100]),0.05);d=smin(d,El(x,y,z,[0,1.80,-1.10],[0.078,0.080,0.090]),0.05);
    d=smin(d,El(x,y,z,[0,1.445,-1.470],[0.053,0.058,0.062]),0.035);d=smin(d,El(x,y,z,[0,1.405,-1.425],[0.036,0.030,0.045]),0.025);d=smin(d,El(a,y,z,[0.070,1.765,-1.225],[0.022,0.018,0.034]),0.025);d=smin(d,El(a,y,z,[0.058,1.655,-1.27],[0.010,0.010,0.09]),0.03);
    d=smin(d,El(a,y,z,[0.033,1.468,-1.503],[0.021,0.026,0.021]),0.015);d=smax(d,-El(a,y,z,[0.043,1.470,-1.522],[0.010,0.017,0.022]),0.010);d=smax(d,-El(a,y,z,EYE,[0.026,0.021,0.028]),0.010);
    return smax(d,-Co(a,y,z,[0,1.420,-1.535],[0.052,1.452,-1.405],0.004,0.004),0.006)};
  const shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.10*ss(0.75,0.95,y)+0.03);d=smin(d,face(x,y,z),0.05);
    // the lines of muscle: shoulder from arm, flank from haunch, the jugular groove, the gaskin
    const a=Math.abs(x);d+=0.007*Math.exp(-(((z+0.28)-(y-1.1)*0.28)**2)/0.0012)*ss(0.85,0.98,y)*ss(1.42,1.30,y)*ss(0.08,0.16,a);d+=0.008*Math.exp(-(((z-0.27)+(y-1.1)*0.20)**2)/0.0014)*ss(0.86,1.0,y)*ss(1.36,1.24,y)*ss(0.08,0.16,a);
    d+=0.006*Math.exp(-((y-1.40-(-0.80-z)*1.02+0.10)**2)/0.0010)*ss(-0.62,-0.72,z)*ss(-1.05,-0.95,z);return d};
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),head=z<-1.0&&y>1.3,e=Math.hypot(a-EYE[0],y-EYE[1],z-EYE[2]);
    if(y<0.072&&!head)return [paint(0.6,0,0.28),HD,FUR];
    const n=noise(x*5,y*5,z*5),dap=noise(x*17+4,y*17,z*17),muz=head?ss(1.53,1.45,y):0,low=head?0:ss(0.62,0.40,y);
    const blaze=head&&z<-1.1-(1.8-y)*0.55&&y>1.50?ss(0.030,0.018,a*(1.2-(y-1.5)*0.5))*0.94:0,sock=head?0:ss(0.36,0.30,y)*(z>0?0.90:x<0?0.62:0.42);
    const c=paint(clamp(Math.max(low,muz*0.75,e<0.034?0.8:0),0,1),Math.max(blaze,sock),0.5*(0.86+0.28*n)*(1+0.22*(dap-0.5)*ss(0.8,1.0,y)*ss(-0.7,-0.4,z))*(1-0.22*ss(1.0,0.84,y)*(1-low)));
    return [c,HD,FUR]};
  yield*skin(g,'horse'+lod,(x,y,z)=>smax(shape(x,y,z),0.040-y,0.008),[-0.34,0.0,-1.60,0.34,1.98,0.98],hi?0.0185:0.052,hi?9500:620,look,q=>q[1]<0.9?-q[1]:q[2]*0.8-q[1]*0.4,0.12);
  const ownB=skinner(F,(x,y,z,e)=>legs(x,y,z,e),(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.045,inner:0.095,mouth:q=>q[2]<-1.30&&q[1]<1.418+Math.max(0,q[2]+1.535)*0.22});bind(g,ownB);yield;
  // hooves: a wall of horn wider at the ground, a coronet above
  for(const [sd,end] of LEGS){const s=sd==='L'?-1:1,T=F[end][4],x=s*T[0],z=T[2]+0.058,b_=hi?1:0;loft(g,[[x,0.001,z,0.060,0.066],[x,0.012,z+0.001*b_,0.060,0.065],[x,0.060,z+0.014*b_,0.050,0.052],[x,0.082,z+0.022*b_,0.042,0.043]],{seg:hi?14:6,color:(i,a)=>tone(rgb(0x3a2f27),(i===3?0.7:1)*(0.8+0.35*noise(a*6,i*0.4,x*7))),mat:SKIN,round:0.05});bind(g,boneOf(sd,end,3))}
  for(const s of [-1,1]){const n=s<0?'L':'R',E=p.frame.ear;eyeball(g,s,EYE,R,rgb(0x2a1408),hi);bind(g,'head');
    if(hi){const from=g.count;lid(g,s,EYE,R,paint(0.6),paint(1,0,0.3));for(let i=from;i<g.count;i++){g.m[i*4]=FUR;g.m[i*4+1]=HD}bind(g,'lid'+n);for(let i=0;i<6;i++)hair(g,[s*(EYE[0]+0.016),EYE[1]+0.017,EYE[2]-0.018+i*0.007],[s,0.3,0],[s,-0.25,-0.2+i*0.08],0.026,0.009,paint(1,0,0.3),paint(1,0,0.3),{fall:0.3,strands:420,par:LK});bind(g,'head')}
    // pricked ears, cupped forward
    const rows=[],m=hi?7:3;for(let i=0;i<=m;i++){const t=i/m,w=0.030*Math.pow(Math.sin(Math.PI*Math.min(0.985,0.20+t*0.80)),0.8),row=[];for(let j=0;j<=6;j++){const a=(j/6-0.5)*2.5;row.push([s*(E[0]+0.022*t)+Math.sin(a)*w,E[1]+0.145*t,E[2]+0.012*t+(1-Math.cos(a))*-w*1.0+0.010])}rows.push(row)}
    const from=g.count;sheet(g,rows,(u,v,k)=>k<0?paint(0.15,0,0.45):paint(0.85,0,0.35),{thick:0.004});for(let i=from;i<g.count;i++){g.m[i*4]=FUR;g.m[i*4+1]=HD}
    if(hi)for(let i=0;i<4;i++)hair(g,[s*(E[0]+0.004)+(i-1.5)*0.007,E[1]+0.02+i*0.018,E[2]-0.010],[0,0.2,-1],[(i-1.5)*0.2,1,-0.15],0.05,0.022,paint(0.8,0,0.3),paint(0.4,0,0.5),{fall:0.1,strands:300,par:LK,rows:2});bind(g,'ear'+n)}
  yield;
  // mane: falls to the right side of the crest, a forelock between the ears; and the tail
  {const crest=t=>[0,lerp(1.50,1.915,Math.pow(t,0.92)),lerp(-0.40,-1.03,t)],N=hi?84:9;
    for(let i=0;i<N;i++){if(i%24===23)yield;const t=(i+r()*0.6)/N,c=crest(t),q=hit(shape,[c[0],c[1]+0.35,c[2]+0.12],unit([0,-1,-0.35]),0.9)||c,s=hi?i&1?1:-1:1,n=unit([s,0.35,0.05]);
      hair(g,add(q,[-s*0.012,-0.016,0]),n,[s*0.42,0.10,0.16],(0.27+0.11*Math.sin(t*3)+r()*0.07),hi?0.095:0.17,paint(1,0,0.42),paint(1,0,0.60),{fall:1.25,rows:4,strands:210,par:LK,ao:0.65,turn:(r()-0.5)*0.35,clear:shape});const b=ownB(q);bind(g,()=>b)}
    for(let i=0;i<(hi?10:2);i++){const x=(r()-0.5)*0.05;hair(g,[x,1.885,-1.105],[x*4,0.4,-1],[x*3,0.15,-1],0.20+r()*0.05,hi?0.055:0.08,paint(1,0,0.42),paint(1,0,0.6),{fall:1.3,rows:4,strands:240,par:LK,clear:(x,y,z)=>face(x,y,z)+0.004});}bind(g,'head');
    const T=F.tail;loft(g,[[...T[0],0.034],[0,1.27,0.945,0.030],[...T[1],0.022],[0,0.98,1.015,0.012]],{seg:hi?8:4,color:paint(1,0,0.4)});for(let i=g.rig.length/3;i<g.count;i++){g.m[i*4]=FUR;g.m[i*4+1]=HD}
    const tb=q=>q[1]>1.2?['body','tail1',ss(1.33,1.40,q[1])]:['tail1','tail2',ss(0.86,1.14,q[1])];bind(g,tb);
    for(let i=0;i<(hi?40:5);i++){const t=r()*0.85,a=r()*TAU,d=[Math.cos(a),0,Math.sin(a)*0.8+0.2],y=lerp(1.35,1.02,t),z=lerp(0.875,1.01,ss(0,0.8,t));hair(g,add([0,y,z],d,0.014),d,[d[0]*0.28,-0.75,d[2]*0.16+0.42*(1-t)],0.56+r()*0.16-t*0.10,hi?0.085:0.16,paint(1,0,0.40),paint(1,0,0.62),{fall:0.55,rows:4,strands:230,par:LK,ao:0.7});bind(g,tb)}}
  yield;
  // tack: a blanket and a deep saddle, girth, breastplate, bridle, reins to the rider's hands (bone 'rein'), a rope to the rail (bone 'tie')
  if(loose)return p.done('horse');
  const L=rgb(0x3a1d0d),L2=rgb(0x23120a),brass=rgb(0xc09a48),wrap=(x,y,z)=>trunk(x,y,z)-0.004;
  {const over=(z,a,lift)=>{const d=[Math.cos(a),Math.sin(a),0],q=hit(wrap,add([0,1.14,z],d,1.2),[-d[0],-d[1],0],1.6);return q?add(q,d,lift):[0,1.45,z]},grid=(z0,z1,a0,m,n,lift,f)=>{const rows=[];for(let i=0;i<=m;i++){const row=[];for(let j=0;j<=n;j++){const u=i/m,v=j/n;row.push(over(lerp(z0,z1,u),lerp(a0,Math.PI-a0,v),typeof lift==='function'?lift(u,v):lift))}rows.push(row)}sheet(g,rows,f,{mat:CLOTH,par:-0.002,thick:0.006});return rows};
    grid(-0.38,0.32,0.0,hi?16:2,hi?26:5,0.014,(u,v)=>u<0.07||u>0.93||v<0.04||v>0.96?rgb(0x8a6828):rgb(0x4a100d));
    const from=g.count,k=(u,v)=>{const m=1-Math.abs(v-0.5)*2,e=Math.sin(Math.min(1,m*1.5)*Math.PI/2);return 0.028+e*(0.022+0.085*ss(0.32,0.0,u)+0.105*ss(0.66,1,u))};
    grid(-0.27,0.20,0.36,hi?10:3,hi?14:4,k,(u,v)=>tone(L,u<0.07||u>0.93?1.5:0.9+0.25*noise(u*7,v*7,2)));
    if(hi)for(const s of [-1,1]){const rows=[];for(let i=0;i<=5;i++){const row=[];for(let j=0;j<=5;j++){const y=lerp(1.36,0.93,i/5),z=-0.02+(j/5-0.5)*(0.26+0.06*Math.sin(i/5*3)),q=hit(wrap,[s*0.8,y,z],[-s,0,0],1);row.push([(q?q[0]:s*0.2)+s*0.036,y,z])}rows.push(s>0?row.reverse():row)}sheet(g,rows,()=>L,{thick:0.005})}
    for(let i=from;i<g.count;i++){g.m[i*4]=SKIN;g.m[i*4+1]=0.6}
    strap(g,wrap,[0,1.14,-0.10],[1,0,0],[0,1,0],-Math.PI-0.35,0.35,hi?16:5,0.018,0.030,0.007,L2);
    if(hi){strap(g,wrap,[0,1.26,-0.52],[1,0,0],unit([0,0.72,0.69]),0,TAU,26,0.010,0.006,0.016,L2,SKIN,{cap0:false,cap1:false});
      // stirrups at the rider's feet
      for(const s of [-1,1]){loft(g,[[s*0.285,1.28,-0.06,0.004,0.014],[s*0.335,1.00,-0.10,0.004,0.014],[s*0.340,0.80,-0.13,0.004,0.014]],{seg:4,color:L2});const st=[];for(let i=0;i<=12;i++){const a=i/12*TAU;st.push([s*0.340+Math.sin(a)*0.058*0.9,0.735-Math.cos(a)*-0.062*(Math.cos(a)>0?1:0.75),-0.13,0.0065])}loft(g,st,{seg:5,color:rgb(0x8a8478),mat:GOLD,cap0:false,cap1:false})}}
    bind(g,'body')}
  yield;
  if(hi){const f=(x,y,z)=>face(x,y,z)-0.002,w=[1,0,0],o={cap0:false,cap1:false};strap(g,f,[0,1.60,-1.27],w,unit([0,0.70,-0.72]),0,TAU,18,0.004,0.004,0.011,L2,SKIN,o);strap(g,f,[0,1.765,-1.13],w,unit([0,0.62,-0.78]),-0.15,Math.PI+0.15,12,0.004,0.004,0.010,L2);strap(g,(x,y,z)=>Math.min(f(x,y,z),trunk(x,y,z)),[0,1.72,-1.10],w,unit([0,0.98,0.15]),-0.6,Math.PI+0.6,14,0.004,0.004,0.010,L2);
    for(const s of [-1,1]){const st=[];for(let i=0;i<=7;i++){const t=i/7,y=lerp(1.452,1.82,t),z=lerp(-1.415,-1.10,t),q=hit(f,[s*0.4,y,z],[-s,0,0],0.5);if(q)st.push([q[0]+s*0.005,y,z,0.0035,0.010])}loft(g,st,{seg:4,color:L2});ball(g,[s*0.056,1.448,-1.415],[0.006,0.020,0.020],brass,{seg:9,rings:6,mat:GOLD})}bind(g,'head')}
  for(const s of [-1,1]){const n=hi?12:3,A=[s*0.058,1.445,-1.41],B=[s*0.05,1.52,-0.30],st=[];for(let i=0;i<=n;i++){const t=i/n;st.push([s*lerp(0.060,0.045,t)+s*0.075*Math.sin(t*Math.PI),lerp(A[1],B[1],t)-0.075*Math.sin(t*Math.PI)+0.05*t*t,lerp(A[2],B[2],t),0.0045,0.007])}
    loft(g,st,{seg:4,color:L2,cap0:false,cap1:false});bind(g,q=>['rein','head',ss(-1.30,-0.50,q[2])])}
  {const st=[];for(let i=0;i<=(hi?10:3);i++){const t=i/(hi?10:3);st.push([0.02*Math.sin(t*3),lerp(1.405,1.02,t)-0.16*Math.sin(t*Math.PI)*0.9,lerp(-1.42,-1.86,t),0.008])}loft(g,st,{seg:5,color:rgb(0x8c7450),cap0:false,cap1:false});bind(g,'tie')}
  return p.done('horse');
}

/* ---------- motion ---------- */
// stride: meters a cycle; duty: how much of it a hoof stands; at: when each foot lands; lift: how high it swings; bob, rock: the trunk's rise and pitch
export const GAITS={
  bruskav:{walk:{stride:1.30,duty:0.66,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.085,bob:0.014,rock:0.010,roll:0.028,nod:0.05},
    trot:{stride:2.30,duty:0.46,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.13,bob:0.040,rock:0.012,roll:0.016,nod:0.03},
    canter:{stride:5.0,duty:0.20,at:{hindL:0,hindR:0.10,foreL:0.46,foreR:0.58},lift:0.24,bob:0.095,rock:0.085,roll:0.010,nod:0.12}},
  horse:{walk:{stride:1.66,duty:0.62,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.10,bob:0.014,rock:0.012,roll:0.022,nod:0.055},
    trot:{stride:2.55,duty:0.42,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.17,bob:0.042,rock:0.008,roll:0.010,nod:0.015},
    canter:{stride:3.60,duty:0.31,at:{hindR:0,hindL:0.24,foreR:0.27,foreL:0.52},lift:0.20,bob:0.055,rock:0.062,roll:0.012,nod:0.10,tip:0.18}},
  skotter:{walk:{stride:1.15,duty:0.68,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.08,bob:0.014,rock:0.010,roll:0.030,nod:0.05},
    trot:{stride:2.05,duty:0.45,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.13,bob:0.036,rock:0.012,roll:0.016,nod:0.03}},
  goat:{walk:{stride:0.74,duty:0.62,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.055,bob:0.007,rock:0.012,roll:0.022,nod:0.05},
    trot:{stride:1.15,duty:0.42,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.09,bob:0.022,rock:0.010,roll:0.012,nod:0.02},
    canter:{stride:1.75,duty:0.29,at:{hindR:0,hindL:0.12,foreR:0.36,foreL:0.50},lift:0.12,bob:0.050,rock:0.120,roll:0.012,nod:0.12,tip:0.18}},
  dog:{walk:{stride:0.58,duty:0.60,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.050,bob:0.006,rock:0.012,roll:0.024,nod:0.04},
    trot:{stride:0.95,duty:0.40,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.075,bob:0.018,rock:0.010,roll:0.014,nod:0.02},
    canter:{stride:1.70,duty:0.25,at:{hindR:0,hindL:0.08,foreR:0.40,foreL:0.50},lift:0.10,bob:0.035,rock:0.130,roll:0.012,nod:0.10,tip:0.18}},
  cat:{walk:{stride:0.28,duty:0.62,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.024,bob:0.003,rock:0.010,roll:0.030,nod:0.02},
    trot:{stride:0.44,duty:0.42,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.036,bob:0.008,rock:0.010,roll:0.018,nod:0.01},
    canter:{stride:0.85,duty:0.23,at:{hindR:0,hindL:0.06,foreR:0.42,foreL:0.50},lift:0.050,bob:0.022,rock:0.160,roll:0.012,nod:0.06,tip:0.18}},
  panther:{walk:{stride:1.50,duty:0.64,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.11,bob:0.016,rock:0.010,roll:0.034,nod:0.03},
    trot:{stride:2.45,duty:0.42,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.17,bob:0.040,rock:0.010,roll:0.018,nod:0.02},
    canter:{stride:4.80,duty:0.22,at:{hindR:0,hindL:0.07,foreR:0.42,foreL:0.52},lift:0.25,bob:0.110,rock:0.170,roll:0.012,nod:0.07,tip:0.18}},
  pig:{walk:{stride:0.62,duty:0.64,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.035,bob:0.006,rock:0.010,roll:0.022,nod:0.05},
    trot:{stride:0.98,duty:0.42,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.055,bob:0.018,rock:0.010,roll:0.014,nod:0.02},
    canter:{stride:1.35,duty:0.29,at:{hindR:0,hindL:0.12,foreR:0.38,foreL:0.50},lift:0.065,bob:0.034,rock:0.110,roll:0.012,nod:0.10,tip:0.18}},
  // (hop: both hind feet together, whatever the pace)
  rabbit:{walk:{stride:0.26,duty:0.46,at:{hindL:0,hindR:0,foreL:0.44,foreR:0.52},lift:0.026,bob:0.014,rock:0.120,roll:0,nod:0.06,tip:0.18,hop:true},
    canter:{stride:0.95,duty:0.20,at:{hindL:0,hindR:0.02,foreL:0.52,foreR:0.60},lift:0.045,bob:0.045,rock:0.260,roll:0,nod:0.05,tip:0.18,hop:true}},
  deer:{walk:{stride:1.22,duty:0.62,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.080,bob:0.010,rock:0.010,roll:0.018,nod:0.05},
    trot:{stride:1.95,duty:0.40,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.14,bob:0.035,rock:0.008,roll:0.008,nod:0.015},
    canter:{stride:3.10,duty:0.22,at:{hindR:0,hindL:0.08,foreR:0.40,foreL:0.50},lift:0.17,bob:0.085,rock:0.120,roll:0.010,nod:0.09,tip:0.18}},
  donkey:{walk:{stride:1.05,duty:0.63,at:{hindL:0,foreL:0.24,hindR:0.5,foreR:0.74},lift:0.065,bob:0.010,rock:0.011,roll:0.022,nod:0.055},
    trot:{stride:1.70,duty:0.43,at:{hindL:0,foreR:0,hindR:0.5,foreL:0.5},lift:0.11,bob:0.030,rock:0.008,roll:0.012,nod:0.02},
    canter:{stride:2.40,duty:0.31,at:{hindR:0,hindL:0.20,foreR:0.27,foreL:0.52},lift:0.14,bob:0.042,rock:0.072,roll:0.012,nod:0.10,tip:0.18}},
};
export const STRIDES={skizat:{walk:2.0,trot:3.4,canter:6.0},...Object.fromEntries(Object.entries(GAITS).map(([k,G])=>[k,Object.fromEntries(Object.entries(G).map(([n,q])=>[n,q.stride]))]))};   // (skizat: SKIZAT_GAITS of aritor-skizat.js)
export const BEAST_GAITS=['walk','trot','canter'];
const turn=(a,y,z)=>{const c=Math.cos(a),s=Math.sin(a);return [y*c-z*s,y*s+z*c]},ang=(y,z)=>Math.atan2(z,y),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// where a hoof is at u (0 = it lands): [back from its rest place, up, how far the heel is raised]. Planted it goes back just as fast as the ground
export function hoofAt(q,u,out=[0,0,0]){
  u-=Math.floor(u);const D=q.duty,L=q.stride*D;
  if(u<D){const k=u/D;out[0]=(k-0.5)*L;out[1]=0;out[2]=0.62*Math.pow(ss(0.72,1.06,k),1.5);return out}
  const s=(u-D)/(1-D),m=q.stride*(1-D),s2=s*s,s3=s2*s,h=0.62*Math.pow(ss(0.72,1.06,1),1.5);
  out[0]=(2*s3-3*s2+1)*L/2+(s3-2*s2+s)*m-(-2*s3+3*s2)*L/2+(s3-s2)*m;out[1]=q.lift*Math.pow(Math.sin(Math.PI*Math.pow(s,0.85)),1.15);out[2]=lerp(h,0,ss(0.35,0.98,s))+0.85*Math.sin(Math.PI*Math.min(1,s*1.25))*(s<0.8?1:0);return out;
}
// one leg from its hoof up. body: {y,z,a} the trunk's rise, drift and pitch about its pivot
function stand(P,F,side,end,h,body,wide=0){
  const J=F[end],s=side==='L'?-1:1,B=F.body,name=i=>boneOf(side,end,i),pitch=-h[2];
  const at=q=>{const [y,z]=turn(body.a,q[1]-B[1],q[2]-B[2]);return [B[1]+y+body.y,B[2]+z+body.z]},S=at(J[0]),toe=[h[1],J[4][2]+h[0]];
  const past=turn(pitch,J[3][1]-J[4][1],J[3][2]-J[4][2]),A=[toe[0]+past[0],toe[1]+past[1]];
  const solve=(from,U,W,target)=>{let dy=target[0]-from[0],dz=target[1]-from[1],d=Math.hypot(dy,dz);const a=Math.hypot(...U),b=Math.hypot(...W),lim=(a+b)*0.9985;let short=0;if(d>lim){short=d-lim;d=lim}d=Math.max(d,Math.abs(a-b)*1.02);
    const sg=Math.sign(U[0]*W[1]-U[1]*W[0])||1,ca=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),to=ang(dy,dz),t1=to-sg*Math.acos(ca),k=[from[0]+Math.cos(t1)*a,from[1]+Math.sin(t1)*a],t2=ang(target[0]-k[0],target[1]-k[1]);return [wrap(t1-ang(...U)),wrap(t2-ang(...W)),short]};
  let turns,slip=[0,0];const seg=(i,j)=>[J[j][1]-J[i][1],J[j][2]-J[i][2]];
  if(end==='fore'){
    // the shoulder blade swings with the foot and glides down when the leg is at full reach
    const arm=seg(0,1),t0=clamp(-(A[1]-J[3][2]-body.z)*0.62,-0.42,0.42)+0.10*clamp(h[1]*6,0,1)+body.a*0.3,e=turn(t0,...arm),E=[S[0]+e[0],S[1]+e[1]],U=seg(1,2),W=seg(2,3),d=Math.hypot(A[0]-E[0],A[1]-E[1]),lim=(Math.hypot(...U)+Math.hypot(...W))*0.996;
    if(d>lim){const k=(d-lim)/d;slip=[(A[0]-E[0])*k,(A[1]-E[1])*k];E[0]+=slip[0];E[1]+=slip[1]}
    const [a,b]=solve(E,U,W,A);turns=[t0,a,b,pitch];
  }else{ // hip, stifle and hock fold together: the cannon stays in line with the thigh
    const u1=seg(0,1),u3=seg(2,3),U=[u1[0]+u3[0],u1[1]+u3[1]],W=seg(1,2),[a,b,short]=solve(S,U,W,A);if(short){const d=Math.hypot(A[0]-S[0],A[1]-S[1]);slip=[(A[0]-S[0])/d*short,(A[1]-S[1])/d*short]}turns=[a,b,a,pitch]}
  P[name(0)]={r:[turns[0],0,0],p:[wide*s,S[0]-J[0][1]+slip[0],S[1]-J[0][2]+slip[1]]};for(let i=1;i<4;i++)P[name(i)]={r:[turns[i]-turns[i-1],0,0]};
}
const _h=[0,0,0],_b={y:0,z:0,a:0};
function trunkAt(kind,gait,t,out=_b){const q=GAITS[kind][gait],a=t*TAU;
  if(gait==='canter'||q.hop){const o=q.tip??0.14;out.a=q.rock*Math.sin(a+TAU*o);out.y=-q.bob*Math.cos(a-TAU*0.42)*0.8-0.012;out.z=0.02*Math.sin(a)}
  else if(gait==='trot'){out.y=-q.bob*Math.cos(2*a-TAU*0.42)-0.006;out.a=q.rock*Math.sin(2*a);out.z=0}
  else{out.y=-q.bob*Math.cos(2*a-0.5)-0.012;out.a=q.rock*Math.sin(2*a+0.8);out.z=0}
  return out}
// the seat of the saddle rides above the trunk's pivot
export const SEAT=[0,1.475,-0.02];
export function saddleAt(gait,t,out=[0,0,0]){if(!GAITS.horse[gait]){out[0]=out[1]=out[2]=0;return out}const b=trunkAt('horse',gait,t),B=FRAMES.horse.body,[y,z]=turn(b.a,SEAT[1]-B[1],SEAT[2]-B[2]);out[0]=B[1]+y+b.y-SEAT[1];out[1]=-(B[2]+z+b.z-SEAT[2]);out[2]=b.a;return out}

const NONE={s:[0,0,0]};
// the workshop, for the other beasts that go on these bones (aritor-fauna.js)
export {skeleton,bind,skinner,mirror,skin,hair,eyeball,lid,El,Co,stand,trunkAt,NONE};
// fallen on its left side: half its thickness, how far the neck and head hang to the ground, how far the legs are drawn up
const DEAD={horse:[0.285,0.10,0.12,1],bruskav:[0.43,0.10,0.10,0.8],skotter:[0.42,0.06,0.08,0.8],donkey:[0.215,0.13,0.14,1],dog:[0.115,0.14,0.18,1.1],cat:[0.055,0.16,0.20,1.2],
  goat:[0.150,0.16,0.20,1],pig:[0.180,0.08,0.10,0.8],deer:[0.150,0.15,0.16,1],rabbit:[0.050,0.20,0.22,1.4]},OVER=1.52;
export function poseDead(kind,P){
  const F=FRAMES[kind],[half,neck,head,bent]=DEAD[kind],c=Math.cos(OVER),s=Math.sin(OVER),down=half-F.body[1];P.body={p:[0,down,0],r:[0,0,OVER]};
  for(const [side,end] of LEGS){
    // each leg hangs from the world, not from the trunk: it is carried round with it. The upper ones sag toward the ground
    const J=F[end][0],x=(side==='L'?-1:1)*J[0],y=J[1]-F.body[1],up=side==='R',k=end==='fore'?1:-1;P[boneOf(side,end,0)]={p:[x*c-y*s-x,half+x*s+y*c-J[1],0],r:[k*(up?-0.10:-0.34),0,OVER-(up?0.20:0.02)]};
    for(let i=1;i<4;i++)P[boneOf(side,end,i)]={r:[[0,0.30,-0.42,0.34][i]*k*bent*(up?1.25:0.7),0,0]};
  }
  P.neck={r:[kind==='deer'||kind==='goat'||kind==='donkey'?-0.32:kind==='horse'?-0.22:-0.06,neck,0]};P.head={r:[0.12,head,0]};P.jaw={r:[-0.10,0,0]};P.tail1={r:[-0.1,kind==='dog'||kind==='cat'?-0.20:0.25,0]};P.tail2={r:[0,kind==='dog'||kind==='cat'?-0.02:0.2,0]};P.earL={r:[0,0.1,0.1]};P.earR={r:[0,-0.1,0.25]};P.wool={};P.lidL={r:[0,0,0.85]};P.lidR={r:[0,0,-0.85]};
  P.rein=P.tie=NONE;
}
function poseBeast(kind,P,t,state){
  if(state==='dead')return poseDead(kind,P);
  const led=state==='led';if(led)state='walk';   // (walking behind a drover, no reins)
  const F=FRAMES[kind],hoofed=GAITS[kind][state],horse_=kind==='horse',B=_b;
  if(hoofed){
    const q=hoofed,a=t*TAU;trunkAt(kind,state,t,B);P.body={p:[0,B.y,B.z],r:[B.a,q.roll*0.35*Math.sin(a),q.roll*Math.sin(a+0.5)]};
    for(const [s,end] of LEGS)stand(P,F,s,end,hoofAt(q,t-q.at[end+s],_h),B);
    const two=state==='canter'?1:2,nod=q.nod*Math.sin(two*a+(state==='canter'?2.2:0.6));P.neck={r:[nod*0.6-B.a*0.7+(horse_?state==='canter'?-0.16:state==='trot'?0.02:-0.10:-0.02),0.02*Math.sin(a),0]};P.head={r:[-nod*0.5+(horse_?state==='trot'?-0.06:0.06:0),0,0.015*Math.sin(a)]};
    P.tail1={r:[(state==='walk'?0.05:state==='trot'?0.22:0.42)+0.04*Math.sin(two*a+1),0,0.10*Math.sin(a+0.6)]};P.tail2={r:[(state==='canter'?0.30:0.08)+0.07*Math.sin(two*a),0,0.14*Math.sin(a-0.3)]};
    P.wool={r:[0.03*Math.sin(two*a-0.9),0,-q.roll*1.3*Math.sin(a-0.2)],p:[0,-B.y*0.8,0]};P.earL={r:[0,0.12,0]};P.earR={r:[0,-0.12,0]};
    if(kind==='bruskav')P.jaw={};
  }else{
    // standing: weight on three legs, a hind foot resting on its toe; a breath, a swish, a flick, a blink
    B.a=horse_&&state==='graze'?-0.07:0;B.z=0;B.y=-0.010+0.003*Math.sin(t*1.3);const rest=state==='toss'?0:0.5+0.5*Math.tanh(4*Math.sin(t*0.131+0.8)),paw=0;
    P.body={p:[0,B.y,0],r:[B.a,0,0.014*(rest-0.5)]};for(const [s,end] of LEGS){_h[0]=_h[1]=_h[2]=0;if(end==='hind'){const k=s==='L'?rest:1-rest;const u=ss(0.35,0.95,k);_h[0]=-0.10*u;_h[2]=0.62*u;_h[1]=0}stand(P,F,s,end,_h,B)}
    const g=state==='graze'?1:0,toss=state==='toss'?Math.sin(t*TAU*1.5)*ss(0,0.15,t%1.34/1.34)*ss(1,0.75,t%1.34/1.34):0,look=sway(t,0.16,0.29)*(1-g),low=horse_?0:0;
    P.neck={r:[-(horse_?1.70:0.44)*g+toss*0.24+0.015*Math.sin(t*1.3)-(state==='tied'?0.12:0),look*0.7,0]};P.head={r:[(horse_?0.98:0.06)*g-toss*0.42+(state==='tied'?0.06:0),look*0.6,sway(t,0.02,0.6)]};
    P.jaw={r:[-(g||!horse_?0.07*Math.max(0,Math.sin(t*6.3))*(g?1:Math.max(0,Math.sin(t*0.4))):0),0,g||!horse_?0.05*Math.sin(t*6.3+1)*(g?1:Math.max(0,Math.sin(t*0.4))):0]};
    const sw=Math.pow(Math.max(0,Math.sin(t*0.55)),3)*Math.sin(t*5.2);P.tail1={r:[0.02,0,0.10*Math.sin(t*0.9)+0.42*sw]};P.tail2={r:[0.02,0,0.12*Math.sin(t*0.9-0.8)+0.55*sw]};P.wool={r:[0.006*Math.sin(t*1.3),0,0.010*Math.sin(t*0.9)]};
    const fl=blink(t,0.21,0.2,0.07,0)?0:Math.sin(t*22)*0.35,fr=blink(t,0.17,0.7,0.06,0)?0:Math.sin(t*24)*0.35;P.earL={r:[0,0.15+fl+0.35*Math.max(0,Math.sin(t*0.37)),fl*0.4]};P.earR={r:[0,-0.15-fr-0.35*Math.max(0,Math.sin(t*0.29+2)),-fr*0.4]};
  }
  const shut=blink(t,hoofed?1:0.27,0.31,hoofed?0.06:0.045,0)?0:1;P.lidL={r:[0,0,shut*1.0]};P.lidR={r:[0,0,-shut*1.0]};
  if(!horse_)P.rein=hoofed&&!led||state==='harnessed'?{}:NONE;else{P.tie=state==='tied'?{r:[-(P.neck.r[0]+P.head.r[0]),0,0]}:NONE;P.rein=state==='tied'||state==='graze'?NONE:{}}
}
export const poseBruskav=(P,t,speed,state)=>poseBeast('bruskav',P,t,state==='walk'&&speed<=0?'idle':state||(speed>0?'walk':'idle'));
export const poseHorse=(P,t,speed,state)=>poseBeast('horse',P,t,state==='walk'&&speed<=0?'idle':state||(speed>0?'walk':'idle'));
