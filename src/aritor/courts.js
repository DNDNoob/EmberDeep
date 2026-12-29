// The courtyard houses of the noble and the villa quarter: a back house and two wings round a garden court, shut from the street by a wall
// with an arched gate (or, among the villas, a low wall with a railing on it). Plain numbers only: plan.js reserves the ground, pushes the
// houses as ordinary lots (so they have rooms, doors and windows like any other) and hands the garden to P.garden; the wall, the arcade
// and the pergola are drawn by assets/aritor-courts.js. A court's frame: x along the street, -z the street, y 0 its paving.
import {mulberry32} from '../lib/rng.js';

export const SIZE={noble:{w:33,d:33,back:9.5,side:7.2},villa:{w:34,d:31,back:9,side:7}};
export const GATE_W=2.3,ARCADE=2.7,WALL_T=.5;
const toW=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
const FORMS=['fountain','pool','pergola'];

// the open middle of a court: from x -hw to hw, z z0 (inside the street wall) to z1 (the back house)
export const inner=c=>({hw:c.w/2-c.side,z0:-c.d/2+WALL_T,z1:c.d/2-c.back});

// level, free ground beside the main roads that cross the two quarters: candidates all along them, taken in a shuffled order
export function reserveCourts({seed,free,roads,take,districtAt,heightAt,bounds,most=17}){
  const r=mulberry32(seed+9091),made=[],n={noble:0,villa:0},cand=[];
  for(const road of roads){if(road.id==='west')continue;for(let i=1;i<road.pts.length;i++){const a=road.pts[i-1],b=road.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let s=5;s<L;s+=11)for(const e of [-1,1])cand.push([a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L,-(b[1]-a[1])/L*e,(b[0]-a[0])/L*e,Math.max(road.hw[i-1],road.hw[i]),r()])}}
  cand.sort((a,b)=>a[5]-b[5]);
  for(const [qx,qz,nx,nz,hw] of cand){
    const kind=districtAt(seed,qx+nx*(hw+18),qz+nz*(hw+18));if(!(kind in SIZE)||n[kind]>=most)continue;
    // its wall on the edge of the road, square to it
    const S=SIZE[kind],off=hw+1.7+S.d/2,o={x:qx+nx*off,z:qz+nz*off,yaw:Math.atan2(nx,nz),w:S.w,d:S.d};
    if(made.some(m=>Math.hypot(m.x-o.x,m.z-o.z)<75)||!free(o))continue;
    settle(o,kind,null);
  }
  // and off the main roads: the front square to the slope, a lane running straight out from the gate, across the first street of the quarter
  for(let go=0;go<4000&&(n.villa<most||n.noble<most+3);go++){
    const x=bounds[0]+r()*(bounds[2]-bounds[0]),z=bounds[1]+r()*(bounds[3]-bounds[1]),kind=districtAt(seed,x,z);if(!(kind in SIZE)||n[kind]>=(kind==='villa'?most:most+3)||made.some(m=>Math.hypot(m.x-x,m.z-z)<75))continue;
    const S=SIZE[kind],gx=heightAt(x+60,z)-heightAt(x-60,z),gz=heightAt(x,z+60)-heightAt(x,z-60),o={x,z,yaw:Math.atan2(gx,gz)+(r()<.5?Math.PI:0),w:S.w,d:S.d},lane=Array.from({length:8},(_,i)=>toW(o,0,-S.d/2-i*6));
    const [mx,mz]=toW(o,0,-S.d/2-21);if(!free(o)||!free({x:mx,z:mz,yaw:o.yaw,w:6,d:40}))continue;
    settle(o,kind,lane);
  }
  function settle(o,kind,lane){
    const S=SIZE[kind];
    // the paving of the court near the level of the ground before its gate
    const at=u=>heightAt(...toW(o,u,-S.d/2-1.2)),a=at(0);if(Math.max(Math.abs(at(-12)-a),Math.abs(at(12)-a))>.9)return;
    let lo=1e9,hi=-1e9;for(const u of [-1,0,1])for(const v of [-1,0,1]){const h=heightAt(...toW(o,u*S.w/2,v*S.d/2));lo=Math.min(lo,h);hi=Math.max(hi,h)}
    if(hi-a>4||a-lo>4)return;
    const y=take(o,14,true,a+.04);n[kind]++;
    made.push({...o,...S,y,kind,lane,seed:r(),form:FORMS[made.length%3],open:r()<.65,pitch:made.length%2,floors:kind==='noble'?3+(r()<.4):2+(r()<.35)});
  }
  return made;
}

// the houses round it, front doors on the court: [x,z,w,d,yaw,floors,style]
export function courtLots(c){
  const e=.03,W=c.w,D=c.d,style=c.kind==='noble'?1:5,run=D-c.back-.1,out=[];
  const put=(lx,lz,w,d,turn,floors)=>{const [x,z]=toW(c,lx,lz);out.push([x,z,w-e,d-e,c.yaw+turn,floors,style])};
  put(0,D/2-c.back/2,W,c.back,0,c.floors);
  for(const s of [-1,1])put(s*(W/2-c.side/2),-c.back/2-.05,run,c.side,s*Math.PI/2,Math.max(2,c.floors-1));
  return out;
}

// what grows and stands in it, as P.garden entries and solids
export function courtGarden(c){
  const r=mulberry32(c.seed*1e6|0),{hw,z0,z1}=inner(c),items=[],solids=[],props=[],zf=z1-ARCADE,mid=(z0+zf)/2,noble=c.kind==='noble';
  const world=(lx,lz,yaw=0)=>{const [x,z]=toW(c,lx,lz);return {x,z,y:c.y,yaw:c.yaw+yaw}};
  const item=(kind,lx,lz,yaw,o={})=>items.push({kind,...world(lx,lz,yaw),seed:r()*36|0,...o});
  const box=(lx,lz,w,d,h,yaw=0)=>solids.push({...world(lx,lz,yaw),w,d,top:c.y+h}),disc=(lx,lz,q,h)=>{const p=world(lx,lz);solids.push({x:p.x,z:p.z,r:q,top:c.y+h})};
  // the wall to the street, its gate, and what shuts it
  const g=GATE_W/2,len=hw-g,H=noble?3.3:1.9;for(const s of [-1,1])box(s*(g+len/2),-c.d/2+WALL_T/2,len,WALL_T,H);
  if(!c.open)box(0,-c.d/2+WALL_T/2,GATE_W,.14,2.3);
  // the arcade's columns before the back house
  for(const x of arcadeColumns(c))disc(x,zf,.24,3);
  // the middle
  const long=zf-z0,bedW=hw-1.75-2.9,bx=2.9+bedW/2;let gap=3.7;
  if(c.form==='fountain'){const p=world(0,mid);props.push({kind:'fountain',...p});disc(0,mid,2.6,1.4)}
  else if(c.form==='pool'){item('pool',0,mid,0,{w:3,d:7});box(0,mid,3,7,.32);gap=2.4}
  else gap=2;
  // four beds round it behind low hedges, a clipped tree in each
  const bd=long/2-gap/2-1.85,step=gap/2+bd/2;
  for(const u of [-1,1])for(const v of [-1,1]){
    const x=u*bx,z=mid+v*step;if(bd<1.6||bedW<1.4)continue;
    if(noble||r()<.6){for(const e of [-1,1]){item('hedge',x,z+e*(bd/2-.17),0,{w:bedW,d:.34,r:.46});item('hedge',x+e*(bedW/2-.17),z,Math.PI/2,{w:bd-.68,d:.34,r:.46})}
      item('flowerbed',x,z,0,{w:bedW-.72,d:bd-.72});box(x,z,bedW,bd,.46)}
    else{item('flowerbed',x,z,0,{w:bedW,d:bd});box(x,z,bedW,bd,.2)}
    c.trees.push([x,z,.9+r()*.25]);disc(x,z,.16,2.4);
  }
  // benches looking at the middle, urns or cypresses by the gate and the arcade
  for(const u of [-1,1]){item('bench',u*(bx+.6),mid,u*Math.PI/2);box(u*(bx+.6),mid,.55,1.7,.5)
    if(c.pitch){item('cypress',u*(hw-.6),z0+.6,0,{r:.62+r()*.2});disc(u*(hw-.6),z0+.6,.3,4)}
    else{item('urn',u*(hw-.6),z0+.6,0);disc(u*(hw-.6),z0+.6,.45,1.2)}
    item('urn',u*hw*.4,zf-.55,0);disc(u*hw*.4,zf-.55,.45,1.2)}
  if(c.form==='pergola')for(const [x,z] of pergolaPosts(c))disc(x,z,.14,2.6);
  return {items,solids,props};
}
export const arcadeColumns=c=>{const {hw}=inner(c),n=5,b=2*(hw-.15)/n;return Array.from({length:n-1},(_,i)=>-hw+.15+(i+1)*b)};
// a pergola over the walk from the gate to the arcade
export function pergolaPosts(c){const {z0,z1}=inner(c),a=z0+1.5,b=z1-ARCADE-1.5,n=Math.max(2,Math.round((b-a)/2.6)),out=[];for(let i=0;i<=n;i++)for(const s of [-1,1])out.push([s*1.35,a+(b-a)*i/n]);return out}
