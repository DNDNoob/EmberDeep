// The places of the side quests: each stands where the table says, can be walked to by the player's own rule, and its states move what they
// should.  node tools/aritor_questplaces_test.mjs   (about 15 s)
import assert from 'node:assert';
import {buildPlan,planQueries,toWorld} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {ROOF,STAIR,SCOPE,DESK,BENCHES,roofPoint} from '../src/aritor/college-roof.js';
import {questPlaces,rootGrown,SEVEN} from '../src/aritor/quest-places.js';
import {scramble} from '../src/market-languages.js';
import {CIVIC_DEFS} from '../src/aritor/civic/index.js';
import {FARM} from '../src/aritor/quest-ground.js';
const P=planQueries(await buildPlan()),walk=createWalk(P);
// a walk along points in short steps, by the collider the player has
function go(pts,name){
  const b={x:pts[0][0],z:pts[0][1]},from={...b};b.y=walk.ground(b.x,b.z);let n=0;
  for(const [tx,tz] of pts.slice(1)){let last=1e9,stuck=0;
    for(;;){const dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz);if(l<.4)break;
      const s=Math.min(.12,l);b.x+=dx/l*s;b.z+=dz/l*s;walk.collide(b,from);b.y=walk.ground(b.x,b.z,b.y);n++;
      if(l>last-.01)stuck++;else stuck=0;last=l;assert.ok(stuck<200&&n<60000,`${name}: stuck at ${b.x.toFixed(1)},${b.z.toFixed(1)} (${b.y.toFixed(1)} m) ${l.toFixed(1)} m short of ${tx.toFixed(0)},${tz.toFixed(0)}`)}}
  return b;
}
/* ---------- the college roof ---------- */
{const p=P.places.find(p=>p.terrace),S=STAIR,at=(x,z)=>toWorld(p,x,z),up=[at(30,-14),at(S.a.x,-13),at(S.a.x,0),at(S.a.x,12.1),at(40,S.b.z),at(28.9,S.b.z),at(28.9,8)],rail=ROOF.y+p.y;
  let b=go(up,'up to the roof');assert.ok(Math.abs(b.y-rail)<.05,'not on the roof: '+(b.y-p.y));
  for(const [x,z,what] of [[SCOPE.x-1.3,SCOPE.z+1.1,'the gadoscope'],[...DESK.seat,'the desk'],[19,2,'the shelves'],...BENCHES.map(([x,z,yaw])=>[x-Math.sin(yaw)*.9,z-Math.cos(yaw)*.9,'a bench'])]){
    const e=go([at(28.9,8),at(31,0),at(x,z)],what);assert.ok(Math.abs(e.y-rail)<.05,what+' is not reached')}
  b=go(up.slice().reverse(),'down again');assert.ok(b.y-p.y<.5,'not down again');
  // nobody falls or walks off its edges, and nobody walks through the masonry below
  const off=(x,z,tx,tz,y)=>{const a=at(x,z),t=at(tx,tz),q={x:a[0],z:a[1],y},f={...q};for(let i=0;i<60;i++){q.x+=(t[0]-a[0])/60;q.z+=(t[1]-a[1])/60;walk.collide(q,f);q.y=walk.ground(q.x,q.z,q.y)}return q};
  for(const [x,z,tx,tz] of [[40,-8.6,40,-14],[46.6,-3,53,-3],[40,9.7,40,16],[20,9.7,20,16],[17,6,10,6],[28.9,12.4,28.9,17],[28.9,12.4,24,12.4]])assert.ok(Math.abs(off(x,z,tx,tz,rail).y-rail)<.1,`one steps off the roof at ${x},${z}`);
  assert.ok(off(49.1,5,54,5,p.y+5.3).y>p.y+4,'one steps off the stair');assert.ok(off(36,18,36,8,p.y).y<p.y+1,'one walks into the stair from behind');
  const q=P.props.flat().filter(q=>q.kind==='spot'&&q.who==='scholar'&&Math.hypot(q.x-p.x,q.z-p.z)<60&&q.y>p.y+10);assert.ok(q.length>=3);
  console.log(`ok  the college roof: ${(p.y+ROOF.y).toFixed(1)} m over the lake, up ${(S.a.z1-S.a.z0+S.b.x0-S.b.x1).toFixed(0)} m of stairs and down again, ${BENCHES.length} benches, desk and gadoscope reached`)}
const koshid=t=>scramble(t,'koshid'),Q=questPlaces(P),near=(q,x,z,d,what)=>assert.ok(Math.hypot(q.x-x,q.z-z)<d,what);
/* ---------- the seven windows ---------- */
{assert.deepEqual(Q.windows.map(w=>w.god).sort(),SEVEN.map(s=>s[0]).sort());assert.equal(new Set(Q.windows.map(w=>w.temple)).size,7,'seven temples');for(const w of Q.windows)assert.equal(CIVIC_DEFS[w.temple].god,w.god,w.god+': the window is in another house');
  for(const w of Q.windows){assert.equal(w.text,koshid(w.line));assert.notEqual(w.text,w.line);
    // one stands before it on the hall's floor, and out of nobody's stone
    const b={x:w.stand.x,z:w.stand.z,y:w.stand.y},f={...b};walk.collide(b,f);near(b,f.x,f.z,.35,`${w.god}: no room to stand before the window`);assert.ok(Math.abs(walk.ground(b.x,b.z,b.y)-w.stand.y)<.3,w.god+': no floor before the window')}
  const w=Q.windows[0],v=Q.version;assert.ok(Q.inscribe(w.god,'abc'));assert.equal(w.text,'abc');assert.ok(Q.version>v);Q.inscribe(w.god);assert.equal(w.text,koshid(w.line));assert.equal(Q.inscribe('nobody','x'),false);
  console.log('ok  seven windows, each in the temple of its own god, each with a place to read it from')}
/* ---------- the garden ---------- */
{const B=Q.blossoms,g=(u,v)=>toWorld(B,u,v);assert.equal(B.beds.length,2);assert.equal(B.covers.length,6);
  const way=B.covers.map(c=>[c.stand.x,c.stand.z]),b=go([[B.bench.x-Math.sin(B.yaw)*1.2,B.bench.z-Math.cos(B.yaw)*1.2],...way.slice(0,3),...way.slice(3).reverse()],'about the beds');assert.ok(b);
  for(const [i,q] of B.beds.entries()){const f={x:way[i*3+1][0],z:way[i*3+1][1]},b={...f,y:walk.ground(f.x,f.z)},o={...b};for(let n=0;n<40;n++){b.x+=(q.x-f.x)/20;b.z+=(q.z-f.z)/20;walk.collide(b,o)}assert.ok(Math.hypot(b.x-q.x,b.z-q.z)>.7,'one walks into the blossoms')}
  Q.cover(2,.4);assert.equal(B.covers[2].want,.4);Q.cover(2,7);assert.equal(B.covers[2].want,1);assert.equal(Q.cover(9,1),false);
  assert.ok(Q.faddras.length>=10);for(const [i,f] of Q.faddras.entries()){let ok=0;for(let a=0;a<8;a++){const x=f.x+Math.cos(a*.785)*1.3,z=f.z+Math.sin(a*.785)*1.3,b={x,z,y:walk.ground(x,z)};walk.collide(b,{x,z});if(Math.hypot(b.x-x,b.z-z)<.1&&Math.abs(b.y-f.y)<.6)ok++}assert.ok(ok>=3,`faddras ${i}: not to be reached`)}
  assert.ok(Q.gather(3));assert.ok(Q.faddras[3].gathered);assert.equal(Q.gather(3),false);Q.ignite(.5);assert.equal(Q.lit,.5);Q.reset();assert.ok(!Q.faddras[3].gathered&&Q.lit===null&&B.covers[2].want===null);
  console.log(`ok  the garden: two beds, six covers, ${B.gaton.length} patches of gaton, ${Q.faddras.length} stands of faddras within reach`)}
/* ---------- the small farm ---------- */
{const D=Q.island,F=P.float.farm,[mine,host]=D.landing(),I=D.isle,rim=s=>P.float.at(I.x+Math.cos(I.farm.a)*s*13,I.z+Math.sin(I.farm.a)*s*13),lean=()=>rim(1)-rim(-1),out=e=>{const o=e.I,l=Math.hypot(e.x-o.x,e.z-o.z);return [e.x-(e.x-o.x)/l*7,e.z-(e.z-o.z)/l*7]};
  assert.equal(D.baskets.length,FARM.baskets);const seen=[];
  for(const v of [1,.75,.5,.25,0]){D.load(v);const n=D.baskets.filter(b=>b.moved).length;seen.push([D.center.y,lean(),n]);
    const pod=[D.pods.x-(D.pods.x-I.x)*.32,D.pods.z-(D.pods.z-I.z)*.32],b=go([out(host),[host.x,host.z],[mine.x,mine.z],out(mine),pod],`over the bridge, load ${v}`);near(b,...pod,.6,'pods');go([pod,out(mine),[mine.x,mine.z],[host.x,host.z],out(host)],`back, load ${v}`);
    for(const [i,q] of D.baskets.entries()){assert.ok(Number.isFinite(q.y)&&q.y>.05,`basket ${i} is in the lake`);for(const [j,o] of D.baskets.entries())if(j<i&&Math.abs(o.y-q.y)<.3)assert.ok(Math.hypot(o.x-q.x,o.z-q.z)>.85,`baskets ${i} and ${j} in one place at load ${v}`)}}
  for(let i=1;i<seen.length;i++){assert.ok(seen[i][0]>seen[i-1][0]&&seen[i][1]<seen[i-1][1]&&seen[i][2]>seen[i-1][2],'spreading the load must lift and level it')}
  assert.equal(seen[0][2],0);assert.equal(seen[4][2],FARM.baskets);assert.ok(seen[4][0]-seen[0][0]>.2&&seen[0][1]>.5&&Math.abs(seen[4][1])<.2,'lifted and level: '+seen.map(s=>s.map(v=>v.toFixed(2))));
  for(let i=0;i<30;i++)for(let v=0;v<1;v+=.1){const a=rootGrown(v,i,30),b=rootGrown(v+.1,i,30);assert.ok(b>=a&&a>=0&&b<=1)}assert.equal(rootGrown(0,4,30),0);assert.equal(rootGrown(1,4,30),1);
  // the new island: nothing but water until it has grown, then over the plank and about it
  const Y=D.youngAt,d=Math.hypot(F.islet.x-I.x,F.islet.z-I.z),u=[(F.islet.x-I.x)/d,(F.islet.z-I.z)/d];assert.equal(P.float.at(F.islet.x,F.islet.z)>.3,false,'an island before its time');
  D.young(1);const from=[I.x+u[0]*(d-14),I.z+u[1]*(d-14)],b=go([from,[F.islet.x-u[0]*1.6,F.islet.z-u[1]*1.6]],'over the plank');assert.ok(b.y>.3);go([[b.x,b.z],from],'back over the plank');near(Y,F.islet.x,F.islet.z,3,'the table has the new island elsewhere');
  D.pods.set(9);assert.equal(D.state.pods,6);D.roots(.5);Q.reset();assert.deepEqual({...D.state},{load:1,roots:0,young:0,pods:0});
  console.log(`ok  the small farm: ${FARM.baskets} baskets, up ${(seen[4][0]-seen[0][0]).toFixed(2)} m and level from ${seen[0][1].toFixed(2)} m of lean, walked at five loads; the new island too`)}
