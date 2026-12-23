// node tools/keep_siege_test.mjs  -- Keep Siege's rules headless (src/keep-siege-rules.js, -maps.js, -progress.js) and the shared melee
// helper (src/lib/melee.js): what the leader accepts, the maps' geometry, the shared copy, progress, weapons, every unit, tower and
// trap's special behavior, and a small sample of computer-against-computer matches.
import assert from 'node:assert/strict';
import * as K from '../src/keep-siege-rules.js';
import * as P from '../src/keep-siege-progress.js';
import {inArc,arcTargets,createSwing,validateRemoteSwing} from '../src/lib/melee.js';
import SWORD from '../src/items/weapons/sword.js';
import HAMMER from '../src/items/weapons/hammer.js';
import SPEAR from '../src/items/weapons/spear.js';
import CENSER from '../src/items/weapons/censer.js';
import CROSSBOW from '../src/items/weapons/crossbow.js';

const started=Date.now();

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

// ---- the maps --------------------------------------------------------------------------------------------------------------
const boxDist=(p,s)=>s.r!==undefined?Math.hypot(p.x-s.x,p.z-s.z)-s.r:Math.hypot(Math.max(0,Math.abs(p.x-s.x)-s.w),Math.max(0,Math.abs(p.z-s.z)-s.d));
const inField=p=>Math.abs(p.x)<K.FIELD.hw&&Math.abs(p.z)<K.FIELD.hd;
assert.equal(K.MAP_IDS.length,4);
for(const id of K.MAP_IDS){
  const m=K.MAPS[id],st=K.structures(m),where=what=>id+': '+what;
  for(const road of m.roads){
    assert.deepEqual(road.pts[road.pts.length-1],K.KEEP_GATE,where('every road ends at the keep'));
    assert.ok(road.pts.every(([x,z])=>inField({x,z}))&&road.len>30,where('road on the field'));
    assert.ok(road.tiles.length&&road.tiles.every(t=>m.tiles[t.id].id===t.id));
  }
  assert.ok(m.tiles.filter(t=>t.ok).length>=15,where('room for traps'));
  m.plots.forEach((p,i)=>{
    const d=K.nearestRoad(m,p.x,p.z).d;
    assert.ok(inField(p)&&d>2.5&&d<K.TOWER.cannon.levels[0].range-1,where('plot '+i+' sits beside the road ('+d.toFixed(2)+')'));
    for(const q of m.plots.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>3.2,where('plots apart'));
    for(const s of st)assert.ok(boxDist(p,s)>1.4,where('plot '+i+' clear of the '+s.kind));
    for(const s of [K.PADS.atk,K.PADS.def,K.DOOR,...m.gates])assert.ok(Math.hypot(p.x-s.x,p.z-s.z)>=3,where('plot '+i+' clear of pads, door and gates'));
  });
  for(const s of st){
    if(s.kind!=='keep')assert.ok(K.nearestRoad(m,s.x,s.z).d-(s.r??Math.max(s.w,s.d))>=1.1,where(s.kind+' off the road'));
    for(const q of [m.camp,m.barracks])assert.ok(boxDist(q,s)>=0.2,where('a station stands free of the '+s.kind));
    for(let x=-1.4;x<=1.4;x+=0.2)for(let z=10.5;z<=13;z+=0.25)assert.ok(boxDist({x,z},s)>=0.1,where(s.kind+' leaves the door clear'));
  }
}

// ---- helpers ----------------------------------------------------------------------------------------------------------------
// a running match with a person on both sides (no computer players, plain income), everything unlocked and paid for
function field(map='meadow',seed=3){
  const G=K.newSiege(seed,0,{map,kit:10});
  K.setRole(G,'a','def','A');K.setRole(G,'b','atk','B');G.phase='play';G.gold=G.mana=999;
  return G;
}
const put=(G,u,s)=>{const p=K.pointAt(K.mapOf(G),u.r,s,u.off);Object.assign(u,{s,x:p.x,z:p.z,dx:p.dx,dz:p.dz,tile:K.tileAt(K.mapOf(G),u.r,s)});return u};
function imp(G,kind,s,r=0){G.mana=999;if(kind==='warlord')G.bossCd=0;assert.ok(K.send(G,kind,r),'send '+kind);const u=G.units[G.units.length-1];u.off=0;return put(G,u,s)}
function defender(G,kind,s,r=0){G.gold=999;assert.ok(K.recruit(G,kind,r),'recruit '+kind);const u=G.units[G.units.length-1];u.off=0;return put(G,u,s)}
const steps=(G,sec)=>{for(let i=0;i<Math.round(sec*10);i++)K.step(G,0.1)};
const beside=(G,plot,r=0)=>K.nearestRoad(K.mapOf(G),K.mapOf(G).plots[plot].x,K.mapOf(G).plots[plot].z,r).s;
function tower(G,type,plot=3,lv=1){G.gold=999;assert.ok(K.build(G,plot,type),'build '+type);while(G.towers[plot].lv<lv){G.gold=999;assert.ok(K.upgrade(G,plot))}G.towers[plot].cd=0;return G.towers[plot]}
const hurtBy=(u)=>K.maxHp(u)-u.hp;

// ---- what the leader accepts from a guest --------------------------------------------------------------------------------
const at=p=>[p.x,0,p.z,0,0,1.6],nowhere=at({x:0,z:-11});
{
  const G=K.newSiege(5),m=K.mapOf(G),buy=(id,kind,data,pos,now)=>K.applyIntent(G,id,kind,data,pos,now);
  assert.equal(K.applyIntent(G,'a','role','def',nowhere,1,'A'),false,'a side is taken on its pad');
  assert.equal(buy('a','map','pass',nowhere,1),false,'away from the table');
  assert.equal(buy('a','map','pass',at(K.TABLE),1),true);assert.equal(G.map,'pass');assert.equal(G.towers.length,K.MAPS.pass.plots.length);
  assert.equal(buy('a','map','meadow',at(K.TABLE),1),true);
  assert.equal(buy('a','map','moon',at(K.TABLE),1),false);
  assert.equal(buy('a','diff','warlord',at(K.TABLE),1),true);assert.equal(G.diff,'warlord');
  assert.equal(buy('a','diff','veteran',at(K.TABLE),1),true);
  assert.equal(K.applyIntent(G,'a','role','def',at(K.PADS.def),1,'A'),true);
  assert.equal(K.applyIntent(G,'b','role','atk',at(K.PADS.atk),1,'B'),true);
  assert.equal(buy('a','build',{plot:0,type:'arrow'},at(m.plots[0]),1),false,'nothing is built before the horn');
  assert.equal(K.muster(G,0.1,['a','b','c']),'','waits for everyone');assert.equal(G.phase,'lobby');
  let horn='';for(let i=0;i<50&&!horn;i++)horn=K.muster(G,0.1,['a','b']);
  assert.equal(horn,'horn');assert.equal(G.phase,'play');
  assert.equal(K.botPlays(G,'def'),false);assert.equal(K.botPlays(G,'atk'),false);
  assert.equal(K.applyIntent(G,'a','role','atk',at(K.PADS.atk),2,'A'),false,'no switching mid-match');
  assert.equal(buy('a','map','pass',at(K.TABLE),2),false,'no map change mid-match');
  assert.equal(buy('a','diff','recruit',at(K.TABLE),2),false,'nor difficulty');
  assert.equal(G.map,'meadow');
  assert.equal(buy('b','build',{plot:0,type:'arrow'},at(m.plots[0]),2),false,'wrong side: attacker builds');
  assert.equal(buy('a','send',{kind:'grunt'},at(m.camp),2),false,'wrong side: defender sends');
  assert.equal(buy('a','warband',undefined,at(m.camp),2),false,'wrong side: warband');
  assert.equal(buy('b','recruit',{kind:'guard'},at(m.barracks),2),false,'wrong side: attacker recruits');
  assert.equal(buy('zed','swing',undefined,at(m.camp),2),false,'no side, no swing');
  assert.equal(buy('a','build',{plot:0,type:'arrow'},nowhere,2),false,'out of range');
  assert.equal(buy('a','build',{plot:31,type:'arrow'},at(m.plots[0]),2),false,'no such plot');
  assert.equal(buy('a','build',{plot:0,type:'laser'},at(m.plots[0]),2),false,'no such tower');
  assert.equal(buy('a','build',{plot:0,type:'frost'},at(m.plots[0]),2),false,'locked tower');
  assert.equal(buy('b','send',{kind:'warlord'},at(m.camp),2),false,'locked imp');
  assert.equal(buy('a','recruit',{kind:'champion'},at(m.barracks),2),false,'locked defender');
  assert.equal(buy('a','trap',{tile:8,type:'mine'},at(m.tiles[8]),2),false,'locked trap');
  assert.equal(buy('a','build',{plot:0,type:'arrow'},[NaN,0,0,0],2),false,'broken pose');
  assert.equal(buy('a','build',{plot:0,type:'arrow'},null,2),false,'no pose');
  const gold=G.gold;
  assert.equal(buy('a','build',{plot:0,type:'arrow'},at(m.plots[0]),3),true);
  assert.equal(G.gold,gold-K.TOWER.arrow.levels[0].cost);
  assert.equal(buy('a','build',{plot:0,type:'arrow'},at(m.plots[0]),4),false,'taken plot');
  G.gold=10;
  assert.equal(buy('a','build',{plot:1,type:'cannon'},at(m.plots[1]),5),false,'too poor to build');
  assert.equal(buy('a','upgrade',{plot:0},at(m.plots[0]),5),false,'too poor to upgrade');
  assert.equal(buy('a','recruit',{kind:'guard'},at(m.barracks),5),false,'too poor to recruit');
  assert.equal(G.gold,10);
  G.gold=500;
  const tile=m.tiles.find(t=>t.ok),bad=m.tiles.find(t=>!t.ok);
  assert.equal(buy('a','trap',{tile:tile.id,type:'spikes'},nowhere,6),false,'trap out of range');
  assert.equal(buy('a','trap',{tile:bad.id,type:'spikes'},at(bad),6),false,'no trap on the attacker\'s doorstep');
  assert.equal(buy('a','trap',{tile:tile.id,type:'spikes'},at(tile),6),true);
  assert.equal(buy('a','recruit',{kind:'guard'},at(m.barracks),7),true);
  assert.equal(buy('a','recruit',{kind:'guard'},at(m.barracks),7.1),false,'bought too fast');
  assert.equal(buy('a','upgrade',{plot:0},at(m.plots[0]),8),true);assert.equal(G.towers[0].lv,2);
  assert.equal(buy('b','send',{kind:'grunt'},nowhere,8),false,'away from the war tent');
  assert.equal(buy('b','send',{kind:'guard'},at(m.camp),8),false,'the attacker has no guards');
  assert.equal(buy('b','send',{kind:'maglet'},at(m.camp),8),false,'maglets cannot be sent');
  G.mana=5;assert.equal(buy('b','send',{kind:'brute'},at(m.camp),9),false,'no mana');
  assert.equal(buy('b','warband',undefined,at(m.camp),9),false);
  G.mana=500;assert.equal(buy('b','send',{kind:'brute'},at(m.camp),10),true);
  assert.equal(buy('b','send',{kind:'brute'},at(m.camp),10.1),false,'sent too fast');
  assert.equal(buy('b','warband',undefined,at(m.camp),11),true);
  assert.equal(buy('b','swing',undefined,at(m.camp),11),true);
  assert.equal(buy('b','swing',undefined,at(m.camp),11.1),false,'swing spam');
  assert.equal(buy('b','swing',undefined,at(m.camp),11.5),true);
  assert.equal(G.swings.b,2);
  const junk=[['nope'],['build','x'.repeat(20)],['build',[0,'arrow']],['build',{plot:0,type:'x'}],['build',{plot:1.5,type:'arrow'}],['upgrade',{plot:-1}],
    ['trap',5],['trap',{tile:-1,type:'spikes'}],['trap',{tile:3,type:'__proto__'}],['send','brute'],['send',{kind:'brute',road:'0'}],['send',{kind:'brute',road:9}],
    ['recruit',{kind:'grunt'}],['swing',{}],['warband',1],['role','judge'],['map',{}],['diff','nightmare'],['gear',{}],['gear',{rank:11}],['gear',{rank:2,id:{}}],['gear',{rank:2,stats:7}]];
  const before=JSON.stringify(K.serialize(G));
  for(const [kind,data] of junk){
    assert.equal(K.validIntent(kind,data),false,kind+' '+JSON.stringify(data));
    assert.equal(K.applyIntent(G,'b',kind,data,at(m.camp),20),false);
  }
  assert.equal(JSON.stringify(K.serialize(G)),before,'junk changes nothing');
  for(const [kind,data] of [['swing'],['swing',null],['recruit',{kind:'archer'}],['role','def'],['send',{kind:'brute',road:-1}],['trap',{tile:5,type:'tar'}],
    ['build',{plot:2,type:'cannon'}],['upgrade',{plot:2}],['warband'],['map','marsh'],['diff','recruit'],['gear',{rank:3,id:'sword',stats:{dmg:2,cd:0.4}}]])
    assert.equal(K.validIntent(kind,data),true,kind);
}

// ---- weapons the players bring --------------------------------------------------------------------------------------------
{
  const plain=K.heroStats(null,'def');
  assert.equal(plain.dmg,16);assert.equal(plain.struct,14);assert.equal(plain.kind,'melee');assert.equal(plain.cd,0.45);
  const rate=h=>(h.dmg+h.bleed*4+h.burn*3)/h.cd;
  for(const W of [SWORD,HAMMER,SPEAR,CENSER,CROSSBOW]){
    const one=W.stats([0,0,0,0,0],[0,0,0,0,0]),top=W.stats([5,5,5,5,5],[1,1,1,1,1]),base=K.WEAPON_BASE[W.id];
    for(const f of ['dmg','cd','range'])assert.ok(Math.abs(base[f]-one[f])<1e-9,W.id+' level 1 '+f+' matches the Blacksmith');
    const low=K.gearStats({w:W.id,st:K.safeWeapon(one)},'def'),high=K.gearStats({w:W.id,st:K.safeWeapon(top)},'def');
    assert.ok(rate(high)>=rate(low)-1e-9&&rate(high)<=2*rate(low)+1e-9,W.id+' upgrades count, at most double');
    assert.ok(high.dmg*high.shatter/high.cd<=2*low.dmg/low.cd+1e-9,W.id+' the bonus against stunned foes stays inside the cap');
    assert.equal(high.kind,W.id==='crossbow'?'shot':'melee');
    const hostile={dmg:1e9,cd:1e-9,range:1e9,arc:1e9,bleed:1e9,burn:1e9,root:9,shatter:1e9,kb:1e9,stun:1e9,spin:9,quakeR:1e9,quakeT:1e9,shot:{pierce:1e9,blast:1e9,blastFrac:9},evil:1};
    for(const bad of [hostile,{...top,dmg:40,cd:0.25}]){
      const h=K.gearStats({w:W.id,st:K.safeWeapon(bad)},'atk');
      assert.ok(rate(h)<=2*rate(low)+1e-6&&h.dmg*h.shatter/h.cd<=2*low.dmg/low.cd+1e-6,W.id+' hostile numbers are capped at double');
      assert.ok(h.reach<=14&&h.stun<=2&&h.kb<=2&&h.pierce<=5&&h.blast<=1.5&&h.shatter<=2.5&&h.quakeR<=2&&!('evil' in h));
    }
  }
  for(const junk of [null,7,'sword',{},{dmg:NaN,cd:1},{dmg:-1,cd:1},{dmg:2,cd:0}])assert.equal(K.safeWeapon(junk),null);
  const G=K.newSiege(4);
  assert.equal(K.setGear(G,'a',{rank:7,id:'__proto__',stats:{dmg:99,cd:0.3}}),true);
  assert.equal(G.gear.a.w,'');assert.deepEqual(K.heroFor(G,'a','def'),plain,'unknown weapon: the room\'s blade');
  assert.equal(G.kit,7,'the match takes the highest rank present');
  K.setGear(G,'b',{rank:3,id:'crossbow',stats:CROSSBOW.stats([0,0,0,0,0],[0,0,0,0,0])});
  assert.equal(G.kit,7);assert.equal(K.heroFor(G,'b','atk').kind,'shot');
  assert.equal(P.weaponXp({seconds:200,damage:1e9}),P.WEAPON_XP.max);
  // a bolt flies along the aim, pierces what it is told to and leaves its end point
  const F=field(),a=imp(F,'brute',12),b=imp(F,'brute',13.5),c=imp(F,'brute',15);
  const yaw=Math.atan2(a.dx,-a.dz),from=[a.x-a.dx*4,a.z-a.dz*4];
  const bolt=K.gearStats({w:'crossbow',st:K.safeWeapon(CROSSBOW.stats([0,0,1,0,0],[0,0,0,0,0]))},'def');
  assert.equal(K.strike(F,'def',from[0],from[1],yaw,bolt,'a'),2,'pierces one');
  assert.ok(hurtBy(a)>0&&hurtBy(b)>0&&hurtBy(c)===0);assert.equal(F.aim.a.length,2);assert.ok(F.dealt.a>0);
  // a hammer pushes imps back along the road
  const s=c.s;put(F,c,20);K.strike(F,'def',c.x,c.z+0.5,0,K.gearStats({w:'hammer',st:K.safeWeapon(K.WEAPON_BASE.hammer)},'def'));
  assert.ok(c.s<20&&c.stun>0&&s>0,'knocked back and stunned');
}

// ---- blades: who can hurt what -------------------------------------------------------------------------------------------
{
  const G=field();
  const grunt=imp(G,'grunt',10),guard=defender(G,'guard',30);tower(G,'arrow',3);
  const tile=K.mapOf(G).tiles.find(t=>t.ok);G.gold=999;K.layTrap(G,tile.id);
  const face=(t,d=1.2)=>[t.x,t.z+d,0],hp=grunt.hp,ghp=guard.hp,m=K.mapOf(G);
  K.strike(G,'atk',...face(grunt));assert.equal(grunt.hp,hp,'the attacker cannot hurt their own');
  K.strike(G,'def',...face(guard));assert.equal(guard.hp,ghp,'nor the defender theirs');
  K.strike(G,'def',...face(grunt));assert.ok(grunt.hp<hp);
  K.strike(G,'atk',...face(guard));assert.ok(guard.hp<ghp);
  const before=G.towers[3].hp;
  K.strike(G,'def',...face(m.plots[3],2));assert.equal(G.towers[3].hp,before);
  for(let i=0;i<20&&G.towers[3];i++)K.strike(G,'atk',...face(m.plots[3],2),undefined,'b');
  assert.equal(G.towers[3],null,'a tower can be torn down');assert.ok(G.dealt.b>=before);
  for(let i=0;i<5&&G.traps[tile.id];i++)K.strike(G,'atk',...face(tile));
  assert.equal(G.traps[tile.id],undefined,'and spikes broken');
}

// ---- soldiers ----------------------------------------------------------------------------------------------------------------
{ // shieldbearer: arrows glance off, a cannon ball does not
  for(const [type,k] of [['arrow',0.4],['cannon',1]]){
    const G=field(),u=imp(G,'shield',beside(G,3));tower(G,type);K.step(G,0.1);
    assert.ok(Math.abs(hurtBy(u)-K.TOWER[type].levels[0].dmg*k)<1e-6,'shield against '+type);
  }
}
{ // shaman
  const G=field(),u=imp(G,'brute',10),far=imp(G,'brute',25);imp(G,'shaman',10);u.hp-=50;far.hp-=50;const a=u.hp,b=far.hp;
  steps(G,2);assert.ok(u.hp>a+8,'heals near');assert.equal(far.hp,b,'not far');
}
{ // sapper
  const G=field(),tw=tower(G,'arrow',3);tw.cd=99;imp(G,'sapper',beside(G,3)-3);const hp=tw.hp;
  steps(G,4);assert.equal(G.towers[3].hp,hp-K.UNIT.sapper.sapper.dmg);assert.equal(G.units.length,0);assert.ok(G.events.some(e=>K.EVENTS[e[1]]==='boom'));
  const H=field(),th=tower(H,'arrow',3);th.cd=99;const s=imp(H,'sapper',beside(H,3)-3);s.hp=1;K.strike(H,'def',s.x,s.z+0.5,0);
  assert.equal(H.units.length,0);assert.equal(th.hp,K.TOWER.arrow.levels[0].hp,'killed first: harmless');
}
{ // bat
  const G=field(),u=imp(G,'bat',beside(G,3));G.gold=999;K.layTrap(G,u.tile+1);const g=defender(G,'guard',u.s+1);tower(G,'cannon');
  const tr=Object.values(G.traps)[0],hp=u.hp;steps(G,1);
  assert.equal(u.hp,hp,'flies over cannon and guard');assert.equal(tr.charges,K.TRAP.spikes.charges);assert.equal(g.hp,K.UNIT.guard.hp);
  tower(G,'arrow',4);put(G,u,beside(G,4));K.step(G,0.1);assert.ok(u.hp<hp,'arrows reach it');
}
{ // magma slug
  const G=field(),u=imp(G,'magma',12);u.hp=1;K.strike(G,'def',u.x,u.z+0.5,0);
  assert.equal(G.units.filter(v=>v.k==='maglet').length,3);assert.equal(K.send(G,'maglet'),false);
}
{ // warlord
  const G=field(),u=imp(G,'warlord',beside(G,3)),g=imp(G,'grunt',u.s),lone=imp(G,'grunt',2),tw=tower(G,'arrow',3);tw.cd=99;
  G.mana=999;assert.equal(K.sendBlock(G,'warlord'),'alive');const a=g.s,b=lone.s,hp=tw.hp;steps(G,1);
  assert.ok((g.s-a)>(lone.s-b)*1.2,'hastens those near');assert.ok(tw.hp<hp,'wrecks as it passes');
  u.hp=0;K.step(G,0.1);G.mana=999;assert.equal(K.sendBlock(G,'warlord'),'cooldown');
}
{ // archer
  const G=field(),u=imp(G,'bat',10),a=defender(G,'archer',14);steps(G,0.3);
  assert.equal(a.n,1);assert.ok(u.hp<K.UNIT.bat.hp,'shoots bats');assert.ok(a.s>=13.9,'stops to shoot');
}
{ // champion
  const G=field(),c=defender(G,'champion',12),imps=[0,1,2].map(()=>imp(G,'brute',12));K.step(G,0.1);
  assert.equal(imps.filter(u=>hurtBy(u)>0).length,3,'cleaves three');assert.ok(Math.abs((c.hp-(K.UNIT.champion.hp-K.UNIT.brute.dps*3*0.1*(1-K.UNIT.champion.armor))))<1e-6,'armor');
  defender(G,'champion',20);G.gold=999;assert.equal(K.recruit(G,'champion'),false,'two at most');
}

{ // a standing army is dear
  const G=field();
  for(let i=0;i<2;i++)defender(G,'guard',10+i);
  assert.equal(K.recruitCost(G,'guard'),K.UNIT.guard.cost,'two at the plain price');
  defender(G,'guard',14);const price=K.UNIT.guard.cost+K.MUSTER.each;
  assert.equal(K.recruitCost(G,'guard'),price);
  G.gold=price-1;assert.equal(K.recruit(G,'guard'),false,'the plain price is not enough');
  G.gold=price;assert.ok(K.recruit(G,'guard'));assert.equal(G.gold,0);
  for(const u of G.units)u.hp=0;K.step(G,0.1);assert.equal(K.recruitCost(G,'guard'),K.UNIT.guard.cost,'the fallen cost nothing');
}

// ---- towers, traps, levels, warband ----------------------------------------------------------------------------------------
{ // frost
  const G=field(),s=beside(G,3),us=[imp(G,'brute',s),imp(G,'brute',s+0.8)],far=imp(G,'brute',2);tower(G,'frost');K.step(G,0.1);
  assert.ok(us.every(u=>u.slow>0&&u.slowK<1&&hurtBy(u)>0));assert.equal(far.slow,0);
}
{ // flame
  const G=field(),s=beside(G,3),us=[imp(G,'brute',s),imp(G,'brute',s+0.6),imp(G,'bat',s-0.6)],far=imp(G,'brute',2);const tw=tower(G,'flame');K.step(G,0.1);
  assert.ok(us.every(u=>u.burn>0&&hurtBy(u)>0),'everything in the cone');assert.equal(hurtBy(far),0);tw.cd=99;const hp=us[0].hp;steps(G,1);assert.ok(us[0].hp<hp,'keeps burning');
}
{ // storm
  const G=field(),s=beside(G,3),us=[0,1,2,3,4].map(i=>imp(G,'brute',s+i*0.7));const tw=tower(G,'storm');K.step(G,0.1);
  assert.equal(us.filter(u=>hurtBy(u)>0).length,4,'chains through four');assert.equal(tw.pts.length,4);assert.equal(tw.n,1);
}
{ // ballista
  const G=field(),m=K.mapOf(G),seg=m.roads[0].segs[0];const us=[imp(G,'brute',1),imp(G,'brute',2.5),imp(G,'grunt',4)];
  // a plot in line with the first stretch of road would be rare: aim along it from a made-up spot
  const p=m.plots[0],was={...p};p.x=seg.ax-seg.dx*1;p.z=seg.az-seg.dz*1;tower(G,'ballista',0);K.step(G,0.1);Object.assign(p,was);
  const L=K.TOWER.ballista.levels[0];
  assert.equal(us.filter(u=>hurtBy(u)>0).length,2,'pierces two');assert.ok(Math.abs(hurtBy(us[2])-L.dmg)<1e-6||Math.abs(hurtBy(us[1])-L.dmg*L.heavy)<1e-6,'big imps take more');
}
{ // levels
  const G=field(),tw=tower(G,'arrow',0);tw.hp-=40;
  G.gold=999;assert.ok(K.upgrade(G,0)&&K.upgrade(G,0));assert.equal(tw.lv,3);assert.equal(tw.hp,K.TOWER.arrow.levels[2].hp-40);
  assert.equal(K.upgrade(G,0),false);assert.equal(K.upgradeCost(tw),0);
  for(const t of K.TOWER_KINDS){const l=K.TOWER[t].levels;for(let i=1;i<3;i++)assert.ok(l[i].hp>l[i-1].hp&&l[i].dmg>l[i-1].dmg&&l[i].range>l[i-1].range,t+' levels rise')}
}
const tileAhead=(G,s)=>K.mapOf(G).roads[0].tiles.find(t=>t.s0>s&&K.mapOf(G).tiles[t.id].ok);
{ // tar, snare
  for(const type of ['tar','snare']){
    const G=field(),t=tileAhead(G,8),u=imp(G,'brute',t.s0-0.05),b=imp(G,'bat',t.s0-0.05);G.gold=999;K.layTrap(G,t.id,type);const tr=G.traps[t.id];
    K.step(G,0.1);
    assert.equal(tr.charges,K.TRAP[type].charges-1,type+' counts imps, not bats');assert.equal(hurtBy(u),0);
    if(type==='tar'){const s=u.s;steps(G,1);assert.ok(u.slow>0&&u.s-s<K.UNIT.brute.speed*0.6,'tar slows')}
    else{const s=u.s;steps(G,1);assert.ok(u.root>0&&u.s===s,'snare holds')}
    assert.ok(b.slow<=0&&b.root<=0);
  }
}
{ // mine
  const G=field(),t=tileAhead(G,8),a=imp(G,'brute',t.s0-0.05),b=imp(G,'brute',t.s0+1);G.gold=999;K.layTrap(G,t.id,'mine');K.step(G,0.1);
  assert.equal(hurtBy(a),K.TRAP.mine.dmg);assert.equal(hurtBy(b),K.TRAP.mine.dmg,'splash');assert.equal(G.traps[t.id],undefined,'one blast');
}
{ // warband
  const G=field();K.send(G,'grunt');const old=G.units[0];
  for(let i=0;i<3;i++){G.mana=999;assert.ok(K.warband(G));assert.equal(G.mana,999-K.WARBAND.costs[i])}
  G.mana=999;assert.equal(K.warband(G),false,'three ranks');K.send(G,'grunt');
  assert.ok(Math.abs(G.units[1].hp-K.UNIT.grunt.hp*(1+3*K.WARBAND.hp))<1e-9);assert.equal(old.hp,K.UNIT.grunt.hp);
}

// ---- the shared copy, a new leader, the next match ------------------------------------------------------------------------
const copyOf=G=>{const c=K.newSiege(G.seed);assert.equal(K.deserialize(c,JSON.parse(JSON.stringify(K.serialize(G)))),true);return c};
{
  let biggest=0;
  for(const map of K.MAP_IDS){
    const G=K.newSiege(31,0,{map,diff:'warlord',kit:10});G.phase='play';
    for(let i=0;i<1800&&G.phase==='play';i++){
      K.step(G,0.1);
      if(i%100===99){
        const c=copyOf(G);
        assert.equal(JSON.stringify(K.serialize(c)),JSON.stringify(K.serialize(G)),map+' round trip');
        biggest=Math.max(biggest,JSON.stringify(K.serialize(G)).length);
      }
    }
  }
  // a full field: every unit, tower, trap and player at once
  const G=field('marsh');for(let i=0;i<K.LIMIT.minions;i++)imp(G,'grunt',5+i,i%2);for(let i=0;i<K.LIMIT.guards;i++)defender(G,'guard',20+i);
  for(let i=0;i<K.mapOf(G).plots.length;i++)tower(G,'storm',i,3);
  for(const t of K.mapOf(G).tiles){G.gold=999;K.layTrap(G,t.id,'tar')}
  for(const [id,w] of [['a',SWORD],['b',CROSSBOW],['c',HAMMER],['d',SPEAR]])K.setGear(G,id,{rank:10,id:w.id,stats:w.stats([5,5,5,5,5],[1,1,1,1,1])});
  K.step(G,0.1);biggest=Math.max(biggest,JSON.stringify(K.serialize(G)).length);
  console.log('biggest shared copy',biggest,'bytes');assert.ok(biggest<6000,'shared copy stays small');

  const copy=K.newSiege(5);
  assert.equal(K.deserialize(copy,{p:9}),false);assert.equal(K.deserialize(copy,null),false);assert.equal(K.deserialize(copy,{p:2,u:1,tw:[]}),false);
  assert.equal(K.deserialize(copy,{p:2,mp:99,df:-1,k:1e9,h:NaN,u:[[1,99,0,0,1,0],null,7],tw:[[99],'x',null],tr:[[999,1,1],null],ev:[[1,99],5],
    r:{x:['nobody','n'],__proto__:['def','p']},ge:{a:5,b:['nope',99,['x']]},am:{a:3},dm:{a:'lots'},a:[null,['x']]}),true,'junk is dropped');
  assert.equal(copy.units.length,0);assert.equal(copy.towers.filter(Boolean).length,0);assert.deepEqual(copy.roles,{});assert.equal(copy.kit,10);assert.deepEqual(copy.traps,{});
  K.step(copy,0.1);K.serialize(copy);
}
{ // a guest's copy takes over as leader and plays the match out the same way
  const G=K.newSiege(12,0,{map:'pass',kit:10});G.phase='play';steps(G,90);
  const H=copyOf(G);assert.equal(H.units.length,G.units.length);assert.equal(H.towers.filter(Boolean).length,G.towers.filter(Boolean).length);
  for(const [i,u] of H.units.entries())assert.ok(Math.hypot(u.x-G.units[i].x,u.z-G.units[i].z)<0.2,'units where they were');
  steps(H,200);assert.equal(H.phase,'over');assert.ok(H.winner);
}
{ // someone leaves, the keep falls, and a pad starts over once the result has been up a moment
  const G=field();
  K.muster(G,0.1,['a']);assert.equal(K.botPlays(G,'atk'),true);assert.equal(K.botPlays(G,'def'),false);
  assert.equal(K.matchResult(G,'a').quit,true);assert.equal(K.matchResult(G,'zed'),null);
  G.hp=0;K.step(G,0.1);assert.equal(G.phase,'over');assert.equal(G.winner,'atk');
  const r=K.matchResult(G,'a');assert.ok(!r.quit&&!r.won&&r.vsBot&&r.side==='def'&&r.diff===1);
  assert.equal(K.applyIntent(G,'a','role','def',at(K.PADS.def),20,'A'),false,'too soon');
  steps(G,6);
  assert.equal(K.applyIntent(G,'a','role','atk',at(K.PADS.atk),30,'A'),true);
  assert.equal(G.phase,'lobby');assert.equal(G.hp,K.MATCH.keepHp);assert.equal(G.roles.a[0],'atk');assert.equal(G.round,1);
}

// ---- progress --------------------------------------------------------------------------------------------------------------
{
  const match=(over={})=>({map:'meadow',side:'def',diff:1,won:false,seconds:230,quit:false,vsBot:true,damage:300,...over});
  assert.equal(P.matchXp(match({quit:true})),0);assert.equal(P.matchXp(match({seconds:30})),0);assert.equal(P.matchXp(null),0);
  assert.ok(P.matchXp(match({won:true}))>P.matchXp(match()));
  assert.ok(P.matchXp(match({diff:2}))>P.matchXp(match())&&P.matchXp(match())>P.matchXp(match({diff:0})));
  for(const won of [true,false])assert.ok(P.applyResult(null,match({won})).rank>=2,'rank 2 after the first match, win or lose');
  let p=null,n=0,rank=1;const seen=[];
  while(rank<K.MAX_RANK){
    const r=P.applyResult(p,match({won:n%2===0}));p=r.progress;n++;seen.push(...r.unlocked.map(i=>i.id));rank=r.rank;assert.ok(n<40);
  }
  assert.ok(n>=9&&n<=13,'rank 10 takes about 10-12 matches ('+n+')');
  const all=P.unlocked(10),first=P.unlocked(1);
  assert.deepEqual(first,{towers:['arrow','cannon'],traps:['spikes'],send:['grunt','runner','brute'],guards:['guard'],banner:false});
  assert.equal(all.send.length,K.SEND_KINDS.length);assert.equal(all.towers.length,6);assert.equal(all.traps.length,4);assert.equal(all.guards.length,3);assert.ok(all.banner);
  for(let r=1;r<K.MAX_RANK;r++){const next=P.nextUnlock(r);assert.ok(next.items.length&&next.xp===P.RANK_XP[r])}
  assert.equal(P.nextUnlock(10),null);assert.equal(seen.length,new Set(seen).size);
  assert.equal(P.rankProgress(0).need,40);assert.equal(P.rankProgress(1e6).need,0);
  const won=P.applyResult(null,match({won:true,diff:2,side:'atk',map:'pass'}));
  assert.equal(won.progress.stars.pass.atk,3);assert.ok(won.star);
  assert.equal(P.applyResult(won.progress,match({won:true,diff:0,side:'atk',map:'pass'})).progress.stars.pass.atk,3,'stars are never lost');
  assert.equal(P.applyResult(null,match({won:true,vsBot:false})).star,false,'only a computer gives stars');
  const junk=P.normalizeProgress({xp:-5,matches:'x',wins:9,stars:{meadow:{def:99,atk:NaN},moon:{}}});
  assert.equal(junk.xp,0);assert.equal(junk.wins,0);assert.deepEqual(junk.stars.meadow,{def:3,atk:0});assert.ok(!('moon' in junk.stars));
  assert.equal(P.normalizeProgress('nonsense').xp,0);
}

// ---- computer against computer: a small sample with wide bounds ------------------------------------------------------------
for(const map of K.MAP_IDS){
  const tally={def:0,atk:0};let peak=0;
  for(const kit of [1,10])for(let seed=1;seed<=12;seed++){
    const G=K.newSiege(seed*7717,0,{map,kit});G.phase='play';
    for(let i=0;G.phase==='play'&&i<3000;i++){K.step(G,0.1);peak=Math.max(peak,G.units.length)}
    assert.equal(G.phase,'over',map+' seed '+seed+' finishes');assert.ok(G.hp>=0&&G.gold>=0&&G.mana>=0);
    tally[G.winner]++;
  }
  console.log(map,'veteran, 24 matches:',tally,'peak units',peak);
  assert.ok(peak<=K.LIMIT.spill+K.LIMIT.guards,'unit cap');
  assert.ok(tally.def>=4&&tally.atk>=4,map+': both sides win sometimes');
}
// a defender who only hires soldiers, never building, must not be a sure thing (a generous bound over rank 1, two difficulties)
for(const map of K.MAP_IDS){
  let wins=0;
  for(const diff of ['veteran','warlord'])for(let seed=1;seed<=24;seed++){
    const G=K.newSiege(seed*7717,0,{map,diff,kit:1,pilot:{def:{...K.DIFF[diff],only:'guards'}}});G.phase='play';
    for(let i=0;G.phase==='play'&&i<3000;i++)K.step(G,0.1);
    if(G.winner==='def')wins++;
  }
  console.log(map,'soldiers only, rank 1:',wins,'of 48 defender wins');
  assert.ok(wins<=40,map+': soldiers alone are too strong');
}
console.log('keep siege rules ok ('+((Date.now()-started)/1000).toFixed(1)+' s)');
