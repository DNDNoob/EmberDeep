// Decides what grows and lies where, from the landform alone. Returns {species:[{kind,variants,items}], colliders, cover...}; every item is
// [x,y,z,scale,yaw,seed,tiltX,tiltZ].
import {mulberry32} from '../lib/rng.js';
import {clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {makeNoise,blurGrid,HALF,POOL,FALL,DOOR,LOOKOUT,smoothLine,onLine,CRATER,VALLEY_TRAIL,TRAIL,POOL_TRAIL,STREAM} from './terrain-gen.js';

const TRAILS={trail:smoothLine(TRAIL,2),pool:smoothLine(POOL_TRAIL,2),stream:smoothLine(STREAM,4),valley:smoothLine(VALLEY_TRAIL,2)};

export async function scatter(T,maps,{seed=7,density=1,tick=async()=>{}}={}){
  const r=mulberry32(seed*31+7),{n2,fbm}=makeNoise(seed+99),M=T.M,out={},colliders=[];
  const clear=blurGrid(T.paths.map((v,i)=>Math.max(v,T.wet[i]*1.0)),M,3,2),wetN=blurGrid(T.wet.slice(),M,4,2);
  await tick();
  const add=(k,x,z,s,{y=T.heightAt(x,z),yaw=r()*6.2832,tx=0,tz=0,sink=0}={})=>{if(way(x,z,k==='rock'?1.4+s*0.85:1.35)&&(y<14||z<0&&y<62)||y>84&&Math.hypot(x-CRATER.x,z-CRATER.z)<34)return;(out[k]??=[]).push([x,y-sink,z,s,yaw,r(),tx,tz])};
  const canopy=new Float32Array(M*M);
  const splat=(x,z,R,k)=>{const cx=x+HALF,cz=z+HALF;for(let j=Math.max(0,cz-R|0);j<=Math.min(M-1,cz+R);j++)for(let i=Math.max(0,cx-R|0);i<=Math.min(M-1,cx+R);i++){const d=Math.hypot(i-cx,j-cz)/R;if(d<1)canopy[j*M+i]=Math.min(1.3,canopy[j*M+i]+k*(1-d*d))}};
  const grid=(step,fn,x0=-250,x1=250,z0=-240,z1=200)=>{for(let z=z0;z<z1;z+=step)for(let x=x0;x<x1;x+=step){const px=x+(r()-0.5)*step*0.95,pz=z+(r()-0.5)*step*0.95,s=T.read(T.inner,px,pz);if(s<2)continue;fn(px,pz,s,T.heightAt(px,pz))}};
  const near=(x,z,p,d)=>Math.hypot(x-p.x,z-p.z)<d;
  const way=(x,z,d)=>onLine(TRAILS.pool,x,z)[0]<d||onLine(TRAILS.valley,x,z)[0]<d;   // kept open for walking
  // coconut palms lean out over the sand
  grid(4.6,(x,z,s,h)=>{
    if(h<1.15||h>13||T.read(T.rockShore,x,z)>0.35)return;const c=T.read(clear,x,z);if(c>0.16||near(x,z,DOOR,5.5)||T.slopeAt(x,z)>0.55)return;
    const band=ss(10,17,s)*ss(62,30,s),cl=ss(-0.16,0.22,fbm(x/19,z/19,3)),front=ss(24,12,s);if(r()>band*(0.12+0.72*cl)*(front>0.5?0.62:0.8))return;
    const e=3,gx=T.read(T.inner,x+e,z)-T.read(T.inner,x-e,z),gz=T.read(T.inner,x,z+e)-T.read(T.inner,x,z-e),a=Math.atan2(-gz,-gx),k=(0.04+0.16*r())*front;
    add('palm',x,z,0.82+0.38*r(),{tx:Math.cos(a)*k,tz:Math.sin(a)*k});splat(x,z,3.4,0.42);colliders.push([x,z,0.24]);
  });
  for(const [x,z,s] of [[17,41,1.0],[-6.5,33,0.95],[20,33,1.12],[-52,97,1.05],[-22,86,0.9],[-41,85,1.1]]){add('palm',x,z,s);splat(x,z,3.4,0.42);colliders.push([x,z,0.24])}
  await tick();
  // jungle
  grid(4.9,(x,z,s,h)=>{
    if(h<3.1||s<21||h>104)return;const c=T.read(clear,x,z),sl=T.slopeAt(x,z,1.5);if(c>0.055||near(x,z,LOOKOUT,15)||near(x,z,POOL,16))return;
    const lookView=Math.hypot(x-LOOKOUT.x-14,z-LOOKOUT.z+8)<22;if(lookView)return;
    const steep=ss(1.55,0.85,sl),d=ss(-0.42,-0.05,fbm(x/33+9,z/33,3)),alt=ss(104,58,h);if(r()>steep*d*alt*0.97)return;
    const q=r(),n=n2(x/40+4,z/40),k=sl>0.75||h>55?(q<0.75?'round':'canopy'):q<0.10&&h<45&&sl<0.6?'palm':q<0.42+n*0.3?'canopy':q<0.76?'round':q<0.965?'feather':'flame',S=(k==='palm'?1.15:1)*(0.66+0.66*Math.pow(r(),1.4))*lerp(1,0.62,ss(35,95,h))*lerp(0.72,1,ss(22,44,s));
    add(k,x,z,S,{sink:0.15+sl*0.3,tx:(r()-0.5)*0.12,tz:(r()-0.5)*0.12});splat(x,z,4.6*S,0.72);if(sl<1.1)colliders.push([x,z,0.42*S]);
  });
  for(const [x,z,s] of [[26,46,1.0],[-62,92,1.05],[-20,60,0.95]]){add('flame',x,z,s);splat(x,z,4.4,0.6);colliders.push([x,z,0.4])}
  for(const [x,z,s] of [[-46,88,1.0],[-15,84,0.9],[-105,108,1.05],[-127,104,0.95],[22,36,1.0],[34,88,1.1]]){add('plumeria',x,z,s);splat(x,z,2.6,0.4);colliders.push([x,z,0.2])}
  await tick();
  blurGrid(canopy,M,1,1);
  const under=(x,z)=>T.read(canopy,x,z);
  await tick();
  // the layer under the trees, thickest where water and paths let light in
  grid(2.35,(x,z,s,h)=>{
    if(h<2.0||s<15||h>70)return;const c=T.read(clear,x,z);if(c>0.30||near(x,z,LOOKOUT,8.5)||near(x,z,DOOR,4))return;const sl=T.slopeAt(x,z);if(sl>1.25)return;
    const w=T.read(wetN,x,z),u=under(x,z),edge=ss(0.02,0.16,c),q=r(),lush=clamp(0.20+0.55*u+0.5*edge+0.6*w,0,1);if(q>lush*density*ss(2.0,3.6,h))return;
    const t=r(),tilt={tx:0,tz:0};
    if(t<0.50)add('fern',x,z,0.75+0.75*r(),tilt);else if(t<0.64)add('taro',x,z,0.8+0.9*r()*(1+w*0.5));else if(t<0.72)add('banana',x,z,0.75+0.6*r());
    else if(t<0.765)add('treefern',x,z,0.8+0.5*r());else if(t<0.82)add('heliconia',x,z,0.85+0.45*r());else if(t<0.955)add('shrub',x,z,0.55+0.65*r());else add(t<0.985?'hibiscus':'bougain',x,z,0.65+0.6*r());
  });
  await tick();
  // flowers planted along the walks, and the pool's garden
  const along=(L,k,off,p)=>{for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let q=0;q<l;q+=1.7)for(const sd of [-1,1])if(r()<p){const t=q/l,x=a[0]+(b[0]-a[0])*t-(b[1]-a[1])/l*sd*(off+r()*1.6),z=a[1]+(b[1]-a[1])*t+(b[0]-a[0])/l*sd*(off+r()*1.6);if(T.read(T.wet,x,z)<0.2&&T.slopeAt(x,z)<1.0)add(k[r()*k.length|0],x,z,0.6+0.55*r())}}};
  along(TRAILS.trail,['hibiscus','bougain','fern','heliconia','shrub','fern'],2.3,0.42);along(TRAILS.pool,['hibiscus','fern','taro','heliconia','fern','banana'],2.2,0.55);
  for(let i=0;i<34;i++){const a=r()*6.283,R=POOL.r+1.0+r()*3.4,x=POOL.x+Math.cos(a)*R,z=POOL.z+Math.sin(a)*R;if(T.read(T.wet,x,z)>0.75||T.slopeAt(x,z)>1.6||T.heightAt(x,z)>12)continue;add(['fern','taro','taro','heliconia','fern','treefern'][r()*6|0],x,z,0.8+0.6*r())}
  // the wall behind the fall: buttresses and broken ledges of rock, ferns on the shelves, vines over the edges
  const wallAt=(a,y0)=>{const dx=Math.cos(a),dz=Math.sin(a);for(let R=9;R<30;R+=0.3)if(T.heightAt(POOL.x+dx*R,POOL.z+dz*R)>y0)return [POOL.x+dx*R,POOL.z+dz*R,dx,dz];return null};
  for(let i=0;i<200;i++){const a=-Math.PI*(-0.10+1.20*r()),y=POOL.y+0.5+Math.pow(r(),0.85)*(FALL.top-POOL.y+3),w=wallAt(a,y);if(!w)continue;const [x,z,dx,dz]=w,off=Math.abs(x-FALL.x);if(off<3.4&&z<POOL.z)continue;
    const s=1.3+3.1*Math.pow(r(),1.5),k=0.42*s;add('rock',x+dx*k,z+dz*k,s,{y:y-s*0.5,tx:(r()-0.5)*0.9,tz:(r()-0.5)*0.9});
    const q=r(),fx=x-dx*s*0.35,fz=z-dz*s*0.35,fy=y+s*0.32;if(q<0.30)add('fern',fx,fz,0.7+0.7*r(),{y:fy});else if(q<0.40)add('shrub',fx,fz,0.5+0.4*r(),{y:fy-0.1});else if(q<0.75)add('vine',x-dx*s*0.62,z-dz*s*0.62,0.6+0.8*r(),{y:fy+0.15,yaw:Math.atan2(-dx,-dz)})}
  for(let i=0;i<70;i++){const a=-Math.PI*(-0.05+1.10*r()),w=wallAt(a,FALL.top-1.5+2*r());if(!w)continue;const [x,z,dx,dz]=w;if(Math.abs(x-FALL.x)<3.6)continue;add('vine',x-dx*0.35,z-dz*0.35,1.1+1.1*r(),{y:FALL.top-0.6+1.2*r(),yaw:Math.atan2(-dx,-dz)})}
  await tick();
  // boulders: banks, pool rim, rocky shores and a few lone ones on the sand
  const rk=(x,z,s,sink=0.22)=>{if(T.slopeAt(x,z,Math.max(1,s))>0.95||way(x,z,1.3+s))return;add('rock',x,z,s,{sink:sink*s,tx:(r()-0.5)*0.4,tz:(r()-0.5)*0.4});if(s>0.45)colliders.push([x,z,s*0.86,T.heightAt(x,z)+s*0.95])};
  for(let i=0;i<30;i++){const a=r()*6.283,R=POOL.r-0.6+r()*2.0,x=POOL.x+Math.cos(a)*R,z=POOL.z+Math.sin(a)*R*0.98;if(z>POOL.z+4&&Math.abs(x-POOL.x)<5&&r()<0.8)continue;const q=0.35+Math.pow(r(),2)*1.5;if(T.heightAt(x,z)<9)rk(x,z,q)}
  for(let i=0;i<7;i++)rk(FALL.x+(r()-0.5)*7,FALL.z+5.2+r()*2.5,0.6+r()*0.9,0.3);
  const S=TRAILS.stream;for(let i=2;i<S.length;i++){const p=S[i];for(let k=0;k<3;k++){const w=p[3]+0.2+r()*1.4,sd=r()<0.5?-1:1,q=S[Math.max(0,i-1)],l=Math.hypot(p[0]-q[0],p[1]-q[1])||1,x=p[0]-(p[1]-q[1])/l*sd*w,z=p[1]+(p[0]-q[0])/l*sd*w;if(T.heightAt(x,z)>0.5)rk(x,z,0.18+Math.pow(r(),2.4)*1.05)}if(r()<0.5&&p[2]>0.9)rk(p[0]+(r()-0.5)*p[3]*1.5,p[1]+(r()-0.5)*2,0.22+0.4*r(),0.35)}
  grid(5.5,(x,z,s,h)=>{const c=T.read(T.rockShore,x,z);if(c<0.4||h>4.5||h<-2.5||r()>0.5)return;rk(x,z,0.6+Math.pow(r(),2)*2.7,0.3)},-260,260,-240,215);
  for(const [x,z,s] of [[62,113,1.9],[66,116,1.2],[58.5,116,0.8],[70,110,2.4],[64,120,1.4],[-73,121,1.5],[-69,125,0.9],[-77,125,2.1],[28,106,0.55],[30,107.2,0.3],[-55,111,0.42]])rk(x,z,s,0.3);
  await tick();
  // beachcombing: shells and starfish along the tide line, driftwood and coconuts above it, coral on the lagoon floor
  const shore=(n,h0,h1,fn)=>{for(let i=0;i<n;i++)for(let q=0;q<30;q++){const x=-110+215*r(),z=60+75*r(),h=T.heightAt(x,z);if(h<h0||h>h1||T.read(T.rockShore,x,z)>0.3||T.read(T.wet,x,z)>0.1||T.slopeAt(x,z)>0.4)continue;fn(x,z,h);break}};
  shore(520*density,0.28,0.95,(x,z)=>{const k=1+(r()*3|0);for(let i=0;i<k;i++)add('shell',x+(r()-0.5)*0.9,z+(r()-0.5)*0.9,0.7+0.9*r(),{tx:(r()-0.5)*0.5,tz:(r()-0.5)*0.5,sink:0.004})});
  shore(26,0.12,0.6,(x,z)=>add('starfish',x,z,0.8+0.6*r(),{sink:0.004}));shore(15,0.75,1.7,(x,z)=>{if(!near(x,z,DOOR,4))add('driftwood',x,z,0.7+0.5*r(),{sink:0.02})});shore(22,0.7,2.4,(x,z)=>add('coconut',x,z,0.85+0.3*r(),{sink:0.02,tx:r()-0.5,tz:r()-0.5}));
  for(const [x,z] of [[-39.6,99.2],[-28.3,101.2]])add('driftwood',x,z,1.15,{sink:0.02});
  for(let i=0;i<900*density;i++){const x=-125+240*r(),z=100+130*r(),h=T.heightAt(x,z);if(h>-1.0||h<-7||T.read(T.inner,x,z)>-12)continue;if(fbm(x/14+7,z/14,3)<-0.02)continue;for(let q=0;q<2;q++){const px=x+(r()-0.5)*2,pz=z+(r()-0.5)*2,g=T.heightAt(px,pz);add('coral',px,pz,Math.min(1.1+1.1*r(),-g*0.8),{sink:0.05})}if(r()<0.35)rk(x+r(),z+r(),0.3+0.7*r(),0.4)}
  await tick();
  // what the ground shader needs to know: r canopy shade, g grass
  const grass=new Float32Array(M*M);
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const k=j*M+i,h=T.coarse[k];if(h<1.2||T.inner[k]<6)continue;const x=i+0.5-HALF,z=j+0.5-HALF,sl=Math.hypot(T.coarse[k+1]-T.coarse[k-1],T.coarse[k+M]-T.coarse[k-M])*0.5;
    const edge=ss(1.5,2.7,h+0.9*fbm(x/7,z/7,2));grass[k]=edge*(h>84?ss(26,44,Math.hypot(x-CRATER.x,z-CRATER.z)):1)*ss(1.0,0.6,sl)*(1-0.82*ss(0.15,0.8,canopy[k]))*(1-ss(0.12,0.45,T.paths[k]))*(1-ss(0.1,0.5,T.wet[k]))*clamp(0.75+fbm(x/11,z/11,3)*1.3,0.12,1)}
  for(let i=0;i<5200*density;i++){const x=-150+300*r(),z=-60+190*r(),k=(z+HALF|0)*M+(x+HALF|0);if(grass[k]>0.45&&fbm(x/8+3,z/8,2)>-0.05)add('wild',x,z,0.8+0.6*r())}
  for(let k=0;k<M*M;k++){maps.coverData[k*4]=clamp(canopy[k],0,1)*255;maps.coverData[k*4+1]=clamp(grass[k],0,1)*255}
  maps.cover.needsUpdate=true;
  return {items:out,colliders,canopy};
}
