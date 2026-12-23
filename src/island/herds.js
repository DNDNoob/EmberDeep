// Animals with a mind of their own: humpbacks far out beyond the reef, a dolphin pod in the lagoon, ghost crabs on the sand and jungle fowl at the
// forest edge. Each is moved here on the CPU once a frame; its limbs, spine and wings are bent in the vertex shader. Blows and splashes are puffs of spray.
import * as THREE from 'three';
import {HEAD} from './gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from './light.js';
import {whale,dolphin,crab,fowl} from '../assets/island-fauna.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,smoothstep as ss} from '../lib/math.js';
import {DOOR} from './terrain-gen.js';

// per animal: iA place and yaw; iB limb clock, effort, reach (peck or tail lift), size; iC pitch, roll, height of the wave the spine rides, distance past its crest
const BEND={   // the GLSL twins of BEAT in island-fauna.js
  whale:'float q=clamp((p.z+2.0)/8.5,0.0,1.0);p.y+=sin(t-p.z*0.28)*q*q*0.95*k+sin(t*0.5)*abs(aux.y)*0.35;float e=clamp((p.z-0.5)/6.0,0.0,1.0);p.y+=iB.z*e*e*4.2;p.z-=iB.z*e*e*1.6;',
  dolphin:'float q=clamp((p.z+0.4)/1.65,0.0,1.0);p.y+=sin(t-p.z*1.5)*q*q*0.20*k;',
  crab:'if(aux.x!=0.0){float f=t+abs(aux.x)*1.9+(aux.x>0.0?1.6:0.0);p.y+=max(0.0,sin(f))*0.012*aux.y*k;p.x+=cos(f)*0.012*aux.y*k;}',
  fowl:'if(aux.x!=0.0){float f=t+(aux.x>0.0?3.14159:0.0),q=abs(aux.x);p.z-=cos(f)*0.075*q*k;p.y+=max(0.0,sin(f))*0.045*q*k;}p.z-=sin(t*2.0)*0.020*aux.y*k;float a=iB.z*aux.y*2.15,ca=cos(a),sa=sin(a);vec2 d=p.yz-vec2(0.300,-0.115);d*=mix(1.0,1.18,iB.z*aux.y);p.yz=vec2(0.300,-0.115)+vec2(d.x*ca+d.y*sa,d.y*ca-d.x*sa);',
};
const WAVE={whale:7.5,dolphin:4};
const VS=k=>`uniform float uTime;in vec3 color;in vec4 aux,iA,iB,iC;out vec3 vP,vN,vC;flat out float vK;
void main(){float t=iB.x,k=iB.y;vec3 p=position,n=normal;${BEND[k]}p*=iB.w;float x;
  ${WAVE[k]?`{float s=-p.z,u=(iC.w+s)/${WAVE[k].toFixed(1)},g=iC.z*exp(-u*u),m=-2.0*u/${WAVE[k].toFixed(1)}*g,c=inversesqrt(1.0+m*m),d=m*c;float y=p.y;p.y=g+y*c;p.z=-(s-y*d);n=vec3(n.x,n.y*c-n.z*d,n.z*c+n.y*d);}`:''}
  float cp=cos(iC.x),sp=sin(iC.x),cr=cos(iC.y),sr=sin(iC.y),cy=cos(iA.w),sy=sin(iA.w);
  mat3 R=mat3(cy,0.0,sy,0.0,1.0,0.0,-sy,0.0,cy)*mat3(1.0,0.0,0.0,0.0,cp,sp,0.0,-sp,cp)*mat3(cr,sr,0.0,-sr,cr,0.0,0.0,0.0,1.0);x=0.0;
  vP=iA.xyz+R*p;vN=R*n;vC=color;vK=aux.w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FS=`${NOISE}${LIGHT}in vec3 vP,vN,vC;flat in float vK;void main(){vec3 V=normalize(uCamPos-vP),N=normalize(vN);if(dot(N,V)<0.0)N=-N;float vis=sunVis(vP,N,ign(gl_FragCoord.xy))*cloudShade(vP);vec3 dn=vP.y<0.0?exp(vec3(0.62,0.070,0.044)*vP.y*1.15):vec3(1.0);
  vec3 c=shade(vC*dn,N,V,vK>3.5?0.22:0.72,vK>3.5?0.030:0.035,1.0,vis);o=vec4(min(haze(c,vP),vec3(200.0)),1.0);}`;
const MISTV=`uniform float uTime;uniform vec3 uCamPos,uWindV;in vec4 iA,iB,iC;out vec2 vS;out vec3 vP;out float vA;flat out float vR;void main(){float t=uTime-iA.w,a=t/iC.x;float on=step(0.0,t)*step(a,1.0);float g=iC.y;
  vec3 c=iA.xyz+iB.xyz*(1.0-exp(-t*iC.z))/iC.z+uWindV*vec3(1.6,0.0,1.6)*t*(1.0-g)*min(t,1.0);c.y-=4.9*t*t*g;float z=iB.w*(1.0+a*mix(2.6,0.9,g));
  vec3 f=normalize(uCamPos-c),r=normalize(cross(vec3(0.0,1.0,0.0),f)),u=cross(f,r);vS=position.xy;vR=iC.w;vA=on*smoothstep(0.0,0.08,a)*(1.0-a)*(1.0-a*0.4);vP=c+(r*position.x+u*position.y)*z*on;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const MISTF=`${NOISE}${LIGHT}in vec2 vS;in vec3 vP;in float vA;flat in float vR;void main(){float r=length(vS);if(r>1.0||vA<=0.0)discard;float n=ifb(vS*2.3+vR*37.0),a=smoothstep(1.0,0.10,r+(n-0.42)*1.5)*vA*0.8;a*=smoothstep(-0.4,0.3,vP.y);if(a<0.004)discard;float m=max(dot(normalize(vP-uCamPos),uSunDir),0.0);
  vec3 c=vec3(0.90,0.94,0.97)*(uSunCol*(0.42+1.3*pow(m,6.0))+skyLight(vec3(0.0,1.0,0.0))*0.95);o=vec4(haze(c,vP)*a,a);}`;

export function createHerds({light,T,scene,shadowScene,wet}){
  const r=mulberry32(77),all=[],H={events:[]},pick=(a,b)=>a+(b-a)*r();let now=0,dark=false;
  const herd=(kind,geo,n,{shade=false}={})=>{
    const g=new THREE.InstancedBufferGeometry();for(const k of ['position','normal','color','aux'])g.setAttribute(k,geo.attributes[k]);g.setIndex(geo.index);const A=['iA','iB','iC'].map(k=>{const b=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,b);return b});g.instanceCount=n;
    const vs=HEAD+VS(kind),m=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:HEAD+'layout(location=0) out vec4 o;'+FS,uniforms:light.U,defines:{...BODY_DEFS,SHTAPS:6},side:THREE.DoubleSide}));m.frustumCulled=false;scene.add(m);all.push(m);
    let d=null;if(shade){d=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:HEAD+'layout(location=0) out vec4 o;void main(){o=vec4(1.0);}',uniforms:light.U,side:THREE.DoubleSide}));d.frustumCulled=false;shadowScene.add(d);all.push(d)}
    return {show(v){m.visible=v;if(d)d.visible=v},put(i,a,b,c){A[0].setXYZW(i,...a);A[1].setXYZW(i,...b);A[2].setXYZW(i,...c)},done(){for(const b of A)b.needsUpdate=true}};
  };
  // ---- spray
  const NP=360,mg=new THREE.InstancedBufferGeometry();mg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));mg.setIndex([0,1,2,0,2,3]);
  const MA=['iA','iB','iC'].map(k=>{const b=new THREE.InstancedBufferAttribute(new Float32Array(NP*4).fill(k==='iA'?-99:1),4);b.setUsage(THREE.DynamicDrawUsage);mg.setAttribute(k,b);return b});mg.instanceCount=NP;
  const mist=new THREE.Mesh(mg,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+MISTV,fragmentShader:HEAD+'layout(location=0) out vec4 o;'+MISTF,uniforms:light.U,defines:{...BODY_DEFS},transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));mist.frustumCulled=false;mist.renderOrder=6;wet.add(mist);all.push(mist);let mp=0;
  const puff=(x,y,z,vx,vy,vz,size,life,fall,drag,wait=0)=>{MA[0].setXYZW(mp,x,y,z,now+wait);MA[1].setXYZW(mp,vx,vy,vz,size);MA[2].setXYZW(mp,life,fall,drag,r());mp=(mp+1)%NP;for(const b of MA)b.needsUpdate=true};
  const blow=(x,z,k)=>{for(let i=0;i<20;i++)puff(x+pick(-0.3,0.3),0.4,z+pick(-0.3,0.3),pick(-1.7,1.7)*k,pick(6,17)*k,pick(-1.7,1.7)*k,pick(0.45,0.95)*k,pick(2.6,4.4),0.04,2.1,i*0.035)};
  const splash=(x,z,k)=>{for(let i=0;i<46;i++){const a=r()*6.283,q=pick(0.5,3.4)*k,v=pick(1,5.5)*Math.sqrt(k);puff(x+Math.cos(a)*q,0.1,z+Math.sin(a)*q,Math.cos(a)*v,pick(3,10.5)*Math.sqrt(k),Math.sin(a)*v,pick(0.5,1.5)*k,pick(1.2,2.6),0.75,0.5,pick(0,0.22))}};
  H.splash=splash;

  // ---- whales: three crests and a dive, or once in a while a leap
  const W=[[0,1.38],[0.12,1.26],[0.065,0.64]].map(([lag,size],i)=>({a:0.4-lag,size,mode:'under',t:4+i*3.2,left:3,past:-12,x:0,y:-30,z:0,yaw:0,R:i===2?150:142+i*22,lift:0,pitch:0,roll:0,h:0,blew:false,beat:i*2}));
  const wh=herd('whale',whale(),W.length),WX=-60,WZ=408,crest=26;
  const place=w=>{w.x=WX+Math.cos(w.a)*w.R*1.35;w.z=WZ+Math.sin(w.a)*w.R*0.40;const dx=-Math.sin(w.a)*w.R*1.35,dz=Math.cos(w.a)*w.R*0.40;w.yaw=Math.atan2(dx,-dz);w.per=Math.hypot(dx,dz)};
  W.forEach(place);
  H.breach=(i=0)=>{const w=W[i];w.mode='leap';w.t=0;w.out=w.in=false};
  const stepWhale=(w,dt)=>{
    w.t-=dt;w.beat+=dt*1.5;const v=2.3;
    if(w.mode==='under'){w.a+=v*2.2*dt/(w.per||150);place(w);w.y=-30;if(w.t<0){if(r()<0.34){w.mode='leap';w.t=0;w.out=w.in=false}else{w.mode='roll';w.left=3+(r()*2|0);w.past=-14}}return}
    if(w.mode==='roll'){
      w.a+=v*dt/w.per;place(w);w.past+=v*dt;w.y=-2.75*w.size;w.h=2.35*w.size;w.lift=0;w.pitch=0;w.roll=0;
      if(!w.blew&&w.past+4.4*w.size>-1.5){w.blew=true;blow(w.x+Math.sin(w.yaw)*4.2*w.size,w.z-Math.cos(w.yaw)*4.2*w.size,w.size)}
      const last=w.left<=1;if(last){const k=ss(0.5,9,w.past);w.pitch=-0.62*k;w.y-=k*2.2+Math.max(0,w.past-7)*0.9;w.lift=ss(1,7,w.past)*ss(17,10,w.past)}
      if(w.past>(last?22:crest/2)){w.blew=false;if(last){w.mode='under';w.t=pick(16,42);w.h=0}else{w.left--;w.past=-crest/2}}
      return;
    }
    // leap: out nearly upright, turning onto the back, down flat
    w.t+=2*dt;const t=w.t,S=w.size;w.a+=2.6*dt/w.per;place(w);w.h=0;w.lift=0;w.y=(-9.5+16.2*t-4.9*t*t)*S*0.98;w.pitch=1.18-1.05*ss(0.9,2.9,t);w.roll=2.3*ss(0.55,2.9,t);
    if(!w.out&&w.y>-6.2*S){w.out=true;splash(w.x,w.z,1.1*S)}
    if(!w.in&&t>1.7&&w.y<0.9*S){w.in=true;splash(w.x,w.z,2.3*S);splash(w.x+2,w.z,1.6*S);H.events.push({k:'breach',x:w.x,z:w.z})}
    if(t>3.1){w.mode='under';w.t=pick(12,30)}
  };
  // ---- dolphins
  const D=Array.from({length:6},(_,i)=>({lag:i*0.9+pick(0,1.6),side:(i%3-1)*2.3+pick(-0.6,0.6),past:pick(-9,9),h:2.2,size:pick(0.92,1.1),beat:i})),dh=herd('dolphin',dolphin(),D.length);let da=0.9;const DX=14,DZ=250,DA=82,DB=17;
  const stepDolphins=dt=>{da+=dt*6/70;D.forEach((d,i)=>{const a=da-d.lag/70,x=DX+Math.cos(a)*(DA+d.side),z=DZ+Math.sin(a)*(DB+d.side)+5*Math.sin(a*3),dx=-Math.sin(a)*DA,dz=Math.cos(a)*DB+15*Math.cos(a*3),q=d.past;d.past+=Math.hypot(dx,dz)*dt*6/70;
      if(q<-3&&d.past>=-3&&d.h>1.5)for(let k=0;k<4;k++)puff(x,0,z,pick(-1,1),pick(1.5,3.5),pick(-1,1),pick(0.12,0.3),pick(0.5,0.9),0.8,0.5);
      if(q<4.4&&d.past>=4.4&&d.h>1.5)for(let k=0;k<7;k++)puff(x+pick(-0.4,0.4),0,z+pick(-0.4,0.4),pick(-1.6,1.6),pick(2,4.6),pick(-1.6,1.6),pick(0.15,0.38),pick(0.5,1.0),0.8,0.5);
      if(d.past>9){d.past=-9-pick(0,5);d.h=r()<0.45?pick(2.1,2.7):1.35}
      d.x=x;d.z=z;dh.put(i,[x,-1.42,z,Math.atan2(dx,-dz)],[d.beat+now*5.5,0.8,0,d.size],[0,0,d.h,d.past])});dh.done()};
  // ---- crabs: sidle about, bolt from a walker and drop into a burrow
  const sandy=(x,z)=>{const h=T.heightAt(x,z);return h>0.42&&h<1.75&&T.read(T.rockShore,x,z)<0.3&&T.slopeAt(x,z)<0.3&&Math.hypot(x-DOOR.x,z-DOOR.z)>1.5};
  const C=[];for(let q=0;q<5000&&C.length<30;q++){const x=pick(-88,72),z=pick(88,132);if(sandy(x,z))C.push({x,z,hx:x,hz:z,tx:x,tz:z,yaw:r()*6.28,t:pick(0,5),sink:0,beat:0,go:0,size:pick(1.25,1.8),down:0})}
  const ch=herd('crab',crab(),Math.max(1,C.length),{shade:true});
  const stepCrabs=(dt,eye)=>{C.forEach((c,i)=>{
      const dx=c.x-eye.x,dz=c.z-eye.z,d=Math.hypot(dx,dz)||1;c.t-=dt;
      if(d<3.4&&eye.y-T.heightAt(eye.x,eye.z)<4&&!c.down){c.down=1;const a=Math.atan2(dz,dx)+pick(-0.6,0.6),L=pick(1.0,2.2);c.tx=c.x+Math.cos(a)*L;c.tz=c.z+Math.sin(a)*L;if(!sandy(c.tx,c.tz)){c.tx=c.x;c.tz=c.z}c.fast=1}
      const gx=c.tx-c.x,gz=c.tz-c.z,g=Math.hypot(gx,gz),sp=c.fast?2.1:0.32;
      if(g>0.03){const s=Math.min(g,sp*dt);c.x+=gx/g*s;c.z+=gz/g*s;c.beat+=s*(c.fast?46:75);c.go=Math.min(1,c.go+dt*9);let w=Math.atan2(gz,gx)-c.yaw;w=Math.atan2(Math.sin(w),Math.cos(w));if(Math.abs(w)>Math.PI/2)w-=Math.PI*Math.sign(w);c.yaw+=w*Math.min(1,dt*12)}
      else{c.go=Math.max(0,c.go-dt*7);if(c.down){c.sink=Math.min(1,c.sink+dt*2.6);if(d>6.5&&c.sink>=1&&(c.wait=(c.wait??pick(3,9))-dt)<0){c.down=0;c.fast=0;c.wait=undefined;c.t=2}}else{c.sink=Math.max(0,c.sink-dt*0.9);if(c.t<0){c.t=pick(1.5,8);const a=r()*6.28,L=pick(0.2,1.3),x=c.hx+Math.cos(a)*L,z=c.hz+Math.sin(a)*L;if(sandy(x,z)){c.tx=x;c.tz=z}}}}
      ch.put(i,[c.x,T.heightAt(c.x,c.z)-0.085*c.sink*c.size,c.z,c.yaw],[c.beat,c.go,0,c.sink>=1?0:c.size],[0,0,0,0])});ch.done()};
  // ---- jungle fowl: a rooster and his hens, scratching about and running from feet
  const dry=(x,z)=>T.heightAt(x,z)>1.9&&T.slopeAt(x,z)<0.42&&T.read(T.wet,x,z)<0.2,F=[[],[]],flocks=[[-52,88],[40,84],[-18,62],[-97,119]];
  flocks.forEach(([cx,cz])=>{for(let i=0;i<4;i++){let x=cx,z=cz;for(let q=0;q<60;q++){x=cx+pick(-4,4);z=cz+pick(-4,4);if(dry(x,z))break}F[i?1:0].push({cx,cz,x,z,tx:x,tz:z,yaw:r()*6.28,t:pick(0,4),beat:r()*6,go:0,peck:0,want:0,size:i?pick(0.88,0.98):1.12,fast:0})}});
  const fh=[0,1].map(k=>herd('fowl',fowl(k),F[k].length,{shade:true}));
  const stepFowl=(dt,eye)=>F.forEach((L,k)=>{L.forEach((c,i)=>{
      const dx=c.x-eye.x,dz=c.z-eye.z,d=Math.hypot(dx,dz)||1;c.t-=dt;
      if(d<2.8&&!c.fast){c.fast=1;const a=Math.atan2(dz,dx)+pick(-0.7,0.7);for(let q=0;q<6;q++){const b=a+(q?pick(-1.6,1.6):0),x=c.x+Math.cos(b)*5,z=c.z+Math.sin(b)*5;if(dry(x,z)){c.tx=x;c.tz=z;break}}c.want=0;H.events.push({k:'cluck',x:c.x,z:c.z})}
      const gx=c.tx-c.x,gz=c.tz-c.z,g=Math.hypot(gx,gz);
      if(g>0.08&&c.peck<0.1){const s=Math.min(g,(c.fast?2.6:0.42)*dt),want=Math.atan2(gx,-gz);let w=want-c.yaw;w=Math.atan2(Math.sin(w),Math.cos(w));c.yaw+=w*Math.min(1,dt*(c.fast?12:5));if(Math.abs(w)<1.2){const nx=c.x+gx/g*s,nz=c.z+gz/g*s;if(dry(nx,nz)){c.x=nx;c.z=nz;c.beat+=s*(c.fast?13:19)}else{c.tx=c.x;c.tz=c.z}}c.go=Math.min(1,c.go+dt*6)*(c.fast?1:0.85)}
      else{c.go=Math.max(0,c.go-dt*6);c.fast=0;if(c.t<0){const q=r();if(q<0.6){c.want=1;c.t=pick(0.25,0.5)}else if(q<0.75){c.want=0;c.t=pick(0.5,2.2)}else{c.want=0;c.t=pick(1,3);const a=r()*6.28,L=pick(0.4,3.4),x=c.cx+Math.cos(a)*L,z=c.cz+Math.sin(a)*L;if(dry(x,z)){c.tx=x;c.tz=z}}}else if(c.want&&c.t<0.14)c.want=0.35}
      c.peck+=(c.want-c.peck)*Math.min(1,dt*11);const e=0.12,h=T.heightAt(c.x,c.z),fx=Math.sin(c.yaw),fz=-Math.cos(c.yaw);
      fh[k].put(i,[c.x,h-0.004,c.z,c.yaw],[c.beat,c.go,c.peck,c.size],[Math.atan((T.heightAt(c.x+fx*e,c.z+fz*e)-h)/e)*0.6,0,0,0])});fh[k].done()});

  H.update=(dt,t,eye,night)=>{
    now=t;dt=Math.min(dt,0.1);dark=night>0.5;
    W.forEach((w,i)=>{stepWhale(w,dt);wh.put(i,[w.x,w.y-(Math.hypot(w.x-eye.x,w.z-eye.z)**2)/12742000,w.z,w.yaw],[w.beat,w.mode==='leap'?1.3:0.55,w.lift,w.mode==='under'?0:w.size],[w.pitch,w.roll,w.h,w.past])});wh.done();
    stepDolphins(dt);stepCrabs(dt,eye);for(const f of fh)f.show(!dark);if(!dark)stepFowl(dt,eye);
  };
  H.spots=kind=>kind==='whale'?W.filter(w=>w.mode==='leap'?w.y>-3:w.mode==='roll'&&Math.abs(w.past)<6).map(w=>[w.x,Math.max(w.y,0)+1,w.z]):kind==='dolphin'?D.filter(d=>d.h>1.5&&Math.abs(d.past)<3).map(d=>[d.x,0.6,d.z]):kind==='crab'?C.filter(c=>c.sink<0.3).map(c=>[c.x,T.heightAt(c.x,c.z)+0.05,c.z]):kind==='fowl'&&!dark?[...F[0],...F[1]].map(c=>[c.x,T.heightAt(c.x,c.z)+0.3,c.z]):[];
  H.all={W,D,C,F};
  H.dispose=()=>{for(const m of all){m.geometry.dispose();m.material.dispose()}};
  return H;
}
