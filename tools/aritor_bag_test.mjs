// The crawler's bag in Aritor (docs/aritor-bag.md), headless: the wares, the tags, putting on and taking off, one crawler for the city and the desert
// market, what older saves hold, and selling many things at once to the setil.
import assert from 'node:assert/strict';
import {GOODS,goodsFor} from '../src/aritor/trade/goods.js';
import {createMarket} from '../src/aritor/trade/market.js';
import {createAccount,CAPACITY} from '../src/aritor/trade/account.js';
import {WARES,wareOf,wornAs} from '../src/aritor/bag/wares.js';
import {KINDS,goodTags,gearTags,kindOf,tagName,OTHER} from '../src/aritor/bag/tags.js';
import {createGear} from '../src/aritor/bag/gear.js';
import {createBag,cleanBag,BAG_KEY,GEAR_PRICE,gearTrades,SORTS} from '../src/aritor/bag/bag.js';
import {createVisitBag} from '../src/aritor/bag/visit.js';
import {ICONS} from '../src/aritor/bag/icons.js';
import {ITEMS,itemOf,allItems,SLOT_IDS,itemLines,useLibrary,useEpisode} from '../src/market-library.js';
import {BOXES,boxPrice,newCrawler,armorClass,rollLoot,cleanGear,weaponOf,stat} from '../src/bazaar-rules.js';
import {CRAWLER_KEY} from '../src/crawler.js';
import {GEM_SETIL,GEM_BACK} from '../src/aritor/config.js';
import {priceFactor} from '../src/reputation.js';
import {mulberry32} from '../src/lib/rng.js';

const clone=v=>JSON.parse(JSON.stringify(v)),BRITISH=/colour|armour|harbour|grey|favour|jewell/i;
// a save slot as the game keeps one
const saves=(data={})=>{const d=clone(data);return {d,load:(k,x=null)=>k in d?clone(d[k]):x,save:(k,v)=>{d[k]=clone(v)}}};
const market=createMarket({salt:3,events:false});
const visit=(data={},{willTrade=()=>true,setil}={})=>{
  const s=saves(data),account=createAccount({saved:s.load('aritorTrade'),market,day:4000,willTrade});if(setil)account.earn(setil);
  const bag=createBag({gear:createGear({load:s.load,save:s.save,rng:mulberry32(5)}),account,load:s.load,save:s.save,changed:()=>s.save('aritorTrade',account.data())});
  return {s,account,bag};
};

// ---- the wares: every one is a real good, worn in a real slot, and no loot box or library page holds one
for(const w of WARES){
  assert.ok(GOODS[w.good],w.id);assert.ok(SLOT_IDS.includes(w.equipSlot),w.id);assert.equal(itemOf(w.id),w);assert.equal(wornAs(w.good),w);
  assert.equal(w.name.toLowerCase(),GOODS[w.good].name.toLowerCase(),'a thing keeps its name when worn');
  assert.ok(!ITEMS.some(i=>i.id===w.id)&&!allItems().includes(w)&&!BRITISH.test(w.name+w.description),w.id);
  assert.ok(itemLines(w).length,w.id+' does something');
}
{const r=mulberry32(9);for(const b of BOXES)for(let i=0;i<400;i++)for(const id of rollLoot(r,b.id))assert.ok(!wareOf(id))}
assert.equal(wareOf('__proto__'),null);assert.equal(wornAs('bread'),null);

// ---- tags: every good and every item has a kind of its own, no place words, and a drawing
for(const id in GOODS){const t=goodTags(id);assert.ok(t.length&&kindOf(t)!==OTHER,id+' is filed under something');assert.ok(!t.some(x=>['attaria','lake','reshav','kosh','isles'].includes(x)),id)}
for(const it of ITEMS)if(it.equipSlot)assert.notEqual(kindOf(gearTags(it)),OTHER,it.id);
for(const [k] of KINDS){assert.ok(ICONS.includes(k),'no drawing for '+k);assert.ok(tagName(k))}
assert.deepEqual(gearTags({equipSlot:null,tags:['Relic','moon touched','<b>',7,'x']}),['relic','moon touched'],'an item made later brings its own tags');

// ---- somebody who has never been to the desert market: nothing is saved until something is worn, and then it is the market's own unsigned page
{
  const {s,account,bag}=visit({},{setil:1000});
  assert.equal(s.d[CRAWLER_KEY],undefined);assert.equal(bag.weapon,null);
  account.buy('sword','arena');account.buy('sword','arena');account.buy('bread','arena');
  const r=bag.put('good:sword');assert.deepEqual([r.ok,r.slot,r.old],[true,'weapon','']);
  assert.equal(account.count('sword'),1,'the one that is worn leaves the goods');assert.equal(bag.used,2);
  assert.deepEqual([bag.weapon.look,bag.weapon.dice[0].sides,bag.weapon.ranged],['sword',6,false]);
  const c=s.d[CRAWLER_KEY];assert.ok(c.v===1&&c.made===false&&c.gear.weapon==='ari-sword'&&c.pack.length===0);
  assert.equal(weaponOf(c).name,'Short sword','the market knows it');
  // the next visit
  const again=visit(s.d);assert.equal(again.bag.weapon.id,'ari-sword');assert.equal(again.bag.used,2);
  // a sword for a hammer: the sword is a good again
  account.buy('hammer','smith');assert.equal(bag.put('good:hammer').old,'Short sword');
  assert.deepEqual([account.count('sword'),account.count('hammer'),bag.weapon.look],[2,0,'hammer']);
  assert.ok(bag.off('weapon').ok&&account.count('hammer')===1&&!bag.weapon&&bag.off('weapon').why==='none');
  assert.equal(bag.put('good:bread').why,'none');assert.equal(bag.put('good:nothing').why,'none');
}
// ---- full of goods: nothing is lost, and nothing is squeezed in
{
  const {account,bag}=visit({},{setil:9000});
  account.buy('jerkin','arena');assert.ok(bag.put('good:jerkin').ok);
  while(account.room())account.gift('nails');
  assert.equal(bag.off('chest').why,'full');assert.equal(bag.slots().find(q=>q.slot==='chest').id,'ari-jerkin');
  bag.gear.add('scalevest');assert.equal(bag.put('gear:scalevest').why,'full');
  account.sell('nails','smith');assert.ok(bag.put('gear:scalevest').ok&&account.count('jerkin')===1&&account.room()===0);
  account.sell('nails','smith');account.gift('mail');assert.ok(bag.put('good:mail').ok,'a good changes places even in a full pack');
  assert.equal(bag.gear.count('scalevest'),1,'what is not of the city goes with the gear');
}

// ---- a crawler from the desert market, with everything an older save can hold
{
  const c=newCrawler(mulberry32(2),{job:'rogue',name:'Hild'});c.made=true;c.gear={weapon:'stormblade',chest:'dustcloak'};c.pack=['maul','draught','draught','gone-for-good','bronzecap'];
  c.upgrades={'item:stormblade':{name:'Stormglass, Twice Fired',steps:[{name:'x',effects:[{type:'dice',target:'damage',step:1}]}]}};
  const lots=[['bread',2,1,6],['sword',1,3,120],['wine',3,0,50]],old={v:1,setil:77,visits:4,lots,world:{salt:3,day:4000,first:3990}};
  const {s,account,bag}=visit({[CRAWLER_KEY]:c,aritorTrade:old});
  assert.deepEqual(account.data().lots,lots,'the goods are as they were');assert.equal(account.setil,77);
  const rows=bag.rows();assert.equal(rows.reduce((n,r)=>n+r.n,0),6+5);
  const lost=rows.find(r=>r.unknown);assert.ok(lost&&lost.id==='gone-for-good'&&!lost.wear,'a thing no library knows is kept and shown');
  assert.equal(bag.weapon.name,'Stormglass, Twice Fired');assert.equal(bag.weapon.dice[0].sides,10,'with its upgrades');
  assert.equal(rows.find(r=>r.id==='draught').n,2);
  const ac=armorClass(bag.crawler);assert.ok(bag.put('gear:bronzecap').ok);assert.equal(armorClass(bag.crawler),ac+2);
  assert.ok(bag.put('good:sword').ok);
  const after=s.d[CRAWLER_KEY];assert.ok(after.made&&after.name==='Hild'&&after.gear.weapon==='ari-sword'&&after.pack.includes('stormblade')&&after.pack.includes('gone-for-good')&&after.upgrades);
  // and back in the market: its own check of the gear keeps it all
  cleanGear(after);assert.equal(after.gear.weapon,'ari-sword');
  const odd={gear:{weapon:'who-knows',chest:'dustcloak'},pack:[]};cleanGear(odd);assert.deepEqual(odd,{gear:{chest:'dustcloak'},pack:['who-knows']},'nothing worn is thrown away');
  // a crawler kept only in the market's own save, with things from its own libraries
  const lib={items:[{name:'Moon Cap',equipSlot:'head',statModifiers:{INT:1},rarity:'Rare'}]};
  const own=visit({bazaar:{v:1,crawler:{...c,gear:{head:'moon-cap'},pack:[]},library:lib}});
  assert.equal(own.bag.slots()[0].item.name,'Moon Cap');assert.equal(stat(own.bag.crawler,'INT')-stat({...own.bag.crawler,gear:{}},'INT'),1);
  useLibrary(null);useEpisode(null);
  for(const bad of [null,7,'x',[],{v:1},{v:1,name:'x',base:{}},{...c,gear:[],pack:{}},{...c,gear:{head:4},pack:[1,null,'dates']}]){const v=visit({[CRAWLER_KEY]:bad,[BAG_KEY]:bad});assert.ok(Array.isArray(v.bag.rows()))}
}
// ---- curses: one that stays on, one that is lost
{
  const c=newCrawler(mulberry32(2));c.gear={head:'bronzecap',ringFinger:'pebble'};c.pack=['wrap','scarab'];
  c.upgrades={'item:bronzecap':{steps:[{name:'x',effects:[],drawback:{type:'locked'}}]},'item:pebble':{steps:[{name:'y',effects:[],drawback:{type:'destroyOnUnequip'}}]}};
  const {bag}=visit({[CRAWLER_KEY]:c});
  assert.equal(bag.off('head').why,'locked');assert.equal(bag.put('gear:wrap').why,'locked');
  assert.ok(bag.off('ringFinger').destroyed&&!bag.gear.count('pebble'));
}

// ---- sorting, tags and what is kept
{
  const {s,account,bag}=visit({},{setil:5000});
  for(const id of ['wine','bread','sword','jecooth','frolt','iron'])account.gift(id);account.gift('bread');
  bag.gear.add('stormblade');bag.gear.add('pebble');
  assert.deepEqual(bag.rows({sort:'kind'}).map(r=>r.kind),['weapon','weapon','jewelry','jewelry','food','food','drink','metal']);
  assert.equal(bag.rows({sort:'kind'})[0].name,'Stormglass Scimitar','the rarer first');
  assert.deepEqual(bag.rows({sort:'keeps'}).slice(0,2).map(r=>r.id),['jecooth','bread']);
  const names=bag.rows({sort:'name'}).map(r=>r.name);assert.deepEqual(names,names.slice().sort((a,b)=>a.localeCompare(b)));
  const t=bag.tags(bag.rows());assert.equal(t.find(q=>q.tag==='food').n,3);assert.equal(t[0].tag,'weapon');assert.deepEqual(bag.rows({tag:'fresh'}).map(r=>r.id).sort(),['bread','jecooth']);
  assert.ok(bag.keep('good:bread')&&bag.rows({tag:'food'}).find(r=>r.id==='bread').kept&&!bag.keep('good:bread'));
  bag.keep('gear:stormblade');bag.nextSort();assert.deepEqual(s.d[BAG_KEY],{v:1,sort:SORTS[1][0],keep:['gear:stormblade']});
  assert.deepEqual(cleanBag({sort:'evil',keep:['good:a',5,'good:a','bad']}),{v:1,sort:'kind',keep:['good:a']});
}

// ---- selling in bulk: the price told is the price paid, one after another, and the same as pressing the slate that often
{
  const start=()=>{const v=visit({},{setil:100});for(let i=0;i<6;i++)v.account.gift('bread');for(let i=0;i<4;i++)v.account.gift('wheat');v.account.gift('sword');v.account.gift('nails');v.bag.gear.add('ari-sword');v.bag.gear.add('maul');v.bag.gear.add('scalevest');v.bag.gear.add('scalevest');return v};
  const baker={trade:'baker',district:'old'},a=start(),b=start();
  const shown=a.bag.rows({keeper:baker});assert.deepEqual(shown.map(r=>r.id).sort(),['bread','wheat'],'a baker buys what a baker sells');
  const picks=shown.map(r=>({key:r.key,n:r.n})),told=a.bag.sale(baker,picks);assert.equal(told.n,10);
  const got=a.bag.sell(baker,picks);assert.ok(got.ok&&got.n===10&&got.setil===told.setil&&a.account.setil===100+told.setil);
  let one=0;for(const p of picks)for(let i=0;i<p.n;i++)one+=b.account.sell(p.key.slice(5),'old').price;
  assert.equal(one,told.setil);assert.deepEqual(a.account.data().mark,b.account.data().mark);
  assert.ok(told.setil<=shown.reduce((n,r)=>n+r.price*r.n,0)&&a.account.saleOf('silk',8,'market')<8*a.account.saleOf('silk',1,'market'),'many of a thing lower its price');
  assert.ok(a.account.count('sword')&&!a.account.count('bread'));
  // arms: goods, the same thing among the gear, and gear from the desert
  const smith={trade:'armor',district:'arena'},rows=a.bag.rows({keeper:smith});assert.deepEqual(rows.map(r=>r.key).sort(),['gear:ari-sword','gear:maul','gear:scalevest','good:sword']);
  const arms=rows.map(r=>({key:r.key,n:r.n})),sum=a.bag.sale(smith,arms),was=a.account.setil,r=a.bag.sell(smith,arms);
  assert.ok(r.ok&&r.n===5&&r.setil===sum.setil&&a.account.setil===was+sum.setil);
  assert.deepEqual([a.bag.gear.pack().size,a.account.count('sword')],[0,0]);assert.equal(a.s.d[CRAWLER_KEY].pack.length,0,'and it is saved');
  assert.equal(a.bag.sell(smith,arms).ok,false,'nothing is sold twice');
  assert.ok(b.bag.buys({trade:'secondhand',district:'slum'})&&!b.bag.buys({trade:'fish',district:'harbor'}));
  // more than is carried, things this keeper does not take, and nonsense
  assert.deepEqual(b.bag.sale(baker,[{key:'good:sword',n:1},{key:'x',n:3},{key:'good:nails',n:-2},{key:'gear:maul',n:NaN}]),{n:0,setil:0});
  assert.equal(b.bag.sale(smith,[{key:'gear:maul',n:99}]).n,1);
  // a keeper who will not trade takes nothing
  const cold=visit({},{willTrade:()=>false});cold.account.gift('bread');cold.bag.gear.add('maul');
  assert.equal(cold.bag.sell(baker,[{key:'good:bread',n:1}]).why,'noTrade');assert.equal(cold.bag.sell(smith,[{key:'gear:maul',n:1}]).why,'noTrade');assert.equal(cold.bag.gear.count('maul'),1);
}
// ---- profit made in bulk teaches as it does at the slate
{
  const v=visit({aritorTrade:{v:1,setil:10,visits:1,lots:[['wine',3,0,20]],world:{salt:3,day:4000,first:4000}}});
  assert.ok(v.bag.sell({trade:'wine',district:'noble'},[{key:'good:wine',n:3}]).xp>0);
}
// ---- a loot box never pays for itself in setil, nor does buying and wearing
{
  const mean=t=>{const l=ITEMS.filter(i=>i.lootTier===t);return l.reduce((n,i)=>n+(i.gems?i.gems*GEM_SETIL:GEAR_PRICE[i.rarity]),0)/l.length};
  for(const b of BOXES){const worth=b.items*(b.epic*mean('epic')+b.rare*mean('rare')+(1-b.epic-b.rare)*mean('common'));assert.ok(worth<b.cost*GEM_SETIL,`${b.name}: ${worth.toFixed(1)} of ${b.cost*GEM_SETIL}`)}
  // the same at the lowest price anyone can reach (haggled, and beloved), with the contents really sold: gems come 1 for 1 out of
  // a box, and the setil go back into gems GEM_BACK at a time
  const sold=visit({}),sell=it=>{if(it.gems)return it.gems;const keeper={trade:'secondhand',district:'market'};sold.bag.gear.add(it.id);
    return sold.bag.sell(keeper,[{key:'gear:'+it.id,n:1}]).setil/GEM_BACK};
  const back=t=>{const l=ITEMS.filter(i=>i.lootTier===t);return l.reduce((n,i)=>n+sell(i),0)/l.length},each={common:back('common'),rare:back('rare'),epic:back('epic')};
  for(const b of BOXES){const low=boxPrice(b,3,priceFactor(100)).cost,got=b.items*(b.epic*each.epic+b.rare*each.rare+(1-b.epic-b.rare)*each.common);
    assert.ok(got<low,`${b.name} at ${low} gems brings back ${got.toFixed(2)}`)}
  const v=visit({},{setil:1000}),was=v.account.setil;v.account.buy('mail','arena');v.bag.put('good:mail');v.bag.off('chest');
  v.bag.sell({trade:'armor',district:'arena'},[{key:'good:mail',n:1}]);assert.ok(v.account.setil<was);
}
for(const it of [...ITEMS,...WARES])for(const t of gearTrades(it))assert.ok(goodsFor(t).length,t+' is a trade');

// ---- in a visit: only whoever is close enough buys
{
  const s=saves({}),account=createAccount({market,day:4000}),spot={trade:'baker',district:'old'};let near=null,told=null;
  const trade={account,keeper:()=>near,changed:(q,xp)=>{told=q||told},title:()=>'Bread'};
  const bag=createVisitBag({trade,load:s.load,save:s.save,me:()=>({x:0,y:0,z:0})});account.gift('bread');
  assert.equal(bag.keeper(),null);assert.equal(bag.sellHere([{key:'good:bread',n:1}]).why,'away');
  near=spot;assert.equal(bag.keeper().title,'Bread');assert.ok(bag.sellHere([{key:'good:bread',n:1}]).ok&&told===spot);
  assert.equal(bag.used,0);assert.equal(bag.capacity,CAPACITY);assert.ok(bag.purse);assert.equal(bag.sort,'kind');
}
console.log('aritor_bag_test: all good');
