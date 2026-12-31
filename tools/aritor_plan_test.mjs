// Aritor's city plan: the same every time, buildings that never overlap or stand in a road or the lake, streets that can be walked,
// every part of the city reachable from the door. `--png out.png [--crop px,py,w,h] [--zoom k]` draws it top-down, in the traced map's pixels.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
import {buildPlan,planQueries,boxesOverlap,lineDist,toWorld,LOT,TREE,KIND_NAMES} from '../src/aritor/plan.js';
import {N,CELL,WORLD,CHUNKS,SEED,mapX,mapZ,chunkAt} from '../src/aritor/config.js';
import {hash2} from '../src/lib/rng.js';
import {CIVIC} from '../src/aritor/civic-sites.js';
import {TALL} from '../src/aritor/adorn.js';
import * as M from '../src/aritor/map.js';
import {clamp} from '../src/lib/math.js';
import {isleEdge,isleSeed} from '../src/aritor/isles.js';
import {createWalk,STEP} from '../src/aritor/walk.js';
import {BACK} from '../src/aritor/quaywall.js';
import {clearDoorTrees,DOOR_CLEAR} from '../src/aritor/door-trees.js';
import {lotAt,lotToWorld,frontOf,doorstep} from '../src/aritor/homes.js';
import {FLAG} from '../src/aritor/plan.js';

const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
let t=performance.now();
const built=await buildPlan(SEED),planted=built.trees.length/TREE,P=planQueries(clearDoorTrees(built));
const took=performance.now()-t,L=P.lots,count=L.length/LOT;
console.log(`plan in ${(took/1000).toFixed(2)} s: ${count} lots, ${P.trees.length/TREE} trees, ${P.lanterns.length/4} lanterns, ${P.places.length} places, ${P.decks.length} decks, ${P.props.reduce((n,p)=>n+p.length,0)} props, ${P.isles.length} isles, ring ${(P.ring.length/1000).toFixed(2)} km`);

if(arg('--png'))png(arg('--png'),(arg('--crop')||'0,0,1850,1725').split(',').map(Number),Number(arg('--zoom')||1));
if(process.argv.includes('--no-test'))process.exit(0);

/* the same city every time */
{
  const Q=planQueries(clearDoorTrees(await buildPlan(SEED)));
  for(const k of ['height','shore','cover','road','glow','lots','lanterns','trees','stream'])assert.ok(Buffer.from(P[k].buffer).equals(Buffer.from(Q[k].buffer)),k+' differs between two builds');
  assert.equal(JSON.stringify([P.places,P.decks,P.props,P.isles,P.solids]),JSON.stringify([Q.places,Q.decks,Q.props,Q.isles,Q.solids]));
  console.log('ok  deterministic');
}
assert.ok(count>=25000&&count<=46000,'lot count '+count);
assert.ok(P.isles.length>=40&&P.isles.length<=80,'isles '+P.isles.length);
for(const i of P.isles)assert.ok(i.r>=15&&(i.great?i.r>=880&&i.r<=960:i.r<=350)&&P.shoreAt(i.x,i.z)<-i.r,'isle aground');
assert.equal(P.isles.filter(i=>i.great).length,1,'the one great old island');
for(const b of P.boats)for(let i=0;i<b.pts.length;i+=2)for(const o of P.isles)assert.ok(Math.hypot(b.pts[i]-o.x,b.pts[i+1]-o.z)>o.r+10,'a boat through an isle');
for(const b of P.boats)for(let i=0;i<b.pts.length;i+=2)assert.ok(P.shoreAt(b.pts[i],b.pts[i+1])<-25,`boat route inshore at ${b.pts[i]|0},${b.pts[i+1]|0}: ${P.shoreAt(b.pts[i],b.pts[i+1])|0}`);

/* lots: filed by chunk, apart from each other, clear of roads, water, the stream and the landmarks */
{
  const boxes=[],hash=new Map();let seen=0;
  P.lotsOf.forEach(([start,n],c)=>{for(let i=start;i<start+n;i++){assert.equal(L[i*LOT+10],c);const l=L.subarray(i*LOT,i*LOT+2);assert.equal(chunkAt(l[0],l[1]),c)}seen+=n});assert.equal(seen,count);
  const marks=P.places.filter(p=>['palace','library','college','tega','school','oboras','square','market','belltower','well','fountain'].includes(p.id)).map(p=>({x:p.x,z:p.z,hw:p.w/2,hd:p.d/2,c:Math.cos(p.yaw),s:Math.sin(p.yaw),id:p.id}));
  const arena=P.place('barbitseum'),stream=[];for(let i=0;i<P.stream.length;i+=4)stream.push([P.stream[i],P.stream[i+2]]);
  const roads=P.roads.map(r=>{const pts=[];for(let i=0;i<r.pts.length;i+=2)pts.push([r.pts[i],r.pts[i+1]]);return {pts,hw:r.hw,id:r.id}});
  const segs=new Map(),G=64,key=(i,j)=>i*4096+j,filed=(map,x,z,r,o)=>{for(let i=Math.floor((x-r)/G);i<=Math.floor((x+r)/G);i++)for(let j=Math.floor((z-r)/G);j<=Math.floor((z+r)/G);j++){if(!map.has(key(i,j)))map.set(key(i,j),[]);map.get(key(i,j)).push(o)}};
  for(const r of roads)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],hw=(r.hw[i-1]+r.hw[i])/2;filed(segs,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1])/2+hw+2,{pts:[a,b],hw,id:r.id})}
  for(let i=0;i<count;i++){
    const [x,z,y,w,d,yaw,floors]=L.subarray(i*LOT,i*LOT+7),c=Math.cos(yaw),s=Math.sin(yaw),b={x,z,hw:w/2,hd:d/2,c,s},at=`lot ${i} at ${x|0},${z|0}`;
    const r=Math.hypot(w,d)/2;
    for(let gx=Math.floor((x-r)/G);gx<=Math.floor((x+r)/G);gx++)for(let gz=Math.floor((z-r)/G);gz<=Math.floor((z+r)/G);gz++)for(const o of hash.get(key(gx,gz))||[])assert.ok(!boxesOverlap(b,o,.05),at+' overlaps another');
    filed(hash,x,z,r,b);boxes.push(b);
    assert.ok(y>=1.2&&floors>=2&&floors<=7,at+' y/floors '+y+' '+floors);
    for(const a of [-1,-.5,0,.5,1])for(const e of [-1,0,1]){
      const px=x+a*w/2*c+e*d/2*s,pz=z-a*w/2*s+e*d/2*c;
      assert.ok(P.shoreAt(px,pz)>4,at+' in the water');
      for(const q of segs.get(key(Math.floor(px/G),Math.floor(pz/G)))||[])assert.ok(lineDist(px,pz,q.pts)[0]>q.hw-.1,at+' stands on road '+q.id);
    }
    if(i%3===0)assert.ok(lineDist(x,z,stream)[0]>2.5+8,at+' on the stream bank');
    for(const m of marks)if(Math.abs(m.x-x)<600&&Math.abs(m.z-z)<600)assert.ok(!boxesOverlap(b,m,1),at+' stands on '+m.id);
    assert.ok(Math.hypot(x-arena.x,z-arena.z)>arena.r+4,at+' in the arena');
  }
  console.log('ok  lots clear of each other, roads, water, stream, landmarks');
}

/* slopes: main roads at most 9%, paved ground that is not a stair lane mostly under 22% */
{
  const top=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d===null?h:Math.max(d,h)};
  let worst=0,where='',steep=0,n=0;
  for(const r of P.roads)for(let i=1;i<r.hw.length;i++){const ax=r.pts[2*i-2],az=r.pts[2*i-1],bx=r.pts[2*i],bz=r.pts[2*i+1],len=Math.hypot(bx-ax,bz-az),m=Math.ceil(len/6);
    for(let k=0;k<m;k++){const x=ax+(bx-ax)*k/m,z=az+(bz-az)*k/m;if(x<WORLD.x0+8)continue;const s=Math.abs(top(x+(bx-ax)/len*6,z+(bz-az)/len*6)-top(x,z))/6;if(s>worst){worst=s;where=`${r.id} at ${x/4+1070|0},${z/4+760|0}px`}}}
  console.log(`ok? steepest main road ${(worst*100).toFixed(1)}% (${where})`);assert.ok(worst<=.0905,'main road too steep');
  // the street's own surface: a drop into the yard of a house cut below it is its wall, not the street's slope
  const rise=(k,d)=>{const a=P.cover[4*(k+d)]>=200,b=P.cover[4*(k-d)]>=200;return a&&b?(P.height[k+d]-P.height[k-d])/8:a?(P.height[k+d]-P.height[k])/4:b?(P.height[k]-P.height[k-d])/4:0};
  let cliff=0;
  for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;if(P.cover[4*k]<200||P.shore[k]<12)continue;const x=WORLD.x0+(i+.5)*CELL,z=WORLD.z0+(j+.5)*CELL;if(P.deckAt(x,z)!==null)continue;
    n++;const g=Math.hypot(rise(k,1),rise(k,N));if(g>.22)steep++;if(g>.4)cliff++}
  console.log(`ok  paved cells over 22%: ${steep} of ${n}, over 40%: ${cliff}`);assert.ok(steep<n*.04,'steep streets');assert.ok(cliff<n*.006,'streets like cliffs');
}

/* the land: hills and hollows, not one slope. Standard deviation of the ground inside the wall in 300 m squares (2.6 m before the hills) */
{
  const W=M.WALL,wallX=z=>{for(let i=1;i<W.length;i++){const [ax,az]=W[i-1],[bx,bz]=W[i];if(z>=Math.min(az,bz)&&z<=Math.max(az,bz))return ax+(bx-ax)*(z-az)/(bz-az||1)}return z<W[0][1]?W[0][0]:W[W.length-1][0]};
  const sd=[],S=75;let high=0;
  for(let j0=0;j0+S<=N;j0+=S)for(let i0=0;i0+S<=N;i0+=S){const v=[];for(let j=j0;j<j0+S;j+=3)for(let i=i0;i<i0+S;i+=3){const k=j*N+i;if(P.shore[k]>20&&WORLD.x0+(i+.5)*CELL>wallX(WORLD.z0+(j+.5)*CELL)){v.push(P.height[k]);high=Math.max(high,P.height[k])}}
    if(v.length<200)continue;const m=v.reduce((a,b)=>a+b)/v.length;sd.push(Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length))}
  const mean=sd.reduce((a,b)=>a+b)/sd.length;
  console.log(`ok  relief: mean deviation ${mean.toFixed(2)} m over ${sd.length} squares (was 2.62), highest ${high.toFixed(0)} m, ${P.stairs.length} stair pieces, ${P.walls.length} terraces`);
  assert.ok(mean>=2.62*3,'the city is too flat');assert.ok(high<=P.place('palace').y+1,'a hill over the palace');
}

/* lots cut into the slope: no corner buried, none floating over its plinth */
{
  let worst=0;
  for(let i=0;i<count;i++){const [x,z,y,w,d,yaw]=L.subarray(i*LOT,i*LOT+6),foot=P.foot[i];assert.ok(foot<=y+.01&&y-foot<9,`plinth of lot ${i}: ${y} over ${foot}`);
    for(const a of [-1,1])for(const b of [-1,1]){const h=P.heightAt(...toWorld({x,z,yaw},a*w/2,b*d/2));worst=Math.max(worst,h-y,foot-h);assert.ok(h<=y+.05&&h>=foot-.05,`lot ${i} at ${x|0},${z|0}: corner ${h.toFixed(2)}, floor ${y.toFixed(2)}, plinth ${foot.toFixed(2)}`)}}
  console.log(`ok  ${count} lots: every corner between plinth and floor (worst ${worst.toFixed(3)} m)`);
}

/* decks: a bridge meets the ground at both ends */
for(const d of P.decks){
  const end=s=>{const [x,z]=toWorld(d,0,s*d.d/2);return [x,z,P.heightAt(x,z),s<0?d.y0:d.y1]};
  if(d.kind==='bridge')for(const s of [-1,1]){const [x,z,h,y]=end(s);assert.ok(Math.abs(h-y)<.35&&h>1.2,`bridge end off the ground at ${x|0},${z|0}: ${h} ${y}`)}
  if(d.kind==='palacesteps'||d.kind==='librarysteps')for(const s of [-1,1]){const [,,h,y]=end(s);assert.ok(Math.abs(h-y)<(s<0?.4:3),`${d.kind} end ${h} ${y}`)}
  if(d.kind==='quay')assert.equal(d.y0,1.9);
}
console.log('ok  decks');

/* no trunk before a front door (door-trees.js, as plan-load.js has it) */
{
  const T=P.trees,grid=new Map();for(let i=0;i<T.length;i+=TREE)if(T[i+4]!==4){const k=Math.floor(T[i]/8)+','+Math.floor(T[i+2]/8);(grid.get(k)||grid.set(k,[]).get(k)).push(i)}
  for(let i=0;i<count;i++){const l=lotAt(P,i),f=frontOf(l);if(l.flags&FLAG.store||f.door<0)continue;const s=doorstep(P,i,f),line=[lotToWorld(l,s.x,-l.d/2),lotToWorld(l,s.x,-l.d/2-s.landing-s.n*s.tread)],u=Math.floor(line[0][0]/8),v=Math.floor(line[0][1]/8);
    for(let a=u-1;a<=u+1;a++)for(let b=v-1;b<=v+1;b++)for(const t of grid.get(a+','+b)||[])assert.ok(lineDist(T[t],T[t+2],line)[0]>=DOOR_CLEAR,`a trunk before the door of lot ${i} at ${T[t]|0},${T[t+2]|0}`)}
  console.log(`ok  no trunk within ${DOOR_CLEAR} m of a front door: ${planted-T.length/TREE} trees taken out`);
}

/* the walls over the quays: from the street behind onto the walk, and along it from end to end, round the corner from one into the next */
{
  const W=createWalk(P),walls=P.quayWalls,at=(q,x,z)=>{const c=Math.cos(q.yaw),s=Math.sin(q.yaw);return [q.x+x*c+z*s,q.z-x*s+z*c]};
  const go=(pts,why)=>{const from={x:pts[0][0],z:pts[0][1]},b={...from,y:W.ground(...pts[0])};
    for(const [x,z] of pts.slice(1)){const ax=from.x,az=from.z,n=Math.ceil(Math.hypot(x-ax,z-az)/.1);
      for(let i=1;i<=n;i++){b.x=ax+(x-ax)*i/n;b.z=az+(z-az)*i/n;const tx=b.x,tz=b.z,was=b.y;W.collide(b,from);b.y=W.ground(b.x,b.z,was);
        const here=`${why} at ${tx.toFixed(1)},${tz.toFixed(1)} (${was.toFixed(2)} to ${b.y.toFixed(2)})`;
        assert.ok(Math.hypot(b.x-tx,b.z-tz)<.02,'stopped: '+here);assert.ok(Math.abs(b.y-was)<=STEP,'step: '+here);assert.ok(b.y>=P.heightAt(b.x,b.z)-.01,'sunk: '+here)}}};
  const runs=walls.map(q=>[...q.bays,...q.ends].sort((a,b)=>a.x0-b.x0));
  for(const [n,q] of walls.entries()){const run=runs[n];
    for(const B of run)for(const t of [.2,.5,.8]){const x=B.x0+(B.x1-B.x0)*t,p=[at(q,x,BACK+3),at(q,x,3)];go(p,'onto wall '+n);go(p.reverse(),'off wall '+n);
      assert.ok(Math.abs(W.ground(...at(q,x,3))-B.top)<.01,`the walk is not what one stands on: wall ${n} at ${x.toFixed(1)}: ${W.ground(...at(q,x,3))} on ${B.top}`)}
    for(const z of [2,4,BACK-.4]){const p=[at(q,run[0].x0+.4,z),at(q,run.at(-1).x1-.4,z)];go(p,'along wall '+n);go(p.reverse(),'back along wall '+n)}}
  const turned=walls.map((q,n)=>{if(!q.corner)return 0;const m=walls.findIndex((o,i)=>i!==n&&o.shut?.includes(-1));
    for(const z of [1.5,3,5]){const p=[at(q,q.bays.at(-1).x1-2,z),at(walls[m],walls[m].bays[0].x0+2,z)];go(p,'round the corner');go(p.reverse(),'back round the corner')}return 1}).reduce((a,b)=>a+b,0);
  assert.ok(walls.length>=2&&turned>=1,'the two harbor walls and their corner');
  console.log(`ok  ${walls.length} walls over the quays: onto the walk, along it and round ${turned} corner with no step over ${STEP} m`);
}

/* the climb to the palace, and its gardens */
{
  const pal=P.place('palace'),door=P.place('door');
  assert.ok(pal.y>=75&&pal.y<=90,'palace height '+pal.y);
  for(const [lx,lz] of [[0,0],[-200,-150],[200,-150],[-200,150],[200,150],[0,220],[250,0],[-250,0]]){const [x,z]=toWorld(pal,lx,lz);assert.ok(Math.abs(P.heightAt(x,z)-pal.y)<4,`palace ground at ${lx},${lz}: ${P.heightAt(x,z)}`)}
  const G=P.garden,rail=G.filter(g=>g.kind==='balustrade'),kinds=new Set(G.map(g=>g.kind));
  // the gardens' wiverwells are drawn as adorn props now
  const gpal=P.place('palace');if(P.props.flat().some(p=>p.kind==='adorn'&&(p.form==='noble'||p.form==='stepped')&&Math.hypot(p.x-gpal.x,p.z-gpal.z)<600))kinds.add('wiverwell');
  assert.ok(['froughter','wiverwell','bench','balustrade','pool'].every(k=>kinds.has(k)),'gardens: '+[...kinds]);
  for(const g of G){assert.ok(P.shoreAt(g.x,g.z)>11,g.kind+' over the brink');assert.ok(Math.abs(g.y-P.heightAt(g.x,g.z))<.01,g.kind+' off the ground')}
  // the balustrade is one run along the cliff
  let gaps=0,len=0;for(let i=0;i<rail.length;i++){len+=rail[i].w;if(i&&Math.hypot(rail[i].x-rail[i-1].x,rail[i].z-rail[i-1].z)>(rail[i].w+rail[i-1].w)/2+1.5)gaps++}
  assert.ok(len>700&&gaps===0,`balustrade ${len|0} m with ${gaps} gaps`);
  console.log(`ok  palace at ${pal.y} m; gardens: ${G.length} pieces, balustrade ${len|0} m`);
}

/* the dome from the arrival beach: nothing may stand between */
{
  const pal=P.place('palace'),door=P.place('door'),dx=pal.x-door.x,dz=pal.z-door.z,far=Math.hypot(dx,dz),ux=dx/far,uz=dz/far;
  const SIZE=[[9,3.6],[12.5,3],[11,1.2],[5.5,2.4],[1.5,1],...Object.values(TALL).map(([r,h])=>[h,r])];
  // everything that could stand in the way, filed in 32 m squares
  const map=new Map(),file=(x,z,r,o)=>{for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)for(let j=Math.floor((z-r)/32);j<=Math.floor((z+r)/32);j++){const k=i+','+j;(map.get(k)||map.set(k,[]).get(k)).push(o)}};
  for(let i=0;i<L.length;i+=LOT){const [x,z,y,w,d,yaw,floors]=L.subarray(i,i+7),c=Math.cos(yaw),s=Math.sin(yaw);file(x,z,Math.hypot(w,d)/2,{what:'lot',x,z,top:y+floors*3.3+4.5,hit:(px,pz)=>Math.abs((px-x)*c-(pz-z)*s)<w/2&&Math.abs((px-x)*s+(pz-z)*c)<d/2})}
  const T=P.trees;for(let i=0;i<T.length;i+=TREE){const [h,r]=SIZE[T[i+4]],k=T[i+3],x=T[i],z=T[i+2];file(x,z,r*k,{what:'tree',x,z,top:T[i+1]+h*k,hit:(px,pz)=>Math.hypot(px-x,pz-z)<r*k*.85})}
  for(const p of P.places)if(p.id==='belltower')file(p.x,p.z,5,{what:'bell tower',x:p.x,z:p.z,top:p.y+34,hit:(px,pz)=>Math.hypot(px-p.x,pz-p.z)<4});
  // and everything else that stands: the walker's own solids, with a roof on top of the named buildings
  const done=new Set();
  for(let c=0;c<CHUNKS*CHUNKS;c++)for(const o of P.solidsOf(c)){if(done.has(o))continue;done.add(o);
    if(o.r!==undefined){if(o.r>1)file(o.x,o.z,o.r,{what:'post',x:o.x,z:o.z,top:o.top,hit:(px,pz)=>Math.hypot(px-o.x,pz-o.z)<o.r});continue}
    if(o.w<2&&o.d<2)continue;const co=Math.cos(o.yaw),si=Math.sin(o.yaw);file(o.x,o.z,Math.hypot(o.w,o.d)/2,{what:'building',x:o.x,z:o.z,top:o.top+(o.wall?0:3),hit:(px,pz)=>Math.abs((px-o.x)*co-(pz-o.z)*si)<o.w/2&&Math.abs((px-o.x)*si+(pz-o.z)*co)<o.d/2})}
  const block=(ex,ey,ez,tx,ty,tz)=>{const n=Math.ceil(Math.hypot(tx-ex,tz-ez)/1.5);for(let k=4;k<n;k++){const t=k/n,x=ex+(tx-ex)*t,y=ey+(ty-ey)*t,z=ez+(tz-ez)*t;if((t*far)>far-260)return null;
    if(P.heightAt(x,z)>y)return 'ground';for(const o of map.get(Math.floor(x/32)+','+Math.floor(z/32))||[])if(o.top>y&&o.hit(x,z))return `${o.what} at ${x|0},${z|0} (${(t*far)|0} m out)`}return null};
  // the drum and dome: [height over the palace's ground, half width]
  const DOME=[[32,38],[42,36],[52,34],[64,30],[76,20],[86,6],[95,0]],HALL=[[14,60],[24,48]];
  const eyes=[[0,0],[-8,0],[8,0],[0,-6],[0,7],[-5,-4],[5,5],[0,-1.8]].map(([a,b])=>[door.x+a,door.z+b]).filter(([x,z])=>P.shoreAt(x,z)>1);
  let rays=0,hidden=0,hall=0,hallHidden=0,first='';
  // the palace's whole width, 400 m: the walls from a little above its ground, all the way to both ends
  const WIDE=[[8,200],[16,200],[24,190]];let wide=0,wideHidden=0,wideFirst='';
  for(const [ex,ez] of eyes){const ey=P.heightAt(ex,ez)+1.65;
    for(const [list,dome] of [[DOME,1],[HALL,0]])for(const [h,hw] of list)for(const s of hw?[-1,-.5,0,.5,1]:[0]){
      const why=block(ex,ey,ez,pal.x-uz*hw*s,pal.y+h,pal.z+ux*hw*s);if(dome){rays++;if(why){hidden++;first||=why}}else{hall++;if(why)hallHidden++}}}
  for(const [ex,ez] of eyes)for(const [h,hw] of WIDE)for(let s=-1;s<=1;s+=.125){wide++;const why=block(ex,P.heightAt(ex,ez)+1.65,ez,pal.x-uz*hw*s,pal.y+h,pal.z+ux*hw*s);if(why){wideHidden++;wideFirst||=why}}
  // and from the door itself no lantern stands in front of it
  for(let i=0;i<P.lanterns.length;i+=4){const x=P.lanterns[i]-door.x,z=P.lanterns[i+2]-door.z,a=x*ux+z*uz;if(a>0&&a<600)assert.ok(Math.abs(x*uz-z*ux)>a*200/far,`a lantern stands before the palace at ${a|0} m`)}
  console.log(`ok  the palace's width from the door: ${wideHidden} of ${wide} rays blocked${wideFirst?' ('+wideFirst+')':''}; ${(400/far*180/Math.PI).toFixed(1)} degrees wide`);
  assert.ok(wideHidden<=wide*.01,'the palace is hidden from the door: '+wideFirst);
  const ey=P.heightAt(door.x,door.z)+1.65,deg=h=>Math.atan((pal.y+h-ey)/far)*180/Math.PI;
  let low=0;while(low<95&&block(door.x,ey,door.z,pal.x,pal.y+low,pal.z))low++;
  console.log(`ok  from the door (${eyes.length} spots): ${hidden} of ${rays} rays to the drum and dome blocked, main hall ${hallHidden} of ${hall}; clear from ${deg(low).toFixed(2)} to ${deg(95).toFixed(2)} degrees up (the dome is ${(deg(95)-deg(32)).toFixed(2)} tall, ${(76/far*180/Math.PI).toFixed(2)} wide)`);
  assert.ok(hidden<=rays*.01,'the dome is hidden from the door: '+first);
}

/* walking from the door: a 2 m raster of everywhere feet can go */
{
  const M=N*2,H=new Float32Array(M*M),shut=new Uint8Array(M*M),X=i=>WORLD.x0+(i+.5)*2,Z=j=>WORLD.z0+(j+.5)*2;
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const h=P.heightAt(X(i),Z(j));H[j*M+i]=h;if(h<-.4)shut[j*M+i]=1}
  const over=(o,w,d,f)=>{const R=Math.hypot(w,d)/2,c=Math.cos(o.yaw),s=Math.sin(o.yaw);
    for(let j=Math.floor((o.z-R-WORLD.z0)/2);j<=Math.floor((o.z+R-WORLD.z0)/2);j++)for(let i=Math.floor((o.x-R-WORLD.x0)/2);i<=Math.floor((o.x+R-WORLD.x0)/2);i++){
      if(i<0||j<0||i>=M||j>=M)continue;const dx=X(i)-o.x,dz=Z(j)-o.z,lx=dx*c-dz*s,lz=dx*s+dz*c;if(Math.abs(lx)<=w/2&&Math.abs(lz)<=d/2)f(j*M+i,lz)}};
  for(let i=1;i<P.stream.length/4;i++){const ax=P.stream[4*i-4],az=P.stream[4*i-2],bx=P.stream[4*i],bz=P.stream[4*i+2];over({x:(ax+bx)/2,z:(az+bz)/2,yaw:Math.atan2(bx-ax,bz-az)},5,Math.hypot(bx-ax,bz-az)+1,k=>shut[k]=1)}
  for(const d of P.decks)over(d,d.w,d.d,(k,lz)=>{const y=d.y0+(d.y1-d.y0)*(lz/d.d+.5);if(y>H[k]||shut[k]){H[k]=Math.max(y,H[k]);shut[k]=0}});
  const done=new Set();
  for(let c=0;c<CHUNKS*CHUNKS;c++)for(const s of P.solidsOf(c)){if(done.has(s))continue;done.add(s);
    if(s.r===undefined)over(s,s.w,s.d,k=>shut[k]=1);else if(s.r>1)over({x:s.x,z:s.z,yaw:0},s.r*1.6,s.r*1.6,k=>shut[k]=1)}
  const seen=new Uint8Array(M*M),queue=new Int32Array(M*M),door=P.place('door');
  const cell=(x,z)=>Math.floor((z-WORLD.z0)/2)*M+Math.floor((x-WORLD.x0)/2);
  let head=0,tail=0;queue[tail++]=cell(door.x,door.z+2);seen[queue[0]]=1;
  while(head<tail){const k=queue[head++];for(const o of [k-1,k+1,k-M,k+M]){if(o<0||o>=M*M||seen[o]||shut[o]||Math.abs(H[o]-H[k])>1.1)continue;seen[o]=1;queue[tail++]=o}}
  const reach=(x,z,r=6)=>{for(let j=-r;j<=r;j+=2)for(let i=-r;i<=r;i+=2)if(seen[cell(x+i,z+j)])return true;return false};
  const front=(id,off)=>{const p=P.place(id);return toWorld(p,0,-off(p))},gate=P.place('gate');
  const goals={gate:[gate.x+14,gate.z-2],'palace steps':front('palace',()=>200),library:front('library',p=>p.d/2+18),arena:front('barbitseum',p=>p.r+6),square:[P.place('square').x,P.place('square').z],
    tega:front('tega',p=>p.d/2+4),harbor:(q=>[q.x,q.z])(P.places.filter(p=>p.pier).sort((a,b)=>Math.abs(a.x-mapX(533))-Math.abs(b.x-mapX(533)))[0]),'southern tip':[mapX(1305),mapZ(1515)],waterfall:[mapX(1170),mapZ(1340)]};
  for(const [name,[x,z]] of Object.entries(goals))assert.ok(reach(x,z,name==='southern tip'||name==='waterfall'?40:8),'cannot walk from the door to the '+name);
  for(const p of P.places)if(p.id==='civic')assert.ok(reach(...toWorld(p,0,-p.d/2+2),4),'cannot walk from the door to the '+p.site);
  let doors=0;for(let i=0;i<count;i++){const [x,z,,,d,yaw]=L.subarray(i*LOT,i*LOT+6),o=d/2+1.6;if(reach(x-Math.sin(yaw)*o,z-Math.cos(yaw)*o,2))doors++}
  console.log(`ok  walkable from the door to ${Object.keys(goals).join(', ')}; ${(doors/count*100).toFixed(1)}% of front doors`);
  assert.ok(doors>count*.97,'too many doors cut off');
  assert.ok(door.y>1.3&&door.y<1.9&&P.shoreAt(door.x,door.z-12)>0&&P.shoreAt(door.x,door.z-19)<0,'door not on the sand by the water');
}
/* the ground kept for the civic buildings: level, with nothing on it (that one can walk to it is checked with the walk, above) */
{
  const sites=P.places.filter(p=>p.id==='civic');
  assert.deepEqual(sites.map(p=>p.site).sort(),CIVIC.map(c=>c.id).sort(),'a civic site did not fit');
  for(const p of sites){const c=CIVIC.find(c=>c.id===p.site),at=`${p.site} at ${p.x|0},${p.z|0}`;
    assert.ok(p.w>=Math.round(c.w*.85)&&p.d>=Math.round(c.d*.85),at+' shrunk too far');
    let lo=1e9,hi=-1e9;for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){const h=P.heightAt(...toWorld(p,a/8*(p.w-6),b/8*(p.d-6)));lo=Math.min(lo,h);hi=Math.max(hi,h)}
    assert.ok(hi-lo<.2&&Math.abs(lo-p.y)<.2,`${at} not level: ${lo.toFixed(2)}..${hi.toFixed(2)} at y ${p.y.toFixed(2)}`);
    const box={x:p.x,z:p.z,hw:p.w/2,hd:p.d/2,c:Math.cos(p.yaw),s:Math.sin(p.yaw)};
    for(let i=0;i<L.length;i+=LOT)if(Math.hypot(L[i]-p.x,L[i+1]-p.z)<90)assert.ok(!boxesOverlap(box,{x:L[i],z:L[i+1],hw:L[i+3]/2,hd:L[i+4]/2,c:Math.cos(L[i+5]),s:Math.sin(L[i+5])},.5),at+' has a house on it');
  }
  console.log(`ok  ${sites.length} civic sites level and free: ${sites.map(p=>`${p.site} ${p.w}x${p.d}`).join(', ')}`);
}

/* the town: markets, walk-in stores, spots, patrol walks */
{
  const stores=P.stores,spots=P.props.flat().filter(p=>p.kind==='spot'),trades=new Set(P.markets.map(m=>m.trade));
  assert.ok(P.markets.length>=10&&trades.size>=10,'markets '+P.markets.length);
  assert.ok(stores.filter(s=>s.kind==='shop').length>=60&&stores.filter(s=>s.kind==='tavern').length>=14,'stores '+stores.length);
  assert.ok(new Set(stores.filter(s=>!s.village).map(s=>s.district)).size===KIND_NAMES.length,'a district without a store');
  for(const s of stores){
    const at=`store at ${s.x|0},${s.z|0}`,door=P.heightAt(...toWorld(s,0,-s.d/2-.4));
    assert.ok(s.w>=7&&s.d>=8&&L[s.lot*LOT]===s.x&&s.floorY-door<(s.village?.51:.45)&&s.floorY>door,at);   // (the three steps before a door go down .51)
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)assert.ok(P.heightAt(...toWorld(s,a*s.w/4,b*s.d/4))<=s.floorY,at+' ground over the floor');
    assert.equal(P.storeAt(s.x,s.z),s);
  }
  for(const act of ['keep','browse','hammer','draw','drink','sweep','play','perform','watch','load','mend','read','guard','royal','lean','pray'])assert.ok(spots.some(p=>p.act===act),'no '+act+' spot');
  assert.ok(P.beats.filter(b=>b.kind==='city').length>=P.markets.length&&P.beats.some(b=>b.kind==='royal'),'beats '+P.beats.length);
  assert.equal(P.districtAt(mapX(1570),mapZ(1120)),'slum');
  console.log(`ok  ${P.markets.length} markets, ${stores.length} stores, ${spots.length} spots, ${P.beats.length} beats`);
}
assert.ok(took<8500,'plan took '+took);
console.log('all good');

/* ---------- the picture ---------- */
function png(file,[px0,py0,pw,ph],zoom){
  const W=Math.round(pw*zoom),H=Math.round(ph*zoom),img=Buffer.alloc(H*(1+W*3)),m=4/zoom,ox=mapX(px0),oz=mapZ(py0);
  const set=(i,j,c,a=1)=>{if(i<0||j<0||i>=W||j>=H)return;const o=j*(1+W*3)+1+i*3;for(let k=0;k<3;k++)img[o+k]=img[o+k]*(1-a)+clamp(c[k],0,255)*a};
  const mixc=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
  const cov=[0,0,0,0];
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const x=ox+(i+.5)*m,z=oz+(j+.5)*m,s=P.shoreAt(x,z),h=P.heightAt(x,z);let c;
    if(s<0){c=mixc([120,190,190],[26,72,98],clamp(-s/45,0,1));c=mixc(c,[20,62,88],clamp((-h-8)/22,0,1))}
    else{
      P.coverAt(x,z,cov);c=s<34?[230,219,182]:[176,152,116];
      c=mixc(c,[92,126,62],cov[1]);c=mixc(c,[46,76,42],cov[2]);c=mixc(c,[188,172,142],cov[0]);c=mixc(c,[104,88,72],cov[3]);
      const r=P.road[2*(clamp((z-WORLD.z0)/CELL|0,0,N-1)*N+clamp((x-WORLD.x0)/CELL|0,0,N-1))+1];if(r)c=mixc(c,[228,220,200],r/255);
      const shade=clamp(1+((P.heightAt(x-4,z-4)-P.heightAt(x+4,z+4))*.06),.6,1.3);c=c.map(v=>v*shade);
    }
    set(i,j,c);
  }
  const rect=(x,z,w,d,yaw,c,a=1)=>{const R=Math.hypot(w,d)/2,co=Math.cos(yaw),si=Math.sin(yaw);
    for(let j=Math.floor((z-R-oz)/m);j<=Math.ceil((z+R-oz)/m);j++)for(let i=Math.floor((x-R-ox)/m);i<=Math.ceil((x+R-ox)/m);i++){
      const dx=ox+(i+.5)*m-x,dz=oz+(j+.5)*m-z,lx=dx*co-dz*si,lz=dx*si+dz*co;if(Math.abs(lx)<=w/2&&Math.abs(lz)<=d/2)set(i,j,typeof c==='function'?c(lx,lz):c,a)}};
  const dot=(x,z,r,c,a=1)=>{for(let j=Math.floor((z-r-oz)/m);j<=(z+r-oz)/m;j++)for(let i=Math.floor((x-r-ox)/m);i<=(x+r-ox)/m;i++)if(Math.hypot(ox+(i+.5)*m-x,oz+(j+.5)*m-z)<=r)set(i,j,c,a)};
  const line=(pts,w,c)=>{for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i];rect((ax+bx)/2,(az+bz)/2,Math.max(w,m),Math.hypot(bx-ax,bz-az)+w*.4,Math.atan2(bx-ax,bz-az),c)}};
  for(const r of P.roads){const pts=[];for(let i=0;i<r.pts.length;i+=2)pts.push([r.pts[i],r.pts[i+1]]);for(let i=1;i<pts.length;i++)line([pts[i-1],pts[i]],r.hw[i]*2,r.id==='ring'||r.id==='palace'?[236,222,186]:[205,192,166])}
  const st=[];for(let i=0;i<P.stream.length;i+=4)st.push([P.stream[i],P.stream[i+2]]);line(st,6,[62,140,152]);
  const ROOF=[[[172,88,56],[190,108,66],[150,74,50],[198,140,96],[206,170,124]],[[186,160,120],[160,140,110],[204,180,138]],[[232,222,200],[220,206,180]],[[112,86,64],[134,102,72],[96,80,66]],[[128,112,100],[150,132,112],[110,100,96]],[[214,128,84],[230,190,146],[190,96,62]],[[96,108,140],[120,130,160]],[[104,94,86],[126,104,84]]];
  for(let i=0;i<L.length;i+=LOT){
    const [x,z,y,w,d,yaw,floors,style,seed]=L.subarray(i,i+9);if(x<ox-30||z<oz-30||x>ox+W*m+30||z>oz+H*m+30)continue;
    const pal=ROOF[style],c=pal[seed*997%pal.length|0],flat=L[i+11]&2;
    // a shadow to the north west reads as height
    rect(x+floors*.55,z+floors*.45,w,d,yaw,[40,32,30],.34);
    rect(x,z,w-Math.min(.5,m*.4),d-Math.min(.5,m*.4),yaw,flat?()=>c.map(v=>v*1.08):(lx,lz)=>c.map(v=>v*(lz<0?1.12:.86)));
  }
  for(const p of P.places){
    if(p.id==='palace'){rect(p.x,p.z,p.w,p.d,p.yaw,[232,226,212]);for(const a of [-120,120])for(const b of [-60,70]){const [x,z]=toWorld(p,a,b);rect(x,z,80,70,p.yaw,[94,136,72]);rect(x,z,34,28,p.yaw,[86,150,170])}dot(p.x,p.z,45,[248,238,205]);dot(p.x,p.z,26,[255,248,222])}
    else if(p.id==='library'){rect(p.x,p.z,p.w,p.d,p.yaw,[214,200,170]);dot(p.x,p.z,36,[238,228,200]);for(const a of [-1,1])for(const b of [-1,1])dot(...toWorld(p,a*98,b*68),13,[236,224,196])}
    else if(p.id==='college'||p.id==='oboras')rect(p.x,p.z,p.w,p.d,p.yaw,p.id==='oboras'?[235,120,90]:[210,196,168]);
    else if(p.id==='tega'||p.id==='school'){rect(p.x,p.z,p.w,p.d,p.yaw,[140,116,90]);rect(p.x,p.z,p.w-20,p.d-18,p.yaw,[214,190,140])}
    else if(p.id==='barbitseum'){dot(p.x,p.z,p.r,[150,130,104]);dot(p.x,p.z,p.r-14,[198,176,138]);dot(p.x,p.z,p.r-40,[226,204,156]);dot(p.x,p.z,9,[120,100,82])}
    else if(p.id==='mosaic')dot(p.x,p.z,p.r,[206,80,52]);
    else if(p.id==='belltower')rect(p.x,p.z,7,7,p.yaw,[90,70,60]);
    else if(p.id==='well'||p.id==='fountain')dot(p.x,p.z,3,[90,160,200]);
    else if(p.id==='wall')rect(p.x,p.z,p.len,6,p.yaw,[140,124,104]);
    else if(p.id==='walltower'||p.id==='gate')dot(p.x,p.z,p.r||12,[170,150,120]);
    else if(p.id==='door')dot(p.x,p.z,Math.max(3,m*2),[255,60,200]);
    else if(p.id==='spring')dot(p.x,p.z,10,[110,180,220]);
  }
  for(const d of P.decks)if(d.kind!=='palacesteps')rect(d.x,d.z,d.w,d.d,d.yaw,d.kind==='bridge'?[210,200,180]:[136,120,100]);
  const T=P.trees,TC=[[52,92,42],[34,66,40],[30,58,34],[108,128,74],[72,104,48]];
  for(let i=0;i<T.length;i+=TREE)dot(T[i],T[i+2],2.7*T[i+3],TC[T[i+4]]||TC[0],.92);
  for(const list of P.props)for(const p of list){
    if(p.kind==='rock')dot(p.x,p.z,p.r,[122,100,82]);else if(zoom>=3)dot(p.x,p.z,1,p.kind==='stall'?[220,60,50]:p.kind==='banner'?[150,20,30]:[90,64,44]);
  }
  if(zoom>=2)for(let i=0;i<P.lanterns.length;i+=4)dot(P.lanterns[i],P.lanterns[i+2],.8,[255,70,40]);
  for(const [n,o] of P.isles.entries()){const {edge}=isleEdge(o.r,isleSeed(o,n));
    // ragged green mats
    for(let j=Math.floor((o.z-o.r*1.2-oz)/m);j<=(o.z+o.r*1.2-oz)/m;j++)for(let i=Math.floor((o.x-o.r*1.2-ox)/m);i<=(o.x+o.r*1.2-ox)/m;i++){
      const dx=ox+(i+.5)*m-o.x,dz=oz+(j+.5)*m-o.z,a=Math.atan2(dz,dx),r=edge((a+Math.PI*2)%(Math.PI*2));if(Math.hypot(dx,dz)>r)continue;
      const n=hash2(Math.floor(dx/9),Math.floor(dz/9),7);set(i,j,o.crop&&Math.floor((dx+dz)/11)%2?[110,140,96]:[52+n*26,100+n*30,44+n*10])}
  }
  const chunk=(type,data)=>{const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length,0);b.write(type,4);data.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,8+data.length)),8+data.length);return b};
  const head=Buffer.alloc(13);head.writeUInt32BE(W,0);head.writeUInt32BE(H,4);head[8]=8;head[9]=2;
  writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(img)),chunk('IEND',Buffer.alloc(0))]));
  console.log('drew',file,W+'x'+H);
}
