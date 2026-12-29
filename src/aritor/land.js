// The shape of the land the city grew on, and how the city is cut into it: named hills with ridged, eroded ground between them, streets graded
// by cut and bank, lots as level pads on plinths, stair lanes where it is too steep, terraces behind houses. Pure, called by plan.js.
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {N,CELL,WORLD} from './config.js';

const X0=WORLD.x0,Z0=WORLD.z0,OC=2,OM=N*CELL/OC;
const toW=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
const cellAt=(x,z)=>clamp((z-Z0)/CELL|0,0,N-1)*N+clamp((x-X0)/CELL|0,0,N-1);
const fineAt=(x,z)=>clamp((z-Z0)/OC|0,0,OM-1)*OM+clamp((x-X0)/OC|0,0,OM-1);

// (x,z,s: distance to shore) -> h: the height of the country there, n: its ridges and gullies alone (laid over the palace hill too)
export function shapeLand({noise,door,palace,hills,ridges,stream,bed}){
  const sdx=palace.x-door.x,sdz=palace.z-door.z,sL=Math.hypot(sdx,sdz);
  const list=hills.map(h=>{const a=h.turn*Math.PI/180,f=h.face*Math.PI/180;return {x:h.x,z:h.z,h:h.h,short:h.short,c:Math.cos(a),s:Math.sin(a),fx:Math.sin(f),fz:-Math.cos(f),rx:h.rx*1.5,ry:h.ry*1.5,R:Math.max(h.rx,h.ry)*1.5+80}});
  // the spurs that join one hill to the next, sagging to a saddle between them
  const spurs=ridges.map(([a,b,h,w])=>{const p=hills.find(q=>q.id===a),q=hills.find(q=>q.id===b);return {ax:p.x,az:p.z,dx:q.x-p.x,dz:q.z-p.z,h,w}});
  const ridge=(x,z,size,k)=>1-Math.abs(2*noise(x,z,size,k)-1);
  // the country the stream runs through stands above its bed, falling away gently on either side
  const run=[];{let len=0,at=0;for(let i=1;i<stream.length;i++)len+=Math.hypot(stream[i][0]-stream[i-1][0],stream[i][1]-stream[i-1][1]);
    for(let i=0;i<stream.length;i+=8){if(i)for(let j=i-7;j<=i;j++)at+=Math.hypot(stream[j][0]-stream[j-1][0],stream[j][1]-stream[j-1][1]);run.push(stream[i][0],stream[i][1],lerp(bed[0],bed[1],at/len)+2.5)}}
  const exact=(x,z)=>{let f=0;for(let i=0;i<run.length;i+=3){const dx=x-run[i],dz=z-run[i+1],q=dx*dx+dz*dz;if(q>640000)continue;const v=run[i+2]-.032*Math.max(0,Math.sqrt(q)-130);if(v>f)f=v}return f};
  const FG=N*CELL/32+2,floor=new Float32Array(FG*FG).fill(-1);   // (each point worked out when first asked for)
  const floorOf=o=>floor[o]<0?floor[o]=exact(X0+o%FG*32,Z0+(o/FG|0)*32):floor[o];
  const floorAt=(x,z)=>{const u=clamp((x-X0)/32,0,FG-1.001),v=clamp((z-Z0)/32,0,FG-1.001),i=u|0,j=v|0,o=j*FG+i;{floorOf(o);floorOf(o+1);floorOf(o+FG);floorOf(o+FG+1);return lerp(lerp(floor[o],floor[o+1],u-i),lerp(floor[o+FG],floor[o+FG+1],u-i),v-j)}};
  return (x,z)=>{
    const wx=x+(noise(x,z,190,81)-.5)*120,wz=z+(noise(x,z,190,82)-.5)*120;
    let top=0,sum=0;
    for(const h of list){
      const dx=wx-h.x,dz=wz-h.z;if(dx>h.R||dx<-h.R||dz>h.R||dz<-h.R)continue;
      // one side falls away in a steep green flank, the others go down long enough for streets
      const o=dx*h.fx+dz*h.fz,k=lerp(1,h.short,smoothstep(-40,60,o)),u=(dx*h.c+dz*h.s)/(h.rx*k),v=(dz*h.c-dx*h.s)/(h.ry*k),q=Math.sqrt(u*u+v*v);
      if(q<1){const t=smoothstep(-.1,.75,o/(Math.sqrt(dx*dx+dz*dz)+30)),p=h.h*lerp(1-smoothstep(.02,1,q),.72*(1-smoothstep(.2,.62,q))+.28*(1-smoothstep(.1,1,q)),t);sum+=p;if(p>top)top=p}
    }
    for(const r of spurs){
      let t=((wx-r.ax)*r.dx+(wz-r.az)*r.dz)/(r.dx*r.dx+r.dz*r.dz);t=t<0?0:t>1?1:t;const ex=wx-r.ax-r.dx*t,ez=wz-r.az-r.dz*t,q=(ex*ex+ez*ez)/(r.w*r.w);
      if(q<1){const p=r.h*1.5*(1-q)*(1-q)*(1-.4*Math.sin(t*Math.PI));sum+=p;if(p>top)top=p}
    }
    const hill=top+.12*(sum-top),n=((ridge(x,z,330,83)-.62)*32+(ridge(x,z,150,84)-.62)*15+(ridge(x,z,66,85)-.62)*4.5)*(.45+.55*Math.min(1,hill/22));
    let h=5+7*noise(x,z,640,1)+3*noise(x,z,250,2)+hill+n+(noise(x,z,400,86)-.42)*58+(noise(x,z,230,87)-.5)*22;
    if(h>66)h=66+13*(1-Math.exp(-(h-66)/13));   // nothing over the palace, and a rounded crown, not a table
    // the line of sight from the door to the dome stays low
    const along=((x-door.x)*sdx+(z-door.z)*sdz)/sL;
    if(along>0&&along<sL){const lat=Math.abs((x-door.x)*sdz-(z-door.z)*sdx)/sL;if(lat<420){const cap=3+along*.0135;if(h>cap)h=lerp(cap,h,smoothstep(90,420,lat))}}
    return {h:Math.max(3,h,floorAt(x,z)+n*.25),n};
  };
}

// heights for every `every` m of a set of streets such that none climbs more than `grade`, junctions agreeing; `fixed` spots hold
const NONE=[];
export function gradeNet({lines,grade,fixed,at,most=1e9,every=8}){
  const X=[],Z=[],H=[],F=[],A=[],B=[],W=[],runs=[];   // the joins: from, to, length
  const node=(x,z)=>{X.push(x);Z.push(z);H.push(at(x,z));F.push(fixed(x,z)?1:0);return X.length-1};
  const join=(a,b)=>{A.push(a);B.push(b);W.push(Math.sqrt((X[a]-X[b])**2+(Z[a]-Z[b])**2))};
  lines.forEach((l,li)=>{
    const pts=l.pts,run={ids:[],hw:[],li};let carry=0;
    const hwAt=i=>typeof l.hw==='number'?l.hw:l.hw[i];
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;let s=carry;
      for(;s<L;s+=every){run.ids.push(node(a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L));run.hw.push(hwAt(i))}carry=s-L}
    if(pts.length>1){const b=pts[pts.length-1];run.ids.push(node(b[0],b[1]));run.hw.push(hwAt(pts.length-1))}
    for(let i=1;i<run.ids.length;i++)join(run.ids[i-1],run.ids[i]);
    runs.push(run);
  });
  // (the points filed by 12 m squares, each square a chain in the order they came)
  {const G=12,W_=656,first=new Int32Array(W_*W_).fill(-1),last=new Int32Array(W_*W_),next=new Int32Array(X.length).fill(-1),line=new Int32Array(X.length);for(const r of runs)for(const i of r.ids)line[i]=r.li;
    for(let i=0;i<X.length;i++){const x=X[i],z=Z[i],k=(Math.floor((x-X0)/G)+4)*W_+Math.floor((z-Z0)/G)+4;
      for(let u=-W_;u<=W_;u+=W_)for(let v=-1;v<=1;v++)for(let j=first[k+u+v];j>=0;j=next[j])if(line[j]!==line[i]&&(x-X[j])**2+(z-Z[j])**2<G*G)join(i,j);
      if(first[k]<0)first[k]=i;else next[last[k]]=i;last[k]=i}}
  // the greatest function climbing no faster than `grade` that stays under the seeds
  // (the joins packed flat: the walk below goes over them four times)
  const n=X.length,m=A.length,from=new Int32Array(n+1);for(let e=0;e<m;e++){from[A[e]+1]++;from[B[e]+1]++}
  for(let i=0;i<n;i++)from[i+1]+=from[i];
  const J=new Int32Array(from[n]),D=new Float64Array(from[n]),next=from.slice(0,n);
  for(let e=0;e<m;e++){const a=A[e],b=B[e],d=grade*W[e];let o=next[a]++;J[o]=b;D[o]=d;o=next[b]++;J[o]=a;D[o]=d}
  const heap=new Int32Array(from[n]+n+1),key=new Float64Array(from[n]+n+1);
  const under=(seed)=>{
    const d=Float64Array.from(seed);let size=0;
    const push=(k,i)=>{let m=size++;while(m){const p=(m-1)>>1;if(key[p]<=k)break;heap[m]=heap[p];key[m]=key[p];m=p}heap[m]=i;key[m]=k};
    // (only the ones that hold a neighbor down have anything to pass on)
    for(let i=0;i<n;i++)if(d[i]<1e8)for(let j=from[i],j1=from[i+1];j<j1;j++)if(d[i]+D[j]<d[J[j]]-1e-6){push(d[i],i);break}
    while(size){const i=heap[0],k=key[0],li=heap[--size],lk=key[size];
      if(size){let m=0;for(;;){let c=2*m+1;if(c>=size)break;if(c+1<size&&key[c+1]<key[c])c++;if(key[c]>=lk)break;heap[m]=heap[c];key[m]=key[c];m=c}heap[m]=li;key[m]=lk}
      if(k>d[i])continue;for(let j=from[i],j1=from[i+1];j<j1;j++){const v=k+D[j],o=J[j];if(v<d[o]-1e-6){d[o]=v;push(v,o)}}}
    return d;
  };
  const lo=under(H),hi=under(H.map(v=>-v)),top=under(H.map((v,i)=>F[i]?v:1e9)),bot=under(H.map((v,i)=>F[i]?-v:1e9));
  const T=H.map((h,i)=>{if(F[i])return h;let t=(lo[i]-hi[i])/2;const a=-bot[i],b=top[i];t=a>b?(a+b)/2:clamp(t,a,b);return clamp(t,h-most,h+most)});
  return {runs,X,Z,T};
}

// cut and bank the land to a graded net
export function stampGrade({work,net,height,shore,nearGrade,blend,skip}){
  const best=work[0].fill(1e9),to=work[1],{X,Z,T}=net;   // (`to` only counts where `best` was set)
  for(const r of net.runs)for(let i=1;i<r.ids.length;i++){const a=r.ids[i-1],b=r.ids[i],hw=r.hw[i];
    nearGrade(best,to,X[a],Z[a],X[b],Z[b],hw+blend,hw,T[a],T[b])}
  for(let k=0;k<N*N;k++){const e=best[k];if(e>blend||shore[k]<=0||skip(k))continue;
    const h=height[k],far=clamp(Math.abs(h-to[k])*3.2,9,blend),w=1-smoothstep(3,far,e);if(w>0)height[k]=Math.max(1.3,lerp(h,to[k],w))}
}

// where two streets at different grades run close, ease the step between them
// (plain functions, not blocks inside lotPads: they run over every cell and compile far better alone)
function easeSteps(height,shore,occ,street,stream,held){
  const paved=new Uint8Array(N*N),list=new Int32Array(N*N);let count=0;
  for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const o=(2*j)*OM+2*i;if(occ[o]&street&&occ[o+1]&street&&occ[o+OM]&street&&occ[o+OM+1]&street&&shore[j*N+i]>12&&stream[j*N+i]>=14&&!held[j*N+i]){paved[j*N+i]=1;list[count++]=j*N+i}}
  // (a cell is only looked at again if it or a neighbor has moved since)
  const due=new Uint8Array(N*N).fill(1);
  for(let it=0;it<10;it++)for(let m=0;m<count;m++){const k=list[m];if(!due[k])continue;due[k]=0;const y=height[k];let sum=0,n=0,far=0;
    if(paved[k+1]){const h=height[k+1];sum+=h;n++;const q=h>y?h-y:y-h;if(q>far)far=q}
    if(paved[k-1]){const h=height[k-1];sum+=h;n++;const q=h>y?h-y:y-h;if(q>far)far=q}
    if(paved[k+N]){const h=height[k+N];sum+=h;n++;const q=h>y?h-y:y-h;if(q>far)far=q}
    if(paved[k-N]){const h=height[k-N];sum+=h;n++;const q=h>y?h-y:y-h;if(q>far)far=q}
    if(n>1&&far>.8){height[k]=lerp(y,sum/n,.7);due[k]=due[k+1]=due[k-1]=due[k+N]=due[k-N]=1}}
}
// what the pads leave standing between them would be heaps and fins: open ground is brought down to a walkable bank
function bankLeftovers(height,shore,pad,occ,street,stream,held,keep){
  const paved=k=>{const i=k%N,j=k/N|0,o=(2*j)*OM+2*i;return (occ[o]|occ[o+1]|occ[o+OM]|occ[o+OM+1])&street};
  const free=k=>pad[k]>=1e9&&pad[k+1]>=1e9&&pad[k-1]>=1e9&&pad[k+N]>=1e9&&pad[k-N]>=1e9&&pad[k+N+1]>=1e9&&pad[k+N-1]>=1e9&&pad[k-N+1]>=1e9&&pad[k-N-1]>=1e9&&shore[k]>60&&stream[k]>=14&&!held[k]&&!paved(k)&&!keep(k);
  for(let j=1;j<N-1;j++)for(let i=1,k=j*N+1;i<N-1;i++,k++){
    let top=height[k-1]+2;if(height[k]>top&&free(k))height[k]=top;
    top=height[k-N]+2;if(height[k]>top&&free(k))height[k]=top}
  for(let j=N-2;j>0;j--)for(let i=N-2,k=j*N+N-2;i>0;i--,k--){
    let top=height[k+1]+2;if(height[k]>top&&free(k))height[k]=top;
    top=height[k+N]+2;if(height[k]>top&&free(k))height[k]=top}
}

// every lot a level pad at its street front: the ground under it cut down, what falls away below left to its plinth.
// A lot is [x,z,y,w,d,yaw,...]; y becomes the highest ground under it and l[12] the lowest.
export function lotPads({work,lots,height,shore,heightAt,occ,under,HIT,street,stream,held,keep}){
  const pad=work[0].fill(1e9),most=work[1].fill(0);
  // the pad is no higher than a few steps over the street at the door, so the hill is cut away behind rather than the door hoisted
  for(const l of lots){const o={x:l[0],z:l[1],yaw:l[5]},fc=Math.cos(l[5]),fs=Math.sin(l[5]),fz=-l[4]/2-1.3,front=a=>heightAt(l[0]+a*l[3]*fc+fz*fs,l[1]-a*l[3]*fs+fz*fc),y=Math.min(l[2],Math.min(front(-.36),front(0),front(.36))+.3);
    for(let m=under(o,l[3],l[4],4);m--;){const k=HIT[m];if(y<pad[k])pad[k]=y;if(y>most[k])most[k]=y}}
  for(let k=0;k<N*N;k++){
    if(pad[k]>=height[k]||shore[k]<=0||stream[k]<14||held[k])continue;
    const i=k%N,j=k/N|0,o=(2*j)*OM+2*i,n=!!(occ[o]&street)+!!(occ[o+1]&street)+!!(occ[o+OM]&street)+!!(occ[o+OM+1]&street);
    if(n>2)continue;   // a street keeps its grade
    height[k]=Math.min(height[k],Math.max(1.3,pad[k],most[k]-6));
  }
  easeSteps(height,shore,occ,street,stream,held);
  bankLeftovers(height,shore,pad,occ,street,stream,held,keep);
  for(const l of lots){const o={x:l[0],z:l[1],yaw:l[5]};let lo=1e9,hi=-1e9;
    const c=Math.cos(l[5]),s=Math.sin(l[5]);
    for(let a=0;a<=6;a++){const lx=(a/6-.5)*l[3],ox=l[0]+lx*c,oz=l[1]-lx*s;for(let b=0;b<=6;b++){const lz=(b/6-.5)*l[4],h=heightAt(ox+lz*s,oz+lz*c);if(h<lo)lo=h;if(h>hi)hi=h}}
    l[2]=Math.max(1.25,hi);l[12]=lo}
}

// stone steps with landings where a lane is too steep for a ramp: walkable decks {x,z,yaw,w,d,y0,y1}, drawn by houses.js
export function stairLanes({lines,heightAt,skip}){
  const out=[],taken=new Set(),U=6;
  // one flight to a spot: where lanes meet or run close, a second set of steps across the first is a jumble
  const hash=new Map(),over=(a,b,w)=>{for(const t of [0,.17,.34,.5,.67,.84,1]){const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      for(const q of hash.get(Math.floor(x/16)*65536+Math.floor(z/16))||[]){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;
        for(const side of [-.5,0,.5]){const ex=x-uz*w*side-q.x,ez=z+ux*w*side-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw);if(Math.abs(ex*c-ez*s)<q.w/2+.3&&Math.abs(ex*s+ez*c)<q.d/2-(t===0||t===1?.8:0))return true}}}return false};
  const file=q=>{const R=Math.hypot(q.w,q.d)/2+4;for(let i=Math.floor((q.x-R)/16);i<=Math.floor((q.x+R)/16);i++)for(let j=Math.floor((q.z-R)/16);j<=Math.floor((q.z+R)/16);j++){const k=i*65536+j;(hash.get(k)||hash.set(k,[]).get(k)).push(q)}};
  for(const l of lines){
    const pts=l.pts,hw=typeof l.hw==='number'?l.hw:l.hw;let carry=0,prev=null;
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;let s=carry;
      for(;s<L;s+=U){const p=[a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L];
        if(prev){const len=Math.hypot(p[0]-prev[0],p[1]-prev[1]),h0=heightAt(...prev),h1=heightAt(...p),g=Math.abs(h1-h0)/len;
          const mx=(p[0]+prev[0])/2,mz=(p[1]+prev[1])/2,key=Math.round(mx/5)*65536+Math.round(mz/5);
          if(len>4&&g>.195&&g<.6&&!taken.has(key)&&!skip(mx,mz)&&!over(prev,p,clamp(hw*2-.6,2,3.6))){
            taken.add(key);
            const up=h1>h0,A=up?prev:p,B=up?p:prev,low=Math.min(h0,h1),high=Math.max(h0,h1),ux=(B[0]-A[0])/len,uz=(B[1]-A[1])/len,yaw=Math.atan2(ux,uz),w=clamp(hw*2-.6,2,3.6),run=len-1.4;
            let lift=.06;for(const t of [.04,.2,.35,.5,.65,.8,.96])for(const e of [-.5,0,.5])lift=Math.max(lift,heightAt(A[0]+ux*run*t-uz*w*e,A[1]+uz*run*t+ux*w*e)-lerp(low,high,t)+.05);lift=Math.min(lift,.55);
            out.push({x:A[0]+ux*run/2,z:A[1]+uz*run/2,yaw,w,d:run,y0:low+lift,y1:high+lift},{x:A[0]+ux*(run+.7),z:A[1]+uz*(run+.7),yaw,w,d:1.45,y0:high+lift,y1:high+lift});
            file(out[out.length-2]);file(out[out.length-1]);
          }
        }
        prev=p}
      carry=s-L}
  }
  // where a landing stands proud of the lane it comes out on, a low step or two lead down from it again
  const inOne=(x,z)=>(hash.get(Math.floor(x/16)*65536+Math.floor(z/16))||[]).some(q=>{const ex=x-q.x,ez=z-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw);return Math.abs(ex*c-ez*s)<q.w/2&&Math.abs(ex*s+ez*c)<q.d/2});
  for(let i=1,m=out.length;i<m;i+=2){const q=out[i],ux=Math.sin(q.yaw),uz=Math.cos(q.yaw),at=(d,e=0)=>[q.x+ux*(q.d/2+d)+uz*q.w*e,q.z+uz*(q.d/2+d)-ux*q.w*e];if(inOne(...at(.3)))continue;
    const drop=q.y1-Math.max(...[-.4,0,.4].map(e=>heightAt(...at(.4,e)))),n=Math.min(3,Math.ceil(drop/.19)-1);
    for(let k=0;k<n;k++){const [x,z]=at(.17+k*.34),y=q.y1-drop*(k+1)/(n+1);const o={x,z,yaw:q.yaw,w:q.w,d:.34,y0:y,y1:y,foot:true};out.push(o);file(o)}}
  return out;
}

// where the hill stands over the back or side of a house: a stone terrace holding it, {x,z,yaw,w,d,y0,y1}
const ALONG=[-.42,0,.42];
export function retaining({P,LOT,built,heightAt,occ,street,stream}){
  const L=P.lots,out=[],IN=1.3,D=2.4,taken=new Set();
  for(let i=0;i<L.length;i+=LOT){
    const o={x:L[i],z:L[i+1],yaw:L[i+5]},y=L[i+2],w=L[i+3],d=L[i+4];
    for(const [lx,lz,turn,len] of [[0,d/2,0,w],[w/2,0,Math.PI/2,d],[-w/2,0,-Math.PI/2,d]]){
      const q={x:0,z:0,yaw:o.yaw+turn};[q.x,q.z]=toW(o,lx,lz);
      // (most of them on level ground: that is asked first)
      const co=Math.cos(q.yaw),si=Math.sin(q.yaw),back=IN+D+.6;let h=1e9,ok=true;
      for(const a of ALONG){const u=a*len;h=Math.min(h,heightAt(q.x+u*co+back*si,q.z-u*si+back*co));if(h<y+1.1)break}
      if(h<y+1.1)continue;
      for(const a of ALONG){
        for(const e of [IN,IN+D]){const [x,z]=toW(q,a*len,e),m=fineAt(x,z);if(built[m]||occ[m]&street||stream[cellAt(x,z)]<14){ok=false;break}}
        if(!ok)break;
      }
      if(!ok)continue;
      const [x,z]=toW(q,0,IN+D/2),key=Math.round(x/3)*65536+Math.round(z/3);if(taken.has(key))continue;taken.add(key);
      out.push({x,z,yaw:q.yaw,w:len,d:D,y0:y,y1:Math.min(h,y+5)+.15});
    }
  }
  return out;
}

// the ground before a civic front runs down (or up) to its yard at a walking slope, so that nobody comes on the building over a bank
export function aprons({sites,height,shore,skip}){
  for(const o of sites){const c=Math.cos(o.yaw),s=Math.sin(o.yaw),R=70,i0=Math.max(1,(o.x-R-X0)/CELL|0),i1=Math.min(N-2,(o.x+R-X0)/CELL|0),j0=Math.max(1,(o.z-R-Z0)/CELL|0),j1=Math.min(N-2,(o.z+R-Z0)/CELL|0);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*N+i,dx=X0+(i+.5)*CELL-o.x,dz=Z0+(j+.5)*CELL-o.z,out=-(dx*s+dz*c)-o.d/2,side=Math.max(0,Math.abs(dx*c-dz*s)-o.w/2);
      if(out<=0||shore[k]<=14||skip(k))continue;
      const d=Math.hypot(out,side),far=Math.max(0,d-2),turn=smoothstep(.55,1,side/d),g=lerp(.125,.7,turn)*far+.05,h=height[k];
      height[k]=clamp(h,Math.max(1.3,o.y-g),o.y+g)}}
}
