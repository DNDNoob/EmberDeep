// Setil Island beyond Aritor's West Wall (src/aritor/country/, docs/aritor.md "The country"): the lay of the land, what stands on it, the
// roads, what grows, walking and flying out there, and the journal's map of it. Pure node.   node tools/aritor_country_test.mjs [layout.ppm]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildPlan,planQueries,toWorld,LOT,FLAG} from '../src/aritor/plan.js';
import {storePlan,storeToWorld} from '../src/aritor/stores.js';
import {VILLAGE_SHOPS} from '../src/aritor/country/sites.js';
import {signName} from '../src/journal/maps/aritor-facts.js';
import {WORLD,LAND,inCity,chunkAt,CITY_CHUNKS} from '../src/aritor/config.js';
import {COAST,SUMMITS} from '../src/aritor/country/map.js';
import {FIELD,CROP,fieldAt,fieldSpot,fieldKey} from '../src/aritor/country/plan.js';
import {countryGrowth,CELL} from '../src/aritor/country/growth.js';
import {landIn,lakeIn} from '../src/aritor/country/ground.js';
import {createWalk} from '../src/aritor/walk.js';
import {createAir} from '../src/aritor/air.js';
import {leadsOut} from '../src/aritor/fly.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan()),K=P.country,L=P.lots,r=mulberry32(9),W=createWalk(P),G=P.growth,cv=[0,0,0,0];
const X1=WORLD.x0+WORLD.size,Z1=WORLD.z0+WORLD.size;

/* the land */
{
  let land=0,top=0,at=null;for(let k=0;k<K.height.length;k++){if(K.shore[k]>0){land++;const x=LAND.x0+(k%LAND.nx+.5)*LAND.cell,z=LAND.z0+((k/LAND.nx|0)+.5)*LAND.cell;if(K.height[k]<=0&&!inCity(x,z))assert.fail(`land under the lake at ${x},${z}: ${K.height[k]}, shore ${K.shore[k]}`)}if(K.height[k]>top){top=K.height[k];at=[LAND.x0+(k%LAND.nx+.5)*LAND.cell,LAND.z0+((k/LAND.nx|0)+.5)*LAND.cell]}}
  const km=land*LAND.cell**2/1e6;assert.ok(km>140&&km<260,'the island\'s size '+km);
  assert.ok(top>300&&top<520,'the hills '+top);assert.ok(SUMMITS.some(([x,z])=>Math.hypot(x-at[0],z-at[1])<700),'the highest ground is among the hills in the middle');
  // the seam: from the city's square into the country the ground goes on without a step
  let step=0;for(let z=WORLD.z0+20;z<Z1-20;z+=17)for(const x of [WORLD.x0,WORLD.x0+64])step=Math.max(step,Math.abs(P.heightAt(x-.5,z)-P.heightAt(x+.5,z)));assert.ok(step<.7,'a step at the seam '+step);
  for(const [x,z] of COAST.filter((_,i)=>i%7===0))if(!inCity(x,z)&&x<WORLD.x0-400)assert.ok(Math.abs(P.shoreAt(x,z))<26,`the shore lies where the map has it: ${x},${z} ${P.shoreAt(x,z)}`);
  console.log(`ok  ${km.toFixed(0)} square km of land, highest ${top.toFixed(0)} m at ${at.map(Math.round)}, seam ${step.toFixed(2)} m`);
}
/* fields: the arithmetic goes there and back, and nobody plows the woods, the shore or a yard */
{
  const a=[0,0],b=[0,0];let off=0;for(let i=0;i<4000;i++){const x=LAND.x0+r()*(LAND.x1-LAND.x0),z=LAND.z0+r()*(LAND.z1-LAND.z0);fieldAt(x,z,a);fieldSpot(a[0],a[1],b);off=Math.max(off,Math.hypot(b[0]-x,b[1]-z))}assert.ok(off<.6,'fields there and back: '+off);
  const n={};for(let i=0;i<K.parcel.length;i+=4)if(K.parcel[i+3]&&K.parcel[i])n[K.parcel[i]]=(n[K.parcel[i]]||0)+1;for(const k of Object.keys(CROP).filter(k=>k!=='none'))assert.ok(n[CROP[k]]>20,'fields of '+k);
  for(const o of [...K.estates,...K.farms])assert.equal(P.sownAt(o.x,o.z),0,'a crop in a yard');
  console.log(`ok  ${Object.values(n).reduce((a,b)=>a+b)} fields in ten kinds, true to ${off.toFixed(2)} m`);
}
/* what is built */
{
  assert.equal(K.estates.length,16);assert.ok(K.farms.length>=90,'farms '+K.farms.length);
  const V=K.village,houses=[];for(let i=K.firstLot*LOT;i<L.length;i+=LOT){const x=L[i],z=L[i+1];assert.ok(!inCity(x,z)&&L[i+10]>=CITY_CHUNKS&&chunkAt(x,z)===L[i+10],'a country house on the country\'s own chunks');assert.ok(P.shoreAt(x,z)>8,'a house in the water');if(Math.hypot(x-V.x,z-V.z)<330)houses.push(i)}
  assert.ok(V.x<LAND.x0+(X1-LAND.x0)*.35&&V.z>LAND.z0+(LAND.z1-LAND.z0)*.8,'the village lies in the southwest');assert.ok(houses.length>=38&&V.piers>=3,`the village: ${houses.length} houses, ${V.piers} piers`);
  // nothing the country has built stands in anything else it has built, or in a road
  const box=(a,b,m)=>{const dx=b.x-a.x,dz=b.z-a.z;for(const q of [a,b])for(const t of [0,Math.PI/2]){const ux=Math.cos(q.yaw+t),uz=-Math.sin(q.yaw+t),e=p=>Math.abs(Math.cos(p.yaw)*ux-Math.sin(p.yaw)*uz)*p.w/2+Math.abs(Math.sin(p.yaw)*ux+Math.cos(p.yaw)*uz)*p.d/2;if(Math.abs(dx*ux+dz*uz)>=e(a)+e(b)+m)return false}return true};
  const beside=(x,z)=>{let best=1e9;for(const R of K.roads)for(let i=1;i<R.pts.length;i++){const [ax,az]=R.pts[i-1],[bx,bz]=R.pts[i];if(Math.abs(ax-x)>60||Math.abs(az-z)>60)continue;const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t)-R.w/2)}return best};
  const all=[];for(let i=K.firstLot*LOT;i<L.length;i+=LOT)all.push({x:L[i],z:L[i+1],w:L[i+3],d:L[i+4],yaw:L[i+5]});for(const p of P.places)if(p.id==='setil'&&p.form!=='gatepier')all.push(p);
  for(let i=0;i<all.length;i++){for(let j=i+1;j<all.length;j++)if(Math.abs(all[i].x-all[j].x)<60&&Math.abs(all[i].z-all[j].z)<60)assert.ok(!box(all[i],all[j],-.05),`two buildings in one place at ${all[i].x|0},${all[i].z|0}`);
    for(const [u,v] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5],[0,0]])assert.ok(beside(...toWorld(all[i],u*all[i].w,v*all[i].d))>0,`a building on a road at ${all[i].x|0},${all[i].z|0}`)}
  // the hours' people out there are nobody the people book has a page for
  let folk=0;for(let c=CITY_CHUNKS;c<P.props.length;c++)for(const p of P.props[c])if(p.kind==='spot'){folk++;assert.ok((p.country||p.store)&&!p.named&&!p.play,'a plain spot')}
  // the village's tavern on the green and its shops, on the lane from the green down to the water
  const S=K.stores;assert.deepEqual(S.map(s=>s.kind==='tavern'?s.kind:s.trade),['tavern',...VILLAGE_SHOPS],'a tavern and the shops');assert.ok(S.every(s=>P.stores.includes(s)&&s.village&&s.district==='village'),'they are stores like any other');
  assert.equal(P.stores.findIndex(s=>s.village),P.stores.length-S.length,'after all the city\'s');assert.equal(new Set(P.stores.filter(s=>s.kind==='tavern').map(s=>s.sign)).size,P.stores.filter(s=>s.kind==='tavern').length,'no two taverns of one name');
  for(const s of S){const at=s.trade+' in the village',p=storePlan(s),o=s.lot*LOT;assert.ok(L[o+11]&FLAG.store&&L[o]===s.x&&L[o+1]===s.z&&L[o+4]===s.d&&!P.lotSolid.has(s.lot),at+': its house');assert.ok(p.rooms.length>=2&&p.spots.some(q=>q.act==='keep'),at+': rooms and a keeper');
    assert.ok(Math.hypot(s.x-V.x,s.z-V.z)<70,at+': near the green');assert.equal(P.districtAt(s.x,s.z),'village');
    // out of its door into the lane on foot
    const b={x:0,z:0},from={x:0,z:0},[x,z]=storeToWorld(s,p.doorX,-p.hd+1);b.x=from.x=x;b.z=from.z=z;const [u,v]=storeToWorld(s,p.doorX,-p.hd-2);for(let i=0;i<60;i++){const dx=u-b.x,dz=v-b.z,l=Math.hypot(dx,dz);if(l<.1)break;b.x+=dx/l*.1;b.z+=dz/l*.1;W.collide(b,from)}assert.ok(Math.hypot(b.x-u,b.z-v)<.3,at+': the way out')}
  console.log(`ok  the village: ${signName(S[0].sign)}, and ${S.slice(1).map(s=>signName(s.sign)).join(', ')}`);
  console.log(`ok  16 estates, ${K.farms.length} farms, a village of ${houses.length} houses and ${V.piers} piers, ${all.length} buildings clear of each other, ${folk} spots for people`);
}
/* the roads: through the gate and along every one of them, on foot, both ways */
{
  let far=0;for(const R of K.roads){const p=R.pts;for(const dir of [1,-1]){let x=null,z=null;for(let i=1;i<p.length;i++){const a=dir>0?p[i-1]:p[p.length-i],b=dir>0?p[i]:p[p.length-1-i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.6);
      for(let k=0;k<=n;k++){const u=a[0]+(b[0]-a[0])*k/n,v=a[1]+(b[1]-a[1])*k/n;if(x!==null){far+=dir>0?.6:0;assert.ok(W.allowed(u,v,x,z),`${R.id} is blocked at ${u|0},${v|0}`)}x=u;z=v}}}}
  const gate=P.place('gate'),west=K.roads.find(r=>r.id==='west').pts,inner=P.roads.find(r=>r.id==='west').pts;assert.equal(gate.closed,false);
  assert.ok(Math.hypot(inner[inner.length-2]-west[0][0],inner[inner.length-1]-west[0][1])<60,'the city\'s west road runs on into the country\'s');assert.ok(Math.hypot(west.at(-1)[0]-K.village.x,west.at(-1)[1]-K.village.z)<60,'and ends in the village');
  for(const e of [...K.estates,...K.farms]){const [x,z]=toWorld(e,0,-e.d/2+7);assert.ok(leadsOut(W,x,z,90,2),`the ${e.kind} at ${e.x|0},${e.z|0} can be walked out of`)}
  // a doorway one can walk in at: into the barns
  let barns=0;for(const b of P.places)if(b.id==='setil'&&b.form==='barn'){const at={x:0,z:0},was={x:0,z:0};[at.x,at.z]=[was.x,was.z]=toWorld(b,0,-b.d/2-2);const [x,z]=toWorld(b,0,0);for(let i=0;i<120;i++){const q=Math.hypot(x-at.x,z-at.z)||1;if(q<.3)break;at.x+=(x-at.x)/q*.12;at.z+=(z-at.z)/q*.12;W.collide(at,was)}if(Math.hypot(at.x-x,at.z-z)<1)barns++}
  assert.ok(barns===K.farms.length,'every barn can be walked into: '+barns);
  console.log(`ok  ${(far/1000).toFixed(0)} km of road and lane walked both ways, every yard has a way out, ${barns} barns open`);
}
/* what grows: the same every time, never on a road, in a yard or in the city, and quick to work out */
{
  const again=countryGrowth(P);let n=0,ms=0,most=0,rows=0,cells=0;const kinds=new Set();
  for(let k=0;k<900;k++){const x=LAND.x0+r()*(LAND.x1-LAND.x0),z=LAND.z0+r()*(LAND.z1-LAND.z0),i=Math.floor(x/CELL),j=Math.floor(z/CELL);if(P.shoreAt(x,z)<0)continue;cells++;
    const t=performance.now(),T=G.trees(i,j),R=G.rows(i,j),q=performance.now()-t;ms+=q;most=Math.max(most,q);if(k%9===0){assert.deepEqual(again.trees(i,j),T);assert.deepEqual(again.rows(i,j),R)}
    for(let o=0;o<T.length;o+=6){n++;kinds.add(T[o+4]);assert.ok(!inCity(T[o],T[o+2])||T[o]<WORLD.x0+3,'a country tree in the city');assert.ok(K.offRoad(T[o],T[o+2])>.4||T[o+4]===4,`a tree in the road at ${T[o]|0},${T[o+2]|0}`);assert.ok(P.shoreAt(T[o],T[o+2])>8,'a tree in the lake');assert.ok(Math.abs(T[o+1]-P.heightAt(T[o],T[o+2]))<1.6,'a tree in the air')}
    for(const q of Object.values(R)){rows+=q.length/5;for(let o=0;o<q.length;o+=5)assert.ok(K.offRoad(q[o],q[o+2])>.9,'a row in the road')}}
  assert.ok(kinds.has(12)&&kinds.has(13)&&kinds.size>8,'gobum and apple trees among them');assert.ok(ms/cells<1.5,'a square takes '+ms/cells);
  // the walker is stopped by a trunk, and the dragon by a crown
  let hit=0,crown=0;for(let i=-250;i<-130&&hit<60;i+=3)for(let j=0;j<150;j+=5){const T=G.trees(i,j);for(let o=0;o<Math.min(T.length,12);o+=6)if(T[o+4]!==4){assert.ok(W.blocked(T[o],T[o+2]),'a trunk one can walk through');hit++;if(G.crowns(T[o],T[o+2])>T[o+1]+2)crown++}}assert.ok(hit>=60&&crown===hit,`trunks ${hit}, crowns ${crown}`);
  console.log(`ok  ${n} trees of ${kinds.size} kinds and ${rows} lengths of vine, hedge, wall and fence in ${cells} squares, ${(ms/cells).toFixed(2)} ms each (worst ${most.toFixed(1)})`);
}
/* the ground's grid leaves out only what is all lake, or all city */
{
  const over=landIn(P),wet=lakeIn(P,()=>true);let kept=0;for(let i=0;i<3000;i++){const s=2**(2+(r()*8|0)),x=LAND.x0+r()*(X1-LAND.x0),z=LAND.z0+r()*(LAND.z1-LAND.z0);let any=false,lake=false;for(let a=0;a<=4;a++)for(let b=0;b<=4;b++){const u=x+s*a/4,v=z+s*b/4,in_=inCity(u,v)||u>X1||v>LAND.z1;if(!in_&&P.heightAt(u,v)>-10)any=true;if(!in_&&P.heightAt(u,v)<-.5)lake=true}
    if(any){kept++;assert.ok(over(x,z,x+s,z+s),`land left out at ${x|0},${z|0} (${s})`)}if(lake)assert.ok(wet(x,z,x+s,z+s),`water left out at ${x|0},${z|0} (${s})`)}
  console.log('ok  no land and no water is ever left out of the draw');
}
/* from the air */
{
  const A=createAir(P,W);for(const _ of A.prepare());assert.ok(Math.abs(A.ceiling(0,0)-304.8)<.01&&A.ceiling(-11200,4500)>K.height.reduce((a,b)=>Math.max(a,b),0)+60,'room over the hills');
  let down=0,tries=0;for(let i=0;i<70;i++){const x=LAND.x0+r()*(LAND.x1-LAND.x0),z=LAND.z0+r()*(LAND.z1-LAND.z0);if(P.shoreAt(x,z)<40)continue;tries++;if(A.spot(x,z,r()*6,1e9,60))down++;assert.ok(A.floor(x,z)>=P.heightAt(x,z)-1e-6)}assert.ok(down/tries>.85,`${down} of ${tries} places to set down`);
  console.log(`ok  the dragon sets down in ${down} of ${tries} places, over the hills it may go to ${A.ceiling(-11200,4500).toFixed(0)} m`);
}
if(process.argv[2]){   // a picture of it all, 16 m a pixel
  const w=LAND.nx,h=LAND.nz,o=Buffer.alloc(w*h*3),C=[[150,170,90],[214,178,84],[150,178,86],[128,92,60],[112,140,70],[120,150,96],[140,180,96],[128,160,84],[206,180,110],[190,120,80],[110,160,84]];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=LAND.x0+(i+.5)*LAND.cell,z=LAND.z0+(j+.5)*LAND.cell,s=P.shoreAt(x,z),F=P.fieldAt(x,z);P.coverAt(x,z,cv);let c=s<0?[60,110,150]:cv[2]>.4?[52,88,44]:cv[3]>.4?[150,146,138]:cv[0]>.3?[196,176,140]:C[F?.kind||0];if(s>0)c=c.map(v=>v*(.85+Math.max(-.4,Math.min(.4,(P.heightAt(x+12,z+12)-P.heightAt(x-12,z-12))/30))));if(K.offRoad(x,z)<4&&s>0)c=[235,215,175];o.set(c.map(v=>Math.max(0,Math.min(255,v))),(j*w+i)*3)}
  fs.writeFileSync(process.argv[2],Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`),o]));
}
console.log('aritor country ok');
