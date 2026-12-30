// Draws the lake ferries (ferry.js and village-ferry.js say where each is): the boats, the basodors that pull the nearest ones, their traces, gangplanks, wakes and
// spray, the stages at the harbor and in the village's cove, whoever rides, the two Koshan patrol boats that go the same round, and the jecooth in the clear water round the
// farm islands. All of it follows P.float, so what one sees is what one stands on.
//   createFerries({P,materials,quality}) -> {group,shadowGroup,addTo(W),update(dt,eye,W,frame,life),flush(),push(x,z,r),beasts,fish(),lamps,stats,dispose()}
import * as THREE from 'three';
import {FERRY,FERRYMAN,BENCHES,ferryAt,placeOn,fromBoat,lineOf} from './ferry.js';
import {STAGE,DECK,isleOf} from './isles.js';
import * as K from '../assets/aritor-isles.js';
import {patrolBoat} from '../assets/aritor-boats.js';
import {citySign} from '../assets/aritor-props.js';
import {lifeParts,poseParts,partMatrices} from '../assets/aritor-life.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {LIGHT,NOISE,BODY_DEFS} from '../island/light.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {hash2,mulberry32} from '../lib/rng.js';

const FAR=5200,PULL=460,CLOSE=170,TEAM=[[13.2,-1.1],[20.6,1.2]],BEAST=1.2,WAKES=3,ROWS=30,ACROSS=8,FISH=12;

export function createFerries({P,materials,quality='high'}){
  const detail={low:0.6,medium:1,high:1.3}[quality]??1,F=P.float,LINE=P.ferry,N_BOATS=F?.boats.length;if(!F||!LINE)return null;
  const group=new THREE.Group(),shadowGroup=new THREE.Group(),wet=new THREE.Group(),own=[],keep=o=>(own.push(o),o),stats={near:0,riders:0,fish:0};group.name='ferries';
  const still=o=>{o.matrixAutoUpdate=false;return o},made=new Map(),geo=(key,make)=>{let g=made.get(key);if(!g)made.set(key,g=keep(make()));return g};
  const M4=new THREE.Matrix4(),q4=new THREE.Quaternion(),v3=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),e3=new THREE.Euler(0,0,0,'YXZ'),scale=new THREE.Vector3();
  const set=(m,x,y,z,yaw,pitch=0,roll=0,s=one)=>{m.matrix.compose(v3.set(x,y,z),q4.setFromEuler(e3.set(pitch,yaw,roll)),s);m.matrixWorldNeedsUpdate=true};
  const pair=(shade=true)=>{const m=still(new THREE.Mesh(undefined,materials.solid)),s=shade?still(new THREE.Mesh(undefined,materials.shadow)):null;m.visible=false;group.add(m);if(s){s.visible=false;shadowGroup.add(s)}return {m,s,lod:-1}};
  // levels are made one a frame, plainest first, and the finest that stands is shown
  let build=1;const levels={ferry:l=>K.lakeFerry({lod:l}),patrol:l=>patrolBoat({seed:4,lod:l})};
  const wear=(o,kind,want)=>{let l=want;while(l>=0&&l<3&&!made.has(kind+l))l++;if(!made.has(kind+want)&&build-->0)l=want;if(l>2){o.m.visible=false;return}if(l!==o.lod){o.lod=l;o.m.geometry=geo(kind+l,()=>levels[kind](l))}
    if(o.s&&!o.s.geometry.attributes.position){o.s.geometry=geo(kind+1,()=>levels[kind](1))}};

  const boats=F.boats.map(b=>({b,...pair(),plank:still(new THREE.Mesh(undefined,materials.solid)),d:1e9,crew:[],leg:-1}));for(const o of boats){o.plank.visible=false;group.add(o.plank)}
  let yonder=null,away=0;   // the boats far off are one draw
  const patrols=[0.5,3.5].map(k=>({k,at:{y:0},...pair(),d:1e9,crew:[]}));

  /* ---------- the stages at the piers' heads, up and down with the tide ---------- */
  const stages=[{...LINE.stage,key:'y.harbor'},...P.cove?.stages||[]].map(S=>({S,stage:still(new THREE.Group()),shade:still(new THREE.Group()),ramp:still(new THREE.Mesh(undefined,materials.solid))}));for(const q of stages){group.add(q.stage);shadowGroup.add(q.shade)}
  function*harbor(){const g=geo('stage',()=>K.ferryStage({way:false}));for(const {stage,shade} of stages)for(const [to,mat] of [[stage,materials.solid],[shade,materials.shadow]])to.add(still(new THREE.Mesh(g,mat)));yield;
    const r=geo('ramp',()=>K.ferryRamp({}));for(const {ramp} of stages){ramp.geometry=r;group.add(ramp)}yield;
    for(const {S,stage} of stages){const own=S.key==='y.harbor',sign=still(new THREE.Mesh(geo('sign'+S.key,()=>citySign({key:S.key,form:own?'painted':'stop'})),materials.solid));set(sign,2.3,DECK,STAGE.out-STAGE.d/2+0.5,own?0:Math.PI,0,0,scale.setScalar(own?1.1:1));stage.add(sign);yield}
    geo('plank',()=>K.ferryPlank({}));for(const o of boats)o.plank.geometry=made.get('plank')}
  const jobs=[harbor()];

  /* ---------- basodors: every one posed by itself, each part of them all one draw ---------- */
  const herd=2*2,bodies=[];let parts=null,rope=null,plainly=null;const mats=[],beasts=Array.from({length:herd},()=>({g:{visible:false,matrix:new THREE.Matrix4()}}));
  jobs.push((function*(){geo('pair',()=>K.ferryTraces({}));rope=still(new THREE.InstancedMesh(made.get('pair'),materials.solid,2));rope.frustumCulled=false;rope.count=0;group.add(rope);yield;
    parts=lifeParts('basodor',{seed:3});yield;for(const p of parts){const m=still(new THREE.InstancedMesh(p.geometry,materials.solid,herd));m.frustumCulled=false;m.count=0;group.add(m);bodies.push(m)}yield;
    // farther off one plain shape does
    const low=lifeParts('basodor',{seed:3,lod:1}),rest=partMatrices(low,poseParts(low,1,{speed:0.6}));plainly=still(new THREE.InstancedMesh(geo('beast',()=>mergeGeometries(low.map((p,i)=>p.geometry.clone().applyMatrix4(rest[i])))),materials.solid,N_BOATS*2));plainly.frustumCulled=false;plainly.count=0;group.add(plainly)})());
  const spot={};
  // beast i of boat b: ahead of the bow along the line it follows, over to the lake's side where a stage is near
  const beastAt=(b,i,t)=>{const [ahead,aside]=TEAM[i],near=b.at>=0?1:smoothstep(60,12,b.off),lag=b.at>=0?0.75:1;placeOn(lineOf(P,b.k),b.s+ahead*lag+(1-lag)*8.3,spot);
    const o=aside*(1-near*0.6)-b.side*near*2.4+Math.sin(t*0.31+i*2+b.k)*0.35,c=Math.cos(spot.yaw),s=Math.sin(spot.yaw);spot.x+=c*o;spot.z-=s*o;spot.y=F.tide-1.62+Math.sin(t*0.8+i*2.1+b.k)*0.10;spot.yaw+=Math.sin(t*0.23+i*1.7+b.k)*0.05;return spot};

  /* ---------- wakes: ribbons of foam laid on the lake behind each hull and beast ---------- */
  const N=WAKES*ROWS*(ACROSS+1),wg=keep(new THREE.BufferGeometry()),wp=new THREE.BufferAttribute(new Float32Array(N*3),3),wd=new THREE.BufferAttribute(new Float32Array(N*4),4);
  {const idx=[];for(let w=0;w<WAKES;w++)for(let j=0;j<ROWS-1;j++)for(let i=0;i<ACROSS;i++){const a=w*ROWS*(ACROSS+1)+j*(ACROSS+1)+i,b=a+ACROSS+1;idx.push(a,b,a+1,a+1,b,b+1)}wg.setIndex(idx);wg.setAttribute('position',wp);wg.setAttribute('wake',wd);wp.setUsage(THREE.DynamicDrawUsage);wd.setUsage(THREE.DynamicDrawUsage)}
  let foam=null;
  const lay=(w,b,speed)=>{const P_=wp.array,D=wd.array,L=lineOf(P,b.k),V=clamp(speed/L.speed,0,1);
    for(let j=0;j<ROWS;j++){const u=j/(ROWS-1),back=-8.6+Math.pow(u,1.5)*95;placeOn(L,b.s-back,spot);
      // (while it is off its line, as a patrol is, so is its wake)
      const off=b.lane||0,c=Math.cos(spot.yaw),s=Math.sin(spot.yaw),half=(back<-5?lerp(0.5,2.4,(back+8.6)/3.6):2.9)+Math.max(0,back)*0.17+0.9;
      for(let i=0;i<=ACROSS;i++){const v=i/ACROSS*2-1,o=v*half+off,k=(w*ROWS+j)*(ACROSS+1)+i;P_[k*3]=spot.x+c*o;P_[k*3+1]=F.tide;P_[k*3+2]=spot.z-s*o;D[k*4]=v;D[k*4+1]=back;D[k*4+2]=V*(1-u)*(1-u*0.3);D[k*4+3]=half}}};
  const bare=w=>{const D=wd.array;for(let k=w*ROWS*(ACROSS+1),e=k+ROWS*(ACROSS+1);k<e;k++)D[k*4+2]=0};
  const foamOf=W=>{const U=W.ocean.U,m=keep(new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:U,defines:{...BODY_DEFS},transparent:true,depthTest:false,depthWrite:false,vertexShader:`in vec4 wake;uniform sampler2D uD0,uD1;uniform vec3 uCamPos;out vec3 vP;out vec4 vW;out vec2 vQ;
void main(){vec3 p=position;vQ=p.xz;vec3 a=textureLod(uD0,p.xz/173.0,0.0).xyz+textureLod(uD1,p.xz/41.0,0.0).xyz;p+=a*vec3(1.0,1.0,1.0);p.y+=0.02;vP=p;vW=wake;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`,
    fragmentShader:`precision highp sampler2DShadow;layout(location=0) out vec4 o;${NOISE}${LIGHT}
uniform sampler2D uDepth,uFoam;uniform vec2 uRes;in vec3 vP;in vec4 vW;in vec2 vQ;
void main(){if(vW.z<0.004||texture(uDepth,gl_FragCoord.xy/uRes).r<gl_FragCoord.z)discard;
  float x=abs(vW.x)*vW.w,b=vW.y,arm=2.75+max(b,0.0)*0.17,age=clamp(b/86.0,0.0,1.0);
  vec4 fa=texture(uFoam,vQ/7.5),fb=texture(uFoam,vQ.yx/3.1+0.3-uTime*0.02);float lace=fa.r*0.65+fb.r*0.5,fine=fa.g*0.5+fb.g*0.6;
  // two arms spreading from the bow, and the churned water between them that closes behind the stern
  float w=0.35+age*1.6,edge=exp(-pow((x-arm)/w,2.0))*(1.0-age*0.75)*smoothstep(-7.5,-4.0,b),mid=smoothstep(2.9,1.1,x)*smoothstep(4.0,9.0,b)*exp(-max(b-7.0,0.0)*0.045),bow=smoothstep(-4.6,-7.2,b)*smoothstep(-8.6,-7.3,b)*smoothstep(2.4,0.9,x);
  float k=max(max(edge,mid*0.95),bow)*vW.z*1.15,fo=smoothstep(1.02-k,1.30-k*0.6,lace*0.75+fine*0.35+0.12);
  vec3 c=vec3(0.86,0.90,0.92)*(uSunCol*max(uSunDir.y,0.05)*cloudShade(vP)*sunVis(vP,vec3(0.0,1.0,0.0),ign(gl_FragCoord.xy))*0.9+skyLight(vec3(0.0,1.0,0.0))*0.95)*(0.62+0.38*fine);
  float d=length(uCamPos-vP);o=vec4(min(c,vec3(60.0)),fo*0.85*smoothstep(900.0,300.0,d));}`}));
    foam=still(new THREE.Mesh(wg,m));foam.frustumCulled=false;foam.renderOrder=5;wet.add(foam)};

  /* ---------- spray at the bow and where the great fins break the surface ---------- */
  const DROPS=quality==='low'?40:90,sg=keep(new THREE.BufferGeometry()),sp=new THREE.BufferAttribute(new Float32Array(WAKES*DROPS*3),3),sa=new THREE.BufferAttribute(new Float32Array(WAKES*DROPS*2),2),rnd=mulberry32(77),drops=Array.from({length:WAKES*DROPS},()=>({age:9,life:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:0.1}));
  sg.setAttribute('position',sp);sg.setAttribute('dat',sa);sp.setUsage(THREE.DynamicDrawUsage);sa.setUsage(THREE.DynamicDrawUsage);
  const su={uPx:{value:700},uAir:{value:new THREE.Color(0.8,0.85,0.9)}},sm=keep(new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:su,transparent:true,depthWrite:false,vertexShader:`uniform float uPx;in vec2 dat;out float vA;void main(){vec4 v=viewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*v;float s=projectionMatrix[1][1]*uPx*dat.x/max(-v.z,0.5);gl_PointSize=clamp(s,1.0,60.0);vA=dat.y*min(1.0,s);if(vA<0.004)gl_Position=vec4(2.0,2.0,2.0,1.0);}`,
    fragmentShader:`layout(location=0) out vec4 o;uniform vec3 uAir;in float vA;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;o=vec4(uAir,vA*(1.0-r*r));}`})),mist=still(new THREE.Points(sg,sm));mist.frustumCulled=false;mist.visible=false;group.add(mist);
  const splash=(dt,near,t)=>{let any=false;
    for(let i=0;i<drops.length;i++){const d=drops[i],o=near[i/DROPS|0];d.age+=dt;
      if(d.age>d.life&&o&&o.b.speed>1.5&&o.d<160){const b=o.b,V=b.speed/lineOf(P,b.k).speed,kind=i%5,s=rnd()<0.5?-1:1;d.age=rnd()*0.1;d.life=0.45+rnd()*0.6;
        if(kind<2||!parts){const [x,z]=fromBoat(b,s*(0.25+rnd()*1.3),-8.3+rnd()*2.2);d.x=x;d.z=z;d.y=F.tide+0.12;const [ox,oz]=fromBoat(b,s,0);d.vx=(ox-b.x)*(0.8+rnd()*1.8)-Math.sin(b.yaw)*b.speed*0.55;d.vz=(oz-b.z)*(0.8+rnd()*1.8)-Math.cos(b.yaw)*b.speed*0.55;d.vy=(0.9+rnd()*2.2)*V;d.s=0.05+rnd()*rnd()*0.34}
        else{const q=beastAt(b,kind&1,t),u=(kind<4?0.9:0.4)+rnd()*3.4,c=Math.cos(q.yaw),n=Math.sin(q.yaw),lz=-1.2+rnd()*1.6;d.x=q.x+c*s*u+n*lz;d.z=q.z-n*s*u+c*lz;d.y=F.tide+0.05;d.vx=c*s*0.7-n*b.speed*0.4;d.vz=-n*s*0.7-c*b.speed*0.4;d.vy=(0.5+rnd()*1.7)*V;d.s=0.05+rnd()*rnd()*0.28}}
      const live=d.age<d.life;if(live){d.vy-=6.5*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;any=true}
      sp.array[i*3]=d.x;sp.array[i*3+1]=d.y;sp.array[i*3+2]=d.z;sa.array[i*2]=d.s*(0.6+d.age);sa.array[i*2+1]=live?0.55*Math.sin(Math.min(1,d.age/d.life)*Math.PI):0}
    mist.visible=any;if(any)sp.needsUpdate=sa.needsUpdate=true};

  /* ---------- lanterns ---------- */
  const lamps=boats.flatMap(o=>K.FERRY_LAMPS.map(l=>Object.assign([0,-999,0,1.1],{moves:true,o,l})));
  for(const {S} of stages){const c=Math.cos(S.yaw),s=Math.sin(S.yaw);for(const x of [-1,1]){const lx=x*(STAGE.w/2-1.03),lz=STAGE.out-STAGE.d/2+0.4;lamps.push(Object.assign([S.x+lx*c+lz*s,3.14,S.z-lx*s+lz*c,1.1],{moves:true}))}}

  /* ---------- whoever rides: the same for everybody, by the boat and the leg of its round ---------- */
  const board=(o,life,W)=>{const b=o.b,n=lineOf(P,b.k).legs.length,leg=b.at>=0?b.at:(b.next+n-1)%n,night=W?.state?.night??0;
    if(!o.crew.length){const m=life.actor({id:'ferryman'+b.k,kind:'sailor',seed:0.13+b.k*0.071});m.seat=null;m.arms=null;o.crew.push(m)}
    if(leg!==o.leg||o.dark!==night>0.6){o.leg=leg;o.dark=night>0.6;while(o.crew.length>1)o.crew.pop().remove();
      for(const [i,s] of BENCHES.entries()){const u=hash2(b.k*17+leg,i*5+3,71);if(u>(o.dark?0.12:0.42))continue;const a=life.actor({id:`rider${b.k}.${leg}.${i}`,kind:u<0.10?'pauper':u<0.24?'farmhand':u<0.33?'townswoman':'porter',seed:(u*37.7+i*0.137)%1});a.seat=s;a.i=i;a.arms=null;a.bench=true;a.clip='sit';o.crew.push(a)}}
    for(const a of o.crew){const s=a.seat||FERRYMAN;[a.x,a.z]=fromBoat(b,s.lx,s.lz);a.on=!(a.seat&&life.seatTaken?.(a.x,a.z));a.yaw=b.yaw+(a.seat?s.yaw:s.yaw+Math.PI);if(!a.seat)a.clip='guard'}};
  const ashore=o=>{for(const a of o.crew)a.remove();o.crew.length=0;o.leg=-1};
  const watch=(o,life)=>{if(!o.crew.length)for(let i=0;i<3;i++)o.crew.push(life.actor({id:`patrol${o.k}.${i}`,kind:'guard',seed:0.21+i*0.23}));
    for(const [i,a] of o.crew.entries()){const [lx,lz,yaw]=[[-0.9,-3.2,0.5],[0.9,1.2,-1.4],[0.1,5.9,0]][i];[a.x,a.z]=fromBoat(o.at,lx,lz);a.yaw=o.at.yaw+yaw;a.clip='guard';a.lift=o.at.y+[1.05,0.95,1.25][i]-(F.at(a.x,a.z)??P.heightAt(a.x,a.z))}};

  /* ---------- jecooth ---------- */
  const fins=[],shoal=Array.from({length:FISH},()=>({x:0,y:-99,z:0,yaw:0,on:false}));let fish=null,home=null,look=0;
  jobs.push((function*(){fish=lifeParts('jecooth',{seed:1});yield;for(const p of fish){const m=still(new THREE.InstancedMesh(p.geometry,materials.solid,FISH));m.frustumCulled=false;m.count=0;group.add(m);fins.push(m)}})());
  const waters=eye=>{   // the edge of the mat, the stages and the open holes nearest to the eye
    const I=F.isleAt(eye.x,eye.z)||P.isles.find(q=>Math.hypot(q.x-eye.x,q.z-eye.z)<q.r*1.05+60);if(!I)return null;const L=isleOf(I),x=eye.x-I.x,z=eye.z-I.z,out=[];
    for(const h of L.holes)out.push({x:h.x,z:h.z,r:h.r*0.62,hole:true});for(const o of L.landings){for(const q of [-1,1]){const [a,b]=o.at(q*(o.ferry?4.6:3.3),o.ferry?2.7:3.4);out.push({x:a,z:b,r:1.5})}}
    const a=(Math.atan2(z,x)+TAU)%TAU;for(let i=-2;i<=2;i++){const w=Math.round((a+i*9/Math.max(20,L.R))*L.R/9)*9/L.R,e=L.edge(((w%TAU)+TAU)%TAU)+4.4;out.push({x:Math.cos(w)*e,z:Math.sin(w)*e,r:2.3})}
    return {I,list:out.map(o=>({...o,d:Math.hypot(o.x-x,o.z-z)})).filter(o=>o.d<48&&(o.hole||L.dist(o.x,o.z)<-1.7)).sort((p,q)=>p.d-q.d).slice(0,4)}};
  function swim(t,eye){
    if(look--<=0){look=30;home=waters(eye)}let n=0;stats.fish=0;for(const f of shoal)f.on=false;
    if(!home||!home.list.length||fins.length!==fish?.length){for(const m of fins){m.count=0;m.visible=false}return}
    for(let i=0;i<FISH;i++){const c=home.list[i%home.list.length],f=shoal[i],v=0.10+hash2(i,3)*0.10,dir=i&1?1:-1,a=dir*t*v/Math.max(0.6,c.r)*3.2+i*2.4,r=c.r*(0.55+0.4*Math.sin(t*0.13+i*1.9)),dr=c.r*0.4*Math.cos(t*0.13+i*1.9)*0.13;
      f.x=home.I.x+c.x+Math.cos(a)*r;f.z=home.I.z+c.z+Math.sin(a)*r;f.y=F.tide-0.26-hash2(i,9)*0.42+Math.sin(t*0.4+i)*0.08;const w=dir*v/Math.max(0.6,c.r)*3.2*r,dx=-Math.sin(a)*w+Math.cos(a)*dr,dz=Math.cos(a)*w+Math.sin(a)*dr;f.yaw=Math.atan2(-dx,-dz);f.on=true;
      partMatrices(fish,poseParts(fish,t+i*1.7,{speed:0.35}),mats);M4.compose(v3.set(f.x,f.y,f.z),q4.setFromEuler(e3.set(0,f.yaw,0)),scale.setScalar(1.1+hash2(i,5)*0.6));fins.forEach((m,j)=>m.setMatrixAt(n,mats[j].premultiply(M4)));n++}
    for(const m of fins){m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true}stats.fish=n}

  const near=[];
  const api={
    group,shadowGroup,lamps,beasts,stats,
    addTo(W){W.scene.add(group);W.shadowScene.add(shadowGroup);W.wet.add(wet);W.movingLamps=lamps;foamOf(W)},
    // how far a boat at (x,z) must stand aside for a ferry within r, or null (the lake's other boats give way: places.js)
    push(x,z,r=30){for(const o of boats)if(Math.abs(o.b.x-x)<r&&Math.abs(o.b.z-z)<r){const dx=x-o.b.x,dz=z-o.b.z,d=Math.hypot(dx,dz)||1;if(d<r)return [dx/d*(r-d),dz/d*(r-d)]}return null},
    update(dt,eye,W,frame,life){
      build=1;while(jobs.length&&!frame?.spent){if(jobs[0].next().done)jobs.shift();if(frame&&frame.left()<=0)break}
      near.length=0;const time=F.sec;
      for(const o of boats){const b=o.b,d=o.d=Math.hypot(b.x-eye.x,b.z-eye.z);if(d>FAR){o.m.visible=o.s.visible=o.plank.visible=false;if(o.crew.length)ashore(o);continue}
        wear(o,'ferry',d<62*detail?0:d<330*detail?1:2);const y=b.y-FERRY.deck;if(o.lod===2){
          yonder??=(()=>{const m=still(new THREE.InstancedMesh(geo('ferry2',()=>levels.ferry(2)),materials.solid,N_BOATS));m.frustumCulled=false;group.add(m);return m})();
          o.m.visible=false;yonder.setMatrixAt(away++,M4.compose(v3.set(b.x,y,b.z),q4.setFromEuler(e3.set(0,b.yaw,0)),scale.setScalar(1)))}
        else if(o.lod>=0){o.m.visible=true;set(o.m,b.x,y,b.z,b.yaw)}
        if(o.s.visible=d<150&&!!o.s.geometry.attributes.position)set(o.s,b.x,y,b.z,b.yaw);
        // the plank stands against the rail under way, and comes down onto the stage
        if(o.plank.visible=d<240&&!!o.plank.geometry.attributes.position){const [x,z]=fromBoat(b,b.side*(FERRY.w/2-0.06),0),up=(1-b.plank)*1.42+b.plank*Math.atan2(DECK+F.tide-b.y,1.75);set(o.plank,x,b.y+0.05,z,b.yaw+(b.side>0?0:Math.PI),0,up)}
        if(d<PULL)near.push(o);if(life&&d<CLOSE*0.55)board(o,life,W);else if(o.crew.length)ashore(o)}
      if(yonder){yonder.count=away;yonder.visible=away>0;yonder.instanceMatrix.needsUpdate=true}away=0;
      near.sort((a,b)=>a.d-b.d);stats.near=near.length;
      for(const o of patrols){const b=ferryAt(P,o.k,F.day,o.at);b.k=o.k;const lane=-b.side*13.5*(b.at>=0?1:smoothstep(230,50,b.off)),c=Math.cos(b.yaw),s=Math.sin(b.yaw);b.lane=lane;b.x+=c*lane;b.z-=s*lane;b.y=F.tide+0.05*Math.sin(time*0.9+o.k);
        const d=o.d=Math.hypot(b.x-eye.x,b.z-eye.z);wear(o,'patrol',d<90*detail?0:d<420*detail?1:2);o.m.visible=o.lod>=0;const roll=Math.sin(time*0.7+o.k)*0.02;set(o.m,b.x,b.y,b.z,b.yaw,0,roll);if(o.s.visible=d<130&&!!o.s.geometry.attributes.position)set(o.s,b.x,b.y,b.z,b.yaw,0,roll);
        if(life&&d<CLOSE*0.45)watch(o,life);else if(o.crew.length)ashore(o)}
      // the pairs that pull: two boats' in full, the others' plain
      for(const q of beasts)q.g.visible=false;let n=0,m=0;
      if(parts&&bodies.length===parts.length){
        near.forEach((o,r)=>{const full=r<2&&o.d<CLOSE;for(let i=0;i<2;i++){const q=beastAt(o.b,i,time);M4.compose(v3.set(q.x,q.y,q.z),q4.setFromEuler(e3.set(0,q.yaw,0)),scale.setScalar(BEAST));
            if(full){partMatrices(parts,poseParts(parts,time+i*2.7+o.b.k,{speed:0.12+0.75*o.b.speed/lineOf(P,o.b.k).speed}),mats);bodies.forEach((g,j)=>g.setMatrixAt(n,mats[j].premultiply(M4)));const B=beasts[n];B.g.visible=true;B.g.matrix.copy(M4);n++}
            else if(plainly&&m<N_BOATS*2)plainly.setMatrixAt(m++,M4)}
          // the traces run from the bow to the second beast's collar, and on to the first's
          if(full&&rope){const [x,z]=fromBoat(o.b,0,-8.3),q=beastAt(o.b,1,time),dx=q.x+Math.sin(q.yaw)*-1.3-x,dz=q.z-Math.cos(q.yaw)*1.3-z;M4.compose(v3.set(x,o.b.y-FERRY.deck,z),q4.setFromEuler(e3.set(0,Math.atan2(-dx,-dz),0)),scale.set(1,1,Math.hypot(dx,dz)));rope.setMatrixAt(r,M4)}});
        const ropes=near.filter((o,r)=>r<2&&o.d<CLOSE).length;for(const g of bodies){g.count=n;g.visible=n>0;g.instanceMatrix.needsUpdate=true}if(rope){rope.count=ropes;rope.visible=ropes>0;rope.instanceMatrix.needsUpdate=true}if(plainly){plainly.count=m;plainly.visible=m>0;plainly.instanceMatrix.needsUpdate=true}}
      // foam behind the nearest, patrols too
      const trail=[...near,...patrols.filter(o=>o.d<PULL).map(o=>({b:o.at,d:o.d}))].sort((a,b)=>a.d-b.d);let any=false;for(let w=0;w<WAKES;w++){const o=trail[w];if(o&&o.b.speed>0.3){lay(w,o.b,o.b.speed);any=true}else bare(w)}if(foam){foam.visible=any;if(any)wp.needsUpdate=wd.needsUpdate=true}
      const nt=W?.night??0;su.uAir.value.setRGB(0.78,0.83,0.88).multiplyScalar(1-0.97*nt);splash(Math.min(dt||0,0.05),near,time);
      // stage, ramp and lanterns
      for(const {S,stage,shade,ramp} of stages){const top=S.top,low=DECK+F.tide,run=STAGE.out-STAGE.d/2,by=Math.hypot(S.x-eye.x,S.z-eye.z)<1400;stage.visible=shade.visible=ramp.visible=by;if(!by)continue;for(const g of [stage,shade]){set(g,S.x,F.tide,S.z,S.yaw)}if(ramp.parent){set(ramp,S.x,top,S.z,S.yaw,Math.atan2(top-low,run),0,scale.set(1,1,Math.hypot(run,top-low)))}}
      for(const l of lamps)if(l.o){const [x,z]=fromBoat(l.o.b,l.l[0],l.l[2]);l[0]=x;l[1]=l.o.b.y-FERRY.deck+l.l[1];l[2]=z}else l[1]=3.14+F.tide;
      swim(time,eye);
    },
    flush(){while(jobs.length)if(jobs[0].next().done)jobs.shift();for(const k of ['ferry','patrol'])for(let l=2;l>=0;l--)geo(k+l,()=>levels[k](l))},
    // the jecooth about the eye; beasts are the basodors in full, for nature.js
    fish:()=>shoal.filter(f=>f.on),
    dispose(){for(const o of [...boats,...patrols])ashore(o);for(const o of own)o.dispose();for(const m of [...bodies,...fins,rope,plainly,yonder])m?.dispose?.();for(const g of [group,shadowGroup,wet])g.removeFromParent()},
  };
  return api;
}
