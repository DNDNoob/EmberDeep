// Aritor's signs (docs/aritor.md "Signs"), headless, on the real plan: whatever has a name has a picture, everything fits on the atlas, every name
// can be written with the painted alphabet, and the boards hang where one walks under them and nothing is in their way.
//   node tools/aritor_signs_test.mjs [--count]
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {TAVERNS,SHOPS,PLACE_SIGNS,HOUSE_SIGNS,atlasFits,signKeys,signRect,hangKey,boardShape,pictureOf,tellSign,signCanvas} from '../src/aritor/signs.js';
import {SYMBOLS} from '../src/aritor/sign-art.js';
import {canWrite,writeWidth} from '../src/aritor/sign-hand.js';
import {HANG,boardTall} from '../src/aritor/street-signs.js';
import {storePlan,storeToWorld} from '../src/aritor/stores.js';
import {CIVIC_DEFS} from '../src/aritor/civic/index.js';

/* ---- what they show ---- */
assert.ok(atlasFits(),'everything fits on the atlas');
{const at=signKeys().map(k=>[k,signRect(k)]);for(let i=0;i<at.length;i++)for(let j=i+1;j<at.length;j++){const [,a]=at[i],[,b]=at[j];assert.ok(a.u1<=b.u0||b.u1<=a.u0||a.v1<=b.v0||b.v1<=a.v0,at[i][0]+' lies over '+at[j][0])}}
for(const k of signKeys()){assert.ok(SYMBOLS.includes(pictureOf(k)),'no picture for '+k);const q=signRect(k);assert.ok(q.aspect>0.5&&q.aspect<8)}
for(const t of [...TAVERNS.map(t=>t[0]),...Object.values(SHOPS).flat(),...Object.values(PLACE_SIGNS).map(p=>p[0]),...Object.values(HOUSE_SIGNS).map(p=>p[0])]){assert.ok(canWrite(t),'a letter is missing for '+t);if(t)assert.ok(writeWidth(t,1)>0)}
// one picture means one thing: no two trades, houses or gods share theirs
{const own=[...Object.keys(SHOPS).map(t=>pictureOf('h.'+t)),...TAVERNS.map((_,i)=>pictureOf('h.t'+i)),...Object.keys(HOUSE_SIGNS).map(k=>pictureOf('h.'+k))];assert.equal(new Set(own).size,own.length,'a picture stands for two things')}
for(const t of Object.keys(SHOPS)){assert.ok(tellSign('s.'+t),t);if(SHOPS[t][1])assert.equal(tellSign('f.'+t),tellSign('s.'+t),t)}
for(const k of [...TAVERNS.map((_,i)=>'t'+i),...Object.keys(HOUSE_SIGNS)])assert.ok(tellSign(k),'nobody can say what is on the sign of '+k);
for(const k of signKeys().filter(k=>k.startsWith('h.')))for(const [u,v] of boardShape(k))assert.ok(u>=0&&u<=1&&v>=0&&v<=1);
for(const d of Object.values(CIVIC_DEFS))for(const [,y,,key,o={}] of d.hang||[]){assert.ok(hangKey(key),d.id+' '+key);assert.ok(y-HANG.hook-boardTall(hangKey(key),o.w||1.02)>2.2,d.id+': one would walk into it')}
for(const d of Object.values(CIVIC_DEFS))assert.ok(d.hang||/^latrine/.test(d.id),d.id+' hangs out no sign');
// it can be painted, every picture of it (on a canvas that only listens)
{let calls=0;const g=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createLinearGradient'?()=>({addColorStop(){}}):(...a)=>{calls++;for(const v of a.flat())if(typeof v==='number')assert.ok(Number.isFinite(v),String(k)+' is given '+v)},set:(t,k,v)=>(t[k]=v,true)});
  signCanvas({createElement:()=>({getContext:()=>g})});assert.ok(calls>10000)}

/* ---- where they hang ---- */
const P=planQueries(await buildPlan(7)),L=P.lots,LOT=12;
const lotAt=(x,z,not)=>{for(const a of [-1,0,1])for(const b of [-1,0,1]){const c=P.lotsOf&&Math.floor((x+4352)/128)+a+(Math.floor((z+3584)/128)+b)*60;const [from,n]=P.lotsOf[c]||[0,0];for(let i=from;i<from+n;i++){const o=i*LOT;if(i===not)continue;const dx=x-L[o],dz=z-L[o+1],cc=Math.cos(L[o+5]),s=Math.sin(L[o+5]);if(Math.abs(dx*cc-dz*s)<L[o+3]/2-0.02&&Math.abs(dx*s+dz*cc)<L[o+4]/2-0.02)return i}}return -1};
let least=9,small=0;const low=[];
for(const s of P.stores){
  const h=s.hang,p=storePlan(s);assert.ok(h&&Math.abs(h.x)<=p.hw&&h.w>=HANG.least&&h.w<=HANG.tavern,'a store without a place for its sign');if(h.w<0.8)small++;
  assert.ok(hangKey(s.sign),'no board for '+s.sign);
  for(const t of [0.1,0.5,1]){const [x,z]=storeToWorld(s,h.x,-p.hd-HANG.gap-h.w*t);if(!s.village)assert.equal(lotAt(x,z,s.lot),-1,`the sign of ${s.sign} hangs in a neighbor's house`);
    const head=s.floorY+HANG.clear+0.05-P.heightAt(x,z);least=Math.min(least,head)}
}
assert.ok(least>2.2,'headroom under a shop sign: '+least.toFixed(2));
const H=P.props.flat().filter(p=>p?.form==='hung'),n={};for(const p of H)n[p.key]=(n[p.key]||0)+1;
for(const k of Object.keys(PLACE_SIGNS).filter(k=>/^road\.|^ring$/.test(k)))assert.ok(n['h.'+k]>=4,PLACE_SIGNS[k][0]+' has too few signs: '+(n['h.'+k]||0));
for(const k of Object.keys(PLACE_SIGNS).filter(k=>k.startsWith('d.')))assert.ok(n['h.'+k]>=4,PLACE_SIGNS[k][0]+' is hardly marked');
let head=9;for(const p of H){const c=Math.cos(p.yaw),s=Math.sin(p.yaw),x=p.x-s*(HANG.gap+p.w/2),z=p.z-c*(HANG.gap+p.w/2);assert.equal(lotAt(x,z),-1,'a street sign hangs in a house: '+p.key);
  head=Math.min(head,p.y-HANG.hook-boardTall(p.key,p.w)-P.heightAt(x,z));const [i]=[lotAt(p.x+s*0.4,p.z+c*0.4)];assert.ok(i>=0,'a street sign hangs on nothing: '+p.key);assert.ok(p.y<L[i*LOT+2]+L[i*LOT+6]*3.3,'above the eaves')}
assert.ok(head>2.8,'riders pass under the street signs: '+head.toFixed(2));
if(process.argv.includes('--count'))console.log(n);
console.log(`aritor signs ok: ${signKeys().length} boards and letterings, ${SYMBOLS.length} pictures, ${P.stores.length} shop signs (${small} narrow ones), ${H.length} at street corners; headroom ${least.toFixed(2)} m and ${head.toFixed(2)} m`);
