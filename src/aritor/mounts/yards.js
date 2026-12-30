// Where mounts are sold in Aritor: a rail with animals behind it, noses to the street, a dealer at one end and the sign at the other. Two yards, one
// where the road from the beach enters the city and one by the stables of the Barbitseum. Worked out from the finished plan, so nothing of the plan
// moves. Pure.
//   yardsOf(P) -> [{id,name,x,z,y,yaw,w,d,stalls:[{kind,x,z,y,heading}],dealer:{x,z,heading},sign:{x,z},out:{x,z,heading} (where a bought one is brought),front:{x,z}}]
//   in a yard's own frame the street is at -z; heading is the way somebody looks (0: -z), as the player's yaw is
import {chunkAt} from '../config.js';
import {toWorld,TREE} from '../plan.js';
import {chunkIJ,CHUNK,WORLD} from '../config.js';

export const STALL=2.3,DEEP=1.95;
const WANTS=[
  {id:'north',near:P=>{const p=P.path;return p?[p[p.length-2],p[p.length-1]]:null},sells:['donkey','horse','horse','donkey']},
  {id:'arena',near:P=>{const p=P.places.find(p=>p.id==='townmark'&&p.mark==='stable');return p?[p.x,p.z]:null},sells:['horse','warhorse','skizat','skizat']},
];
export const NAME='Stables';

const half=n=>n*STALL/2;
function siteFor(P,[px,pz],n){
  const hw=half(n)+2.1,F=-4.2,B=3.4;   // half its width; how far out to the street and back it reaches
  const solids=(x,z,r)=>{   // is anything within r of (x,z)
    for(let i=Math.floor((x-r-WORLD.x0)/CHUNK),i1=Math.floor((x+r-WORLD.x0)/CHUNK);i<=i1;i++)for(let j=Math.floor((z-r-WORLD.z0)/CHUNK),j1=Math.floor((z+r-WORLD.z0)/CHUNK);j<=j1;j++){const c=chunkIJ(i,j);if(c<0)continue;
      for(const s of P.solidsOf(c)){const dx=x-s.x,dz=z-s.z;if(s.r!==undefined){if(dx*dx+dz*dz<(s.r+r)**2)return true;continue}
        const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2+r&&Math.abs(dx*si+dz*co)<s.d/2+r)return true}}
    return false};
  // the pieces of road near enough to matter: [ax,az,dx,dz,length squared,half width]
  const roads=[];for(const r of P.roads){const p=r.pts;for(let i=2;i<p.length;i+=2)if(Math.hypot(p[i]-px,p[i+1]-pz)<190)roads.push([p[i-2],p[i-1],p[i]-p[i-2],p[i+1]-p[i-1],(p[i]-p[i-2])**2+(p[i+1]-p[i-1])**2||1,r.w/2])}
  const road=(x,z)=>{let best=1e9;for(const [ax,az,dx,dz,l,w] of roads){const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)),d=Math.hypot(x-ax-dx*t,z-az-dz*t)-w;if(d<best)best=d}return best};
  const beats=(P.beats||[]).map(b=>b.pts).filter(p=>{for(let i=0;i<p.length;i+=16)if(Math.hypot(p[i]-px,p[i+1]-pz)<260)return true;return false}),onBeat=(x,z)=>beats.some(p=>{for(let i=0;i<p.length;i+=2)if(Math.abs(p[i]-x)<5&&Math.abs(p[i+1]-z)<5)return true;return false});
  const spots=[];for(const L of P.props)for(const p of L)if(Math.hypot(p.x-px,p.z-pz)<150&&(p.kind==='spot'||p.kind==='stall'||p.kind==='chat'||p.kind==='sign'||p.kind==='cart'))spots.push(p);
  for(let T=P.trees,i=0;i<T.length;i+=TREE)if(Math.hypot(T[i]-px,T[i+2]-pz)<160)spots.push({x:T[i],z:T[i+2]});   // (trees are solid, bushes are not)
  for(const p of P.wayside||[])if(Math.hypot(p.x-px,p.z-pz)<160)spots.push(p);
  const market=(x,z)=>(P.markets||[]).some(m=>Math.hypot(x-m.x,z-m.z)<Math.max(m.w,m.d)*0.62);
  const fits=q=>{
    const y=P.heightAt(q.x,q.z);
    for(const [u,v] of [[0,0],[-hw,F],[hw,F],[-hw,B],[hw,B],[0,F],[0,B]]){const [x,z]=toWorld(q,u,v);if(chunkAt(x,z)<0||P.shoreAt(x,z)<6||Math.abs(P.heightAt(x,z)-y)>0.55||P.arena?.holds(x,z)||P.deckAt(x,z)!==null)return false}
    for(let u=-hw;u<=hw+1e-6;u+=hw/7)for(let v=F;v<=B+1e-6;v+=(B-F)/8){const [x,z]=toWorld(q,u,v);if(solids(x,z,0.5)||P.storeAt?.(x,z)||P.civicAt?.(x,z))return false}
    for(let u=-hw;u<=hw+1e-6;u+=hw/4)for(const v of [-0.4,B]){const [x,z]=toWorld(q,u,v);if(road(x,z)<0.4||onBeat(x,z)||market(x,z))return false}
    const co=Math.cos(q.yaw),si=Math.sin(q.yaw);
    return !spots.some(p=>{const dx=p.x-q.x,dz=p.z-q.z,u=dx*co-dz*si,v=dx*si+dz*co;return Math.abs(u)<hw+0.8&&v>F&&v<B+0.8})};
  let best=null,cost=1e9;
  for(let r=0;r<140&&r<cost;r+=4){const n_=r?Math.ceil(Math.PI*2*r/5):1;
    for(let i=0;i<n_;i++){const a=i/n_*Math.PI*2,x=px+Math.cos(a)*r,z=pz+Math.sin(a)*r;if(chunkAt(x,z)<0||solids(x,z,1.5))continue;const here=road(x,z);
      for(let k=0;k<16;k++){const q={x,z,yaw:k*Math.PI/8};
        // it turns its face to the road, and what is trodden hard before it is where people pass
        const [fx,fz]=toWorld(q,0,-7),there=road(fx,fz),c=r+Math.max(0,there)*1.6+(there>here?60:0)+(1-P.coverAt(...toWorld(q,0,-3))[0])*14;
        if(c<cost&&fits(q)){cost=c;best=q}}}}
  return best;
}
const kept=new WeakMap();
export function yardsOf(P){
  let L=kept.get(P);if(L)return L;L=[];
  for(const W of WANTS){
    const at=W.near(P);if(!at||!Number.isFinite(at[0]+at[1]))continue;const n=W.sells.length,q=siteFor(P,at,n);if(!q)continue;
    const put=(u,v,turn=0)=>{const [x,z]=toWorld(q,u,v);return {x,z,y:P.heightAt(x,z),heading:-(q.yaw+turn)}};
    L.push({id:W.id,name:NAME,...q,y:P.heightAt(q.x,q.z),w:n*STALL,d:4,n,
      stalls:W.sells.map((kind,i)=>({kind,i,...put((i-(n-1)/2)*STALL,DEEP)})),dealer:put(half(n)+1.0,-0.7,0.25),sign:put(-half(n)-1.1,-0.1),hay:put(half(n)+1.1,1.9),trough:put(-half(n)-1.0,2.1),
      out:put(0,-3.0,Math.PI/2),front:put(0,-2.2)});
  }
  kept.set(P,L);return L;
}
