// node tools/keep_siege_test.mjs  -- Keep Siege's rules headless (src/keep-siege-rules.js) and the shared melee helper (src/lib/melee.js).
// Plays computer-against-computer matches over several seeds, checks what the leader accepts from a guest, and round-trips the shared copy.
import assert from 'node:assert/strict';
import * as K from '../src/keep-siege-rules.js';
import {inArc,arcTargets,createSwing,validateRemoteSwing} from '../src/lib/melee.js';

// ---- melee.js ------------------------------------------------------------------------------------------------------------
assert.equal(inArc(0,0,0,0,-2,3),true,'yaw 0 faces -z');
assert.equal(inArc(0,0,0,0,2,3),false,'behind');
assert.equal(inArc(0,0,Math.PI/2,2,0,3),true,'yaw 90 degrees faces +x');
assert.equal(inArc(0,0,0,0,-3,3),false,'range is exclusive');
assert.equal(inArc(0,0,0,2,-0.1,3),false,'too far to the side');
assert.equal(inArc(0,0,0,2,-0.1,3,0),true,'a wider arc takes it');
assert.equal(inArc(1,1,0,1,1,3),true,'on top of you');
assert.equal(inArc(0,0,0,NaN,0,3),false);
assert.deepEqual(arcTargets(0,0,0,[{x:0,z:-2,n:'far'},{x:0,z:1,n:'back'},{x:0.1,z:-1,n:'near'}],3).map(t=>t.n),['near','far']);
const sw=createSwing();
assert.equal(sw.pose(0),0);assert.equal(sw.phase(0),1);
assert.equal(sw.try(1),true);assert.equal(sw.try(1.2),false,'cooling down');
assert.equal(sw.hitWindow(1.01),false);assert.equal(sw.hitWindow(1.15),true);assert.equal(sw.hitWindow(1.4),false);
assert.ok(sw.pose(1.05)<0,'wound up');assert.ok(sw.pose(1.2)>1,'struck');assert.equal(sw.pose(1.6),0);
assert.equal(sw.try(1.5),true);
assert.equal(validateRemoteSwing(undefined,5,[0,0,0,0]),true);
assert.equal(validateRemoteSwing(null,5,[0,0,0,0]),true);
assert.equal(validateRemoteSwing(4.8,5,[0,0,0,0]),false,'too soon');
assert.equal(validateRemoteSwing(4,5,[0,0,NaN,0]),false);
assert.equal(validateRemoteSwing(4,5,null),false);

// ---- the field -----------------------------------------------------------------------------------------------------------
for(const [i,p] of K.PLOTS.entries()){
  const d=K.nearestRoad(p.x,p.z).d;
  assert.ok(d>1.9&&d<K.TOWER.cannon.range-1,'plot '+i+' sits beside the road ('+d.toFixed(2)+')');
  for(const q of K.PLOTS.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>2.6,'plots apart');
}

// ---- computer against computer ------------------------------------------------------------------------------------------
const tally={def:0,atk:0},lines=[];
for(let seed=1;seed<=24;seed++){
  const G=K.newSiege(seed*7717);
  G.phase='play';
  let steps=0,peak=0;
  while(G.phase==='play'&&steps++<5000){K.step(G,0.1);peak=Math.max(peak,G.units.length)}
  assert.equal(G.phase,'over','seed '+seed+' finishes');
  assert.ok(peak<=K.LIMIT.minions+K.LIMIT.guards&&peak<=40,'unit cap');
  assert.ok(G.hp>=0&&G.gold>=0&&G.mana>=0);
  assert.ok(JSON.stringify(K.serialize(G)).length<2500,'shared copy stays small');
  tally[G.winner]++;lines.push(G.winner+'@'+Math.round(G.t)+'s');
}
console.log('computer vs computer, 24 seeds:',tally,'\n  '+lines.join(' '));
assert.ok(tally.def>=4&&tally.atk>=4,'both sides win sometimes');

// ---- what the leader accepts from a guest --------------------------------------------------------------------------------
const at=p=>[p.x,0,p.z,0,0,1.6],nowhere=at({x:0,z:-11});
const G=K.newSiege(5);
assert.equal(K.applyIntent(G,'a','role','def',nowhere,1,'A'),false,'a side is taken on its pad');
assert.equal(K.applyIntent(G,'a','role','def',at(K.PADS.def),1,'A'),true);
assert.equal(K.applyIntent(G,'b','role','atk',at(K.PADS.atk),1,'B'),true);
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'arrow'},at(K.PLOTS[0]),1),false,'nothing is built before the horn');
assert.equal(K.muster(G,0.1,['a','b','c']),'','waits for everyone');assert.equal(G.phase,'lobby');
let horn='';for(let i=0;i<50&&!horn;i++)horn=K.muster(G,0.1,['a','b']);
assert.equal(horn,'horn');assert.equal(G.phase,'play');
assert.equal(K.botPlays(G,'def'),false);assert.equal(K.botPlays(G,'atk'),false);
assert.equal(K.applyIntent(G,'a','role','atk',at(K.PADS.atk),2,'A'),false,'no switching mid-match');
assert.equal(K.applyIntent(G,'b','build',{plot:0,type:'arrow'},at(K.PLOTS[0]),2),false,'wrong role: attacker builds');
assert.equal(K.applyIntent(G,'a','send','grunt',at(K.CAMP),2),false,'wrong role: defender sends');
assert.equal(K.applyIntent(G,'zed','swing',undefined,at(K.CAMP),2),false,'no side, no swing');
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'arrow'},nowhere,2),false,'out of range');
assert.equal(K.applyIntent(G,'a','build',{plot:99,type:'arrow'},at(K.PLOTS[0]),2),false,'no such plot');
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'laser'},at(K.PLOTS[0]),2),false,'no such tower');
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'arrow'},[NaN,0,0,0],2),false,'broken pose');
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'arrow'},null,2),false,'no pose');
const gold=G.gold;
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'arrow'},at(K.PLOTS[0]),3),true);
assert.equal(G.gold,gold-K.TOWER.arrow.cost);
assert.equal(K.applyIntent(G,'a','build',{plot:0,type:'arrow'},at(K.PLOTS[0]),4),false,'taken plot');
G.gold=10;
assert.equal(K.applyIntent(G,'a','build',{plot:1,type:'cannon'},at(K.PLOTS[1]),5),false,'cannot afford');
assert.equal(K.applyIntent(G,'a','recruit',undefined,at(K.BARRACKS),5),false,'cannot afford');
assert.equal(G.gold,10);
G.gold=500;
const tile=5,c=K.tileCenter(tile);
assert.equal(K.applyIntent(G,'a','trap',tile,nowhere,6),false,'trap out of range');
assert.equal(K.applyIntent(G,'a','trap',0,at(K.tileCenter(0)),6),false,'no spikes on the attacker\'s doorstep');
assert.equal(K.applyIntent(G,'a','trap',tile,at(c),6),true);
assert.equal(K.applyIntent(G,'a','recruit',undefined,at(K.BARRACKS),7),true);
assert.equal(K.applyIntent(G,'a','recruit',undefined,at(K.BARRACKS),7.1),false,'bought too fast');
assert.equal(K.applyIntent(G,'b','send','grunt',nowhere,8),false,'away from the war tent');
assert.equal(K.applyIntent(G,'b','send','guard',at(K.CAMP),8),false,'the attacker has no guards');
G.mana=5;assert.equal(K.applyIntent(G,'b','send','brute',at(K.CAMP),9),false,'no mana');
G.mana=500;assert.equal(K.applyIntent(G,'b','send','brute',at(K.CAMP),10),true);
assert.equal(K.applyIntent(G,'b','swing',undefined,at(K.CAMP),11),true);
assert.equal(K.applyIntent(G,'b','swing',undefined,at(K.CAMP),11.1),false,'swing spam');
assert.equal(K.applyIntent(G,'b','swing',undefined,at(K.CAMP),11.5),true);
assert.equal(G.swings.b,2);
for(const [kind,data] of [['nope'],['build','x'.repeat(20)],['trap',-1],['trap',1.5],['send',{kind:'grunt'}],['build',{plot:0,type:'x'}]])assert.equal(K.validIntent(kind,data),false,kind);
for(const [kind,data] of [['swing'],['swing',null],['recruit'],['role','def'],['send','brute'],['trap',5],['build',{plot:2,type:'cannon'}]])assert.equal(K.validIntent(kind,data),true,kind);

// ---- blades: who can hurt what -------------------------------------------------------------------------------------------
{
  const G=K.newSiege(9);G.phase='play';G.gold=G.mana=999;
  K.send(G,'grunt');K.recruit(G);K.build(G,3,'arrow');K.layTrap(G,6);
  const [grunt,guard]=G.units,face=(t,d=1.2)=>[t.x,t.z+d,0];
  const hp=grunt.hp,ghp=guard.hp;
  K.strike(G,'atk',...face(grunt));assert.equal(grunt.hp,hp,'the attacker cannot hurt their own');
  K.strike(G,'def',...face(guard));assert.equal(guard.hp,ghp,'nor the defender theirs');
  K.strike(G,'def',...face(grunt));assert.ok(grunt.hp<hp);
  K.strike(G,'atk',...face(guard));assert.ok(guard.hp<ghp);
  const before=G.towers[3].hp;
  K.strike(G,'def',...face(K.PLOTS[3],2));assert.equal(G.towers[3].hp,before);
  for(let i=0;i<20&&G.towers[3];i++)K.strike(G,'atk',...face(K.PLOTS[3],2));
  assert.equal(G.towers[3],null,'a tower can be torn down');
  for(let i=0;i<5&&G.traps[6];i++)K.strike(G,'atk',...face(K.tileCenter(6)));
  assert.equal(G.traps[6],undefined,'and spikes broken');
}

// ---- the shared copy, a new leader, the next match ------------------------------------------------------------------------
{
  K.step(G,0.1);
  const copy=K.newSiege(5),wire=JSON.parse(JSON.stringify(K.serialize(G)));
  assert.equal(K.deserialize(copy,wire),true);
  assert.deepEqual(K.serialize(copy),K.serialize(G));
  assert.equal(K.deserialize(copy,{p:9}),false);assert.equal(K.deserialize(copy,null),false);
  assert.equal(K.deserialize(copy,{p:2,u:[[1,99,0,0,1,0],null],tw:[[7]],tr:[[999,1,1]],r:{x:['nobody','n']}}),true,'junk is dropped');
  assert.equal(copy.units.length,0);assert.equal(copy.towers.filter(Boolean).length,0);assert.deepEqual(copy.roles,{});
  K.step(copy,0.1);
  // someone leaves: the computer takes the side
  K.muster(G,0.1,['a']);assert.equal(K.botPlays(G,'atk'),true);assert.equal(K.botPlays(G,'def'),false);
  // the keep falls, then a pad starts over once the result has been up a moment
  G.hp=0;K.step(G,0.1);assert.equal(G.phase,'over');assert.equal(G.winner,'atk');
  assert.equal(K.applyIntent(G,'a','role','def',at(K.PADS.def),20,'A'),false,'too soon');
  for(let i=0;i<60;i++)K.step(G,0.1);
  assert.equal(K.applyIntent(G,'a','role','atk',at(K.PADS.atk),30,'A'),true);
  assert.equal(G.phase,'lobby');assert.equal(G.hp,K.MATCH.keepHp);assert.equal(G.roles.a[0],'atk');assert.equal(G.round,1);
}
console.log('keep siege rules ok');
