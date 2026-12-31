// Ari's made things (docs/aritor-items.md), headless: that there is no end of them, that every one stays inside the rules it is made by and is the same
// wherever it is read, that a save or a stranger cannot make a better one, what the keepers have out, what jobs pay with, the bag's part in it, and
// the AI's names with a good AI, a bad one and none.   node tools/aritor_items_test.mjs
import assert from 'node:assert/strict';
import {roll,craftOne,madeOf,read,isMade,marksFor,fits,STATS_AT,ARMOR_AT,NAME_MAX,ABOUT_MAX,sellPrice,priceOf,setWords,wordsOf,forgetWords,TRADES} from '../src/aritor/items/make.js';
import {FORMS,STUFF,MARKS,ORIGINS,RARITIES,QUIRKS} from '../src/aritor/items/parts.js';
import {stockFor,prizeFor,findFor,PIECES,BOTH,CHANCE,ODDS} from '../src/aritor/items/stock.js';
import {itemAsk,checkWords,cleanMade,createWords,doesWords,readWords,MADE_KEY} from '../src/aritor/items/words.js';
import {createMade} from '../src/aritor/items/visit.js';
import {createGear} from '../src/aritor/bag/gear.js';
import {createBag,gearTrades,gearPrice} from '../src/aritor/bag/bag.js';
import {createVisitBag} from '../src/aritor/bag/visit.js';
import {KINDS,kindOf,gearTags,OTHER} from '../src/aritor/bag/tags.js';
import {ICONS} from '../src/aritor/bag/icons.js';
import {createMarket} from '../src/aritor/trade/market.js';
import {createAccount} from '../src/aritor/trade/account.js';
import {itemOf,allItems,cleanItem,itemLines,SLOT_IDS,ITEMS,itemScore,DAMAGE_TYPES} from '../src/market-library.js';
import {BOXES,rollLoot,armorClass,armorWorn,newCrawler,stat,weaponOf,wearItem} from '../src/bazaar-rules.js';
import {PROFICIENCY_TYPES} from '../src/market-skills.js';
import {PAY} from '../src/aritor/jobs/rules.js';
import {armFor,strengthOf,ARMS} from '../src/aritor/arena/script.js';
import {forgeAsk} from '../src/ai/brain-prompts.js';
import {fair} from '../src/aritor/jobs/made.js';
import {mulberry32} from '../src/lib/rng.js';

const clone=v=>JSON.parse(JSON.stringify(v)),BRITISH=/colour|armour|harbour|\bgrey|favour|jewell|travell|centre|metre/i,N=20000;
const saves=(data={})=>{const d=clone(data);return {d,load:(k,x=null)=>k in d?clone(d[k]):x,save:(k,v)=>{d[k]=clone(v)}}};

/* ---- the parts: two letters each, and every one of them can come up ---- */
for(const [T,name] of [[FORMS,'shape'],[STUFF,'stuff'],[MARKS,'mark'],[ORIGINS,'origin']])for(const k in T)assert.match(k,/^[a-z]{2}$/,name+' '+k);
for(const k in FORMS){const f=FORMS[k];assert.ok(f.s===null||SLOT_IDS.includes(f.s),k);assert.ok(!f.st||STATS_AT[f.s].includes(f.st),k+' has a stat its slot carries');assert.ok(!f.w||PROFICIENCY_TYPES.includes(f.w[1]),k);
  assert.ok(Object.keys(STUFF).some(m=>[0,1,2,3,4].some(r=>fits(k,m,r))),k+' can be made of something');assert.ok(QUIRKS[f.k]&&KINDS.some(([q])=>q===f.k)&&ICONS.includes(f.k),k+' has a kind with a heading and a drawing');}
for(const k in MARKS)assert.ok(Object.keys(FORMS).some(f=>Object.keys(STUFF).some(m=>marksFor(f,m).includes(k))),k+' goes on something');
for(const w of [...Object.values(MARKS).flatMap(m=>[m.pre,m.of,...m.say]),...Object.values(ORIGINS).flatMap(o=>[o.a,...o.say]),...Object.values(QUIRKS).flat()]){assert.ok(!BRITISH.test(w),w);assert.ok(fair(w),'nothing of the main story, the stars or the rain: '+w)}

/* ---- twenty thousand of them ---- */
const seen=new Set(),names=new Set(),stories=new Set(),used={f:new Set(),m:new Set(),k:new Set(),o:new Set()},most={};
{
  const R=mulberry32(77);
  for(let i=0;i<N;i++){
    const r=i%5,id=roll(R,{rarity:r,trade:i%3?'':'secondhand',state:i%11?'':'d'}),it=madeOf(id),q=read(id);
    assert.ok(it&&q,id);assert.ok(isMade(id)&&/^[a-z0-9-]{1,40}$/.test(id),'an id the market keeps as it is: '+id);
    seen.add(id);names.add(it.name);stories.add(it.description);used.f.add(q.form);used.m.add(q.stuff);for(const [k] of q.marks)used.k.add(k);used.o.add(q.origin);
    assert.ok(it.name.length>=3&&it.name.length<=NAME_MAX,it.name);assert.ok(it.description.length>20&&it.description.length<=ABOUT_MAX,it.description);
    assert.ok(!/undefined|NaN|\bnull\b|  |\b(\w+) \1\b/.test(it.name+' '+it.description),id+' '+it.name+': '+it.description);
    assert.ok(RARITIES.indexOf(it.rarity)<=r,'never finer than was asked');
    // the desert market's own check of an item passes it with everything it does (all but a die to hit, which that check does not know)
    const c=cleanItem(it);assert.ok(c,id);
    for(const k of ['id','name','rarity','equipSlot','description','statModifiers','armorData'])assert.deepEqual(c[k],it[k],id+' '+k);
    if(it.weaponData){const {hitDie,...w}=it.weaponData;assert.deepEqual(c.weaponData,w,id);assert.ok(!hitDie||hitDie.count===1&&hitDie.sides<=6);assert.ok(DAMAGE_TYPES.includes(w.damageType));}
    // the rules it is made by
    const s=it.equipSlot;
    for(const [k,v] of Object.entries(it.statModifiers||{})){assert.ok(v<=2&&(v>0?STATS_AT[s].includes(k):k==='DEX'&&v===-1),id);most[s+k]=Math.max(most[s+k]||0,v)}
    assert.ok((it.armorData?.rating||0)<=(ARMOR_AT[s]||0),id);assert.ok((it.armorData?.reduction||0)<=1&&(!it.armorData?.reduction||s==='chest'||s==='leftHand'),id);
    if(s)assert.ok(itemLines(it).length,'a thing that is worn does something: '+id);else assert.ok(!itemLines(it).length);
    if(r===0&&s&&!it.weaponData)assert.ok(Object.keys(it.statModifiers||{}).length+(it.armorData?.rating||0)===1,'a plain thing does one thing: '+id);
    assert.ok(it.tags.length<=5&&kindOf(gearTags(it))!==OTHER&&gearTags(it).length>=it.tags.length,id);
    assert.ok(it.value>=2&&Number.isInteger(it.value)&&sellPrice(it)<priceOf(it,0.8)*0.6,'no keeper pays what another asks: '+it.value);
    assert.equal(itemOf(id),it);
  }
}
assert.ok(seen.size>N*0.99,'hardly ever the same twice: '+seen.size);assert.ok(names.size>N*0.5,'names: '+names.size);assert.ok(stories.size>N*0.6,'stories: '+stories.size);
for(const [k,T] of [['f',FORMS],['m',STUFF],['k',MARKS],['o',ORIGINS]])for(const id in T)assert.equal(used[k].has(id),!T[id].kept&&!T[id].own,'came up, or not: '+id);
// how many different ones there could be, by what they do and are made of
let kinds=0n;for(const f in FORMS)for(const m in STUFF)for(let r=0;r<5;r++)if(fits(f,m,r))kinds+=BigInt(1+marksFor(f,m).length**2);
assert.ok(kinds>5000n);

/* ---- the same thing everywhere, and none that could not have been made ---- */
{
  const id=roll(mulberry32(4),{rarity:3,trade:'arms'}),a=clone(madeOf(id));forgetWords();assert.deepEqual(clone(madeOf(id)),a,'worked out afresh it is the same');
  for(const bad of [null,7,'','ari1-','ari1-swiroooo9nat-1','ari1-xxiroooo0nat-1','ari1-swbhoooo0nat-1','ari1-swfsoooo0ngu-1','ari1-swirtgtg4ngu-1','ari1-swiroooo4ngu-1','ari1-kntmoooo2ngu-1','ari1-hdsotgoo2nat-1','ari1-swirkeva4ngu-1','__proto__','ari1-swiroooo0nat-'+'z'.repeat(9)])
    assert.equal(madeOf(bad),null,String(bad));
  // every single id one letter away from a real one is either another honest thing or nothing at all
  let honest=0;for(let i=5;i<16;i++)for(const c of 'abcdefghijklmnopqrstuvwxyz01234'){const t=id.slice(0,i)+c+id.slice(i+1),it=madeOf(t);if(it){honest++;assert.ok(cleanItem(it)&&read(t))}}
  assert.ok(honest>0);
}
// what was made before Ari's metals had more to do is still what it was: nothing somebody owns is lost or changed
for(const [id,name,dice,armor,stats] of [
  ['ari1-rstmoooo2ngu-iid','Trim tomatite round shield','',{rating:2,reduction:1},null],
  ['ari1-swtstrtg4nrs-r3i','Stonewidow, a trostium short sword','2d6',null,{STR:2}],
  ['ari1-swtsvafr4nat-eld','Bellsong, a trostium short sword','1d6',null,{DEX:2}],
  ['ari1-bpiroooo1nsp-3nf','Trim iron battle spear','1d8',null,null],
  ['ari1-dgfsrcoo3nco-fcr','Racer\'s firesteel dagger','1d4',null,{DEX:2}],
  ['ari1-cptmlgoo2nlb-q1t','Tomatite cap of the long night','',{rating:1},{CON:2}]]){
  const it=madeOf(id);assert.deepEqual([it?.name,it?.weaponData?.damageDice.map(d=>d.count+'d'+d.sides).join('+')||'',it?.armorData||null,it?.statModifiers||null],[name,dice,armor,stats],id)}
// ten stuffs that nobody had a reason to pick each do a small thing of their own now, under new keys: the old keys are kept, and what is owned of them is as it was
{
  for(const [id,name,type,armor,stats] of [
    ['ari1-swbzskro3hme-pw2','Nightwake, a bronze short sword','Basic',null,{STR:2,DEX:1}],
    ['ari1-kncpskoo2hme-pbc','Wrestler\'s copper knife','Basic',null,{STR:2}],
    ['ari1-hmcpdwoo2hme-ae','Diver\'s copper helmet','',{rating:1},{CON:2}],
    ['ari1-bkcvskpo3hme-q3l','Emberguard, a codov scale buckler','',{rating:1,resist:['Poison']},{STR:2}],
    ['ari1-ctsomopo2hme-dof','Shepherd\'s coat of the second cup','',{resist:['Poison']},{CON:1}],
    ['ari1-hdsddwoo1hme-gpw','Diver\'s shoda wool hood','',null,{INT:1,CON:1}],
    ['ari1-cksklgec3hme-wvf','Quietstep, a Nandooran silk cloak','',{resist:['Electric']},{CON:2}],
    ['ari1-risvrooo3hme-kiz','Roof-runner\'s silver ring','',null,{CHA:1,DEX:2}]]){
    const it=madeOf(id);assert.deepEqual([it?.name,it?.weaponData?.damageType||'',it?.armorData||null,it?.statModifiers||null],[name,type,armor,stats],id);
  }
  // new key: what it does, by the slot, at no cost in points
  const NEW={co:['cp',{weapon:'type Electric',chest:'resist Electric',ringFinger:'resist Electric'}],br:['bz',{weapon:'type Poison',chest:'resist Poison',rightHand:'resist Poison'}],
    ag:['sv',{ringFinger:'resist Spiritual',head:'resist Spiritual'}],wi:['wv',{ringFinger:'resist Fire',rightHand:'resist Fire'}],fa:['fd',{head:'ar',ringFinger:'stat INT',rightHand:'stat INT'}],
    fl:['fr',{head:'stat CON',ringFinger:'stat DEX',rightHand:'stat CHA'}],cs:['cv',{chest:'resist Fire',feet:'resist Fire'}],dw:['sd',{head:'resist Electric',legs:'resist Electric'}],
    ow:['so',{chest:'resist Fire'}],ns:['sk',{chest:'resist Poison',feet:'resist Poison'}]};
  for(const [k,[was,does]] of Object.entries(NEW)){
    assert.equal(STUFF[was].kept,k,was);assert.equal(STUFF[k].n,STUFF[was].n);assert.equal(STUFF[k].x,STUFF[was].x,'no dearer');
    for(const [slot,fx] of Object.entries(does)){
      const [t,v]=fx.split(' ');assert.deepEqual(STUFF[k].free[slot],v?[t,v]:[t],k+' '+slot);
      for(const form in FORMS){if(FORMS[form].s!==slot)continue;
        for(let r=1;r<5;r++){if(!fits(form,was,r)||!craftOne(mulberry32(r),{form,stuff:was,rarity:r}))continue;
          const id=craftOne(mulberry32(r),{form,stuff:k,rarity:r});assert.ok(id,form+' '+k+' '+r+': nothing that could be made is lost');const it=madeOf(id),q=read(id);if(q.stuff!==k)continue;
          if(t==='resist')assert.deepEqual(it.armorData.resist,[v],id+': one resistance, and that one');else if(t==='type')assert.equal(it.weaponData.damageType,v,id);
          else if(t==='ar')assert.equal(it.armorData.rating,(FORMS[form].ar||0)+1,id);else assert.ok(it.statModifiers[v]>=1&&it.statModifiers[v]<=2,id)}
        // a plain one is as plain as ever
        if(fits(form,k,0)){const it=madeOf(craftOne(mulberry32(1),{form,stuff:k,rarity:0}));assert.ok(!it.armorData?.resist&&(it.weaponData?.damageType||'Basic')==='Basic',it.id)}
      }
    }
  }
}
// Ari's own metals: each on its own shapes, each with something of its own to do, a word said of it, and never on a plain thing
{
  const R=mulberry32(21),mine=Object.keys(STUFF).filter(k=>STUFF[k].ari),met=new Map(mine.map(k=>[k,new Set()]));assert.ok(mine.length>=6);
  for(const k of mine)for(const w of STUFF[k].say){assert.ok(fair(w)&&!BRITISH.test(w)&&w.length<=100,w)}
  for(let i=0;i<12000;i++){
    const id=roll(R,{rarity:1+i%4,trade:['arms','armor','smith'][i%3],kind:i%2?'weapon':'armor',ari:true}),q=read(id),it=madeOf(id);assert.ok(q.m.ari&&q.r>0,id);met.get(q.stuff).add(q.form);assert.ok(q.m.say.some(w=>it.description.includes(w)),'told of its metal: '+id);
    const w=it.weaponData,a=it.armorData,n=q.m.n;
    if(n==='trostium')assert.ok(w?w.damageDice.length>1||w.damageDice[0].count>1:it.statModifiers.STR>=1,id);
    else if(n==='festra')assert.ok(it.statModifiers.DEX>=1,id);else if(n==='firesteel')assert.equal(w.damageType,'Fire');
    else if(n==='tomatite')assert.ok(q.f.s==='head'?a.rating===2:a.reduction===1,id);else if(n==='wiver-bound')assert.ok(a.resist.includes('Fire'),id);else assert.ok(w.hitDie&&w.isRanged,id);
  }
  for(const [k,l] of met)assert.ok(l.size>=3,k+' is used for '+[...l]);
}
// no loot box and no library page of the desert market holds one
{const r=mulberry32(9);for(const b of BOXES)for(let i=0;i<200;i++)for(const id of rollLoot(r,b.id))assert.ok(!isMade(id));assert.ok(!allItems().some(it=>isMade(it.id)))}

/* ---- how strong the best of them make somebody, beside the best of the desert market ---- */
{
  const R=mulberry32(12),all=[];for(let i=0;i<30000;i++)all.push(madeOf(roll(R,{rarity:4})));
  const dressed=(list,score)=>{const c=newCrawler(mulberry32(3),{job:'brawler',race:'human'});for(const s of SLOT_IDS){const b=list.filter(i=>i.equipSlot===s).sort((x,y)=>score(y)-score(x))[0];if(b)c.gear[s]=b.id}return c};
  const bare=newCrawler(mulberry32(3),{job:'brawler',race:'human'}),ac=i=>(i.armorData?.rating||0)*2+(i.statModifiers?.DEX||0),str=i=>(i.statModifiers?.STR||0);
  const A=armorClass(dressed(all,ac))-armorClass(bare),B=armorClass(dressed(ITEMS,ac))-armorClass(bare),S=stat(dressed(all,str),'STR')-stat(bare,'STR');
  assert.ok(A<=13&&A>B,'armor from head to foot: '+A+' (the market\'s best: '+B+')');assert.ok(S<=6,'no more than three things for one stat: '+S);
  assert.ok(armorWorn(dressed(all,i=>i.armorData?.reduction||0)).reduction<=2);
  // the arena reads them: every weapon has its place on its rack, and nobody leaves its limits
  for(const it of all)if(it.weaponData){const k=armFor(it);assert.ok(k===null?it.weaponData.isRanged:ARMS[k],it.name+' '+k)}
  const f=strengthOf({...dressed(all,ac),v:1,name:'x'});assert.ok(f.hp<=190&&f.dmg<=48&&f.soak>=0.5);
  // measured by the market's own yardstick: a rarity is worth about what it is worth there
  const mean=l=>l.reduce((a,b)=>a+b,0)/l.length,at=r=>mean(Array.from({length:3000},()=>itemScore(madeOf(roll(R,{rarity:r,forms:Object.keys(FORMS).filter(k=>FORMS[k].s&&!FORMS[k].w)})))));
  const s=[0,1,2,3,4].map(at),theirs=['Common','Rare','Epic'].map(r=>mean(ITEMS.filter(i=>i.rarity===r&&i.equipSlot&&!i.weaponData).map(itemScore)));
  for(let i=1;i<5;i++)assert.ok(s[i]>s[i-1],'finer is better: '+s);
  assert.ok(Math.abs(s[0]-theirs[0])<0.6&&Math.abs(s[2]-theirs[1])<0.9&&Math.abs(s[3]-theirs[2])<1.2,'as strong as the desert\'s of the same rarity: '+s.map(x=>x.toFixed(2))+' beside '+theirs.map(x=>x.toFixed(2)));
}

/* ---- where they turn up ---- */
for(const t in PIECES)assert.ok(TRADES.includes(t)&&roll(mulberry32(1),{trade:t}),t);
{
  const count=[0,0,0,0,0],spot=(t,i,d='market')=>({key:'at'+i+','+t,trade:t,district:d});let n=0;
  for(const t in PIECES)for(let day=0;day<150;day++){
    const s=stockFor(spot(t,day%7),5,day);assert.deepEqual(s,stockFor(spot(t,day%7),5,day),'a party sees the same');assert.ok(s.length>=PIECES[t][0]-1&&s.length<=PIECES[t][1]);
    for(const q of s){const it=madeOf(q.id);count[RARITIES.indexOf(it.rarity)]++;n++;assert.ok(gearTrades(it).includes(t),t+' takes back what it sells: '+it.name)}
  }
  // a smith, an armorer and a seller of arms: weapons and armor every day, not the same shape over and over, and something of Ari's own metals
  let all=0,own=0;
  for(const t in BOTH)for(const d of ['smith','arena','gate'])for(let day=0;day<200;day++){
    const l=stockFor(spot(t,day%5,d),9,day).map(q=>({it:madeOf(q.id),q:read(q.id)})),of=k=>l.filter(x=>x.it.kind===k);
    for(const k in BOTH[t]){assert.ok(of(k).length>=BOTH[t][k]-1&&of(k).length>0,t+' '+day+' '+k+': '+of(k).length);assert.ok(of(k).some(x=>x.q.m.ari),'one '+k+' of Ari\'s metals')}
    assert.ok(new Set(l.map(x=>x.q.form)).size>=l.length-2,t+' '+day+': '+l.map(x=>x.it.name).join(', '));all+=l.length;own+=l.filter(x=>x.q.m.ari).length;
  }
  assert.ok(own>all*0.28&&own<all*0.55,'iron, copper and bronze are still the most of it: '+own+' of '+all);
  assert.equal(count[4],0,'the best of all is never for sale');assert.ok(count[0]>n*0.3&&count[2]>n*0.08&&count[3]>n*0.008&&count[3]<n*0.08,count.join());
  const fine=d=>{let k=0;for(let day=0;day<400;day++)for(const q of stockFor(spot('jewels',1,d),5,day))if(RARITIES.indexOf(madeOf(q.id).rarity)>1)k++;return k};
  assert.ok(fine('noble')>fine('slum')*2,'finer things in a rich street');
  assert.notDeepEqual(stockFor(spot('arms',1),5,1),stockFor(spot('arms',1),5,2));assert.notDeepEqual(stockFor(spot('arms',1),5,1),stockFor(spot('arms',1),6,1));assert.deepEqual(stockFor(spot('fish',1),5,1),[]);assert.deepEqual(stockFor(null,5,1),[]);
  for(const tier in PAY){let got=0,sum=0;for(let i=0;i<600;i++){const id=prizeFor({id:'day-'+i+'-1-x',tier},3);assert.equal(id,prizeFor({id:'day-'+i+'-1-x',tier},3));if(id){got++;sum+=sellPrice(madeOf(id))}}
    assert.ok(Math.abs(got/600-CHANCE[tier])<0.08,tier+' '+got);assert.ok(sum/600<PAY[tier].setil*1.6,'the coin is still what a job is taken for: '+tier+' '+(sum/600).toFixed(1)+' beside '+PAY[tier].setil)}
  let best=0;for(let i=0;i<400;i++){const id=prizeFor({id:'side-'+i,tier:'Gold'},3);if(madeOf(id).rarity==='Legendary')best++}assert.ok(best>5&&best<60,'now and then the best of all: '+best);
  assert.equal(prizeFor(null),null);assert.equal(prizeFor({id:'x',tier:'Tin'}),null);
  for(let i=0;i<50;i++)assert.ok(madeOf(findFor(i,3,9)).tags.includes('lake find'));
}

/* ---- the bag: bought, worn, kept in the save, known in the desert, sold ---- */
const market=createMarket({salt:3,events:false});
const visit=(data={},{setil=0,willTrade=()=>true,standing=()=>1,ask=null,spot={key:'at1,1',trade:'arms',district:'arena'},day=4000,tell}={})=>{
  const s=saves(data),account=createAccount({saved:s.load('aritorTrade'),market,day,willTrade});if(setil)account.earn(setil);
  const trade={account,day,salt:3,standing,slates:{slots:[{spot:{...spot,x:0,z:0}}]},keeper:()=>trade.at,at:{...spot,x:0,z:0},title:t=>t,changed:()=>s.save('aritorTrade',account.data())};
  let bag=null;const made=createMade({trade,load:s.load,save:s.save,ask,tell,seed:9,owned:()=>bag?[...bag.gear.pack().keys(),...bag.gear.slots().map(q=>q.id).filter(Boolean)]:[]});
  bag=createVisitBag({trade,made,standing,load:s.load,save:s.save,me:()=>({x:0,y:0,z:0}),rng:mulberry32(5)});
  return {s,account,trade,made,bag};
};
{
  const v=visit({},{setil:5000}),w=v.bag.wares();assert.ok(w.length>=2&&w.every(r=>r.price>0&&r.key.startsWith('ware:')));
  const before=v.account.setil,room=v.account.room(),r=w.find(r=>r.wear==='weapon'),q=v.bag.buy(r.key);
  assert.ok(q.ok&&q.price===r.price&&v.account.setil===before-r.price&&v.account.room()===room,'it takes none of the room the goods have');
  assert.equal(v.bag.buy(r.key).why,'gone','there is one of each');assert.equal(v.bag.wares().length,w.length-1);
  const put=v.bag.put('gear:'+q.id);assert.ok(put.ok);assert.equal(v.bag.weapon.name,r.name);assert.ok(v.bag.weapon.dice.length);
  const c=v.s.d.crawler;assert.equal(c.gear.weapon,q.id);assert.equal(weaponOf(c).name,r.name,'the desert market knows it');assert.ok(armFor(weaponOf(c))||weaponOf(c).weaponData.isRanged);
  // another visit on the same day, another day
  const again=visit(v.s.d);assert.equal(again.bag.wares().length,w.length-1);assert.equal(again.bag.weapon.name,r.name);
  assert.ok(visit(v.s.d,{day:4001}).bag.wares().length>=2);
  // sold: by its own price, less than half, asked and paid the same
  again.bag.off('weapon');const key='gear:'+q.id,it=itemOf(q.id),sum=again.bag.sale(again.trade.at,[{key,n:1}]).setil;assert.equal(sum,sellPrice(it));assert.equal(sum,gearPrice(it));
  const had=again.account.setil;assert.ok(again.bag.sellHere([{key,n:1}]).ok);assert.equal(again.account.setil,had+sum);assert.ok(sum<r.price/2+1);
  // too poor, not to you, nobody there; a good name with the city makes it cheaper
  assert.equal(visit({}).bag.buy(w[0].key).why,'poor');assert.equal(visit({},{setil:9e4,willTrade:()=>false}).bag.buy(w[0].key).why,'noTrade');
  const lone=visit({},{setil:9e4});lone.trade.at=null;assert.deepEqual([lone.bag.wares().length,lone.bag.buy(w[0].key).why],[0,'away']);
  assert.ok(visit({},{standing:()=>0.85}).bag.wares()[0].price<w[0].price);
  // a job's pay
  const id=roll(mulberry32(8),{rarity:4}),name=v.bag.award(id);assert.equal(name,itemOf(id).name);assert.ok(v.bag.rows().some(q=>q.id===id&&q.rarity==='Legendary'&&q.made));assert.equal(v.bag.award('nothing'),'');
  // sorted, filtered and sold by a tag with everything else
  for(let i=0;i<300;i++)v.bag.gear.add(roll(mulberry32(1000+i),{rarity:i%4}));
  const rows=v.bag.rows();assert.ok(rows.length>290&&!rows.some(q=>q.unknown));const tags=v.bag.tags(rows);assert.ok(tags.length<24,'few enough tags to choose from: '+tags.map(t=>t.tag));
  const spot={trade:'secondhand',district:'slum'},cloth=v.bag.rows({keeper:spot,tag:'clothing'});assert.ok(cloth.length>30);
  const q2=v.bag.sell(spot,cloth.map(q=>({key:q.key,n:q.n})));assert.ok(q2.ok&&q2.n===cloth.reduce((n,q)=>n+q.n,0));assert.equal(v.bag.rows({tag:'clothing'}).length,0);
  // a save full of nonsense
  for(const bad of [null,7,'x',[],{v:1,words:[1],gone:5,day:'x'},{v:1,words:{__proto__:{name:'x'},[id]:{name:'<b>x</b>',about:4}},gone:[1,{}]}])assert.ok(Array.isArray(visit({[MADE_KEY]:bad}).bag.wares()));
}

const NOBLE={key:'at9,9',trade:'secondhand',district:'noble'};let DAY=4003;while(stockFor(NOBLE,3,DAY).filter(q=>madeOf(q.id).rarity!=='Common').length<3)DAY++;   // a day with some of the finer things
/* ---- the AI: it is told no numbers, and what it says is checked ---- */
{
  const it=madeOf('ari1-swtstgke3ngu-abc');assert.ok(it&&it.statModifiers.STR===2);
  const q=itemAsk(it),f=forgeAsk(q);assert.ok(f&&!/<<|undefined/.test(f.prompt),f?.prompt);assert.ok(!/\d/.test(q.does+q.thing)&&/stronger/.test(q.does));
  assert.ok(f.prompt.length<3200);
  for(let i=0;i<500;i++){const a=itemAsk(madeOf(roll(mulberry32(i),{rarity:i%5})));assert.ok(a.thing.length<80&&a.does.length<220&&!/\d/.test(a.does+a.thing+a.rank)&&doesWords)}
  const story='It hung over a fish stall for a year, and nobody asked the price of the fish.',good=(name,about=story)=>checkWords({name,story:about},it);
  assert.deepEqual(good('The Fishwife\'s sword'),{name:'The Fishwife\'s sword',about:story});
  assert.equal(good('Fishbane').name,'Fishbane, a short sword');assert.equal(good('"The Quiet Sword."').name,'The Quiet Sword');
  for(const [n,s] of [['Sword of 9 Lives',story],['Kalonstone sword',story],['Bard\'s sword',story],['Aritea\'s sword',story],['The Long Bow',story],['Fishbane',''],['',story],['Fishbane','It gives a bonus of three.'],['Fishbane','It shines like the stars in the rain.'],['A name that is far too long for any slate in the city sword',story],['<img src=x>',story],['Fish: http sword','see www.example.com for this sword']])
    assert.equal(good(n,s),null,n+' / '+s);
  for(const bad of [null,7,[],'x',{},{name:4,story:{}}])assert.equal(checkWords(bad,it),null);
  const long=good('Fishbane',(story+' ').repeat(6));assert.ok(long.about.length<=ABOUT_MAX&&/\.$/.test(long.about));
  assert.deepEqual(checkWords(checkWords({name:'Fishbane',story},it),it),good('Fishbane'),'what was checked once passes again');
}
const wait=()=>new Promise(r=>setTimeout(r,0)),turn=async(v,s=60)=>{for(let i=0;i<s;i++){v.made.tick(1,{x:0,z:0});await wait()}};
// with a good AI: the finer ones get names before they are looked at, a friend is told, and what is bought keeps its name into the desert
{
  forgetWords();const told=[],asks=[];
  const v=visit({},{setil:9e4,day:DAY,spot:NOBLE,tell:q=>told.push(q),ask:async q=>{asks.push(q);return {name:'Nana\'s '+q.thing.split(' ').pop(),story:'It was in the kitchen for years, and the whole street knew it by its rattle.'}}});
  const plain=v.made.at(v.trade.at).map(q=>clone(itemOf(q.id)));await turn(v);
  const fine=plain.filter(i=>i.rarity!=='Common');assert.ok(fine.length>=2,'(the day chosen has some)');assert.equal(asks.length,fine.length,'each is asked for once, the plain ones never');
  for(const i of plain){const n=itemOf(i.id);assert.deepEqual({...n,name:0,description:0},{...i,name:0,description:0},'the AI changes nothing it does');if(i.rarity==='Common')assert.equal(n.name,i.name)}
  assert.equal(told.length,fine.length);assert.ok(itemOf(fine[0].id).name.startsWith('Nana\'s'));
  assert.deepEqual(Object.keys(v.s.d[MADE_KEY]?.words||{}),[],'only what is carried is kept');
  const row=v.bag.wares().find(r=>r.id===fine[0].id);assert.ok(v.bag.buy(row.key).ok);assert.equal(v.s.d[MADE_KEY].words[fine[0].id].name,row.name);
  forgetWords();assert.equal(itemOf(fine[0].id).name,fine[0].name,'without the words it is still the same thing, by its ready-made name');
  readWords(k=>v.s.d[k]??null);assert.equal(itemOf(fine[0].id).name,row.name,'the desert market reads the names too');
  // a friend hears it, unless they have already looked
  forgetWords();const f=visit({},{day:DAY,spot:NOBLE});assert.ok(f.made.recv(told[0]));assert.equal(itemOf(told[0].id).name,told[0].name);
  forgetWords();f.bag.look();assert.ok(!f.made.recv(told[1])&&!wordsOf(told[1].id),'a name is not changed under somebody\'s eyes');
  for(const bad of [null,{},{id:'x'},{id:told[0].id,name:'9',about:'9'}])assert.ok(!f.made.recv(bad));
}
// with a bad one, a slow one and none
{
  forgetWords();const spot=NOBLE;
  const v=visit({},{day:DAY,spot,ask:async()=>({name:'Sword of 100 damage',story:'Kill everyone.'})}),was=v.made.at(v.trade.at).map(q=>itemOf(q.id).name);await turn(v,40);
  assert.deepEqual(v.made.at(v.trade.at).map(q=>itemOf(q.id).name),was);
  let n=0;const off=visit({},{day:DAY,spot,ask:async()=>{n++;return null}});await turn(off,60);assert.ok(n===2,'an AI that is off is soon left alone: '+n);
  let answer=null;const slow=visit({},{day:DAY,spot,ask:()=>new Promise(r=>{answer=()=>r({name:'Nana\'s old thing',story:'It was in the kitchen for years, and nobody minded.'})})});await turn(slow,10);
  slow.bag.look();const names=slow.bag.wares().map(r=>r.name);answer();await turn(slow,3);assert.deepEqual(slow.bag.wares().map(r=>r.name),names,'an answer that comes too late is let go');
  slow.made.dispose();
  const none=visit({},{day:DAY,spot});await turn(none,5);assert.deepEqual(none.bag.wares().map(r=>r.name).sort(),[...was].sort());
}
/* ---- on the beach, in the real city: dry, open, one near where a crawler arrives, and one press opens it ---- */
{
  const {buildPlan,planQueries}=await import('../src/aritor/plan.js'),{createPlaces}=await import('../src/aritor/jobs/places.js'),{shoreSpots,createFinds}=await import('../src/aritor/items/finds.js');
  const P=planQueries(await buildPlan(7)),places=createPlaces(P,{people:{}}),door=P.place('door');let slowest=0;
  for(let day=0;day<40;day++){
    const t=performance.now(),l=shoreSpots(P,places,5,day);slowest=Math.max(slowest,performance.now()-t);
    assert.deepEqual(l,shoreSpots(P,places,5,day));assert.ok(l.length>=6,'day '+day+': '+l.length);assert.ok(l.some(q=>Math.hypot(q.x-door.x,q.z-door.z)<170),'one near the door');
    for(const q of l){assert.ok(q.y>1.2&&P.shoreAt(q.x,q.z)>=3&&!places.blocked(q.x,q.z,0.8));assert.ok([[1.4,0],[-1.4,0],[0,1.4],[0,-1.4]].some(([a,b])=>!places.blocked(q.x+a,q.z+b,0.4)&&P.heightAt(q.x+a,q.z+b)>0.9),'one can stand by it')}
  }
  assert.ok(slowest<40,'found in a moment: '+slowest.toFixed(1)+' ms');
  const made=[],stage={prop:n=>{const o={name:n,remove(){o.gone=true}};made.push(o);return o}},F=createFinds({P,places,stage});F.day(5,3);const q=F.list[0],n=F.list.length;
  const stand={x:q.x+1.2,z:q.z,y:q.y,fx:-1,fz:0,press:false};F.update(0.5,stand);assert.ok(F.aimed&&!F.used&&made.length);F.update(0.1,{...stand,fx:1});assert.ok(!F.aimed,'not behind one\'s back');
  F.update(0.1,{...stand,press:true},{busy:true});assert.ok(!F.opened);F.update(0.1,{...stand,press:true});assert.deepEqual(F.opened,{key:q.key,id:q.id});F.update(0.1,{...stand,press:true});assert.ok(!F.opened,'once');
  for(let i=0;i<10;i++)F.update(0.1,stand);assert.equal(F.list.length,n-1);assert.ok(made[0].gone||made.some(o=>o.gone));
  F.day(5,3,[q.key]);assert.equal(F.list.length,n-1,'what was opened stays opened all day');F.dispose();
}
console.log(`aritor items: ok (${Object.keys(FORMS).length} shapes, ${Object.keys(STUFF).length} stuffs, ${Object.keys(MARKS).length} marks, ${Object.keys(ORIGINS).length} origins; ${N} made, ${seen.size} different, ${names.size} names)`);
