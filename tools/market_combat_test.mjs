// node tools/market_combat_test.mjs  -- the desert market's fuller pit fights from the DnD app (src/bazaar-rules.js and the mobs and
// looting in src/market-library.js): several foes in initiative order, aiming at one, every foe acting once a round, the reaction
// asked for before a hit lands (Dodge or take it, once a round), area spells, weaknesses, and mob loot with smashing and the Looting
// level. Plays many seeded bouts and checks the numbers add up. No browser. Run by tools/room_check.mjs.
import * as L from '../src/market-library.js';
import * as R from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const fixed=(...v)=>{let i=0;return ()=>v[Math.min(i++,v.length-1)]};

// ---- the mobs and fights
for(const m of L.MOBS){ok(m.attacks.length&&m.hitPoints>0&&L.cleanMob(m)?.attacks.length===m.attacks.length,'mob '+m.id+' is whole and passes the check');
  for(const id of m.defaultInventory)ok(L.itemOf(id),m.id+' carries real items')}
for(const f of L.PIT_FIGHTS)ok(f.foes.every(id=>L.mobOf(id)),'fight '+f.id+' uses real mobs');
ok(L.cleanMob({name:'Nope'})===null,'a mob with no attack is refused');
const cm=L.cleanMob({name:'Dust <Devil>',hitPoints:999,ac:2,attacks:[{name:'Gust',hitBonus:40,damageDice:[{count:9,sides:6}],damageType:'Wind'}],defaultInventory:['dates','nothing'],resist:['Fire','Cold']});
ok(cm&&!cm.name.includes('<')&&cm.hitPoints===60&&cm.ac===8&&cm.attacks[0].hitBonus===8&&cm.attacks[0].damageDice[0].count===3&&cm.attacks[0].damageType==='Basic','a made mob is clamped');
ok(cm.defaultInventory.join()==='dates'&&cm.resist.join()==='Fire','unknown items and damage types are dropped');

// ---- several foes, the turn order and aiming
let c=R.newCrawler(mulberry32(1),{job:'brawler',base:{STR:16,DEX:12,CON:14,INT:10,CHA:10}});c.made=true;
let B=R.startBout(c,mulberry32(3),{fight:'rats'});
ok(B.foes.length===2&&B.foes[0].name==='Sand Rat 1'&&B.foes[1].name==='Sand Rat 2'&&B.order.length===3,'two rats, named apart, and three slots in the order');
ok(B.order.every((o,i)=>!i||B.order[i-1].init>=o.init),'the order runs from the highest initiative');
ok(B.foe===B.foes[0]&&R.boutAction(B,c,'target:1',mulberry32(1))&&B.foe===B.foes[1],'you can aim at the second rat (a free choice)');
ok(R.boutAction(B,c,'target:7',mulberry32(1))===false,'only at a foe that is there');
// each round every foe still up swings once
B=R.startBout(c,fixed(0.99,0.0,0.0),{fight:'jackals'});
B.you.hp=B.you.max=999;for(const f of B.foes)f.hp=f.max=999;
const n0=B.log.length;R.boutAction(B,c,'attack',mulberry32(5));
const swings=B.log.slice(n0).filter(l=>/Dune Jackal \d (hits you|lands|swings)/.test(l)).length;
ok(swings===3&&B.turn==='you','three jackals, three swings before your turn comes back ('+swings+')');

// ---- reactions: asked before a hit lands, once a round
c=R.newCrawler(mulberry32(2),{job:'rogue',base:{STR:10,DEX:16,CON:14,INT:10,CHA:10}});c.made=true;
let asked=0,dodged=0,taken=0,auto=0;
for(let s=0;s<200;s++){
  const b=R.startBout(c,mulberry32(100+s),{fight:'rats',ask:true});b.you.hp=b.you.max=999;
  for(let n=0;n<12&&!b.over;n++){
    if(b.turn==='react'){asked++;ok(b.incoming&&b.incoming.total>0,'the waiting hit has its total');
      ok(R.boutAction(b,c,'attack',mulberry32(s))===false,'nothing else can be done while a hit waits');
      const hp=b.you.hp,choice=s%2?'react:dodge':'react:take';R.boutAction(b,c,choice,mulberry32(900+n));
      if(choice==='react:take'){taken++;ok(b.you.hp<hp||b.log.some(l=>l.includes('armor takes')),'taking it costs hit points')}
      else{dodged++;ok(b.reaction===true||b.turn==='you','the dodge spends the reaction')}
      continue}
    if(b.turn==='you'){ok(b.reaction===false,'the reaction is back at the start of your turn');R.boutAction(b,c,'attack',mulberry32(500+s+n))}
  }
  auto+=b.log.filter(l=>/Sand Rat \d (hits you|lands)/.test(l)).length;
}
ok(asked>50&&dodged>10&&taken>10,'hits wait for a reaction ('+asked+' asked, '+dodged+' dodged, '+taken+' taken)');
ok(auto>0,'a second hit in the same round lands without asking, the reaction already spent');

// ---- area spells and weaknesses
const m=R.newCrawler(mulberry32(4),{job:'mage',race:'gnome',base:{STR:10,DEX:10,CON:10,INT:14,CHA:10}});m.made=true;R.learnSpell(m,'burning');
B=R.startBout(m,fixed(0.99,0.0,0.0),{fight:'rats'});B.turn='you';for(const f of B.foes)f.hp=f.max=99;B.you.mana=99;
R.boutAction(B,m,'cast:burning',fixed(0.0,0.0,0.5,0.5,0.5,0.5));
ok(B.foes.every(f=>f.hp<99),'Burning Hands catches both rats');
ok(B.foes.every(f=>99-f.hp===2*(2+2+2+3)||99-f.hp>=12),'rats take double fire: '+B.foes.map(f=>99-f.hp).join());

// ---- loot: smashing and the Looting level
const rat=L.mobOf('sandrat');
let got=L.lootMob(rat,25,()=>0);ok(got.gems===0&&got.smashedGems===2&&got.smashed.length===2&&got.items.length===0,'with bad luck every gem and stacked copy is smashed');
got=L.lootMob(rat,25,()=>0.99);ok(got.gems===2&&got.items.length===2,'with good luck nothing is');
got=L.lootMob(L.mobOf('scorpion'),25,()=>0);ok(got.items.includes('firebottle')&&!got.items.includes('draught'),'a single item is never smashed');
ok(L.lootingLevel(9)===0&&L.lootingLevel(10)===1&&L.lootingLevel(30)===2&&L.lootsToNextLevel(10)===20,'Looting levels at 10, 30, 60…');
ok(L.smashChance(25,0)===25&&L.smashChance(25,4)===15&&L.smashChance(25,10)===0,'each level smashes a tenth less');
// a whole fight: loot counted once per beast, and the numbers add up
let won=0,lost=0,lootSeen=0;
for(let s=0;s<120;s++){
  const k=R.newCrawler(mulberry32(7000+s),{job:['brawler','rogue','ranger','mage'][s%4]});k.made=true;if(k.job==='mage'){R.learnSpell(k,'burning');R.learnSpell(k,'missile')}
  const fight=['rats','jackals','scorpion','gravel'][s%4],b=R.startBout(k,mulberry32(8000+s),{fight,ask:s%3===0}),r=mulberry32(9000+s);
  for(let n=0;n<60&&!b.over;n++){
    if(b.turn==='react'){R.boutAction(b,k,n%2?'react:dodge':'react:take',r);continue}
    const a=k.job==='mage'&&b.you.mana>=7?'cast:'+(n%2?'burning':'missile'):n===0?'special':'attack';
    if(!R.boutAction(b,k,a,r))R.boutAction(b,k,'attack',r);
  }
  const st=k.stats,lostHp=b.foes.reduce((a,f)=>a+f.max-f.hp,0);
  ok((st.damageDealt|0)===lostHp,'seed '+s+' ('+fight+'): damage dealt matches the foes\' lost HP ('+st.damageDealt+' vs '+lostHp+')');
  ok((st.killingBlows|0)===b.foes.filter(f=>f.hp<=0).length,'seed '+s+': one killing blow per foe down');
  if(b.over==='won'){won++;ok(b.foes.every(f=>f.hp<=0)&&st.combatEndingBlows===1,'seed '+s+': won only when every foe is down');
    const beasts=b.foes.filter(f=>f.id!=='gravel').length;ok((st.mobsLooted|0)===beasts,'seed '+s+': each beast looted once');
    if(beasts)lootSeen++;ok(!beasts||b.loot,'seed '+s+': beasts leave loot')}
  if(b.over==='lost'){lost++;ok(b.you.hp<=0,'seed '+s+': lost only at 0 HP')}
}
ok(won>10&&lost>5&&lootSeen>5,'fights are won and lost ('+won+' won, '+lost+' lost)');

// ---- beast loot: only for a won bout, and no more gems than the visit has left (a surplus item's gems among them)
{
  const c=R.newCrawler(mulberry32(9));
  const bout=over=>({over,loot:{gems:5,items:['gempouch','draught'],smashed:[],smashedGems:0}}),pouch=L.itemOf('gempouch');
  const B=bout('won');
  for(const over of ['lost','yielded',null])ok(R.takeLoot(c,bout(over),8)===null,'nothing for a bout that was '+over);
  const got=R.takeLoot(c,B,8);
  ok(got.gems===Math.min(8,5+pouch.gems)&&got.dry===(5+pouch.gems>8)&&c.pack.includes('draught'),'a won bout pays: '+JSON.stringify(got));
  ok(R.takeLoot(c,B,8)===null,'once');
  const low=R.takeLoot(c,bout('won'),5);
  ok(low.gems===5&&low.dry&&!low.items.includes(pouch.id)&&low.items.includes('draught'),'gems stop at what is left, things still drop');
  const none=R.takeLoot(c,bout('won'),0);ok(none.gems===0&&none.dry,'a dry purse says so');
  ok(R.BEAST_GEMS_A_VISIT===8,'eight a visit');
}

if(fails.length){console.error('market_combat_test FAILED\n - '+[...new Set(fails)].slice(0,25).join('\n - '));process.exit(1)}
console.log('market_combat_test ok: '+L.MOBS.length+' mobs, '+L.PIT_FIGHTS.length+' fights; '+won+' won, '+lost+' lost; '+asked+' hits asked for a reaction');
