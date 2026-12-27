// The carnival's rides and big scenery: roller coasters with running trains, a Ferris wheel, the Cloud Peak rock tower, the dusk sky and the
// sea of clouds above it (the carnival door room). pose(t) runs each one. Meters.
import * as THREE from 'three';
import {adaptPose,sway} from '../lib/anim.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {valueNoise2} from '../lib/rng.js';
import {HASH21,VNOISE2} from '../lib/glsl.js';
import {glow,metal,painted} from '../lib/materials.js';
import {lone,shape,bulbs,rot,RED,CREAM,GOLD,BLUE,GREEN,PURPLE,PINK,DARK,STEEL} from './carnival-kit.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
/** A vertical loop to splice into a track's points: enters at `at` heading along `yaw` (0 = -z), radius r, stepping `side` meters to the right. */
export function loopPoints(at,yaw,r,side=2.4,n=9){
  const f=V(Math.sin(yaw),0,-Math.cos(yaw)),s=V(Math.cos(yaw),0,Math.sin(yaw)),out=[];
  for(let i=0;i<=n;i++){const a=i/n*TAU;out.push(V(...at).addScaledVector(f,Math.sin(a)*r*0.86).addScaledVector(s,side*i/n).add(V(0,(1-Math.cos(a))*r,0)).toArray())}
  return out;
}
const HEADS=[0xf0c4a0,0xb0744c,0xd9a074,0x7a4a30],TOPS=[0xd8493c,0x3d7fc0,0xe6b645,0x52a06a,0xf2f0ea,0x8c5fb4];
const carShape=(c,lead,empty)=>shape('coaster-car'+c+(lead?'L':'')+(empty?'E':''),b=>{
  b.box(c,0,0.28,0,1.0,0.42,1.75);b.box(GOLD,0,0.5,0,1.04,0.05,1.78);b.box(DARK,0,0.05,0,0.8,0.12,1.5);
  if(lead){b.ball(c,0,0.3,-0.95,0.5,0.3,0.5,16);b.ball(GOLD,0,0.36,-1.36,0.1)}
  for(let i=0;i<4;i++){
    const x=i%2?0.24:-0.24,z=i<2?-0.36:0.42,h=HEADS[(i+(lead?1:0))%4],top=TOPS[(i*2+(c&3))%6];
    b.box(DARK,x,0.72,z+0.24,0.36,0.6,0.08);if(empty){b.bar(STEEL,[x-0.2,0.72,z-0.3],[x+0.2,0.72,z-0.3],0.02);continue}b.ball(top,x,0.72,z,0.16,0.24,0.12,10);b.ball(h,x,1.08,z,0.105,0.125,0.11,10);b.ball(0x2a1a12,x,1.13,z+0.03,0.112,0.09,0.105,8);
    for(const s of [-1,1])b.limb(h,[x+s*0.15,0.86,z],[x+s*0.24,1.32,z-0.08],0.035);   // hands up
  }
},true);

/** A closed-circuit coaster. points: the track's control points; lift: [from,to] share of the lap pulled up by the chain; wood: a white timber trestle.
 *  station: the share of the lap, from its start, that trains creep through; trains: how many are out; free: every front car is empty, for players.
 *  userData.seat(t,train,s,p,q) puts seat s (0-3, the front pair first) of a train's front car into p and q (facing -z); boards(t) is {train, wait}. */
export function coasterModel({points,color=RED,rail=CREAM,cars=5,lift=[0,0.12],wood=false,offset=0,station=0,trains=1,free=false}={}){
  const g=new THREE.Group(),curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p)),true,'centripetal');
  curve.arcLengthDivisions=1600;const N=720,L=curve.getLength(),P=curve.getSpacedPoints(N).slice(0,N),T=[],U=[],R=[],speed=[];
  const top=Math.max(...P.map(p=>p.y))+0.9,at=i=>((i%N)+N)%N;
  for(let i=0;i<N;i++)T.push(P[at(i+1)].clone().sub(P[at(i-1)]).normalize());
  for(let i=0;i<N;i++){const u=i/N,v=u>=lift[0]&&u<lift[1]?3.4:Math.max(4,Math.sqrt(2*9.8*Math.max(0.6,top-P[i].y))*0.86);speed.push(!station?v:u<station?2:u>0.955?lerp(v,2,smoothstep(0.955,0.995,u)):v)}
  // up is what the riders feel: gravity against the turn. That banks the curves and keeps them in their seats through a loop
  const ds=L/N,raw=P.map((p,i)=>T[at(i+3)].clone().sub(T[at(i-3)]).multiplyScalar(speed[i]**2/(6*ds)).add(V(0,9.8,0)));
  for(let i=0;i<N;i++){const u=V(0,0,0);for(let k=-9;k<=9;k++)u.add(raw[at(i+k)]);u.addScaledVector(T[i],-u.dot(T[i])).normalize();U.push(u);R.push(T[i].clone().cross(u).normalize())}
  const along=(side,down,step=2)=>new THREE.CatmullRomCurve3(P.filter((_,i)=>i%step===0).map((p,k)=>p.clone().addScaledVector(R[k*step],side).addScaledVector(U[k*step],-down)),true);
  const railMat=metal({color:rail,roughness:0.4,metalness:0.35}),spine=metal({color,roughness:0.5,metalness:0.25});
  for(const s of [-0.42,0.42])g.add(new THREE.Mesh(new THREE.TubeGeometry(along(s,0),N/2,wood?0.045:0.06,5,true),railMat));
  if(!wood)g.add(new THREE.Mesh(new THREE.TubeGeometry(along(0,0.38),N/2,0.16,7,true),spine));
  const ties=new THREE.InstancedMesh(new THREE.BoxGeometry(wood?1.35:0.95,0.08,wood?0.2:0.1),wood?metal({color:0xe9dfc8,roughness:0.9,metalness:0}):spine,Math.floor(N/2)),m=new THREE.Matrix4();
  for(let i=0;i<ties.count;i++){const k=i*2;m.makeBasis(R[k],U[k],T[k].clone().negate()).setPosition(P[k].clone().addScaledVector(U[k],-0.07));ties.setMatrixAt(i,m)}
  ties.computeBoundingSphere();g.add(ties);
  g.add(lone(b=>{
    const step=wood?9:18;
    for(let i=0;i<N;i+=step){
      const p=P[i];if(U[i].y<0.35||p.y<0.8)continue;
      if(!wood){const q=p.clone().addScaledVector(U[i],-0.5);b.bar(color,[q.x,0,q.z],[q.x,q.y,q.z],0.14,8);b.cyl(DARK,q.x,0.1,q.z,0.4,0.3,0.2,undefined,10);continue}
      const n=P[at(i+step)],r=R[i],flat=V(r.x,0,r.z).normalize(),c=0xe9dfc8;
      const legs=[-1,1].map(s=>[V(p.x,p.y-0.15,p.z).addScaledVector(flat,s*0.62),V(p.x,0,p.z).addScaledVector(flat,s*(0.7+p.y*0.09))]);
      for(const [a,z] of legs)b.bar(c,a.toArray(),z.toArray(),0.07,5);
      for(let y=2.2;y<p.y;y+=2.6){const k=(p.y-y)/p.y,w=0.62+p.y*0.09*k+0.04;const a=V(p.x,y,p.z);b.bar(c,a.clone().addScaledVector(flat,-w).toArray(),a.clone().addScaledVector(flat,w).toArray(),0.045,4);
        if(U[at(i+step)].y>0.35&&n.y>y&&p.distanceTo(n)<7)b.bar(c,[p.x+flat.x*w,y,p.z+flat.z*w],[n.x+flat.x*w,Math.min(n.y,y+1.3),n.z+flat.z*w],0.04,4)}
    }
  }));
  // how long each stretch takes, so the train can be placed by the clock
  const clock=[0];for(let i=0;i<N;i++)clock.push(clock[i]+ds/((speed[i]+speed[at(i+1)])/2));
  const lap=clock[N],trainCars=Array.from({length:cars*trains},(_,i)=>{const c=carShape(color,i%cars===0,free&&i%cars===0);c.matrixAutoUpdate=false;g.add(c);return c});
  const place=u=>{const f=((u%1)+1)%1*N,i=Math.floor(f),k=f-i;return {i,j:at(i+1),k}};
  const a=V(),t0=V(),u0=V(),r0=V();
  // where the lead car is and how fast it goes: {p, v, u}
  const where=t=>{const c=(((t+offset)%lap)+lap)%lap;let lo=0,hi=N;while(hi-lo>1){const mid=(lo+hi)>>1;if(clock[mid]<=c)lo=mid;else hi=mid}return (lo+(c-clock[lo])/(clock[lo+1]-clock[lo]))/N};
  g.userData.where=t=>{const u=where(t),{i}=place(u);return {p:P[i],v:speed[i],u}};
  const frame=u=>{const {i,j,k}=place(u);a.lerpVectors(P[i],P[j],k);t0.lerpVectors(T[i],T[j],k).normalize();u0.lerpVectors(U[i],U[j],k).normalize();r0.crossVectors(t0,u0).normalize();a.addScaledVector(u0,0.1)};
  g.userData.pose=t=>{
    for(let k=0;k<trains;k++){const lead=where(t+k*lap/trains);for(let n=0;n<cars;n++){const car=trainCars[k*cars+n];frame(lead-n*2.0/L);car.matrix.makeBasis(r0,u0,t0.negate()).setPosition(a);car.matrixWorldNeedsUpdate=true}}
  };
  const m1=new THREE.Matrix4();
  g.userData.seat=(t,train,s,p,q)=>{const u=where(t+train*lap/trains);frame(u);p.copy(a).addScaledVector(r0,s%2?0.24:-0.24).addScaledVector(t0,s<2?0.3:-0.44);q.setFromRotationMatrix(m1.makeBasis(r0,u0,t0.negate()));return {u,v:speed[place(u).i]}};
  // the moment to climb in: a front car creeping through the station with room to spare
  g.userData.boards=t=>{const at=clock[Math.round(N*station*0.25)],end=clock[Math.round(N*station*0.7)];let best=null;for(let k=0;k<trains;k++){const c=(((t+offset+k*lap/trains)%lap)+lap)%lap,wait=c>=at&&c<=end?0:(at-c+lap)%lap;if(!best||wait<best.wait)best={train:k,wait}}return best};
  g.userData.lap=lap;g.userData.length=L;
  return adaptPose(g,[]);
}

/** A Ferris wheel you can board, turning in the x/y plane: open tubs with a bench round the inside, `free` of them empty for players. drop: how far a
 *  tub's floor hangs under its pin. pose(t,{turn,swing}): turn is the wheel's angle; userData.pin(i,turn) where pin i is; swing {i: radians} rocks a tub. */
export const TUB={drop:2.36,r:0.98,seat:0.46,eye:1.34};
export function ferrisWheelModel({r=11,n=14,free=2}={}){
  const g=new THREE.Group(),y=r+TUB.drop+0.24,wheel=new THREE.Group(),W=1.5;wheel.position.y=y;g.add(wheel);
  g.add(lone(b=>{for(const z of [-W-0.45,W+0.45])for(const s of [-1,1]){b.bar(CREAM,[0,y,z],[s*6.2,0,z*1.45],0.2,10);b.cyl(DARK,s*6.2,0.12,z*1.45,0.5,0.42,0.24,undefined,14);b.bar(CREAM,[s*2.9,y*0.532,z*1.21],[0,y*0.532,z*1.21],0.08,6)}b.cyl(GOLD,0,y,0,0.55,0.55,W*2+1.4,rot(Math.PI/2,0,0),20);for(const z of [-1,1])b.ball(GOLD,0,y,z*(W+0.75),0.5,0.5,0.2,16)}));
  wheel.add(lone(b=>{for(const z of [-W,W]){b.ring(RED,0,0,z,r,0.1);b.ring(CREAM,0,0,z,r*0.62,0.06);for(let i=0;i<n;i++){const a=i/n*TAU;b.bar(CREAM,[0,0,z],[Math.cos(a)*r,Math.sin(a)*r,z],0.05,5)}}for(let i=0;i<n;i++){const a=i/n*TAU;b.bar(STEEL,[Math.cos(a)*r,Math.sin(a)*r,-W],[Math.cos(a)*r,Math.sin(a)*r,W],0.05,6);const q=(i+0.5)/n*TAU;b.bar(CREAM,[Math.cos(q)*r*0.62,Math.sin(q)*r*0.62,-W],[Math.cos(q)*r*0.62,Math.sin(q)*r*0.62,W],0.04,5)}}));
  const dots=[];for(const z of [-1,1])for(let i=0;i<n*6;i++){const a=i/(n*6)*TAU;dots.push([Math.cos(a)*(r+0.12),Math.sin(a)*(r+0.12),z*(W+0.1)]);if(i%6===0)for(let k=1;k<9;k++)dots.push([Math.cos(a)*r*k/9,Math.sin(a)*r*k/9,z*(W+0.08)])}
  wheel.add(bulbs(dots,0.1));
  const C=[RED,BLUE,GOLD,GREEN,PURPLE,PINK],F=-TUB.drop,empty=i=>free>0&&i%Math.max(1,Math.floor(n/free))===0;
  const cabs=Array.from({length:n},(_,i)=>{const c=new THREE.Group(),k=C[i%6];c.add(shape('tub'+i%6,b=>{
    for(let j=0;j<18;j++){const a=j/18*TAU,x=Math.sin(a)*TUB.r,z=Math.cos(a)*TUB.r;b.box(j%2?CREAM:k,x,F+0.42,z,TUB.r*0.36,0.78,0.045,rot(0,a,0));b.box(j%2?k:CREAM,Math.sin(a)*0.74,-0.31,Math.cos(a)*0.74,0.27,0.03,0.72,new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42,a,0,'YXZ')))}
    b.cyl(DARK,0,F+0.03,0,TUB.r,TUB.r,0.06,undefined,20);b.ring(GOLD,0,F+0.83,0,TUB.r,0.04,rot(Math.PI/2,0,0));b.ring(0x8a5a34,0,F+TUB.seat,0,TUB.r-0.2,0.1,rot(Math.PI/2,0,0));b.cyl(STEEL,0,F+0.45,0,0.03,0.03,0.84,undefined,8);b.ring(STEEL,0,F+0.86,0,0.2,0.022,rot(Math.PI/2,0,0));
    for(let j=0;j<4;j++){const a=(j+0.5)/4*TAU;b.bar(STEEL,[Math.sin(a)*(TUB.r-0.02),F+0.8,Math.cos(a)*(TUB.r-0.02)],[Math.sin(a)*(TUB.r-0.02),-0.42,Math.cos(a)*(TUB.r-0.02)],0.022,6)}b.ball(GOLD,0,-0.1,0,0.1);b.bar(STEEL,[0,-0.15,-W],[0,-0.15,W],0.03,6);for(const z of [-W,W])b.bar(STEEL,[0,0,z],[0,-0.15,z],0.03,6);
  }));
    if(!empty(i))c.add(shape('tubfolk'+i%6,b=>{for(const s of [-1,1]){const x=s*0.62,q=(i+s+4)%4;b.ball(TOPS[(i+(s>0?2:0))%6],x,F+0.78,0,0.16,0.27,0.15,10);b.ball(HEADS[q],x,F+1.14,0,0.105,0.125,0.11,10);b.ball(0x2a1a12,x+s*0.02,F+1.19,0,0.11,0.095,0.11,9);b.limb(HEADS[q],[x,F+0.88,0.14],[x-s*0.3,F+0.86,0.2],0.035)}}));
    g.add(c);return c});
  const pin=(i,turn)=>{const a=turn+i/n*TAU;return {x:Math.cos(a)*r,y:y+Math.sin(a)*r,a}};
  Object.assign(g.userData,{pin,n,r,y,empty});
  g.userData.pose=(t,turn=t*0.13,swing=null)=>{wheel.rotation.z=turn;cabs.forEach((c,i)=>{const p=pin(i,turn);c.position.set(p.x,p.y,0);c.rotation.z=sway(t*1.1+i,0.025)+(swing?.[i]||0)})};
  return adaptPose(g,['turn','swing']);
}

/** Cloud Peak: a rock tower h meters tall whose front (+z) is a climbing face w wide at z=0. userData.top is the summit's height. */
export function rockTowerModel({w=5.2,h=121}={}){
  const g=new THREE.Group(),around=34,rows=190,d=5.2,pos=[],col=[],idx=[],c=new THREE.Color();
  const lo=[new THREE.Color(0x8a6a50),new THREE.Color(0xa88a68),new THREE.Color(0x6f5a4c)],hi=new THREE.Color(0xdfe6f0);
  for(let j=0;j<=rows;j++){
    const v=j/rows,y=v*h,flare=1+0.55*Math.exp(-y/2.6);
    for(let i=0;i<=around;i++){
      const u=i/around*4,s=Math.floor(u)%4,k=u-Math.floor(u);
      let x,z,front=0;
      if(s===0){x=lerp(-w/2,w/2,k);z=0;front=1}else if(s===1){x=w/2;z=-k*d}else if(s===2){x=lerp(w/2,-w/2,k);z=-d}else{x=-w/2;z=-d+k*d}
      const n=valueNoise2(x*0.9+z*0.7+40,y*0.55,11)-0.5,n2=valueNoise2(x*2.6-z*2.1+90,y*1.9,23)-0.5,rough=front?0.5:2.1;
      const px=x*(front?1:flare*0.999)+(front?0:n*rough*Math.sign(x||1)*0.6),pz=front?n*0.24+n2*0.1-0.1:z*flare+(s===2?-n*rough:n*0.4);
      pos.push(px*(front?lerp(1,flare,1):1),y+(front?0:n2*0.5),pz);
      const band=valueNoise2(3,y*0.42,31),q=clamp(band*3,0,2.999),a=Math.floor(q);
      c.copy(lo[a]).lerp(lo[(a+1)%3],q-a).multiplyScalar(0.72+0.5*(n+0.5)+0.35*n2);
      c.lerp(hi,smoothstep(0.62,0.98,v+n*0.3)*0.85);col.push(c.r,c.g,c.b);
    }
  }
  const W=around+1;for(let j=0;j<rows;j++)for(let i=0;i<around;i++){const a=j*W+i,b=a+1,e=a+W,f=e+1;idx.push(a,b,f,a,f,e)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo,painted({roughness:0.96})));
  g.add(lone(b=>{b.box(0xdfe6f0,0,h-0.1,-d/2,w+0.7,0.5,d+0.6);b.bar(0x8a5a34,[-1.5,h,-1.2],[-1.5,h+3.4,-1.2],0.05);b.ball(GOLD,-1.5,h+3.45,-1.2,0.1);
    for(let i=0;i<9;i++)b.ball(0x9a948a,1.4+Math.sin(i*2.1)*0.3*(1-i/9),h+0.2+i*0.12,-1.4+Math.cos(i*2.1)*0.3*(1-i/9),0.24-i*0.018,0.13,0.22-i*0.016,8)}));
  const flag=lone(b=>{b.box(RED,0.55,0,0,1.1,0.62,0.02);b.box(CREAM,0.55,0,0,1.11,0.16,0.024)});flag.position.set(-1.46,h+3.0,-1.2);g.add(flag);
  g.userData.top=h+0.15;g.userData.pose=t=>{flag.rotation.y=sway(t*2.2,0.3)-0.4;flag.scale.x=1+sway(t*7,0.05)};
  return adaptPose(g,[]);
}

// ---- the sky -----------------------------------------------------------------------------------------------------------------
export const DUSK={sun:[-0.86,0.16,0.3],horizon:0xf2a06a,haze:0xb98088};
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** The sky dome; keep it on the camera. It opens at dusk; userData.set(look) paints any other hour and weather (see skyAt and weatherAt in
 *  src/carnival/sky.js: the color rows, sun, cover, flash 0..1, bow 0..1). pose(t,{high}) thins the haze and brings out the stars as you climb (0..1). */
export function duskSkyModel({radius=620}={}){
  const v3=(...a)=>({value:V(...a)}),u={uT:{value:0},uHigh:{value:0},uSun:{value:V(...DUSK.sun).normalize()},uOdd:{value:0},uMoon:{value:V(0.86,0.49,0.08).normalize()},
    uHor:v3(1,.42,.16),uLow:v3(.62,.24,.30),uMid:v3(.16,.13,.34),uZen:v3(.03,.045,.15),uGlow:v3(1,.5,.2),uCloud:v3(1.2,.72,.42),uShade:v3(.95,.45,.32),uStars:{value:1},uCover:{value:.28},uFlash:{value:0},uBow:{value:0},uDrift:{value:0}};
  const m=new THREE.Mesh(new THREE.SphereGeometry(radius,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:u,
    vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 vD;uniform float uT,uHigh,uOdd,uStars,uCover,uFlash,uBow,uDrift;uniform vec3 uSun,uMoon,uHor,uLow,uMid,uZen,uGlow,uCloud,uShade;\n${HASH21}\n${VNOISE2}
    // what is left once the moon has gone: the whole sky wound round the hole it left
    vec3 wind(vec3 d,out float r){r=acos(clamp(dot(d,uMoon),-1.,1.));float a=uOdd*(2.6*exp(-r*1.7)+.22*sin(r*7.-uT*.5));float c=cos(a),s=sin(a);return d*c+cross(uMoon,d)*s+uMoon*dot(uMoon,d)*(1.-c);}
    void main(){vec3 d=normalize(vD),d0=d;float rm=9.;if(uOdd>0.)d=wind(d,rm);float y=d.y,s=max(0.,dot(d,uSun)),up=smoothstep(-.12,.03,uSun.y),open=1.-.88*smoothstep(.45,.95,uCover);
      vec3 c=mix(uHor,uLow,smoothstep(0.,.18,y));c=mix(c,uMid,smoothstep(.12,.46,y));c=mix(c,uZen,smoothstep(.4,.95,y));
      vec2 away=normalize(uSun.xz+1e-4);float back=smoothstep(0.35,-1.,dot(normalize(d.xz+1e-4),away))*(1.-smoothstep(0.,.5,y));
      c=mix(c,mix(uLow,uMid,.55),back*.75*(1.-smoothstep(.2,.5,abs(uSun.y))));
      c+=(uGlow*pow(s,9.)*.55+uGlow*vec3(1.6,1.9,2.5)*pow(s,140.)+uGlow*vec3(2.4,3.4,5.)*smoothstep(.9990,.9996,s))*up*open;
      vec2 st=vec2(atan(d.z,d.x)*46.,y*62.);vec2 id=floor(st);float h=hash21(id);vec2 o=fract(st)-.5-(vec2(hash21(id+7.),hash21(id+13.))-.5)*.6;
      c+=vec3(1.,.95,.85)*uStars*step(.93-.05*max(0.,uStars-1.),h)*smoothstep(.11,.0,length(o))*(.6+.4*sin(uT*2.+h*90.))*smoothstep(.22,.6,y+uHigh*.2+.16*max(0.,uStars-1.))*(1.1+uHigh);
      // a rainbow stands opposite the sun, red on the outside
      if(uBow>0.){float a=acos(clamp(dot(d,-uSun),-1.,1.)),k=(a-.70)/.055;vec3 b=vec3(smoothstep(.35,.9,k),smoothstep(0.,.45,k)*smoothstep(1.05,.55,k),smoothstep(.75,.2,k))*smoothstep(-.15,.1,k)*smoothstep(1.2,.95,k);c+=b*uBow*.34*smoothstep(-.02,.1,y);}
      // clouds: thin streaks in fair weather, rolling and shut in foul
      vec2 q=d.xz/max(.07,y+.06);float dr=uDrift;float n=vnoise2(q*vec2(.5,1.6)+dr)*.6+vnoise2(q*vec2(1.3,4.)-dr*.7)*.4,big=vnoise2(q*.55+dr*1.6)*.55+vnoise2(q*1.35+dr*2.2+5.)*.3+vnoise2(q*3.1-dr*1.2)*.15;n=mix(n,big,smoothstep(.3,.62,uCover));
      float lo=mix(.66,.02,uCover),hi=mix(.94,.34,uCover),reach=mix(.75,3.,smoothstep(.3,.6,uCover));
      float band=smoothstep(lo,hi,n)*smoothstep(-.01,.12,y)*(1.-smoothstep(.4*reach,reach,y));float lit=clamp(s*up+.5*smoothstep(.75,.35,big)*smoothstep(.3,.6,uCover),0.,1.);
      // over the south fence two streaks of cloud lie across each other, coming and going
      vec2 xs=vec2(dot(d0,vec3(-.747,0.,-.665)),dot(d0,vec3(.332,.866,-.373)))/max(.05,dot(d0,vec3(-.575,.5,.647)));float xr=length(xs),xw=(vnoise2(xs*24.+dr*3.)-.5)*.05,xa=min(abs(xs.x-xs.y*.8+xw),abs(xs.x+xs.y*.8-xw))*.78;
      band=max(band,smoothstep(.05,.012,xa)*smoothstep(.30,.23,xr)*step(0.,dot(d0,vec3(-.575,.5,.647)))*(.55+.45*vnoise2(xs*vec2(17.,21.)+7.))*(1.-smoothstep(.55,.85,uCover))*(.55+.45*sin(uT*.045)));
      c=mix(c,mix(uShade,uCloud,lit)*(1.-.32*smoothstep(.6,1.,uCover)*big),band*mix(.55,.97,smoothstep(.25,.7,uCover))*(1.-uHigh*.7));
      c+=vec3(.40,.45,.68)*uFlash*(.2+band*(.25+big));
      if(uOdd>0.){
        // sour colors that crawl, ribbons of light, a road of rubble, and the hole itself
        float w=.5+.5*sin(uT*.21+y*5.+vnoise2(d.xz*3.+uT*.05)*4.);vec3 odd=mix(c.gbr*vec3(1.25,.95,1.05),c.brg*vec3(.75,1.35,.9),w);c=mix(c,odd,uOdd*.82);
        float rib=vnoise2(vec2(atan(d0.z,d0.x)*5.+uT*.05,uT*.09))*.5+vnoise2(vec2(atan(d0.z,d0.x)*23.-uT*.21,3.))*.5;float cur=smoothstep(.5,.85,rib)*smoothstep(.12,.3,d0.y)*(1.-smoothstep(.36,.95,d0.y));c+=uOdd*cur*mix(vec3(.12,.95,.5),vec3(.75,.2,1.),smoothstep(.2,.7,d0.y+.15*sin(uT*.7)))*.62;
        vec3 n3=normalize(cross(uMoon,vec3(.12,.3,1.)));float belt=dot(d0,n3);vec2 g=vec2(atan(dot(d0,cross(n3,uMoon)),dot(d0,uMoon))*90.+uT*.35,belt*150.);float gr=hash21(floor(g)),sz=length(fract(g)-.5);
        c+=uOdd*smoothstep(-.06,.12,d0.y)*exp(-belt*belt*420.)*(vec3(.3,.26,.24)+vec3(1.,.9,.75)*step(.86,gr)*smoothstep(.42,.1,sz));
        float ring=exp(-pow((rm-.115-.008*sin(uT*2.3))/.014,2.));c=mix(c,vec3(.01,.0,.03),uOdd*smoothstep(.12,.085,rm)*.92);c+=uOdd*ring*vec3(.9,1.5,1.2)*(.8+.3*sin(uT*3.1));
        c*=1.-uOdd*.28*step(.985,hash21(vec2(floor(uT*9.),4.)));}
      if(y<0.&&d0.y<0.)c=mix(c,mix(uHor,uLow,.6)*vec3(.7,.72,.8),smoothstep(0.,-.2,d0.y));
      gl_FragColor=vec4(c,1.);${OUT}}`}));
  m.frustumCulled=false;m.renderOrder=-10;m.userData.noAO=true;
  const ROWS={horizon:u.uHor,low:u.uLow,mid:u.uMid,zenith:u.uZen,glow:u.uGlow,cloud:u.uCloud,shade:u.uShade,sun:u.uSun};
  m.userData.set=look=>{for(const k in ROWS)if(look[k])ROWS[k].value.fromArray(look[k]);u.uStars.value=look.stars;u.uCover.value=look.cover;u.uFlash.value=look.flash||0;u.uBow.value=look.bow||0;u.uDrift.value=look.drift||0};
  m.userData.pose=(t,high=0,odd=0)=>{u.uT.value=t;u.uHigh.value=high;u.uOdd.value=odd};   // odd: 0 an ordinary sky .. 1 the moon is gone
  return adaptPose(m,['high','odd']);
}
/** The sea of clouds at y=0 (place it at the height you want): thin and broken from below, a lit floor from above. pose(t,{above}) */
export function cloudSeaModel({radius=560}={}){
  const g=new THREE.Group(),u={uT:{value:0},uAbove:{value:0},uSun:{value:V(...DUSK.sun).normalize()},uTint:{value:V(1,1,1)}};
  const frag=layer=>`varying vec3 vP;uniform float uT,uAbove;uniform vec3 uSun,uTint;\n${HASH21}\n${VNOISE2}
    float f(vec2 p){return vnoise2(p)*.5+vnoise2(p*2.1+7.)*.27+vnoise2(p*4.3+3.)*.15+vnoise2(p*9.1)*.08;}
    void main(){vec2 p=vP.xz*.022+vec2(uT*.006,uT*.002)+${layer}.*5.3;float n=f(p),n2=f(p+uSun.xz*.22);
      float lit=clamp((n-n2)*3.2+.55,0.,1.2);vec3 below=mix(vec3(.42,.24,.32),vec3(1.0,.55,.38),lit),over=mix(vec3(.42,.30,.44),vec3(1.25,.82,.62),lit);
      float r=length(vP.xz)/${radius}.;float a=mix(smoothstep(.46,.72,n)*.62,smoothstep(.18,.42,n),uAbove)*(1.-smoothstep(.72,1.,r));
      vec3 c=mix(below,over,uAbove);c=mix(c,vec3(1.0,.5,.3),smoothstep(.25,.95,r)*.7);c=mix(vec3(dot(c,vec3(.33))),c,.35+.65*step(uTint.b,1.05))*uTint;gl_FragColor=vec4(c,a);${OUT}}`;
  for(let i=0;i<2;i++){
    const m=new THREE.Mesh(new THREE.CircleGeometry(radius,48).rotateX(-Math.PI/2),new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,fog:false,uniforms:u,
      vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:frag(i)}));
    m.position.y=i*5;m.renderOrder=-5+i;m.userData.noAO=true;g.add(m);
  }
  // soft puffs that drift round the tower as you climb through
  const n=70,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=i*2.39996,r=7+((i*37)%41);pos[i*3]=Math.cos(a)*r;pos[i*3+1]=-9+((i*53)%23);pos[i*3+2]=Math.sin(a)*r}
  const S=64,data=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const r=Math.hypot(x-S/2+0.5,y-S/2+0.5)/(S/2),k=Math.max(0,1-r),o=(y*S+x)*4;data[o]=data[o+1]=data[o+2]=255;data[o+3]=255*k*k*(0.7+0.3*valueNoise2(x*0.16,y*0.16,5))}
  const tex=new THREE.DataTexture(data,S,S);tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const puffs=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3)),new THREE.PointsMaterial({map:tex,color:0xf0b8a0,size:16,transparent:true,opacity:0.5,depthWrite:false,fog:false}));
  puffs.visible=false;g.add(puffs);
  g.userData.puffs=puffs;const puff0=puffs.material.color.clone();g.userData.tint=(c,sun)=>{u.uTint.value.fromArray(c);if(sun)u.uSun.value.fromArray(sun);puffs.material.color.copy(puff0);puffs.material.color.r*=c[0];puffs.material.color.g*=c[1];puffs.material.color.b*=c[2]};
  g.userData.pose=(t,above=0)=>{u.uT.value=t;u.uAbove.value=above;puffs.rotation.y=t*0.012};
  return adaptPose(g,['above']);
}
/** The moon, radius 1 at the origin, facing +z: a pale cratered disc that can be blown to pieces. pose(t,{boom}): seconds since it went, or -1 while it is whole. */
export function moonModel(){
  const g=new THREE.Group(),bare=o=>glow({fog:false,unique:true,...o}),geo=new THREE.IcosahedronGeometry(1,18),p=geo.attributes.position,col=[],c=new THREE.Color();
  const pits=Array.from({length:26},(_,i)=>{const y=1-2*(i+0.5)/26,a=i*2.39996,r=Math.sqrt(1-y*y);return [V(Math.cos(a)*r,y,Math.sin(a)*r),0.1+0.2*((i*37%11)/11)]}),q=V();
  for(let i=0;i<p.count;i++){q.fromBufferAttribute(p,i).normalize();let k=0.94+0.2*(valueNoise2(q.x*5+9,q.y*5+q.z*3,6)-0.5)-0.4*smoothstep(0.46,0.66,valueNoise2(q.x*2.2+4,q.y*2.2-q.z,8));
    for(const [d,r] of pits){const e=q.distanceTo(d)/r;if(e<1)k-=0.3*(1-smoothstep(0.72,1,e));else if(e<1.3)k+=0.12}
    c.setRGB(0.95*k,0.86*k,0.72*k).multiplyScalar(0.72+0.34*Math.max(0,q.z));col.push(c.r,c.g,c.b)}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));const ball=new THREE.Mesh(geo,bare({vertexColors:true,transparent:true}));ball.renderOrder=-9;g.add(ball);
  const halo=new THREE.Mesh(new THREE.CircleGeometry(1,40),new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,uniforms:{uK:{value:0.35},uC:{value:new THREE.Color(1,0.78,0.5)}},
    vertexShader:'varying vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 vU;uniform float uK;uniform vec3 uC;void main(){float r=length(vU);gl_FragColor=vec4(uC*uK*pow(max(0.,1.-r),2.),1.);${OUT}}`}));
  halo.scale.setScalar(2.3);halo.position.z=-0.2;g.add(halo);
  // the pieces: broken rock, no two lit alike, that flies apart and then hangs there for good. Three shapes: a lump, a splinter, a slab
  // drawn after the sea of clouds, which would otherwise wash half of them out
  const rockMat=new THREE.ShaderMaterial({fog:false,transparent:true,uniforms:{uK:{value:1},uClear:{value:1}},vertexShader:`attribute float tone;varying vec3 vN,vC;varying float vT;void main(){mat3 m=mat3(instanceMatrix);vN=normalize(m*normal);vT=tone;vC=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 vN,vC;varying float vT;uniform float uK,uClear;void main(){vec3 n=normalize(vN);float key=max(0.,dot(n,normalize(vec3(-.78,.5,.34)))),rim=pow(1.-abs(n.z),2.)*max(0.,dot(n,normalize(vec3(.8,-.2,.1))));
      vec3 c=vC*vT*(vec3(.055,.06,.075)+vec3(1.5,1.32,1.08)*key)+vec3(.10,.22,.17)*rim*vT;gl_FragColor=vec4(c*(.75+.25*uK),min(1.,.5+.9*uClear));${OUT}}`});
  const rockGeo=(sx,sy,sz,seed)=>{
    const o=new THREE.IcosahedronGeometry(1,6),p=o.attributes.position,tone=[],bowls=Array.from({length:9},(_,i)=>{const y=1-2*((i*0.618+seed*0.37)%1),a=i*2.4+seed*1.7,r=Math.sqrt(1-y*y);return [V(Math.cos(a)*r,y,Math.sin(a)*r),0.22+0.3*((i*37+seed*11)%10)/10]});
    // a few flat faces where it broke, a rough skin, and bowls knocked out of it
    const cuts=Array.from({length:5},(_,i)=>{const y=1-2*((i*0.39+seed*0.23)%1),a=i*1.9+seed*2.3,r=Math.sqrt(1-y*y);return [V(Math.cos(a)*r,y,Math.sin(a)*r),0.66+0.14*((i*3+seed)%4)/4]});
    for(let i=0;i<p.count;i++){q.fromBufferAttribute(p,i).normalize();let r=0.8+0.42*(valueNoise2(q.x*1.6+seed*5+4,q.y*1.6+q.z*2.1+4,3)-0.5)+0.2*(valueNoise2(q.x*4.3+9,q.y*4.3-q.z*3.7+seed+9,5)-0.5)+0.09*(valueNoise2(q.x*11+20,q.y*11+q.z*9+20,8)-0.5),k=1;
      for(const [n,d] of cuts){const f=q.dot(n);if(f>0.2&&r*f>d)r=d/f}
      for(const [d,w] of bowls){const e=q.distanceTo(d)/w;if(e<1){r-=0.17*w*2*(1-e*e);k*=0.62+0.38*e*e}else if(e<1.25)k*=1.12}
      p.setXYZ(i,q.x*r*sx,q.y*r*sy,q.z*r*sz);tone.push(k*(0.82+0.36*valueNoise2(q.x*6+2,q.y*6+q.z*5+2,13)))}
    o.setAttribute('tone',new THREE.Float32BufferAttribute(tone,1));o.computeVertexNormals();return o};
  // where they end up: given a minute some of the bigger ones, with their rubble, drift into line. Two arms and a stem
  const N=230,line=u=>u<1?V(-0.15-2.95*u,0.1+3.5*u):u<2?V(0.15+2.95*(u-1),0.1+3.5*(u-1)):V(0,-0.25-4.2*(u-2)),h=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)},wide=(i,k)=>(h(i,k)+h(i,k+1)+h(i,k+2)-1.5);
  const D=Array.from({length:N},(_,i)=>{const y=1-2*(i+0.5)/N,a=i*2.39996,r=Math.sqrt(1-y*y),k=(i*53%17)/17,b={d:V(Math.cos(a)*r,y,Math.sin(a)*r*0.8),r0:0.35+0.55*((i*31%13)/13),v:3+2.8*k*k+(i%7?0:2.6),s:0.03+0.09*h(i,9)**2,w:(h(i,4)-0.5)*(i<34?0.9:4)};
    if(i<170){const big=i<12,mid=i<42,u=big?(i+0.5)/4:mid?((i-12)+h(i,2))/10:h(i,2)*3,f=big?0.16:mid?0.5:0.85;b.to=line(u).add(V(wide(i,20)*f,wide(i,30)*f,wide(i,40)*1.6));b.s=big?0.36+0.24*h(i,6):mid?0.15+0.13*h(i,6):0.03+0.09*h(i,6)**2;b.v=0.8+2.4*h(i,7)}return b});
  const shapes=[rockGeo(1,0.86,0.92,1),rockGeo(1.5,0.72,0.8,2),rockGeo(1.15,1.02,0.6,3)].map((o,k)=>{const mine=D.filter((_,i)=>i%3===k),m=new THREE.InstancedMesh(o,rockMat,mine.length);m.frustumCulled=false;m.userData.noAO=true;m.renderOrder=1;mine.forEach((b,i)=>{const v=0.34+0.3*h(i+k*77,3),w=h(i+k*31,8);m.setColorAt(i,c.setRGB(v*(1.02+0.14*w),v*0.97,v*(0.94-0.16*w)))});g.add(m);return {m,mine}}),bits=new THREE.Group();for(const q of shapes)bits.add(q.m);g.add(bits);
  const ringMat=bare({color:0xffd9a0,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),ring=new THREE.Mesh(new THREE.RingGeometry(0.86,1,64),ringMat);ring.rotation.x=0.5;g.add(ring);
  /** k: 1 by night, less when the sky round it is bright. clear: 0 behind cloud. */
  let dim=1;g.userData.shine=(k,clear=1)=>{dim=k*clear;ball.material.color.setRGB(0.55+0.45*k,0.6+0.4*k,0.68+0.32*k);ball.material.opacity=clear;rockMat.uniforms.uK.value=k;rockMat.uniforms.uClear.value=clear};
  const flash=halo.material.uniforms,m4=new THREE.Matrix4(),qq=new THREE.Quaternion(),e=new THREE.Euler(),sc=V(),pp=V();
  g.userData.pose=(t,boom=-1)=>{
    const gone=boom>=0;ball.visible=!gone;bits.visible=gone;ring.visible=gone&&boom<2.6;
    halo.scale.setScalar(gone?2.3+9*Math.exp(-boom*1.1):2.3);flash.uK.value=gone?0.16+6*Math.exp(-boom*1.7):0.35*dim;
    if(!gone)return;
    if(ring.visible){ring.scale.setScalar(1+boom*3.4);ringMat.opacity=0.9*Math.max(0,1-boom/2.6)}
    const out=1-Math.exp(-boom*0.75);
    const near=smoothstep(9,40,boom);for(const {m,mine} of shapes){mine.forEach((b,i)=>{pp.copy(b.d).multiplyScalar(b.r0+b.v*out);if(b.to)pp.lerp(b.to,near);pp.x+=0.05*Math.sin(t*0.11+i*2.1);pp.y+=0.05*Math.sin(t*0.09+i*1.3);const a=b.w*(1.6*(1-Math.exp(-boom*0.3))*6+t*0.09);m4.compose(pp,qq.setFromEuler(e.set(a+i,a*0.7+i*1.7,i*2.3)),sc.setScalar(b.s));m.setMatrixAt(i,m4)});m.instanceMatrix.needsUpdate=true}
  };
  return adaptPose(g,['boom']);
}
