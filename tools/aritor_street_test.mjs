// The life of Aritor's streets, headless with the real plan (herd.js, street-life.js, urchins.js, padayipm.js): every beast before a cart has
// somebody in charge, riders sit on their horses and keep off the carriages' lanes, foot patrols keep step, those who ask sit where they
// should, street children keep to their ground and take a coin. Usage: node tools/aritor_street_test.mjs
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {SEED} from '../src/aritor/config.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
let n=0,bad=0;const ok=(v,why)=>{n++;if(!v){bad++;console.error('FAIL '+why)}};
const P=planQueries(await buildPlan(SEED));if(!P.storeAt)storeQueries(P);layoutCivic(P);
const mat=()=>new THREE.MeshBasicMaterial(),L=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()}),solid:mat(),shadow:mat()},light:null,quality:'high'});
await L.warm(async()=>{});
const eye=new THREE.Vector3(),look={x:0,y:0,z:-1};let T=0;
const go=(x,z)=>eye.set(x,P.heightAt(x,z)+1.7,z),run=(s,hour=4,f=()=>{},dt=1/30)=>{for(let t=0;t<s;t+=dt){L.update(dt,T+=dt,eye,{state:{hour,crowd:1}},look);f(dt)}};
const S=L.streets,near=(a,b,d)=>Math.hypot(a.x-b.x,a.z-b.z)<d;

/* ---------- ways, rails and those who ask ---------- */
ok(S.rides.filter(r=>r.kind==='guard').length>=8&&S.rides.some(r=>r.kind==='private'),'ways to ride: '+S.rides.length);ok(S.rails.length>=8,'hitching rails: '+S.rails.length);
{let inLane=0,m=0;for(const r of S.rides)for(let i=0;i<r.pts.length;i+=2){const q=P.coach?.project(r.pts[i],r.pts[i+1]);m++;if(r.id[1]!==undefined&&q&&Math.abs(q.off)>1.4&&Math.abs(q.off)<3.6&&Math.abs(q.off)<4&&S.rides.indexOf(r)>=0&&/^[gp]\d+\./.test(r.id)&&P.roads[+r.id.slice(1).split('.')[0]].id==='ring')inLane++}ok(inLane<m*0.008,`only the turns at a way's ends cross the carriages' lanes: ${inLane} of ${m} points`)}
const where={};for(const a of S.asking)where[a.where]=(where[a.where]||0)+1;
for(const w of ['temple','gate','market','harbor'])ok(where[w]>0,'nobody asks at the '+w);
ok(S.asking.every(a=>S.asking.every(b=>a===b||!near(a,b,4.9))),'they keep apart');ok(S.asking.length>=30&&S.asking.length<=90,S.asking.length+' who ask');

/* ---------- beasts and whoever leads them ---------- */
let alone=0,seen=0,drivers=0,led=0;for(const road of P.roads.filter(r=>r.w>=6&&r.id!=='palace').slice(0,6)){const mid=(road.pts.length>>2)*2;go(road.pts[mid],road.pts[mid+1]);run(1);run(8,4,()=>{for(const b of L.herd.beasts)if(b.on&&near(b,eye,80)){seen++;if(!b.man?.on)alone++;else if(b.led){led++;if(Math.hypot(b.man.x-b.x,b.man.z-b.z)>2)alone++}else{drivers++;if(Math.hypot(b.man.x-b.cx,b.man.z-b.cz)>1.5||b.man.clip!=='drive')alone++}}})}
ok(seen>100&&!alone,`a beast with nobody in charge in ${alone} of ${seen}`);ok(drivers&&led,'some drive and some lead: '+drivers+', '+led);
// the reins' owner or not, everybody walks at the pace of the ground: a horse's hoof clock runs with the ground covered
let mounts=0,off=0,twos=0;const w=S.rides.find(r=>r.kind==='guard'&&r.abreast)||S.rides.find(r=>r.kind==='guard');
for(let k=0;k<6&&!mounts;k++){const i=((w.pts.length/2*k/6)|0)*2;go(w.pts[i],w.pts[i+1]);run(1);
  run(8,4,()=>{const G=L.herd.mounts.filter(m=>m.on&&m.kind==='guard');mounts+=G.length;for(const m of G){if(!m.man?.on||m.man.clip!=='ride'||Math.hypot(m.man.x-m.x,m.man.z-m.z)>0.3)off++;if(G.some(o=>o!==m&&near(o,m,4.5)))twos++}})}
ok(mounts>50&&!off,`mounted guards ${mounts}, out of the saddle ${off}`);ok(twos>mounts*0.8,`they ride in twos: ${twos} of ${mounts}`);

/* ---------- foot patrols ---------- */
{const sizes=new Set();let step=0;for(const b of (P.beats||[]).slice(0,60).filter((_,i)=>i%4===0)){go(b.pts[0],b.pts[1]);run(0.3);const by={};for(const g of L.lists.guards)if(g.on)(by[g.of.replace(/\.\d+$/,'')]||=[]).push(g);for(const q of Object.values(by)){sizes.add(q.length);if(new Set(q.map(g=>g.march)).size!==1)step++}}
  ok([2,3,4].every(s=>sizes.has(s))&&![...sizes].some(s=>s>4),'patrols of two to four: '+[...sizes]);ok(!step,'all in step')}

/* ---------- those who ask, and the street children ---------- */
{const a=S.asking.find(a=>a.where==='temple'&&a.bowl);go(a.x+2,a.z+2);run(0.5);const b=L.near(a.x,a.z,0.6).find(o=>o.kind==='beggar');ok(b,'somebody sits by the temple steps');
  const f=L.lists.fixed.find(o=>o.id===b?.id),clip=f?.clip,yaw=f?.yaw;L.attend(b.id,eye.x,eye.z,3);run(1);ok(f.clip===clip&&f.yaw===yaw,'spoken to, they stay down')}
let kids=0,far=0,wall=0,modes=new Set(),jump=0,asked=null;
// (what a pack does next is a throw of the dice: six of them, and more until one has asked)
for(const [i,p] of S.packs.slice(0,18).entries()){if(i>5&&asked)break;go(p.x+6,p.z);if(!P.solidsOf)break;run(0.5);const last=new Map();
  run(60,4,()=>{for(const q of L.urchins.packs.values())modes.add(q.mode);for(const k of L.urchins.list){kids++;const at=last.get(k.id);if(at&&Math.hypot(at[0]-k.a.x,at[1]-k.a.z)>0.35)jump++;last.set(k.id,[k.a.x,k.a.z]);const q=[...L.urchins.packs.values()].find(q=>q.kids.includes(k));if(Math.hypot(k.a.x-q.x,k.a.z-q.z)>q.r+24)far++;if(!asked&&L.urchins.asks(k.id))asked={id:k.id,x:k.a.x,z:k.a.z,d:Math.hypot(k.a.x-eye.x,k.a.z-eye.z)}}})}
ok(kids>1000,'street children about: '+kids);ok(!far,'they strayed '+far);ok(!jump,'they jumped '+jump);ok(['run','stall','game','ask'].every(m=>modes.has(m)),'what they get up to: '+[...modes]);ok(asked&&asked.d<2.6,'one comes up with a hand out');
if(L.urchins.list.length){const k=L.urchins.list[0],x=k.a.x,z=k.a.z;L.glad(k.id);run(4);ok(Math.hypot(k.a.x-x,k.a.z-z)>1.5,'given a coin, off they go')}
run(1,2);go(eye.x,eye.z);eye.x+=60;run(1,2);ok(!L.urchins.list.length,'nobody that small is out at night');

/* ---------- padayipms: up walls, along ridges, over the gaps and off with the loaf ---------- */
{const did={},jumps=[];let offwall=0,ate=0,thefts=0,low=0,climbs=0;const roll=new Set();L.onTheft=(x,z,id)=>{thefts++;const k=L.lists.fixed.find(s=>s.id===id);if(k&&Math.hypot(k.x-x,k.z-z)<3.2)roll.add(id)};
  for(const m of (P.markets||[]).filter(m=>/food|veg|fish/.test(m.trade)).slice(0,4)){go(m.x,m.z);run(0.5);const last=new Map();
    run(110,4,dt=>{for(const p of L.lists.padys){const at=last.get(p.i);last.set(p.i,p.on?[p.x,p.y,p.z]:null);if(!p.on)continue;did[p.clip]=(did[p.clip]||0)+dt;if(p.food&&p.clip==='eat')ate+=dt;
      if(!Number.isFinite(p.x+p.y+p.z+p.yaw+p.f))jumps.push('NaN '+p.clip);if(at){const v=Math.hypot(p.x-at[0],p.y-at[1],p.z-at[2])/dt;if(v>13&&v<900&&Math.hypot(p.x-at[0],p.z-at[2])<8)jumps.push(p.clip+' '+v.toFixed(1))}
      if(p.y<P.heightAt(p.x,p.z)-0.2)low++;
      if((p.clip==='climb'||p.clip==='down')&&p.leg?.t==='climb'){climbs++;if(Math.abs(Math.sin(p.leg.yaw-p.yaw))>0.5&&p.leg.u>0.3)offwall++}}})}
  const all=['sit','glide','run','climb','down','groom','eat','hang','squab','snatch','leap'];console.log('padayipms',Object.fromEntries(Object.entries(did).map(([k,v])=>[k,+v.toFixed(1)])),{thefts,scolded:roll.size,ate:+ate.toFixed(1),low,jumps:jumps.length,j:jumps.slice(0,5)});
  ok(all.every(c=>did[c]>0.3),'they do it all, missing: '+all.filter(c=>!(did[c]>0.3)));ok(!jumps.length,'they jumped: '+jumps.slice(0,4));ok(!low,'under the ground '+low);ok(climbs>500&&!offwall,'belly to the wall: '+offwall+' of '+climbs);ok(thefts>=3&&roll.size,'thefts '+thefts+', scolded '+roll.size);ok(ate>5,'and eat it: '+ate)}

/* ---------- light on the frame ---------- */
{const m=(P.markets||[]).find(m=>m.trade==='food');go(m.x,m.z);run(1);const t=[];for(let i=0;i<600;i++){const a=performance.now();L.update(1/60,T+=1/60,eye,{state:{hour:4,crowd:1}},look);t.push(performance.now()-a)}t.sort((a,b)=>a-b);ok(t[300]<3,'a step in a market takes '+t[300].toFixed(2)+' ms');console.log(`  a step in a market: ${t[300].toFixed(2)} ms, ${JSON.stringify(L.stats)}`)}
L.dispose();console.log(bad?`aritor_street_test: ${bad} of ${n} FAILED`:`aritor_street_test: ${n} checks passed`);process.exit(bad?1:0);
