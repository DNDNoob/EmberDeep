// Sercie Tower: its avenue, bridge, crag and stairs. Walked with the player's own rule (walk.js) from Gado's Thoroughfare to the great door
// and back, and down to the landing stage; nothing in the way, nothing in the air, no boat or isle against the rock.
import assert from 'node:assert/strict';
import {buildPlan,planQueries,toWorld,boxesOverlap,LOT,TREE} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {SERCIE} from '../src/aritor/map.js';
import * as S from '../src/aritor/sercie.js';

const P=planQueries(await buildPlan()),walk=createWalk(P),p=P.place('sercie'),h=p.y,st=S.stairs(h);
const at=(x,z)=>S.world(x,z);
// a walk along points in short steps, by the collider the player has; how far off the line it ends
function go(pts,name){
  const b={x:pts[0][0],z:pts[0][1]},from={...b};b.y=walk.ground(b.x,b.z);let n=0;
  for(const [tx,tz] of pts.slice(1)){let last=1e9,stuck=0;
    for(;;){const dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz);if(l<.4)break;
      const s=Math.min(.12,l);b.x+=dx/l*s;b.z+=dz/l*s;walk.collide(b,from);b.y=walk.ground(b.x,b.z);n++;
      if(l>last-.01)stuck++;else stuck=0;last=l;assert.ok(stuck<200&&n<60000,`${name}: stuck at ${b.x.toFixed(1)},${b.z.toFixed(1)} (${b.y.toFixed(1)} m) ${l.toFixed(1)} m short of ${tx.toFixed(0)},${tz.toFixed(0)}`)}}
  return b;
}
const avenue=P.roads.find(r=>r.id==='sercie'),road=[];for(let i=0;i<avenue.pts.length;i+=2)road.push([avenue.pts[i],avenue.pts[i+1]]);
const ring=P.roads.find(r=>r.id==='ring');let gap=1e9;for(let i=0;i<ring.pts.length;i+=2)gap=Math.min(gap,Math.hypot(ring.pts[i]-road[0][0],ring.pts[i+1]-road[0][1]));
assert.ok(gap<8,'the avenue does not start on the great road');
const across=[...road,at(0,S.YARD.z),at(0,-150),at(0,-90),at(0,S.GATE.z),at(0,-12),at(0,S.PORTAL.z+.6)];
let b=go(across,'to the door');assert.ok(Math.abs(b.y-h-S.PORTAL.floor)<.05,'not on the doorstep: '+(b.y-h));
b=go([...across].reverse(),'back to the great road');
console.log(`ok  walked ${(road.length*10+190)|0} m from the great road to the door and back; terrace ${h.toFixed(1)} m over the lake, forecourt ${p.head.toFixed(1)} m`);
// the door is shut, and the walls hold
for(const [x,z] of [[0,-3],[-14,5],[12,8],[0,4],[0,18]])assert.ok(walk.blocked(...at(x,z),h),`one walks through the tower at ${x},${z}`);
// all round the terrace
go([[0,-12],[21.5,-18],[23.4,0],[23.4,20],[14,27.6],[-14,27.6],[-23.6,18],[-23.6,-6],[-14,-14],[0,-12]].map(q=>at(...q)),'round the terrace');
// down the stairs to the water, and up
const down=[at(0,-14),at(-17,-18),...st.pieces.flatMap(q=>[at(q.x,q.z)]),at(st.stage.x,st.stage.z)];
b=go(down,'down to the landing stage');assert.ok(Math.abs(b.y-1.9)<.01,'the stage is at '+b.y);
go([...down].reverse(),'up from the landing stage');
console.log(`ok  round the terrace, and ${st.pieces.length/2} flights down to the landing stage and up`);
// nobody gets off the bridge, the terrace, the stairs or the stage but by the ways on to them
{const seen=new Set(),G=.4,todo=[],key=(x,z)=>Math.round(x/G)*100003+Math.round(z/G);const s=at(0,-60);todo.push([Math.round(s[0]/G)*G,Math.round(s[1]/G)*G,walk.ground(...s)]);seen.add(key(...s));let n=0;
  while(todo.length){const [x,z,y]=todo.pop();n++;const dx=x-SERCIE.x,dz=z-SERCIE.z,c=Math.cos(SERCIE.yaw),q=Math.sin(SERCIE.yaw),lz=dx*q+dz*c;if(lz<S.BRIDGE.z0-3)continue;
    assert.ok(P.deckAt(x,z)!==null||Math.abs(lz-S.BRIDGE.z0)<4,`off the edge at ${(dx*c-dz*q).toFixed(1)},${lz.toFixed(1)}`);
    for(const [a,b] of [[G,0],[-G,0],[0,G],[0,-G]]){const X=x+a,Z=z+b,k=key(X,Z);if(seen.has(k)||!walk.allowed(X,Z,x,z,y))continue;seen.add(k);todo.push([X,Z,walk.ground(X,Z,y)])}}
  assert.ok(n>9000,'only '+n+' places to stand');console.log(`ok  ${n} places to stand, none of them past a parapet`)}
// no house, tree, prop or post on the avenue, the forecourt or the bridge head
{const boxes=[];for(let i=1;i<road.length;i++){const [ax,az]=road[i-1],[bx,bz]=road[i],yaw=Math.atan2(bx-ax,bz-az);boxes.push({x:(ax+bx)/2,z:(az+bz)/2,hw:avenue.w/2-.2,hd:Math.hypot(bx-ax,bz-az)/2,c:Math.cos(yaw),s:Math.sin(yaw)})}
  boxes.push({x:S.yard.x,z:S.yard.z,hw:S.yard.w/2,hd:S.yard.d/2,c:Math.cos(S.yard.yaw),s:Math.sin(S.yard.yaw)});
  const L=P.lots;for(let i=0;i<L.length;i+=LOT)for(const q of boxes)if(Math.abs(q.x-L[i])<60&&Math.abs(q.z-L[i+1])<60)assert.ok(!boxesOverlap(q,{x:L[i],z:L[i+1],hw:L[i+3]/2,hd:L[i+4]/2,c:Math.cos(L[i+5]),s:Math.sin(L[i+5])},.1),`a house on the avenue at ${L[i]|0},${L[i+1]|0}`);
  const inBox=(x,z,m)=>boxes.some(q=>Math.abs((x-q.x)*q.c-(z-q.z)*q.s)<m&&Math.abs((x-q.x)*q.s+(z-q.z)*q.c)<q.hd);let row=0;
  for(let i=0;i<P.trees.length;i+=TREE){const x=P.trees[i],z=P.trees[i+2];if(P.trees[i+4]!==4&&inBox(x,z,7.2))row++;assert.ok(!inBox(x,z,3.6),`a tree in the avenue at ${x|0},${z|0}`);
    assert.ok(S.shoreOf(x,z)<-3,'a tree on the crag')}
  let lamps=0;for(let i=0;i<P.lanterns.length;i+=4)if(inBox(P.lanterns[i],P.lanterns[i+2],7.4))lamps++;
  assert.ok(row>=100&&lamps>=70,`avenue: ${row} trees, ${lamps} lanterns`);console.log(`ok  avenue ${road.length*10} m, ${row} trees and ${lamps} lanterns, nothing in its middle`)}
// what is set down out there stands on something
{let n=0;const over=(x,y,z,what)=>{if(Math.hypot(x-SERCIE.x,z-SERCIE.z)>190||P.shoreAt(x,z)>40)return;n++;assert.ok(Math.abs(walk.ground(x,z)-y)<.35,`${what} at ${x|0},${z|0} is at ${y.toFixed(1)}, the floor ${walk.ground(x,z).toFixed(1)}`)};
  for(const l of P.props)for(const q of l)if(['spot','adorn','bench','flock'].includes(q.kind))over(q.x,q.y,q.z,q.kind+' '+(q.act||''));
  for(let i=0;i<P.lanterns.length;i+=4)over(P.lanterns[i],P.lanterns[i+1],P.lanterns[i+2],'lantern');assert.ok(n>35,'things '+n);
  const s=P.props.flat().filter(q=>q.kind==='spot'&&q.who==='sercie'&&Math.hypot(q.x-SERCIE.x,q.z-SERCIE.z)<190);assert.ok(s.length>=6);for(const q of s)assert.ok(!walk.blocked(q.x,q.z,q.y),'a sercie stands in a wall');
  console.log(`ok  ${n} things on their feet, ${s.length} sercies`)}
// dry rock in the maps, deep water between, boats and isles well off
assert.ok(P.shoreAt(SERCIE.x,SERCIE.z)>30&&P.heightAt(SERCIE.x,SERCIE.z)>0);
for(const z of [-100,-80,-62])assert.ok(P.heightAt(...at(0,z))<-4&&P.deckAt(...at(0,z))>38,'no water under the bridge');
for(const r of P.boats)for(let i=0;i<r.pts.length;i+=2)for(let k=0;k<1;k+=.25){const j=(i+2)%r.pts.length,x=r.pts[i]+(r.pts[j]-r.pts[i])*k,z=r.pts[i+1]+(r.pts[j+1]-r.pts[i+1])*k;assert.ok(S.shoreOf(x,z)<-20,'a boat on the rock');const dx=x-SERCIE.x,dz=z-SERCIE.z,lx=dx*Math.cos(SERCIE.yaw)-dz*Math.sin(SERCIE.yaw),lz=dx*Math.sin(SERCIE.yaw)+dz*Math.cos(SERCIE.yaw);assert.ok(!(Math.abs(lx)<20&&lz<0&&lz>-160),'a boat through the bridge')}
for(const i of P.isles)assert.ok(S.shoreOf(i.x,i.z)<-i.r-40,'an isle against the rock');
console.log('all good');
