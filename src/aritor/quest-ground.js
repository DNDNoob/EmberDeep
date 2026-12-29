// The ground of two of the side quests' places, for those who lay it: the garden of the horror blossoms (gardens.js) and the small farm island
// (plan.js, isles.js, afloat.js). quest-places.js has the table of all of them. Pure numbers.
import {TAU} from '../lib/math.js';

/* ---------- the garden of the horror blossoms, in the palace's frame (gardens.js clears the ground for it) ---------- */
export const HERBS={x:-287,z:98,r:11.5,beds:[[-2.9,0],[2.9,0]],bed:{w:1.9,d:7.2},cloths:[0,-7.4],sections:3,
  gaton:[[-6.9,-3.6,1.1],[-7.4,0.4,1.25],[-6.7,4.1,1.05],[6.9,-3.6,1.1],[7.4,0.4,1.25],[6.7,4.1,1.05],[-3.3,7.6,1.1],[3.3,7.6,1.1]],faddras:[[-6.2,-7.4],[6.2,-7.4],[-8.2,7.2],[8.2,7.2]],bench:[0,8.3]};
/* ---------- the small farm: an island of its own beside the ferry's first farm ---------- */
export const FARM={r:20,seed:0.3127,off:41,baskets:18,sink:0.24,lean:0.026,young:{r:4.6,gap:3.4},bridge:{w:1.7},plank:3.9};
// its place: straight out from the middle of a side of the host island, clear of every other island. Appended last, so nobody else's seed moves
export function farmIsle(isles,near,clear=()=>true){
  const host=isles.filter(I=>!I.great&&I.r>40).sort((a,b)=>Math.hypot(a.x-near[0],a.z-near[1])-Math.hypot(b.x-near[0],b.z-near[1]))[0];if(!host)return null;
  for(let i=0;i<12;i++){const a=TAU/4+(i&1?-1:1)*(i+1>>1)*TAU/12,q=host.r*0.9+FARM.off,x=host.x+Math.cos(a)*q,z=host.z+Math.sin(a)*q;
    if(isles.some(o=>o!==host&&Math.hypot(o.x-x,o.z-z)<o.r+FARM.r+24)||!clear(x,z,FARM.r))continue;
    const I={x,z,r:FARM.r,seed:FARM.seed,crop:false,farm:{host,a:a+Math.PI,state:{load:1,roots:0,young:0,pods:0}}};host.side=a;return I}
  return null;
}
// what lies where on the farm, in the island's frame, given which way its bridge goes (u toward the bridge, v across)
export function farmLayout(a){
  const c=Math.cos(a),s=Math.sin(a),p=(u,v)=>[c*u-s*v,s*u+c*v],heap=[],spread=[];
  // the heap: rows of baskets on baskets at the far side
  for(const [n,row,h] of [[5,0,0],[5,1,0],[4,0.5,1],[2,0,2],[2,1.5,0]])for(let i=0;i<n;i++)heap.push([...p(-8.1-row*0.98-(h===2?0.5:0),(i-(n-1)/2)*(row===1.5?6.2:1.02)),h*0.56]);
  // the hut, the bed of pods, an arbor of branches and a drying rack; then where the baskets go: all over the island, clear of those, of the heap and of the way in
  const hut=[4.6,-8.2],pods=[1.2,7.9],arbor=[-4.6,-9],rack=[8.2,3.4],busy=[[...hut,3.6],[...pods,2.6],[...arbor,1],[...rack,2.3]];
  for(const [q,n,t0] of [[4.4,7,0.45],[8.3,13,0.1],[11.6,18,0.2],[6.4,10,0.3]])for(let i=0;i<n&&spread.length<FARM.baskets;i++){const t=t0+i/n*TAU,x=Math.cos(t)*q,z=Math.sin(t)*q;
    if(Math.abs(z)<1.7&&x>0||Math.abs(Math.hypot(x-arbor[0],z-arbor[1])-4.3)<1.1||busy.some(b=>Math.hypot(b[0]-x,b[1]-z)<b[2]))continue;const w=p(x,z);if(heap.every(h=>Math.hypot(h[0]-w[0],h[1]-w[1])>1.05))spread.push(w)}
  // (taken in an order that goes about the island, not round it)
  spread.sort((a,b)=>(a[0]*7.3+a[1]*3.1)%1-(b[0]*7.3+b[1]*3.1)%1);
  return {heap,spread,hut:p(...hut),pods:p(...pods),arbor:p(...arbor),rack:p(...rack),young:TAU/4+a};
}
