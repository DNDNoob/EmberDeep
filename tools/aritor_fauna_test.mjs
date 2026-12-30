// The animals of Setil (src/aritor/fauna/, docs/aritor.md "The animals"): who lives where, that they keep to open ground, how they shy, run,
// settle and fly, and what a frame of them costs. Pure node.   node tools/aritor_fauna_test.mjs
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {LAND,WORLD,inCity} from '../src/aritor/config.js';
import {COAST} from '../src/aritor/country/map.js';
import {createWalk} from '../src/aritor/walk.js';
import {createHaunts,WAKE} from '../src/aritor/fauna/places.js';
import {createMinds,KINDS} from '../src/aritor/fauna/minds.js';
import {createFauna} from '../src/aritor/fauna/index.js';
import {PELT,PELTS} from '../src/assets/aritor-beasts.js';
import {lifeParts,poseParts} from '../src/assets/aritor-life.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {storeQueries} from '../src/aritor/stores.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan());if(!P.storeAt)storeQueries(P);layoutCivic(P);const W=createWalk(P),r=mulberry32(5),DT=1/30,TAU=Math.PI*2;
const ground=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h},free=(x,z,R)=>!W.blocked(x,z,R);
const places=createHaunts({P,free,kindAt:(x,z)=>P.districtAt?P.districtAt(x,z):'common'}),out=[];
const heard=[],minds=createMinds({ok:places.ok,ground,rand:mulberry32(3),call:n=>heard.push(n)});

/* every kind there is, walked over the whole island on a coarse grid */
const all=new Map();
for(let x=LAND.x0;x<LAND.x1;x+=170)for(let z=LAND.z0;z<LAND.z1;z+=170)if(P.shoreAt(x,z)>-40){places.around(x,z,out);for(const H of out)all.set(H.id,H)}
for(let x=WORLD.x0+60;x<WORLD.x0+WORLD.size;x+=90)for(let z=WORLD.z0+60;z<WORLD.z0+WORLD.size;z+=90)if(inCity(x,z)&&P.shoreAt(x,z)>0){places.around(x,z,out);for(const H of out)all.set(H.id,H)}
const count={},homes={};
{
  for(const H of all.values()){homes[H.kind]=(homes[H.kind]||0)+1;for(const b of H.beasts){count[b.kind]=(count[b.kind]||0)+1;assert.ok(KINDS[b.kind],'a mind for '+b.kind);
    if(PELT[b.kind]){const row=Math.floor(b.tint*PELTS.length),[a,n]=PELT[b.kind];assert.ok(row>=a&&row<a+n,`${b.kind} in its own coat: ${b.tint}`)}}}
  for(const k of Object.keys(KINDS))assert.ok(k==='panther'?!count[k]:k==='skizat'?count[k]===3:count[k]>=8,`${k}: only ${count[k]||0}`);
  assert.ok(!count.hen&&!count.lakebird&&P.props.every(l=>l.every(p=>p.kind!=='flock')),'no birds on Setil');
  // the three of the Tega School stand in their pens and never leave them
  {const H=all.get('tega-stalls'),L=minds.wake(H,true),was=L.beasts.map(a=>[a.x,a.z]);for(let i=0;i<3000;i++)minds.step(L,1/20,{x:H.x+3,y:H.y+1.6,z:H.z+3,pace:6,low:true,night:i>2000,halt:false});assert.ok(L.beasts.length===3&&L.beasts.every((a,i)=>a.on&&a.x===was[i][0]&&a.z===was[i][1]&&Number.isFinite(a.gait.f)),'skizats stay in their stalls')}
  console.log('ok  who there is (found on a coarse walk): '+Object.entries(count).map(([k,n])=>`${n} ${k}`).join(', '));
  console.log('ok  their homes: '+Object.entries(homes).map(([k,n])=>`${n} ${k}`).join(', '));
}
/* deer by the woods, dragons on the heights, and nobody in the lake, a wall or a road */
{
  const wake=H=>minds.wake(H,true);let n=0,bad=0;
  for(const H of all.values()){if(r()>.25)continue;const L=wake(H);for(const a of L.beasts){n++;const y=ground(a.x,a.z);if(H.kind!=='tree'&&(P.shoreAt(a.x,a.z)<1&&P.deckAt(a.x,a.z)===null||y<0||!free(a.x,a.z,KINDS[a.kind].r*.5)))bad++}}
  assert.ok(bad<n*.01,`${bad} of ${n} stand where they cannot`);
  for(const H of all.values()){if(H.kind==='wood'||H.kind==='roost')assert.ok(!inCity(H.x,H.z),'nothing wild in the city');if(H.kind==='roost')assert.ok(H.beasts.length<=6,'a few to a hill')}
  console.log(`ok  ${n} of them set down, ${bad} badly`);
}
/* a minute with each sort of home: nobody walks through a wall, into the water, or off, or faster than they can */
{
  const far={x:1e6,y:0,z:0,pace:0,low:true,night:false,halt:false};let steps=0,ms=0;
  for(const kind of Object.keys(homes)){
    const Hs=[...all.values()].filter(H=>H.kind===kind);for(let i=0;i<5&&i<Hs.length;i++){const H=Hs[Hs.length*(i+.5)/5|0],L=minds.wake(H,true);L.first=true;let was=L.beasts.map(a=>[a.x,a.y,a.z]);
      const t=performance.now();for(let k=0;k<1800;k++){minds.step(L,DT,{...far,x:H.x+400,y:ground(H.x,H.z)+1.7,z:H.z});L.first=false;steps+=L.beasts.length;
        L.beasts.forEach((a,j)=>{assert.ok(Number.isFinite(a.x+a.y+a.z+a.yaw+a.gait.f),a.kind+' lost');const q=was[j],v=Math.hypot(a.x-q[0],a.z-q[2])/DT,K=KINDS[a.kind];if(a.on&&k>1)assert.ok(v<(K.air?K.air.v*1.3:(K.pace?.[2]||6)*1.8)+1,`${a.kind} at ${v.toFixed(1)} m/s`);q[0]=a.x;q[1]=a.y;q[2]=a.z;
          if(a.on&&K.pace&&k%60===0){assert.ok(P.shoreAt(a.x,a.z)>0||P.deckAt(a.x,a.z)!==null,`${a.kind} in the lake: ${H.id} ${a.x.toFixed(0)},${a.z.toFixed(0)} deck ${P.deckAt(a.x,a.z)} height ${P.heightAt(a.x,a.z).toFixed(2)}`);assert.ok(Math.abs(a.y-ground(a.x,a.z))<.9,`${a.kind} off the ground by ${(a.y-ground(a.x,a.z)).toFixed(2)}`)}
          assert.ok(Math.hypot(a.x-H.x,a.z-H.z)<(H.kind==='beach'?320:H.kind==='roost'?140:(H.r??Math.hypot(H.w,H.d)/2)*2+40),`${a.kind} strayed from its ${H.kind} ${H.id}: ${Math.hypot(a.x-H.x,a.z-H.z).toFixed(0)} m, r ${H.r}, ${a.act}`)})}
      ms+=performance.now()-t}}
  console.log(`ok  ${steps} steps, ${(ms/steps*1000).toFixed(2)} us each with the checks`);
}
/* shy ones run from somebody who runs at them; the tame let one come up */
const meet=(kind,home,pace,near)=>{let ran=0,n=0;for(const H of [...all.values()].filter(H=>H.kind===home&&H.beasts[0].kind===kind).slice(0,8)){const L=minds.wake(H,true),a=L.beasts[0],env={x:a.x+near+30,y:ground(a.x,a.z)+1.7,z:a.z,pace:0,low:true,night:false,halt:false};L.first=true;for(let i=0;i<20;i++){minds.step(L,DT,env);L.first=false}
  if(a.air)continue;const at=[a.x,a.z];for(let i=0;i<135;i++){env.x=at[0]+Math.max(near,near+30-i*DT*12);env.z=at[1];env.pace=pace;minds.step(L,DT,env)}n++;if(Math.hypot(a.x-at[0],a.z-at[1])>4||a.air)ran++}return [ran,n]};
{
  const say=[];for(const [k,h,pace,near,yes] of [['deer','wood',6,12,true],['rabbit','warren',6,6,true],['dragon','roost',6,9,true],['donkey','field',1.2,3,false],['horse','field',1.2,7,false]]){const [ran,n]=meet(k,h,pace,near);assert.ok(n,`a ${k} to meet`);assert.ok(yes?ran>=n*.7:ran<=n*.4,`${k}: ${ran} of ${n} ran`);say.push(`${k} ${ran}/${n}`)}
  console.log('ok  ran away: '+say.join(', '));
}
/* the dragons go up, wheel and come down again */
{
  let up=0,down=0,top=0,low=1e9,seen=0,s=0;const env=H=>({x:H.x+300,y:0,z:H.z,pace:0,low:true,night:false,halt:false});
  for(const H of [...all.values()].filter(H=>H.kind==='roost').slice(0,6)){const L=minds.wake(H,true);L.first=true;const was=L.beasts.map(()=>undefined);for(let i=0;i<30*240;i++){minds.step(L,DT,env(H));L.first=false;L.beasts.forEach((a,j)=>{if(was[j]!==undefined&&was[j]!==!!a.air)a.air?up++:down++;was[j]=!!a.air;s++;if(a.air){seen++;const h=a.y-ground(a.x,a.z);top=Math.max(top,h);low=Math.min(low,h);assert.ok(h>-.1,'through the ground')}})}}
  assert.ok(up>5&&down>5&&top>10&&top<60,`${up} up, ${down} down, ${top}`);assert.ok(seen/s>.25&&seen/s<.85,'in the air '+seen/s);
  console.log(`ok  dragons: up ${up} times and down ${down}, as high as ${top.toFixed(0)} m, ${(seen/s*100).toFixed(0)}% of the time in the air`);
}
/* every clip a mind asks for is one the body can do, and every body stands on its feet */
{
  for(const [k,K] of Object.entries(KINDS)){const p=lifeParts(k,{seed:1,lod:1});for(const c of K.clips){const [name,n]=c;assert.ok(name&&n>0);for(let i=0;i<3;i++){const M=poseParts(p,i*.31,{state:c[4]||name,speed:c[3]||0});const flat=o=>typeof o==='number'?[o]:o&&typeof o==='object'?(o.elements?[...o.elements]:Object.values(o).flatMap(flat)):[],v=flat(M);assert.ok(v.length&&v.every(Number.isFinite),`${k} ${name}`)}}}
  console.log('ok  every clip of '+Object.keys(KINDS).length+' kinds');
}
/* a frame of them, drawn by counting */
{
  const put=[],lost=new Set(),batches={},F=createFauna({P,batches,put:(B,...a)=>{B.n++;put.push(a);const from=a[9];if(B.clips&&(!B.clips.has(a[4])||from&&!B.clips.has(from.was)))lost.add(B.name+' '+a[4]+' '+from?.was)},still:x=>x,free,ground,kindAt:(x,z)=>P.districtAt?P.districtAt(x,z):'common',batch:function*(name,cap,lists,clips){batches[name]={n:0,cap,name,clips:clips&&new Set(clips.map(c=>c[0]))}}});
  F.flush();const busy={};let worst=0,most=0,at='';
  for(let i=0;i<60;i++){const H=[...all.values()][all.size*(i+.5)/60|0];F.reset();const eye={x:H.x+8,y:ground(H.x,H.z)+1.7,z:H.z+8};put.length=0;for(const k in batches)batches[k].n=0;F.update(DT,eye,{first:true});F.flush();const t=performance.now();for(let k=0;k<90;k++){for(const b in batches)batches[b].n=0;F.update(DT,eye,{})}const ms=(performance.now()-t)/90;if(ms>worst){worst=ms;at=H.id}most=Math.max(most,F.stats.drawn);F.calls.length=0;
    for(const [k,b] of Object.entries(batches))if(b.n>b.cap)busy[k]=Math.max(busy[k]||0,b.n)}
  // (all dragons once more: they go from clip to clip the most)
  for(const H of [...all.values()].filter(H=>H.kind==='roost').slice(0,12)){F.reset();const eye={x:H.x+20,y:ground(H.x,H.z)+1.7,z:H.z};for(let k=0;k<600;k++){for(const b in batches)batches[b].n=0;F.update(DT*3,eye,{first:!k})}}
  assert.deepEqual([...lost],[],'a clip its batch does not have');
  assert.ok(worst<6,'a frame of '+worst+' ms at '+at);console.log(`ok  the most drawn at once ${most}, the dearest frame ${worst.toFixed(2)} ms (${at})`,Object.keys(busy).length?busy:'');
}
console.log('all good');
