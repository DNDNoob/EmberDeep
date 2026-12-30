// The civic buildings: every descriptor checked, then each one walked into from its street, through all its rooms and out again by the
// walker's own rule; spots and seats free; the jail's doors; the meshes within their triangles and their build within its slices.
// The public restrooms: seven, open to the street, every seat sat on and left again, hands washed, nobody in the wrong hall, one keeper by night.
// The temples have all their windows; the council's floor is reached on foot from the palace forecourt, and nothing else behind the front is.
//   node tools/aritor_civic_test.mjs        (and a made-up two-story house, for the upstairs)      ONLY=id,id  the walk and meshes of a few
import assert from 'node:assert/strict';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {createWalk,RADIUS} from '../src/aritor/walk.js';
import {CIVIC_DEFS,HALL_DEFS,DEEP_DEFS} from '../src/aritor/civic/index.js';
import {CIVIC} from '../src/aritor/civic-sites.js';
import {layoutCivic,ITEMS,levelAt,doorRect,RISE} from '../src/aritor/civic/layout.js';
import {Kit} from '../src/assets/aritor-kit.js';
import {civicExterior,civicInterior,DRAW} from '../src/assets/aritor-civic.js';
import {readFileSync} from 'node:fs';
import {SEED} from '../src/aritor/config.js';
import {PANES} from '../src/aritor/sacred.js';
import {createSeats} from '../src/aritor/sit.js';
import {basinAt} from '../src/aritor/wash.js';
import {placeTalk} from '../src/aritor/people/passers.js';
import {ARITOR_BODIES} from '../src/assets/aritor-people.js';

for(const d of [...Object.values(CIVIC_DEFS),...Object.values(HALL_DEFS),...Object.values(DEEP_DEFS)]){
  const site=CIVIC.find(s=>s.id===d.id);assert.equal(!site,!!d.at,d.id+': no such site');
  if(site)assert.ok(d.size[0]<=site.w*0.85+0.5&&d.size[1]<=site.d*0.85+0.5,d.id+': larger than its site can shrink to');
  assert.ok(d.rooms.length<=(d.deep?12:10)&&(d.yard||d.rooms.length>=4),d.id+': 4 to 10 rooms (yard:true may have fewer)');
  const inB=r=>d.blocks.some(B=>r.x0>=B.x0&&r.x1<=B.x1&&r.z0>=B.z0&&r.z1<=B.z1);
  for(const r of d.rooms)assert.ok(inB(r),`${d.id}: ${r.id} is outside every block`);
  for(const it of d.items){assert.ok(d.furniture?.[it.k]||ITEMS[it.k]&&DRAW[it.k],`${d.id}: item ${it.k}`)}
  for(const B of d.blocks)for(const x of [B.x0,B.x1])assert.ok(Math.abs(x)<=d.size[0]/2,d.id+': a block past its size');
}
// seven temples, one for each god: all seven gods in their windows, the house's own by far the largest and over the altar, side lights of no other color than its own, a statue; and Eloyan's round window, a painted sky, an altar, and priests
const KINGS=['gado','tega','kalon','ari','vando','tomah','fraya','eloyan'],houses=Object.values(CIVIC_DEFS).filter(d=>d.id.startsWith('temple-'));assert.equal(houses.length,7);assert.deepEqual(houses.map(d=>d.god).sort(),KINGS.slice(0,7).sort(),'one temple for each god');
for(const d of houses){
  const has=[...d.windows,...d.skylights||[]].map(w=>w.pane);for(const g of KINGS)assert.ok(has.includes(g),`${d.id}: the window of ${g}`);
  {const tall=g=>Math.max(...d.windows.filter(w=>w.pane===g).map(w=>w.head-w.sill)),own=d.windows.find(w=>w.pane===d.god);assert.equal(d.windows.filter(w=>w.pane===d.god).length,1,d.id+': one great window');assert.deepEqual(own.out,[0,1],d.id+': it stands over the altar');for(const g of KINGS.slice(0,7))if(g!==d.god)assert.ok(tall(g)<tall(d.god)*0.75,`${d.id}: ${g}'s window is as large as ${d.god}'s`);
    const big=d.items.filter(i=>i.k==='god').sort((a,b)=>b.s-a.s)[0];assert.equal(big.g,d.god,d.id+': its own god stands tallest')}
  assert.ok(!has.some(p=>p.startsWith('light-')&&p!=='light-'+d.god),d.id+': its side lights');
  assert.ok(d.items.some(i=>i.k==='god'&&i.g===d.god)&&d.name.toLowerCase()==='temple of '+d.god,d.id+': its statue and its name');
  assert.ok(d.rooms.some(r=>r.vault||r.paint)&&d.items.some(i=>/altar$|^starbasin$/.test(i.k))&&d.spots.filter(q=>q.who==='priest').length>=3&&d.rooms.length>=4,d.id+': not a temple yet');
  for(const w of d.windows)if(w.pane){assert.ok(w.pane in PANES,d.id+': pane '+w.pane);if(KINGS.slice(0,7).includes(w.pane))assert.ok(Math.abs((w.head-w.sill)/w.w-3)<0.05,`${d.id}: ${w.pane} is stretched`)}
}
assert.equal(new Set(houses.map(d=>d.size.join())).size,7,'the temples differ');
// the council: nine seats in a half circle, three of each house, round one speaker
{const d=HALL_DEFS.council,sit=d.spots.filter(q=>q.act==='sit'&&q.y===0.3);assert.equal(sit.length,9);for(const w of ['priest','scholar','sercie'])assert.equal(sit.filter(q=>q.who===w).length,3,w)}
const P=planQueries(await buildPlan(SEED)),walk=createWalk(P);
// the sites marked built are the ones with a building, and only those show on the map
assert.deepEqual(CIVIC.filter(s=>s.built).map(s=>s.id).sort(),Object.keys(CIVIC_DEFS).sort(),'civic-sites.js: built');
for(const p of P.places.filter(p=>p.id==='civic')){const s=CIVIC.find(s=>s.id===p.site);assert.ok(s.name&&p.name===s.name,p.site+': no name');assert.equal(!p.hidden,!!s.built,p.site+': hidden')}
// the upstairs, tried on a site no descriptor has taken yet (or, when all are taken, on the inn's)
const LOFT={id:CIVIC.filter(s=>!CIVIC_DEFS[s.id]).at(-1)?.id||'inn',size:[14,12],stone:[0.4,0.35,0.28],
  blocks:[{x0:-7,x1:7,z0:-5,z1:5,h:7.4,roof:'flat'}],
  rooms:[{id:'down',x0:-6.4,x1:6.4,z0:-4.4,z1:4.4,h:3.2,floor:'flag',wall:[0.5,0.4,0.3]},{id:'up',x0:-6.4,x1:6.4,z0:-4.4,z1:4.4,y:3.5,h:3.2,floor:'plank',wall:[0.5,0.4,0.3]}],
  doors:[{x:0,z:-4.7,axis:'x',w:2,h:2.7,t:0.6,out:[0,-1]}],windows:[{x:-4,z:-4.7,axis:'x',w:1.2,sill:1,head:2.4,y:3.5,t:0.6,out:[0,-1]}],
  steps:[{x:5.4,z:0,w:1.6,d:6,y0:0,y1:3.5}],
  items:[{k:'table',x:-3,z:0},{k:'bench',x:-3,z:1.2,lv:3.5},{k:'post',x:0,z:2}],
  furniture:{post:{size:[0.4,0.4,1],draw:(B,it,H)=>B.wood(H.colors.OAK).at(0,0,0,0.3,1,0.3)}},
  spots:[{act:'stand',x:2,z:0,yaw:0,who:'keeper'},{act:'stand',x:-2,z:-2,yaw:0,who:'keeper',lv:3.5}],lamps:[[0,3,0,1],[0,6,0,1]]};
layoutCivic(P,{...CIVIC_DEFS,[LOFT.id]:LOFT});
for(const d of [...Object.values(CIVIC_DEFS),...Object.values(HALL_DEFS),...Object.values(DEEP_DEFS)])assert.ok(P.civic.some(b=>b.id===d.id),d.id+': not in the plan');

// the walk, on a 0.2 m grid of the building's own frame: every step is taken by walk.collide's rule, so whatever is reached can be left again
// With `goals` (places proved to lead out) it stops at the first it meets, and says whether it met one.
function reach(b,from,fy,goals){
  const S=0.2,W=Math.ceil(b.w/S)+10,D=Math.ceil(b.d/S)+30,x0=-W*S/2,z0=-b.d/2-4,seen=new Map(),Q=[];
  const at=(i,j)=>b.world(x0+i*S,z0+j*S);
  let met=false;const ends=new Map((goals||[]).map(([x,z,y])=>[Math.round((z-z0)/S)*W+Math.round((x-x0)/S),y]));
  const add=(i,j,y)=>{const k=j*W+i,l=seen.get(k)||[];if(l.some(q=>Math.abs(q-y)<0.6))return;l.push(y);seen.set(k,l);Q.push([i,j,y]);if(ends.has(k)&&Math.abs(ends.get(k)-y)<0.6)met=true};
  const i0=Math.round((from[0]-x0)/S),j0=Math.round((from[1]-z0)/S);add(i0,j0,walk.ground(...at(i0,j0),fy));
  while(Q.length&&!met){const [i,j,y]=Q.pop(),[ax,az]=at(i,j);
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+di,v=j+dj;if(u<0||v<0||u>=W||v>=D)continue;const [x,z]=at(u,v);if(walk.allowed(x,z,ax,az,y))add(u,v,walk.ground(x,z,walk.ground(ax,az,y)))}}
  if(goals)return met;
  return (x,z,r=0.3,h)=>{for(let i=Math.floor((x-r-x0)/S);i<=(x+r-x0)/S;i++)for(let j=Math.floor((z-r-z0)/S);j<=(z+r-z0)/S;j++)if(Math.hypot(x0+i*S-x,z0+j*S-z)<=r&&seen.get(j*W+i)?.some(y=>h===undefined||Math.abs(y-h)<0.6))return true;return false};
}
for(const b of P.civic){if(process.env.ONLY&&!process.env.ONLY.split(',').includes(b.id))continue;
  const d=b.def,bad=[];
  // the street before it
  let start=null;const front=(b.top||b).d;for(const dz of [-1.5,-1,-2.5,-0.3])for(const dx of [0,-4,4,-8,8]){if(!start){const [x,z]=b.world(dx,-front/2+dz);if(!walk.blocked(x,z)&&walk.inside(x,z))start=[dx,-front/2+dz]}}
  assert.ok(start,d.id+': the street front is blocked');
  // every cell shut but the empty one, as the game starts
  const got=reach(b,start);
  for(const r of d.rooms){const x=(r.x0+r.x1)/2,z=(r.z0+r.z1)/2,stair=(d.steps||[]).some(q=>Math.abs(x-q.x)<q.w/2&&Math.abs(z-q.z)<q.d/2); // the middle of a stairwell is on its flight
    if(!got(x,z,Math.min(r.x1-r.x0,r.z1-r.z0)/2,stair?undefined:b.F+(r.y||0)))bad.push('room '+r.id+' not reached')}
  for(const c of b.cells)if(c.empty){const [x,z]=b.local(c.x,c.z);if(!got(x,z,0.6))bad.push('the empty cell is not reached')}
  // spots and seats: not inside anything, and (but for the prisoners') within reach
  const held=([x,z])=>b.cells.some(c=>{const [cx,cz]=b.local(c.x,c.z);return !c.empty&&Math.abs(x-cx)<1.9&&Math.abs(z-cz)<2.2});
  for(const q of d.spots){if(q.act==='lie'||q.act==='sit'||q.act==='gossip'||q.act==='drink'){if(!held([q.x,q.z])&&!got(q.x,q.z,1.3))bad.push(`${q.act} at ${q.x},${q.z} not reached`);continue}
    const [x,z]=b.world(q.x,q.z),y=b.F+(q.out?-RISE:levelAt(d,q.x,q.z,q.lv))+(q.y||0);
    if(walk.blocked(x,z,y,0.15))bad.push(`${q.act} at ${q.x},${q.z} stands in something`);else if(!held([q.x,q.z])&&!got(q.x,q.z,0.7,y))bad.push(`${q.act} at ${q.x},${q.z} not reached`)}
  assert.ok(b.seats.length>=2,d.id+': no free seats');
  for(const s of b.seats){const [x,z]=b.local(s.x,s.z);if(!got(x,z,1.2))bad.push(`seat at ${x.toFixed(1)},${z.toFixed(1)} not reached`)
    for(const q of d.spots)assert.ok((q.lv||0)>=2.5!==s.y>b.F+2.5||Math.hypot(q.x-x,q.z-z)>0.4,d.id+': a seat is taken')}
  // out again: from a spot reached in every room, the street
  const out=[[...start,walk.ground(...b.world(...start))]];
  for(const r of d.rooms){let at=null;for(let x=r.x0+0.4;x<r.x1&&!at;x+=0.4)for(let z=r.z0+0.4;z<r.z1&&!at;z+=0.4){const [wx,wz]=b.world(x,z);if(got(x,z,0.1,b.F+(r.y||0))&&!walk.blocked(wx,wz,b.F+(r.y||0)))at=[x,z]}
    if(at&&reach(b,at,b.F+(r.y||0),out))out.push([...at,b.F+(r.y||0)]);else bad.push('no way out of the '+r.id)}
  // the land never pokes through a floor
  for(const r of d.rooms)for(const x of [r.x0,r.x1])for(const z of [r.z0,r.z1]){const [wx,wz]=b.world(x,z);if(!d.deep&&P.heightAt(wx,wz)>b.F+(r.y||0)+0.01)bad.push(`ground through the floor of ${r.id} by ${(P.heightAt(wx,wz)-b.F).toFixed(2)} m`)}
  // pools are waded into, and (steps go both ways) out of
  for(const q of d.pools||[]){const x=(q.x0+q.x1)/2,z=(q.z0+q.z1)/2;if(!got(x,z,1.6,b.F-0.5))bad.push(`the pool at ${x},${z} is not waded in`)}
  assert.equal(bad.length,0,d.id+':\n'+[...new Set(bad)].join('\n'));
  // the meshes
  const size=[];
  for(const [name,make] of [['far',k=>civicExterior(k,b,2)],['mid',k=>civicExterior(k,b,1)],['near',k=>civicExterior(k,b,0)],['inside',k=>civicInterior(k,b)]].slice(d.deep?3:0)){
    let worst=0,tris=0;for(let n=0;n<3;n++){const k=new Kit(),it=make(k);let w=0,done=false;while(!done){const t=performance.now();done=it.next().done;w=Math.max(w,performance.now()-t)}tris=k.tris;worst=n?Math.min(worst,w):w}
    size.push(`${name} ${(tris/1000).toFixed(1)}k (${worst.toFixed(1)} ms)`);
    assert.ok(tris<{far:2500,mid:14000,near:90000,inside:250000}[name],`${d.id} ${name}: ${tris} triangles`);assert.ok(worst<8,`${d.id} ${name}: a ${worst.toFixed(1)} ms slice`);
  }
  console.log(`ok  ${d.id}: ${d.rooms.length} rooms, ${b.spots.length} spots, ${b.seats.length} free seats, ${b.solids.length} solids; ${size.join(', ')}`);
}
// what is under the ground: nobody above meets it, both ways down are inside, and nothing in the game speaks of it
for(const b of P.deep){const top=b.top,holes=top.def.holes;assert.equal(holes.length,2,'two ways down');
  for(const h of holes)assert.ok(top.def.rooms.some(r=>r.see!=='front'&&h.x0>=r.x0-0.01&&h.x1<=r.x1+0.01&&h.z0>=r.z0-0.01&&h.z1<=r.z1+0.01),'a way down stands open to the street');
  for(let i=0;i<4000;i++){const x=b.x+(i%80-40)*1.2,z=b.z+((i/80|0)-25)*1.3,y=walk.ground(x,z,1e3);assert.ok(!P.under(x,z,y+0.01)||holes.some(h=>{const [lx,lz]=b.local(x,z);return lx>h.x0-0.01&&lx<h.x1+0.01&&lz>h.z0-0.01&&lz<h.z1+0.01}),'somebody on the ground falls through it')}
  // and the land lies well over every room
  for(const r of b.def.rooms)for(let x=r.x0;x<=r.x1;x+=1)for(let z=r.z0;z<=r.z1;z+=1){const y=P.heightAt(...b.world(x,z))-b.F;assert.ok(y>r.h+(r.vault||0)+0.1||holes.some(h=>x>h.x0-0.6&&x<h.x1+0.6&&z>h.z0-0.6&&z<h.z1+0.6),`${r.id} would show above the ground`)}
  assert.ok(!b.def.name&&!b.def.spots.length&&!P.places.some(p=>p.site===b.id||/catacomb|crypt/i.test(JSON.stringify([p.name,p.site])))&&!CIVIC.some(s=>s.id===b.id),'it has a name, a place or people');
  console.log(`ok  under: ${b.def.rooms.length} rooms, both ways down, unseen and unnamed`)}
for(const f of ['src/news.js','src/aritor/people/book.js','src/aritor/people/chat.js','src/aritor/signs.js'])for(const l of readFileSync(new URL('../'+f,import.meta.url),'utf8').split('\n'))if(!/^\s*\/\//.test(l))assert.ok(!/catacomb|ossuary|under the (cemetery|chapel|burial)/i.test(l),f+' speaks of it: '+l.slice(0,120));
// from the palace forecourt, up the great stair and over the terrace, to the council's floor and back; the rest of the palace stays shut
{const p=P.place('palace'),S=0.25,X=70,Z0=-128,W=2*X/S+1,D=(150-Z0)/S|0,world=(i,j)=>toWorld(p,i*S-X,Z0+j*S);
  const flood=(lx,lz)=>{const Y=new Float32Array(W*D).fill(NaN),i=Math.round((lx+X)/S),j=Math.round((lz-Z0)/S),Q=[[i,j]];Y[j*W+i]=walk.ground(...world(i,j),1e3);
    while(Q.length){const [i,j]=Q.pop(),y=Y[j*W+i],[ax,az]=world(i,j);for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+di,v=j+dj,q=v*W+u;if(u<0||v<0||u>=W||v>=D||!Number.isNaN(Y[q]))continue;const [x,z]=world(u,v);if(walk.allowed(x,z,ax,az,y)){Y[q]=walk.ground(x,z,y);Q.push([u,v])}}}
    return (lx,lz,r=0.5)=>{for(let j=Math.ceil((lz-r-Z0)/S);j<=(lz+r-Z0)/S;j++)for(let i=Math.ceil((lx-r+X)/S);i<=(lx+r+X)/S;i++){const y=Y[j*W+i];if(!Number.isNaN(y))return y-p.y}return null}};
  const up=flood(12,-122),down=flood(0,10);
  for(const [n,x,z,h] of [['stair',12,-98],['terrace',12,-72,6],['hall',0,-30,6.66],['crossing',12,-15.7,6.66],['passage',0,-8,6.66],['speaker',0,10,6.66],['dais',0,20,6.96]]){const y=up(x,z);assert.ok(y!==null&&(h===undefined||Math.abs(y-h)<0.05),`${n}: ${y}`);assert.ok(down(x,z)!==null,n+': no way back')}
  assert.ok(down(12,-122)!==null,'no way out of the palace');
  for(const [x,z] of [[25,-20],[-25,-20],[25,20],[-25,20],[0,40],[40,0],[-40,0],[0,100],[60,60]])assert.equal(up(x,z,2),null,`the palace is open at ${x},${z}`);
  console.log('ok  palace: forecourt, stair, terrace, hall, council floor and back; the rest shut')}
// the public restrooms
{const R=P.civic.filter(b=>b.id.startsWith('latrine-')),seats=createSeats(P,{walk});assert.equal(R.length,7,'seven restrooms');assert.equal(P.places.filter(p=>p.site?.startsWith('latrine-')).length,7);let sat=0;
  for(const b of R){const d=b.def,hall=q=>d.rooms.find(r=>q.x>r.x0&&q.x<r.x1&&q.z>r.z0&&q.z<r.z1)?.id;
    assert.ok(d.doors.some(q=>q.out)&&d.rooms.some(r=>r.id==='women')&&d.rooms.some(r=>r.id==='men')&&d.rooms.some(r=>r.open),d.id+': two halls under the sky');
    // every free seat: from a step before it one is offered that very seat, sits on it and stands up again where one stood
    for(const s of b.seats){const fx=-Math.sin(s.yaw),fz=-Math.cos(s.yaw);let ok=false;
      for(const [far,off] of [[0.95,0],[1.15,0],[0.95,0.35],[0.95,-0.35]]){const x=s.x+fx*far-fz*off,z=s.z+fz*far+fx*off,l=Math.hypot(far,off),lx=(s.x-x)/l,lz=(s.z-z)/l,body={x,y:s.y,z};if(walk.blocked(x,z,s.y))continue;const q=seats.near(x,z,lx,lz,0,s.y);if(!q||Math.hypot(q.x-s.x,q.z-s.z)>0.05)continue;
        assert.ok(seats.sit(q,body)&&Math.abs(q.h-0.47)<0.01&&Math.abs(body.y-s.y)<0.01);assert.equal(seats.near(x,z,lx,lz,0,s.y),null);seats.stand(body);assert.ok(Math.hypot(body.x-x,body.z-z)<0.01,'up again');ok=true;break}
      assert.ok(ok,`${d.id}: nobody can sit at ${b.local(s.x,s.z).map(v=>v.toFixed(2))}`);sat++}
    // the basin: within reach from somewhere one can stand, only when looked at
    const w=P.basins.filter(q=>q.civic===b.id);assert.equal(w.length,1,d.id+': a basin');let can=0;
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2,r=w[0].r+0.5,x=w[0].x+Math.sin(a)*r,z=w[0].z+Math.cos(a)*r,y=walk.ground(x,z,b.F+0.5);if(walk.blocked(x,z,y))continue;const me={x,y,z,fx:-Math.sin(a),fz:-Math.cos(a)};if(basinAt(P,me)===w[0]){can++;assert.equal(basinAt(P,{...me,fx:-me.fx,fz:-me.fz}),null)}}
    assert.ok(can>=2,d.id+': the basin is not reached');
    // who is there, and what they talk of
    for(const q of b.spots)assert.ok(placeTalk(P,q)?.lines.length>=3,d.id+': nothing to say');
    const sitting=d.spots.filter(q=>q.act==='sit'||q.act==='gossip');assert.ok(sitting.length>=3,d.id+': nobody sits there');
    for(const q of d.spots){const h=hall(q);if((h==='women'||h==='men')&&q.who!=='servant')assert.equal(ARITOR_BODIES[q.as.body].sex,h==='women'?'f':'m',`${d.id}: ${q.who} in the ${h}'s hall`)}
    assert.equal(d.spots.filter(q=>q.chance[2]>0).length,1,d.id+': one keeper by night');assert.equal(d.spots.find(q=>q.chance[2]>0).who,'servant')}
  console.log(`ok  restrooms: ${R.length}, ${sat} seats sat on, a basin in each`)}
// the jail
const J=P.jail;assert.ok(J&&J.cells.length>=4&&J.cells[0].empty&&J.cells[0].door.open,'the first cell is the empty, open one');
for(const [i,c] of J.cells.entries()){
  const b=P.civic.find(b=>b.id==='dungeon'),mid=[c.door.x,c.door.z],y=c.y;
  J.shutCell(i);assert.ok(walk.blocked(...mid,y)&&!c.door.open,'a shut door does not hold');J.shutCell(i);
  J.openCell(i);assert.ok(!walk.blocked(...mid,y)&&c.door.open,'an open door holds');J.openCell(i);
  if(!c.empty)J.shutCell(i);assert.ok(b.cells.includes(c));
}
const r=J.release;assert.ok(!walk.blocked(r.x,r.z)&&walk.inside(r.x,r.z),'the release spot is free');
console.log(`ok  jail: ${J.cells.length} cells, open and shut, release outside the gate`);
