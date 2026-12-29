// Every front door of Aritor meets the ground, and the streets are closed walls: node tools/aritor_doors_test.mjs
// All doors by the numbers the houses are drawn from (homes.js doorstep, stores.js floorY); then the meshes of some chunks, looked down on.
import assert from 'node:assert/strict';
import {buildPlan,planQueries,LOT,FLAG,KINDS,KIND_NAMES,toWorld} from '../src/aritor/plan.js';
import {doorstep,frontOf,lotAt,homeOf} from '../src/aritor/homes.js';
import {storePlan} from '../src/aritor/stores.js';
import {gateWidth} from '../src/aritor/links.js';
import {createHouses} from '../src/aritor/houses.js';

const P=planQueries(await buildPlan()),n=P.lots.length/LOT,stores=new Map(P.stores.map(s=>[s.lot,s]));
/* the numbers: at most .25 m a step, at most 1.2 m of them, and the lowest on the ground */
{
  let worst=0,most=0,flights=0,shops=0;
  for(let i=0;i<n;i++){
    const l=lotAt(P,i),at=`door of lot ${i} at ${l.x|0},${l.z|0}`,st=stores.get(i);
    if(st){const p=storePlan(st),low=Math.min(...[-.6,0,.6].map(e=>P.heightAt(...toWorld(l,p.doorX+e,-l.d/2-.9)))),rise=st.floorY-low;assert.ok(rise<=.34+.25,`${at} (store): ${rise.toFixed(2)} m over the street, and three steps`);shops++;continue}
    const f=frontOf(l);assert.ok(f.door>=0,at+' is missing');
    const d=doorstep(P,i,f),rise=d.sill-d.ground,first=d.n?d.rise:rise;
    assert.ok(rise>=0&&rise<=1.2,`${at}: ${rise.toFixed(2)} m over the street`);assert.ok(first<=.25&&d.rise<=.25,`${at}: a step of ${first.toFixed(2)} m`);
    const h=homeOf(P,i);if(h)assert.equal(d.sill,h.floorY);worst=Math.max(worst,first);most=Math.max(most,rise);if(rise>.25)flights++;
  }
  console.log(`ok  ${n} front doors (${shops} stores): highest single step ${worst.toFixed(2)} m, longest flight ${most.toFixed(2)} m, ${flights} doors with steps`);
}
/* the walls of the tight quarters: no slot too narrow for a person, and most neighbors joined */
{
  const slit=new Map();for(const q of P.links)if(q.kind==='slit'){const k=Math.floor(q.x/8)+','+Math.floor(q.z/8);(slit.get(k)||slit.set(k,[]).get(k)).push(q)}
  const B=40,bins=new Map();for(let i=0;i<n;i++){const k=Math.floor(P.lots[i*LOT]/B)*4096+Math.floor(P.lots[i*LOT+1]/B);(bins.get(k)||bins.set(k,[]).get(k)).push(i)}
  const inside=(x,z,skip)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const i of bins.get((Math.floor(x/B)+a)*4096+Math.floor(z/B)+b)||[]){if(i===skip)continue;const o=i*LOT,L=P.lots,c=Math.cos(L[o+5]),s=Math.sin(L[o+5]),dx=x-L[o],dz=z-L[o+1];if(Math.abs(dx*c-dz*s)<=L[o+3]/2&&Math.abs(dx*s+dz*c)<=L[o+4]/2)return true}return false};
  let joined=0,alley=0,open=0,bad=[];
  for(let i=0;i<n;i++){const l=lotAt(P,i);if(KINDS[KIND_NAMES[P.lots[i*LOT+9]]].knit<=3)continue;
    for(const e of [-1,1]){let g=0;const hit=t=>[.4,1.1,2.4].some(z=>inside(...toWorld(l,e*(l.w/2+t),-l.d/2+z),i));while(g<3.8&&!hit(g+.03))g+=.05;
      if(g<.12)joined++;else if(g>=3.8)open++;else if(g>=1.2)alley++;else{const [x,z]=toWorld(l,e*(l.w/2+g/2),-l.d/2+.5);let ok=false;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const q of slit.get((Math.floor(x/8)+a)+','+(Math.floor(z/8)+b))||[])if(Math.hypot(q.x-x,q.z-z)<2.9)ok=true;if(ok)joined++;else bad.push(`${x.toFixed(1)},${z.toFixed(1)} (${g.toFixed(2)})`)}}}
  const near=joined+alley+bad.length;console.log(`ok  tight quarters: ${(joined/near*100).toFixed(0)}% of neighbors share a wall, ${(alley/near*100).toFixed(0)}% leave an alley, ${bad.length} open slots; ${open} ends at streets and greens`);
  assert.ok(joined/near>.75,'the streets are full of gaps');assert.ok(bad.length/near<.004,'slots nobody could pass: '+bad.slice(0,6).join(' '));
  // nothing solid in an alley's covered way or a yard's gateway
  let ways=0;const c0=(x,z)=>P.solidsOf(Math.floor((z+3584)/128)*60+Math.floor((x+4352)/128)).some(s=>{if(s.r!==undefined)return Math.hypot(x-s.x,z-s.z)<s.r+.2;const c=Math.cos(s.yaw),t=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;return Math.abs(dx*c-dz*t)<s.w/2+.2&&Math.abs(dx*t+dz*c)<s.d/2+.2});
  let shut=0;for(const q of P.links)if(q.kind!=='slit'){ways++;assert.ok(q.kind!=='gate'||gateWidth(q)>=.95);if(c0(q.x,q.z))shut++}
  console.log(`ok  ${ways} passages, arches and gateways, ${shut} of them blocked`);assert.ok(shut<ways*.06,'blocked passages: '+shut);
}
/* what is really drawn: from the sill outward the surface goes down in steps to the ground, never over a drop */
{
  const H=createHouses({P,materials:{U:{uLevels:{}},houses:null,solid:null,shadow:null},quality:'medium'}),chunks=[];for(let c=0;c<P.lotsOf.length;c++)if(P.lotsOf[c][1]>18)chunks.push(c);
  let doors=0,slope=0;
  for(let j=0;j<14;j++){const chunk=chunks[Math.floor((j+.5)*chunks.length/14)],it=H.near(chunk);let r;do r=it.next();while(!r.done);
    const cell=new Map();for(const g of r.value.parts){const p=g.attributes.position.array,I=g.index.array;
      for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2],D=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);if(D>-1e-4)continue;   // (facing up)
        for(let u=Math.floor(Math.min(ax,bx,cx)/2);u<=Math.floor(Math.max(ax,bx,cx)/2);u++)for(let v=Math.floor(Math.min(az,bz,cz)/2);v<=Math.floor(Math.max(az,bz,cz)/2);v++){const k=u*8192+v;(cell.get(k)||cell.set(k,[]).get(k)).push([ax,p[a+1],az,bx,p[b+1],bz,cx,p[c+1],cz,D])}}}
    const top=(x,z,most)=>{let y=P.heightAt(x,z);if(y>most)y=-1e9;for(const [ax,ay,az,bx,by,bz,cx,cy,cz,D] of cell.get(Math.floor(x/2)*8192+Math.floor(z/2))||[]){const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/D,v=((bx-ax)*(z-az)-(bz-az)*(x-ax))/D;if(u<0||v<0||u+v>1)continue;const h=ay+(by-ay)*u+(cy-ay)*v;if(h<=most&&h>y)y=h}return y};
    const [s0,num]=P.lotsOf[chunk];for(let i=s0;i<s0+num;i++){const l=lotAt(P,i),st=stores.get(i),d=st?{x:storePlan(st).doorX,sill:st.floorY,ground:st.floorY-.2}:doorstep(P,i);let y=d.sill;doors++;if(d.sill-d.ground>.25)slope++;
      for(let o=.08;o<1.9;o+=.07){const [x,z]=toWorld(l,d.x+.11,-l.d/2-o),h=top(x,z,y+.3);assert.ok(y-h<=.26,`lot ${i} at ${l.x|0},${l.z|0}: a drop of ${(y-h).toFixed(2)} m, ${o.toFixed(2)} m before the door`);y=h}
      assert.ok(Math.abs(y-P.heightAt(...toWorld(l,d.x+.11,-l.d/2-1.87)))<.3,`lot ${i}: the steps end in the air`)}
    r.value.dispose()}
  console.log(`ok  ${doors} doors as drawn (${slope} with steps) step down to the street`);
}
console.log('aritor doors: ok');
