// A way on foot from anywhere in the city to anywhere else in it (docs/aritor.md "Asking the way"), for whoever tells the player how to get
// somewhere (people/directions.js) and for the street child who runs ahead (guide.js). Pure: the plan and the walker's own rule, nothing else.
//   villageWays(P) -> the same for the village out on the island (country/), or null
//   createWays(P) -> {search(from,goals,{most}), tighten(way), snap(x,z,r)}
//   search(from,goals) -> an iterator that works a little at a time and returns {pts:[{x,z,hw,main}],len,goal} or null: the way to
//     whichever goal is nearest on foot. pts are a meter or so apart, each a step the walker allows from the one before; hw, main and road say what
//     street it is on (half its width; one of the great roads; its id in P.roads, or ''). A goal is {x,z}: in front of a door.
//
// The streets are P.lanes: stretches of 4 m or so whose ends are the points looked through here. Points of two streets that come together are
// one crossing. The way found is then walked, step by step: round a stall or a well where one stands in it, and where there is no way round,
// that stretch is struck out and another way looked for. So nothing has to be worked out for the whole city beforehand.
import {createWalk} from './walk.js';
import {WORLD} from './config.js';

const CELL=8,JOIN=4.7,TAIL=9,GAP=60,WIDE=3.4,TRIES=9,
  EASY=0.72;   // how much shorter a great road counts: people send others by the roads that are easy to find
const D8=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];

// the smallest first
function heap(){
  const K=[],V=[];
  return {
    get size(){return K.length},clear(){K.length=V.length=0},
    push(k,v){let i=K.length;K.push(k);V.push(v);while(i){const p=(i-1)>>1;if(K[p]<=k)break;K[i]=K[p];V[i]=V[p];i=p}K[i]=k;V[i]=v},
    pop(){const top=V[0],k=K.pop(),v=V.pop(),n=K.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&K[c+1]<K[c])c++;if(K[c]>=k)break;K[i]=K[c];V[i]=V[c];i=c}K[i]=k;V[i]=v}return top},
  };
}

// the streets of Setil's village, as P.lanes has the city's: a net of its own, since the two are a long road apart
export function villageWays(P,o={}){
  const V=P.country?.village,F=[];if(!V)return null;
  for(const r of P.country.roads)if(r.id==='village')for(let i=1;i<r.pts.length;i++){const [a,b]=r.pts[i-1],[c,d]=r.pts[i],n=Math.max(1,Math.round(Math.hypot(c-a,d-b)/4));for(let k=0;k<n;k++)F.push(a+(c-a)*k/n,b+(d-b)*k/n,...(k+1<n?[a+(c-a)*(k+1)/n,b+(d-b)*(k+1)/n]:[c,d]),r.w/2,0)}
  return createWays(P,{...o,lanes:F,box:{x0:V.x-384,z0:V.z-384,size:768}});
}

export function createWays(P,{walk,lanes=P.lanes,box=WORLD}={}){
  const M=box.size/CELL;
  // what stands still is planned round; carts, horses and carriages move on
  const Q=Object.create(P);Q.herd=Q.coaches=Q.fauna=null;
  let W=walk||null,N=null;   // the points of the streets, made the first time anybody asks

  function streets(){
    if(N)return N;
    const F=lanes,most=F.length/6*2,X=new Float32Array(most),Z=new Float32Array(most),H=new Float32Array(most),next=new Uint8Array(most),lane=new Int32Array(most);let n=0,l=-1;
    for(let i=0;i<F.length;i+=6){
      // (a stretch that starts where the last one ended goes on along the same street)
      if(!i||F[i]!==F[i-4]||F[i+1]!==F[i-3]){l++;X[n]=F[i];Z[n]=F[i+1];H[n]=F[i+4];lane[n++]=l}
      next[n-1]=1;X[n]=F[i+2];Z[n]=F[i+3];H[n]=F[i+4];lane[n++]=l;
    }
    // which of them are the great roads: the plan lays those first, each from its own first point
    const roads=new Map();for(let k=0;k<n&&lane[k]<40;k++)if(!k||lane[k]!==lane[k-1])for(const r of P.roads||[])if(Math.hypot((r.pts[0]?.[0]??r.pts[0])-X[k],(r.pts[0]?.[1]??r.pts[1])-Z[k])<0.5)roads.set(lane[k],r.id);
    const head=new Int32Array(M*M).fill(-1),link=new Int32Array(n);
    const cell=(x,z)=>{const i=Math.floor((x-box.x0)/CELL),j=Math.floor((z-box.z0)/CELL);return i<0||j<0||i>=M||j>=M?-1:j*M+i};
    for(let k=0;k<n;k++){const c=cell(X[k],Z[k]);if(c<0)continue;link[k]=head[c];head[c]=k}
    const around=(x,z,r,f)=>{const i0=Math.max(0,Math.floor((x-r-box.x0)/CELL)),i1=Math.min(M-1,Math.floor((x+r-box.x0)/CELL)),j0=Math.max(0,Math.floor((z-r-box.z0)/CELL)),j1=Math.min(M-1,Math.floor((z+r-box.z0)/CELL));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)for(let k=head[j*M+i];k>=0;k=link[k]){const d=Math.hypot(X[k]-x,Z[k]-z);if(d<=r)f(k,d)}};
    return N={X,Z,H,roads,next,lane,n,around,g:new Float32Array(n),from:new Int32Array(n),seen:new Uint32Array(n),shut:new Set(),run:0,extra:null};
  }
  // who one can step to from a point, along its street and where streets come together; a street that ends reaches a little farther for the next
  function beside(G,k,f){
    const {X,Z,H,next,lane}=G;
    if(next[k])f(k+1,Math.hypot(X[k+1]-X[k],Z[k+1]-Z[k]),1);
    if(k&&next[k-1])f(k-1,Math.hypot(X[k-1]-X[k],Z[k-1]-Z[k]),1);
    G.around(X[k],Z[k],!next[k]||!k||!next[k-1]?TAIL:JOIN+Math.max(0,H[k]-3),(b,d)=>{if(lane[b]!==lane[k])f(b,d+0.5,1.25)});
    for(const [b,d] of G.extra?.get(k)||[])f(b,d,1.6);
  }
  // some lanes stop short of the next street, in a court or behind a square: each such pocket is tied to its nearest neighbor over open ground
  function* pockets(G){
    const {X,Z,n}=G,of=new Int32Array(n).fill(-1),all=[];
    for(let k=0,did=0;k<n;k++){if(of[k]>=0)continue;const id=all.length,part=[k];of[k]=id;for(let i=0;i<part.length;i++){beside(G,part[i],b=>{if(of[b]<0){of[b]=id;part.push(b)}});if((++did&511)===0)yield}all.push(part)}
    let big=0;all.forEach((p,i)=>{if(p.length>all[big].length)big=i});const extra=new Map(),tie=(a,b,d)=>(extra.get(a)||extra.set(a,[]).get(a)).push([b,d]);
    for(let i=0,did=0;i<all.length;i++){if(i===big)continue;const best=new Map();
      for(const k of all[i]){G.around(X[k],Z[k],GAP,(b,d)=>{const o=of[b];if(o!==i&&d<(best.get(o)?.[2]??1e9))best.set(o,[k,b,d])});if((++did&127)===0)yield}
      for(const [a,b,d] of [...best.values()].sort((p,q)=>p[2]-q[2]).slice(0,6)){tie(a,b,d);tie(b,a,d)}}
    G.extra=extra;G.parts=all.length;
  }
  const edge=(a,b)=>a<b?a*200000+b:b*200000+a;

  // the points of the streets next to a place, nearest first
  function snap(x,z,r=40,most=6){const G=streets(),out=[];G.around(x,z,r,(k,d)=>out.push([k,d]));return out.sort((a,b)=>a[1]-b[1]).slice(0,most)}

  // through the streets, from any of the starts to any of the ends
  function* through(starts,ends,most){
    const G=streets(),{X,Z,g,from,seen}=G,run=++G.run,done=new Set(),H=heap(),last=new Map(ends.map(([k,d,goal])=>[k,[d,goal]]));
    const guess=k=>{let b=1e9;for(const [e,[d]] of last){const q=Math.hypot(X[k]-X[e],Z[k]-Z[e])*EASY+d;if(q<b)b=q}return b};
    // (many ends: the guess is only taken over the first few, which are the nearest)
    for(const [k,d] of starts){g[k]=d*1.4;from[k]=-1;seen[k]=run;H.push(g[k]+guess(k),k)}
    let n=0,best=null;
    while(H.size){
      const k=H.pop();if(done.has(k))continue;done.add(k);if((++n&255)===0)yield;
      if(g[k]>most)return null;
      if(last.has(k)){best=k;break}
      const go=(b,d,w)=>{if(done.has(b)||G.shut.size&&G.shut.has(edge(k,b)))return;const c=g[k]+d*w*(G.H[b]>WIDE?EASY:1);if(seen[b]===run&&g[b]<=c)return;seen[b]=run;g[b]=c;from[b]=k;H.push(c+guess(b),b)};
      beside(G,k,go);
    }
    if(best===null)return null;
    const path=[];for(let k=best;k>=0;k=from[k])path.push(k);path.reverse();
    return {path,goal:last.get(best)[1]};
  }

  const feet=()=>W??=createWalk(Q);   // (made with the streets, the first time anybody asks)

  /* ---------- the ground itself ---------- */
  // straight from one place to another, in half meters: [x,z,foot] where it ends, or how far it got
  function straight(ax,az,bx,bz,foot,out){
    const d=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(d/0.5));let x=ax,z=az,y=foot;
    for(let i=1;i<=n;i++){const u=ax+(bx-ax)*i/n,v=az+(bz-az)*i/n;if(!W.allowed(u,v,x,z,y))return null;x=u;z=v;y=W.ground(x,z,y);out?.push([x,z,y])}
    return y;
  }
  // round what stands in the way: half meters (or `s`) over a patch of ground
  function* round(ax,az,foot,bx,bz,{s=0.5,room=7,most=1500,near=0}={}){
    const n=Math.ceil((Math.hypot(bx-ax,bz-az)/2+room)/s),cx=(ax+bx)/2,cz=(az+bz)/2,w=2*n+1,g=new Float32Array(w*w).fill(1e9),from=new Int32Array(w*w).fill(-1),ys=new Float32Array(w*w),shut=new Uint8Array(w*w),H=heap();
    const at=(i,j)=>[ax+(i-i0)*s,az+(j-j0)*s],i0=Math.max(0,Math.min(2*n,Math.round((ax-cx)/s)+n)),j0=Math.max(0,Math.min(2*n,Math.round((az-cz)/s)+n)),first=j0*w+i0;
    g[first]=0;ys[first]=foot;H.push(0,first);let tried=0;
    while(H.size&&tried<most){
      const k=H.pop();if(shut[k])continue;shut[k]=1;if((++tried&31)===0)yield;
      const i=k%w,j=(k/w)|0,[x,z]=at(i,j),left=Math.hypot(bx-x,bz-z);
      if(left<=Math.max(near,s*0.75)){const back=[];const end=left>0.05&&!near?straight(x,z,bx,bz,ys[k],null):ys[k];if(end!==null){if(!near&&left>0.05)back.push([bx,bz,end]);for(let q=k;q!==first;q=from[q])back.push([...at(q%w,(q/w)|0),ys[q]]);return back.reverse()}}
      for(const [u,v,c] of D8){const p=i+u,q=j+v,m=q*w+p;if(p<0||q<0||p>=w||q>=w||shut[m])continue;const cost=g[k]+c*s;if(cost>=g[m])continue;
        const [X_,Z_]=at(p,q),y=straight(x,z,X_,Z_,ys[k],null);if(y===null)continue;g[m]=cost;from[m]=k;ys[m]=y;H.push(cost+Math.hypot(bx-X_,bz-Z_),m)}
    }
    return null;
  }

  // the points of the streets as places to walk: along the side of a great road (the carriages have its middle), and across it where one leaves
  function line(path){
    const G=streets(),{X,Z,H,lane}=G,L=path.map(k=>({x:X[k],z:Z[k],hw:H[k],main:H[k]>WIDE,road:G.roads.get(lane[k])||'',k,lane:lane[k]}));
    for(let i=0;i<L.length;){
      let j=i;while(j+1<L.length&&L[j+1].lane===L[i].lane)j++;
      if(L[i].main&&j>i){
        const a=L[i],b=L[j],after=L[j+1]||b,before=L[i-1]||a,side=(p,q,o)=>Math.sign((q.x-p.x)*(o.z-p.z)-(q.z-p.z)*(o.x-p.x))||0;
        const s=side(L[Math.max(i,j-1)],b,after)||side(a,L[i+1],before)||1;
        const moved=[];for(let n=i;n<=j;n++){const p=L[Math.max(i,n-1)],q=L[Math.min(j,n+1)],l=Math.hypot(q.x-p.x,q.z-p.z)||1,o=Math.min(L[n].hw-1.5,6.2)*s;moved.push([L[n].x-(q.z-p.z)/l*o,L[n].z+(q.x-p.x)/l*o])}
        moved.forEach(([x,z],n)=>{L[i+n].x=x;L[i+n].z=z});
      }
      i=j+1;
    }
    return L;
  }

  function* search(start,goals,{most=6000}={}){
    const G=streets(),W=feet(),foot=start.y??W.ground(start.x,start.z),s0=snap(start.x,start.z,60,8);
    if(!G.extra)yield* pockets(G);
    // what is struck out is struck out for this search alone: a cart may have moved on by the next
    G.shut.clear();
    const ends=[];for(const q of goals)for(const [k,d] of snap(q.x,q.z,q.reach||34,5))ends.push([k,d*1.3,q]);
    if(!s0.length||!ends.length)return null;
    const bad=new Set();   // (street points that cannot be stood at or got away from)
    for(let n=0;n<TRIES;n++){
      const found=yield* through(s0.filter(q=>!bad.has(q[0])),ends.filter(q=>!bad.has(q[0])),most);if(!found)return null;
      const L=line(found.path),out=[{x:start.x,z:start.z,hw:0,main:false,road:''}];let x=start.x,z=start.z,y=foot,ok=true,len=0;
      const put=(list,q)=>{for(const [u,v,h] of list){len+=Math.hypot(u-x,v-z);out.push({x:u,z:v,hw:q.hw,main:q.main,road:q.road||''});x=u;z=v;y=h}};
      for(let i=0;i<L.length;i++){
        const got=[];if(straight(x,z,L[i].x,L[i].z,y,got)!==null){put(got,L[i]);continue}
        yield;
        // something stands in the way (a stall, a well, a flight of steps' rail): the next few points are tried, each round it if need be
        let way=null,to=i;
        for(const step of i?[0,1,2,4,7]:[0,1,3]){to=i+step;if(to>=L.length)break;const far=Math.hypot(L[to].x-x,L[to].z-z);way=yield* round(x,z,y,L[to].x,L[to].z,{room:far>12?10:i?5:9,most:far>12?3600:i?700:2600});if(way||far>44)break}
        if(way){put(way,L[to]);i=to;continue}
        // close to the end, straight across whatever is there
        const near=found.goal,left=Math.hypot(near.x-x,near.z-z);
        if(left<45){const over=yield* round(x,z,y,near.x,near.z,{room:14,most:5200,near:near.near||0});if(over){put(over,L[i]);return {pts:out,len,goal:near,streets:found.path}}}
        ok=false;if(i)G.shut.add(edge(L[i-1].k,L[i].k));else bad.add(L[0].k);break;
      }
      if(!ok)continue;
      // from the street to the door
      const q=found.goal,got=[];
      if(straight(x,z,q.x,q.z,y,got)!==null)put(got,{hw:0,main:false});
      else{const way=yield* round(x,z,y,q.x,q.z,{room:8,most:3200,near:q.near||0});if(way)put(way,{hw:0,main:false});else if(!q.rough){bad.add(L.at(-1).k);if(ends.every(e=>bad.has(e[0])||e[2]!==q)&&goals.length===1)return null;continue}}
      return {pts:out,len,goal:q,streets:found.path};
    }
    return null;
  }

  // shorter than the streets' own bends: pull the way tight where the ground allows, so that nobody zigzags from point to point
  function* tighten(way){
    const p=way.pts,out=[p[0]];feet();let i=0,y=W.ground(p[0].x,p[0].z);
    while(i<p.length-1){
      let to=i+1,foot=null;
      for(const far of [14,9,6,4,2]){const j=Math.min(p.length-1,i+far);if(j<=i+1)continue;const f=straight(p[i].x,p[i].z,p[j].x,p[j].z,y,null);if(f!==null){to=j;foot=f;break}}
      y=foot??W.ground(p[to].x,p[to].z,y);out.push(p[to]);i=to;if((out.length&15)===0)yield;
    }
    let len=0;for(let k=1;k<out.length;k++)len+=Math.hypot(out[k].x-out[k-1].x,out[k].z-out[k-1].z);
    return {...way,pts:out,len};
  }

  return {search,tighten,snap,get walk(){return feet()},get points(){return streets().n}};
}
