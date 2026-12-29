// The street duel and the census of Aritor, headless: blades that meet and feet that stand, every quarrel to every end, a party in step, the
// player asking, cheering and walking off in the middle; the census from door to door, and what he knows for a job.   node tools/aritor_duel_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {layoutCarriages} from '../src/aritor/carriages.js';
import {createEvents} from '../src/aritor/events/index.js';
import {createJobs} from '../src/aritor/jobs/engine.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createPassers} from '../src/aritor/people/passers.js';
import {createPersonas} from '../src/aritor/people/talk.js';
import {storeQueries} from '../src/aritor/stores.js';
import {duelPlan,fighterAt,moverAt,QUARRELS,aboutLine,guardLine,lordLine,newsText} from '../src/aritor/events/duel-script.js';
import {DOORS,ASIDES,censusPlan} from '../src/aritor/events/census-script.js';
import {PAIRS,STYLES,APART,poseOf,momentOf,rootOf,weaponOf} from '../src/assets/fight-moves.js';

/* ---- the moves: blades meet, nobody is run through, feet stay where they stand ---- */
{
  const put=(style,side,R,p)=>{const c=Math.cos(R[2]),s=Math.sin(R[2]),x=p[0]*c+p[2]*s+R[0],z=-p[0]*s+p[2]*c+R[1]-APART[style]/2;return [x*side,p[1],z*side]};
  const at=(style,name,t,side)=>{const m=momentOf(style,name,t),R=rootOf(style,name,t),w=weaponOf(style,m),P=poseOf(style,m),f=p=>put(style,side,R,p);return {a:f(w.a),b:f(w.b),lo:f([P.hip[0],0.9,P.hip[2]]),hi:f([P.hip[0],1.5,P.hip[2]+P.lean*0.6]),P,f}};
  const gap=(p,q,r,s)=>{let best=9;for(let i=0;i<=30;i++)for(let j=0;j<=30;j++){const d=[0,1,2].map(k=>p[k]+(q[k]-p[k])*i/30-r[k]-(s[k]-r[k])*j/30);best=Math.min(best,Math.hypot(...d))}return best};
  for(const style in PAIRS)for(const {by,to} of PAIRS[style]){
    const M=STYLES[style].moves[by],A=at(style,by,M.hit,1),B=at(style,to,M.hit,-1);assert.equal(M.hit,STYLES[style].moves[to].hit);
    assert.ok(gap(A.a,A.b,B.a,B.b)<0.075,`${style} ${by}: they meet`);
    for(let t=0;t<M.dur;t+=0.05){const a=at(style,by,t,1),b=at(style,to,t,-1);assert.ok(gap(a.a,a.b,b.lo,b.hi)>0.28&&gap(b.a,b.b,a.lo,a.hi)>0.28,`${style} ${by}: clear of the body at ${t.toFixed(2)}`)}
  }
  let worst=0;
  for(const style in STYLES)for(const name in STYLES[style].moves){let was=null;const m=STYLES[style].moves[name];
    for(let t=0;t<m.dur;t+=1/60){const q=at(style,name,t,1),feet=['l','r'].map(k=>({...q.P[k],w:q.f([q.P[k].x,0,q.P[k].z])}));
      if(was)feet.forEach((f,i)=>{if(f.y===0&&was[i].y===0)worst=Math.max(worst,Math.hypot(f.w[0]-was[i].w[0],f.w[2]-was[i].w[2]))});was=feet}}
  assert.ok(worst<0.012,'no foot slides: '+worst.toFixed(3));console.log('  moves: every blade meets, no foot slides ('+(worst*1000).toFixed(1)+' mm)');
}

/* ---- the scripts ---- */
const BANNED=/\b(aritea|ezonai|oboras|janadine|celestion|agravosk|kalon|colour|grey|honour|neighbour|press|button|key)\b|[^\x20-\x7e]/i,fair=s=>assert.ok(s&&!BANNED.test(s)&&s.length<175,'a fair line: '+s);
{
  let longest=0,news=new Set();
  for(let q=0;q<QUARRELS.length;q++)for(const arms of ['sword','staff'])for(const end of ['blood','yield'])for(const n of [1,77]){
    const D=duelPlan({q,arms,end,n}),m=D.marks,tag=`${q} ${arms} ${end}`;longest=Math.max(longest,D.end);
    assert.ok(m.agree<m.come&&m.come<m.terms&&m.terms<m.arms&&m.arms<m.fight&&m.fight<m.done&&m.done<m.verdict&&m.verdict<m.part&&m.part<D.end,tag+' in order');
    D.cues.forEach((c,i)=>{fair(c.line);if(i)assert.ok(c.at>=D.cues[i-1].at,tag)});
    assert.ok(D.cues.filter(c=>c.at>m.call&&c.at<m.arms&&/first blood|consent|willing|do\.|nobody/i.test(c.line)&&(c.who==='a'||c.who==='b')).length>=2,'both agree aloud');
    assert.equal(D.hits.filter(h=>h.end).length,end==='blood'?1:0);assert.ok(D.hits.length>=6,tag+' is a fight');
    const was=[null,null];for(let t=0;t<D.end;t+=1/15){[0,1].forEach(i=>{const f=fighterAt(D,i,t);if(was[i])assert.ok(Math.hypot(f.u-was[i].u,f.v-was[i].v)<0.2,tag+' no jump at '+t.toFixed(1));was[i]=f;if(t<m.part)assert.ok(Math.hypot(f.u,f.v)<2.6,'inside the ring');if(t>m.arms&&t<m.given[i]||t>m.taken[i])assert.ok(!f.move,'empty hands')});
      if(t>m.fight&&t<m.done){const [a,b]=was,d=Math.hypot(a.u-b.u,a.v-b.v);assert.ok(d>APART[arms]-0.65&&d<APART[arms]+0.45,tag+' in reach')}}
    for(const l of [D.lord,D.page,...D.ring]){let p=null;for(let t=0;t<D.end;t+=0.2){const k=moverAt(l,t);if(p)assert.ok(Math.hypot(k.u-p.u,k.v-p.v)<0.5,tag+' walks');p=k}}
    for(const t of [0,m.arms,m.fight+1,m.verdict]){fair(guardLine(D,t));fair(lordLine(D,t));for(let i=0;i<3;i++)fair(aboutLine(D,t,i))}
    fair(newsText(D).replace('@','the market'));news.add(newsText(D));
  }
  for(let s=0;s<60;s++){const C=censusPlan(s,[8,12,9,14,11,20].slice(0,4+s%3));let e=0;C.cues.forEach(c=>{fair(c.line);assert.ok(c.at>=e-0.01,'one at a time');e=c.at+c.for});assert.ok(C.cues.some(c=>c.line.includes('Gadrian')));assert.ok(C.calls.every(c=>c.none?c.open===null:c.open>c.knock&&c.shut>c.open))}
  assert.equal(new Set(DOORS.map(d=>d[0].line+d[1].line)).size,DOORS.length);ASIDES.forEach(fair);
  console.log(`  scripts: ${QUARRELS.length} quarrels, ${news.size} endings told, up to ${longest.toFixed(0)} s; ${DOORS.length} households`);
}

/* ---- in the city ---- */
const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCarriages(P);P.answering=new Set();
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const ground=(x,z)=>Math.max(P.heightAt(x,z),P.deckAt(x,z)??-99),mine=()=>life.near(0,0,1e5).filter(o=>o.id.startsWith('ev'));
const at=(x,z,o={})=>({x,y:ground(x,z),z,yaw:0,pitch:0,fx:0,fz:-1,press:false,...o}),toward=(x,z,t,o={})=>{const dx=t.x-x,dz=t.z-z,l=Math.hypot(dx,dz)||1;return at(x,z,{fx:dx/l,fz:dz/l,...o})};
const DT=1/15,book=cityBook(P);
const make=(seed,o={})=>{const L={said:[],news:[],snd:[]};const E=createEvents({P,life,scene:new THREE.Scene(),seed,sfx:n=>L.snd.push(n),say:t=>L.said.push(t),onNews:(id,x,z,q)=>L.news.push([id,q]),...o});E.log=L;return E};
const lot=kind=>{for(let i=0,k=0;i<P.lots.length;i+=12*41)if(P.districtAt(P.lots[i],P.lots[i+1])===kind){const e=at(P.lots[i],P.lots[i+1]);if(k++>=0)eyes.push(e);if(k>7)return}},eyes=[...P.markets.map(m=>at(m.x+3,m.z+3))];for(const k of ['slum','common','old'])lot(k);
const begin=(E,id,hour=4)=>{for(const e of eyes){E.update(0,e,hour);if(E.direct(hour,id))return E.current}assert.fail(id+' finds a place')};
const offBeats=c=>{const q=P.coach.project(c.x,c.z);assert.ok(!q||Math.abs(q.off)>8,'clear of the carriages');for(const b of P.beats)for(let i=0;i<b.pts.length;i+=2)assert.ok(Math.hypot(b.pts[i]-c.x,b.pts[i+1]-c.z)>6.5,'clear of the patrols')};

// one after another: never the same quarrel, or two that yield; each to its end, watched, asked about and cheered
{
  const E=make(21),kinds=new Set();let was=null,cheers=0,asked=0;
  for(let k=0;k<5;k++){
    let run=begin(E,'duel');
    if(k>2){const r=E.record;E.recv({op:'start',n:r.n+1,id:'duel',seed:r.seed,place:{...r.place,arms:k&1?'sword':'staff',end:'yield',q:(was.q+1)%QUARRELS.length}});run=E.current;was={...was,end:''}}   // (the rarer end, with either)
    const X=run.ctx.E,p=X.p,D=X.D,L=E.log;offBeats(run);assert.ok(!was||was.q!==p.q&&!(was.end==='yield'&&p.end==='yield'),'another one');was=p;kinds.add(p.arms+p.end);
    assert.ok(life.zone?.r>5,'passers-by go round it');
    for(let t=0;t<DT*8;t+=DT)E.update(DT,at(p.x+40,p.z),4);assert.ok(X.w,'they go on quarreling until somebody is near');
    const n0=L.news.length,me=()=>{const o=X.ring[2],dx=o.x-p.x,dz=o.z-p.z,l=Math.hypot(dx,dz);return [o.x+dx/l*1.5,o.z+dz/l*1.5]};let guard=0;
    while(X.t<D.end&&E.current&&guard++<6000){
      let e=toward(...me(),p);const s=Math.floor(X.t);
      if(s%16===5){const q=X.ring[2];e=toward(...me(),q,{press:true});E.update(DT,e,4);if(E.used)asked++;continue}
      if(X.t>D.marks.fight&&X.t<D.marks.done&&s%5===2){const f=X.men[k&1],a=Math.atan2(f.x-p.x,f.z-p.z);e=toward(f.x+Math.sin(a)*3,f.z+Math.cos(a)*3,f,{press:true});const c=X.cheers[k&1];E.update(DT,e,4);if(X.cheers[k&1]>c)cheers++;continue}
      E.update(DT,e,4);
    }
    assert.ok(X.t>=D.end-1,'to the end');assert.equal(L.news.length,n0+1,'told once');assert.ok(L.news.at(-1)[1].text.includes('duel'));
    assert.ok(X.men.every(m=>!['sword','quarterstaff'].includes(m.clip)),'nobody goes home armed');assert.equal(X.men[D.loser].held,p.end==='blood'?'armband':null);
    E.recv({op:'start',n:run.n+1,id:'nothing'});for(let t=0;t<60&&E.current;t+=DT)E.update(DT,at(p.x+60,p.z),4);assert.equal(mine().length,0);
  }
  assert.ok(cheers>=5&&asked>=5,`cheered ${cheers}, asked ${asked}`);assert.ok(kinds.has('swordyield')&&kinds.has('staffyield')&&[...kinds].some(k=>k.endsWith('blood')));assert.ok(E.log.said.some(s=>/^Lord of law: "Halt/.test(s)));assert.ok(E.log.snd.includes('aritorBlades')||E.log.snd.includes('aritorStaves'));E.dispose();
  console.log(`  five duels: ${[...kinds].join(', ')}; ${cheers} cheers, ${asked} answers`);
}
// a party: the same fight at the same moment, a cheer heard by both, and a late comer lands in the middle of it
{
  const def=(await import('../src/door-rooms/aritor.js')).default,room={members:new Map([['a',1],['b',2]])},wire=[],C={},io={publish:(op,m,to)=>wire.push([to,JSON.parse(JSON.stringify(m.data))])};
  for(const id of ['a','b'])C[id]=make(id==='a'?61:62,{send:d=>def.hostEvent({i:0,kind:'ev',data:JSON.parse(JSON.stringify(d))},id,room,io)});
  const pump=()=>{for(const [to,d] of wire.splice(0))C[to].recv(d)},run=begin(C.a,'duel'),A=run.ctx.E,p=A.p;C.b.update(0,at(p.x+12,p.z),4);pump();const B=C.b.current.ctx.E;
  assert.deepEqual([B.p.q,B.p.arms,B.D.end],[A.p.q,A.p.arms,A.D.end]);const both=(t,a,b)=>{for(let s=0;s<t;s+=DT){C.a.update(DT,a,4);C.b.update(DT*0.97,b,4);pump()}};
  both(A.D.marks.fight+3,at(p.x+9,p.z),at(p.x,p.z+9));assert.ok(Math.abs(A.t-B.t)<0.9,'in step: '+Math.abs(A.t-B.t).toFixed(2));
  for(const i of [0,1])assert.ok(Math.hypot(A.men[i].x-B.men[i].x,A.men[i].z-B.men[i].z)<0.6);
  B.cool=0;const f=B.men[0];const w=Math.atan2(f.x-p.x,f.z-p.z);C.b.update(DT,toward(f.x+Math.sin(w)*1.5,f.z+Math.cos(w)*1.5,f,{press:true}),4)   /* (from inside the ring, so that no onlooker is nearer) */;pump();assert.equal(A.cheers[0]+A.cheers[1],1,'the other hears the cheer');
  const late=make(5);late.shared(room.shared.ev);late.update(DT,at(p.x+9,p.z),4);late.update(DT,at(p.x+9,p.z),4);assert.ok(Math.abs(late.current.ctx.E.t-B.t)<1,'a late comer sees what is now');late.dispose();
  // away in the middle of it: gone, with everything it had
  C.a.update(DT,at(p.x+300,p.z),4);assert.ok(!C.a.current);C.b.dispose();C.a.dispose();assert.equal(mine().length,0);assert.equal(life.zone,null);console.log('  a party sees one duel; leaving in the middle clears it');
}
// the census: every door, somebody in most of them, and doors shut again behind it
{
  const E=make(31),run=begin(E,'census'),X=run.ctx.E,p=run;let open=0,seen=new Set();
  while(E.current&&X.t<X.plan.end){const T=X.taker;E.update(DT,at(T.x+4,T.z+4),4);for(const i of P.answering)seen.add(i);open=Math.max(open,P.answering.size);assert.ok(X.home.filter(a=>a.on).length<=1)}
  const calls=X.plan.calls;assert.ok(calls.length>=3&&seen.size===calls.filter(c=>!c.none).length&&open===1,'one door at a time, all of them');assert.equal(P.answering.size,0);
  assert.equal(E.log.snd.filter(s=>s==='aritorDoorKnock').length,calls.length+calls.filter(c=>c.none).length);assert.ok(E.log.said.some(s=>s.includes('Gadrian')));E.dispose();
  console.log(`  census: ${calls.length} doors, ${seen.size} opened, ${E.log.said.length} lines, ${X.t.toFixed(0)} s`);
  // stopped, he waits; asked about the parcel he helps, and only then
  const said=[],jobs=createJobs({P,life:null,book,clock:()=>({hour:4,day:3,quarter:1,year:1}),say:t=>said.push(t)}),F=make(32,{onLead:k=>jobs.lead(k)});
  begin(F,'census');const Y=F.current.ctx.E;for(let t=0;t<5;t+=DT)F.update(DT,at(Y.taker.x+4,Y.taker.z),4);
  const stop=()=>{const T=Y.taker;F.update(DT,toward(T.x+1.4,T.z,T,{press:true}),4);return F.log.said.at(-1)};
  assert.ok(stop().includes('Over fifty boys'),'he knows the number');const t0=Y.t;for(let t=0;t<4;t+=DT)F.update(DT,toward(Y.taker.x+1.4,Y.taker.z,Y.taker),4);assert.ok(Y.t-t0<0.2,'and waits');
  jobs.take('farmersons');assert.equal(jobs.lead('census'),'','nothing to say before the courier has asked');jobs.state.active.farmersons.i=1;
  assert.ok(stop().includes('cloth market'));assert.equal(jobs.state.active.farmersons.i,2,'one step on');stop();assert.equal(jobs.state.active.farmersons.i,2);
  // and he is somebody to talk with
  const passers=createPassers({P,book}),o=life.near(Y.taker.x,Y.taker.z,0.5).find(q=>q.as),id=passers.id(o),who=createPersonas(book)(id);assert.equal(who.name,'Pellam Reedson');assert.ok(who.story.includes('over fifty boys'));assert.ok(who.about.some(([k,l])=>k.includes('gadrian')&&l.includes('fifty')));
  // away in the middle, with a door open
  for(let t=0;t<90&&!P.answering.size;t+=DT)F.update(DT,at(Y.taker.x+6,Y.taker.z),4);assert.equal(P.answering.size,1);F.update(DT,at(p.x+400,p.z),4);assert.ok(!F.current&&!P.answering.size&&!mine().length);F.dispose();jobs.dispose();
  // by day, in the back streets
  const G=make(33);for(const e of eyes){G.update(0,e,2);assert.ok(!G.direct(2,'census')&&!G.direct(2,'duel'),'not at night')}G.dispose();
  console.log('  stopped, he waits, knows the number and gives one lead');
}
life.dispose();console.log('aritor_duel_test ok');
