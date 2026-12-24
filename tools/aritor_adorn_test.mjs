// What adorn.js sets about the city: counts, on the ground, on no road, building or landmark, tall trees, the models build.
import assert from 'node:assert/strict';
import {buildPlan,planQueries,TREE_KINDS} from '../src/aritor/plan.js';
import {FOOT,TALL} from '../src/aritor/adorn.js';
import {monument,MONUMENTS,WELLS,FOOT as MFOOT} from '../src/assets/aritor-monuments.js';

const P=planQueries(await buildPlan()),A=P.adorned,wells=A.filter(m=>WELLS.includes(m.form)),monuments=A.filter(m=>!WELLS.includes(m.form));
assert.deepEqual(FOOT,MFOOT,'adorn.js and the models agree on footprints');
assert(wells.length>=40&&wells.length<=55,'wells '+wells.length);
assert(monuments.length>=55&&monuments.length<=100,'monuments '+monuments.length);
for(const w of WELLS)assert(wells.filter(m=>m.form===w).length>=4,w);
assert(new Set(monuments.map(m=>m.form)).size>=18,'kinds of monument');
const inBox=(x,z,o,pad)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z;return Math.abs(dx*c-dz*s)<o.w/2+pad&&Math.abs(dx*s+dz*c)<o.d/2+pad};
const L=P.lots,sites=P.places.filter(p=>p.w&&p.d&&!['barbitseum','quad','square','market','well','fountain','belltower','mosaic'].includes(p.id));
// (those the plan already stood somewhere keep their spot; the ones placed here answer for theirs)
for(const b of P.places.filter(p=>p.id==='barbitseum'))assert(A.every(m=>Math.hypot(m.x-b.x,m.z-b.z)>b.r),'in the arena');
const placed=A.filter(m=>FOOT[m.form]);
let bad={lot:[],road:[],site:[],ground:[]};
for(const m of placed){const [r]=FOOT[m.form];
  for(let i=0;i<L.length;i+=12)if(Math.abs(L[i]-m.x)<40&&Math.abs(L[i+1]-m.z)<40&&inBox(m.x,m.z,{x:L[i],z:L[i+1],w:L[i+3],d:L[i+4],yaw:L[i+5]},r*0.6)){bad.lot.push(m);break}
  for(const road of P.roads){const p=road.pts;for(let i=2;i<p.length;i+=2){const ax=p[i-2],az=p[i-1],dx=p[i]-ax,dz=p[i+1]-az,t=Math.max(0,Math.min(1,((m.x-ax)*dx+(m.z-az)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(m.x-ax-dx*t,m.z-az-dz*t)<road.hw[i/2]){bad.road.push(m);i=1e9}}}
  if(sites.some(s=>inBox(m.x,m.z,s,0)))bad.site.push(m);
  const h=P.heightAt(m.x,m.z);if(Math.abs(m.y-h)>0.9||h<1.2)bad.ground.push(m)}
for(const [k,v] of Object.entries(bad))if(v.length)console.log(k,v.length,v.slice(0,6).map(m=>`${m.form} ${m.x|0},${m.z|0}`).join('; '));
// the old garden statues and square figures keep the plan's own places
for(const k of ['lot','road','ground'])assert(bad[k].length<=2,k+' '+bad[k].length);
assert(bad.site.length<=2,'on a landmark '+bad.site.length);
const tall={};for(let i=0;i<P.trees.length;i+=6){const k=TREE_KINDS[P.trees[i+4]];if(TALL[k]){tall[k]=(tall[k]||0)+1;assert(Math.abs(P.trees[i+1]-P.heightAt(P.trees[i],P.trees[i+2]))<2.5,'tree off the ground')}}
assert(Object.keys(tall).length===7&&Object.values(tall).reduce((a,b)=>a+b)>1500,'tall trees');
assert(P.props.some(l=>l.some(p=>p.kind==='spot'&&p.act==='draw')));
for(const form of [...MONUMENTS,...WELLS]){const g=monument({form,lod:1});assert(g.index.count>0&&g.attributes.position.array.every(Number.isFinite),form)}
console.log('ok aritor adorn:',monuments.length,'monuments,',wells.length,'wells, tall trees',JSON.stringify(tall));
