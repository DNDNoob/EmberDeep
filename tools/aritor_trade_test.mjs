// Aritor's market, wars and coins (docs/aritor-trade.md), headless. `--tables` also prints a sample year and a log of events.
import assert from 'node:assert/strict';
import {GOODS,BY_NEED,goodsFor,districtFactor,DISTRICT} from '../src/aritor/trade/goods.js';
import {EVENTS,WARS,FAMINES,worldEvents,eventFactors,regionOutput,warmth} from '../src/aritor/trade/world-events.js';
import {REGIONS,STATES,stateOf} from '../src/aritor/trade/regions.js';
import {createMarket,newsLines,arrival,TALK,line,BURN_IN} from '../src/aritor/trade/market.js';
import {falseRumors} from '../src/aritor/trade/stories.js';
import {coinWords,coinShort,SETIL_PER} from '../src/aritor/trade/coins.js';
import {createAccount,cleanAccount,CAPACITY,unitShare} from '../src/aritor/trade/account.js';
import {dateOf,CALENDAR_YEAR,dayNumber} from '../src/aritor/agravosk-system.js';
import {GEM_SETIL,GEM_BACK,GEMS_A_VISIT,OPENING} from '../src/aritor/config.js';
import {priceFactor} from '../src/reputation.js';

const tables=process.argv.includes('--tables');
const ids=Object.keys(GOODS),SALTS=[0,1,2,7,31],D0=dayNumber(OPENING);
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;

// ---- the data
const STORES=['baker','butcher','potter','apothecary','cloth','lanterns','books','jewels','wine','flowers','armor','smith','rope','fish','secondhand'];
const STALLS=['veg','cloth','books','jewels','arms','tools','rope','secondhand','flowers','food','fish'];
for(const t of [...STORES,...STALLS]){const n=goodsFor(t).length;assert.ok(n>=3&&n<=6,`${t} has ${n} goods`)}
assert.deepEqual(goodsFor('__proto__'),[]);
const BRITISH=/colour|armour|harbour|centre|grey|favour|neighbour|travell|metre|jewell|flavour/i;
for(const id of ids){
  const g=GOODS[id];
  assert.ok(g.name.length<=22,`${g.name} is ${g.name.length} long`);assert.ok(g.base>=5&&g.base<=500,id);assert.ok(g.unit&&g.days>0&&g.elastic>0,id);
  assert.ok(!BRITISH.test(g.name),g.name);
}
const known=new Set([...ids,...ids.flatMap(id=>GOODS[id].tags)]);
for(const [d,t] of Object.entries(DISTRICT))for(const k in t)assert.ok(known.has(k),`district ${d}: ${k}`);
assert.equal(districtFactor('bread','nowhere'),1);
assert.ok(WARS.length>=7&&FAMINES.length>=7&&EVENTS.length-WARS.length-FAMINES.length>=18);
// ---- regions and what goods are made of
assert.equal(Object.keys(REGIONS).length,14);
for(const id of ids){
  const {from,needs}=GOODS[id];
  if(from){
    assert.ok(Math.abs(Object.values(from).reduce((a,b)=>a+b,0)-1)<1e-9,id+': shares');
    for(const [r,share] of Object.entries(from))assert.ok((r==='city'||Object.hasOwn(REGIONS,r))&&share>0,`${id}: ${r}`);
  }
  for(const [j,share] of Object.entries(needs||{}))assert.ok(Object.hasOwn(GOODS,j)&&share>0&&share<=1,`${id} needs ${j}`);
}
// needs never go in a circle: every good comes after all it is made from
assert.equal(new Set(BY_NEED).size,ids.length);
for(const id of ids)for(const j in GOODS[id].needs)assert.ok(BY_NEED.indexOf(j)<BY_NEED.indexOf(id),`${id} before ${j}`);
for(const [id,r] of Object.entries(REGIONS)){
  assert.ok(r.sends.length>=1,id+' sends nothing');assert.ok(Number.isInteger(r.days)&&r.days>=0&&r.days<=14,id);
  assert.deepEqual([...r.sends].sort(),ids.filter(g=>GOODS[g].from?.[id]).sort(),id);
  for(const g of r.main)assert.ok(r.sends.includes(g),`${id} is known for ${g}, which it does not send`);
}
assert.equal(new Set(EVENTS.map(e=>e.id)).size,EVENTS.length);
for(const e of EVENTS){
  for(const k of [...Object.keys(e.supply),...Object.keys(e.demand)])assert.ok(known.has(k),`${e.id}: nothing is called ${k}`);
  for(const [r,x] of Object.entries(e.regions)){
    assert.ok(Object.hasOwn(REGIONS,r),`${e.id}: no place is called ${r}`);
    for(const k in x.output)assert.ok(k==='all'||known.has(k),`${e.id}: ${r} makes nothing called ${k}`);
  }
  if(e.kind==='war'||e.kind==='famine'||Object.keys(e.regions).length)assert.ok(e.short,e.id+': a word for the board');
  if(e.short)say(e.short,e.id);
  for(const other of [e.yields||[]].flat())assert.ok(EVENTS.some(x=>x.id===other),`${e.id} yields to ${other}`);
  for(const part of ['lead','on','over']){
    assert.ok(e.talk[part].length>=2,e.id);
    for(const s of e.talk[part])say(s,e.id);
  }
  say(e.name,e.id);say(e.cause,e.id);
}
for(const id of ids)say(GOODS[id].say,id);
for(const r of Object.values(REGIONS)){say(r.name,r.name);say(r.land,r.name);say(r.by,r.name)}
for(const s of Object.values(STATES))say(s,'state');
// what Aritor's people would never say (docs/aritor-trade.md "World events"), and straight apostrophes only
function say(s,where){
  assert.ok(s.length<90,`${where}: ${s.length} long: ${s}`);assert.ok(!/[“”‘’"]/.test(s),`${where}: ${s}`);assert.ok(!BRITISH.test(s),`${where}: ${s}`);
  assert.ok(!/\b(rain\w*|washed|stars?|kings?|princess|succession|slaves?|fishwi\w+|lady|ladies|vines?)\b/i.test(s),`${where}: ${s}`);
}
assert.ok(!('ordus_greens' in GOODS));assert.ok(GOODS.gobum.tags.includes('orchard'));assert.ok(GOODS.gadinium.tags.includes('kosh')&&!GOODS.gadinium.tags.includes('reshav'));
for(const id of ['deram','skideram_pie'])assert.equal(GOODS[id].tags[0],GOODS.ski.tags[0],id+' comes off the ski tree');
{
  const blight=[{id:'ordus_blight',part:'on',strength:1}];
  assert.ok(regionOutput(blight,'lake','ordus')<1&&regionOutput(blight,'lake','gaton')<1&&regionOutput(blight,'lake','jecooth')===1&&regionOutput(blight,'kosha','gobum')===1);
}

// ---- the calendar
const OPPOSITES=[['rich_harvest','poor_harvest'],['jecooth_run','empty_nets'],['rich_harvest','famine_attaria'],
  ['caravan','famine_reshav'],['caravan','war_reshav'],['spice_fleet','famine_nandoora'],['spice_fleet','war_snake']];
// opposites never meet, far out as well, and a day asked for alone says what it says in a run
for(let salt=0;salt<60;salt++)for(let d=0;d<CALENDAR_YEAR*16;d+=3){
  const ids=worldEvents(salt,d).map(e=>e.id);
  for(const pair of OPPOSITES)assert.ok(!pair.every(id=>ids.includes(id)),`salt ${salt} day ${d}: ${pair} at once`);
}
assert.deepEqual(worldEvents(3,5000),(worldEvents(3,4999),worldEvents(3,5000)));
for(const salt of SALTS){
  const seen=new Map();let any=0,war=0,days=CALENDAR_YEAR*16;const count=[];
  for(let d=0;d<days;d++){
    const a=worldEvents(salt,d),wars=a.filter(e=>e.kind==='war');
    assert.ok(wars.length<=1,'one war at a time');
    assert.ok(a.filter(e=>e.kind==='famine').length<=1,'one famine at a time');
    for(const pair of OPPOSITES)assert.ok(!pair.every(id=>a.some(e=>e.id===id)),`salt ${salt} day ${d}: ${pair} at once`);
    assert.equal(new Set(a.map(e=>e.id)).size,a.length,'an event never overlaps itself');
    war+=wars.length;count.push(a.length);
    for(const e of a){assert.ok(e.strength>0&&e.strength<=1,`${e.id} ${e.strength}`);assert.ok(e.start<=e.end);seen.set(e.id,(seen.get(e.id)||0)+1)}
    if(a.some(e=>e.id==='eclipse'&&e.part==='on')){const q=dateOf(d);assert.ok(q.winter&&q.day>=12&&q.day<=18)}
  }
  const some=count.filter(n=>n>=1&&n<=4).length/days,share=war/days;
  assert.ok(some>0.75,`salt ${salt}: ${some} of days have 1 to 4 events`);
  assert.ok(share>=0.25&&share<=0.35,`salt ${salt}: war ${share}`);
  // a famine about once in 200 to 260 days
  {let n=0,last='';for(let d=0;d<days;d++){const f=worldEvents(salt,d).find(e=>e.kind==='famine');const k=f?f.id+f.start:'';if(k&&k!==last){n++;last=k}}
    assert.ok(days/n>=200&&days/n<=260,`salt ${salt}: a famine every ${(days/n).toFixed(0)} days`);
    if(tables)console.log('salt',salt,'a famine every',(days/n).toFixed(0),'days')}
  assert.equal(seen.size,EVENTS.length,`salt ${salt}: ${EVENTS.filter(e=>!seen.has(e.id)).map(e=>e.id)} never happen`);
  if(tables)console.log('salt',salt,'mean events',mean(count).toFixed(2),'1-4 share',some.toFixed(2),'war share',share.toFixed(2));
}

// ---- determinism, random access, forgetting, cost
{
  const a=createMarket({salt:5}),b=createMarket({salt:5});
  const fwd=[];for(let d=D0;d<D0+60;d++)fwd.push(JSON.stringify(a.at(d)));
  for(let d=D0+59;d>=D0;d--)assert.equal(JSON.stringify(b.at(d)),fwd[d-D0]);
  assert.deepEqual(a.news(D0+30),createMarket({salt:5}).news(D0+30));
  const short=createMarket({salt:5,burnIn:BURN_IN}),long=createMarket({salt:5,burnIn:BURN_IN*2});
  let worst=0;for(let d=D0;d<D0+600;d+=7){const s=short.at(d),l=long.at(d);for(const id of ids)worst=Math.max(worst,Math.abs(s[id]/l[id]-1))}
  assert.ok(worst<0.01,'the start still shows: '+worst);
  const m=createMarket({salt:9});m.at(5);
  const t=performance.now();for(let i=1;i<=100;i++)m.at(i*200);
  const ms=(performance.now()-t)/100;assert.ok(ms<5,'at() costs '+ms+' ms');
  if(tables)console.log('burn-in worst',worst.toExponential(2),'at() ms',ms.toFixed(2));
}

// ---- prices over years
const YEARS=6,stats={},season={},bySalt={};
for(const salt of SALTS){
  const m=createMarket({salt});
  for(let d=0;d<CALENDAR_YEAR*YEARS;d++){
    const w=warmth(d),lo=d%7===0;
    for(const id of ids){
      const p=m.price(id,d),base=GOODS[id].base;
      (stats[id]||(stats[id]=[])).push(p);((bySalt[salt]||(bySalt[salt]={}))[id]||(bySalt[salt][id]=[])).push(p);
      if(Math.abs(w)>0.7){const s=season[id]||(season[id]={w:[],s:[]});s[w<0?'w':'s'].push(p)}
      if(lo)for(const district of Object.keys(DISTRICT))for(const [pressure,standing] of [[1,1.5],[-1,0.8]]){
        const q=m.price(id,d,{district,pressure,standing}),sq=m.sellPrice(id,d,{district,pressure,standing});
        assert.ok(Number.isInteger(q)&&q>=1&&q>=base*0.4&&q<=base*4,`${id} ${q}`);assert.ok(Number.isInteger(sq)&&sq>=0&&sq<q);
      }
    }
  }
}
const spread={};
for(const id of ids){
  const a=stats[id],mu=mean(a),sd=Math.sqrt(mean(a.map(x=>(x-mu)**2)));spread[id]=sd/mu;
  assert.ok(mu>GOODS[id].base*0.8&&mu<GOODS[id].base*1.35,`${id} usual price ${mu.toFixed(1)} against ${GOODS[id].base}`);
}
const sorted=Object.values(spread).sort((a,b)=>a-b);
if(tables)console.log('spread min/median/max',[sorted[0],sorted[sorted.length>>1],sorted.at(-1)].map(x=>x.toFixed(3)),
  Object.entries(spread).filter(([,v])=>v<0.08||v>0.45));
for(const id of ids)assert.ok(spread[id]>=0.08&&spread[id]<=0.45,`${id} varies ${(spread[id]*100).toFixed(1)}%`);
// and within any one large year, for the typical good: the middle one, and four goods in five (slow ones have quiet years, arms wild ones)
for(const salt of SALTS)for(let y=0;y<YEARS;y++){
  const v=ids.map(id=>{const a=bySalt[salt][id].slice(y*CALENDAR_YEAR,(y+1)*CALENDAR_YEAR),mu=mean(a);
    return Math.sqrt(mean(a.map(x=>(x-mu)**2)))/mu}).sort((a,b)=>a-b);
  const mid=v[v.length>>1],inside=v.filter(x=>x>=0.08&&x<=0.45).length/v.length;
  assert.ok(mid>=0.08&&mid<=0.45&&inside>=0.8,`salt ${salt} year ${y}: middle spread ${mid.toFixed(2)}, ${inside.toFixed(2)} of goods in range`);
}
// dearer in its scarce season
for(const id of ids){
  const s=GOODS[id].season;if(!s)continue;
  const scarce=k=>(s[k]?.demand??1)/(s[k]?.supply??1),lean=Math.log(scarce('winter')/scarce('summer'));
  if(Math.abs(lean)<0.1)continue;
  const r=mean(season[id].w)/mean(season[id].s);
  assert.ok(lean>0?r>1.03:r<0.97,`${id}: winter/summer ${r.toFixed(2)}`);
}
// war is felt
{
  const arms=ids.filter(id=>GOODS[id].tags.includes('arms')),best={};
  for(const salt of SALTS){
    const m=createMarket({salt}),calm=createMarket({salt,events:false});
    const peak=new Map();
    for(let d=0;d<CALENDAR_YEAR*YEARS;d++){
      const war=m.events(d).find(e=>e.kind==='war'&&e.part==='on');if(!war)continue;
      const r=mean(arms.map(id=>m.price(id,d)/calm.price(id,d))),k=war.id+':'+war.start;
      peak.set(k,Math.max(peak.get(k)||0,r));
    }
    for(const [k,r] of peak){const id=k.split(':')[0];(best[id]||(best[id]=[])).push(r)}
  }
  for(const w of WARS){
    assert.ok(best[w.id],w.id+' never happened');
    assert.ok(Math.min(...best[w.id])>=1.2,`${w.id}: arms only ${Math.min(...best[w.id]).toFixed(2)} at the weakest of its wars`);
  }
  if(tables)console.log('war arms peaks',Object.fromEntries(Object.entries(best).map(([k,v])=>[k,[Math.min(...v).toFixed(2),mean(v).toFixed(2)]])));
}
// news, movers, trend, why
{
  const m=createMarket({salt:2}),said=new Set();let causes=0,odd=0;
  for(let d=D0;d<D0+400;d++){
    const n=m.news(d),prices=n.filter(x=>x.key.includes(':price:'));
    assert.ok(prices.length<=3);odd+=prices.length;
    for(const x of prices){said.add(x.text.split(' ').slice(0,3).join(' '));say(x.text,'price news');assert.ok(!/just now|very dear|^\w+:/.test(x.text),x.text)}
    const lines=newsLines(m,d),now=m.events(d);
    const heard=falseRumors(m,d);
    assert.ok(lines.length>=now.length+heard.length&&lines.length<=now.length+heard.length+5);
    for(const q of heard)assert.ok(lines.includes(q.text),'a false rumor is heard in the street');
    if(now.some(e=>e.kind==='war'))assert.equal(lines[0],now.find(e=>e.kind==='war').text);
    for(const s of lines)say(s,'newsLines');
    for(const x of n){assert.ok(x.key.startsWith('2:')&&[-1,0,1].includes(x.tone));assert.ok(x.text.length<90,x.text)}
    const mv=m.movers(d,3);assert.ok(mv.up.length<=3&&mv.up.every(x=>x.pct>0)&&mv.down.every(x=>x.pct<0));
    for(const id of ['sword','jecooth','silk']){assert.ok(Math.abs(m.trend(id,d))<=2);if(m.why(id,d))causes++}
  }
  assert.ok(causes>100&&odd>0);assert.ok(said.size>=4,'price news all sounds alike');
}

// ---- places, shipments and shortages
{
  // a fixed day, not the opening's: how high a shortage peaks turns on the season, and these bounds were measured from here
  const S=dayNumber({year:3853,month:3,day:17})+20,L=36;
  // one thing alone, from day S for L days, ramping as the calendar's do
  const only=id=>d=>d<S||d>=S+L?[]:[{id,part:'on',strength:Math.min(1,(d-S+1)/3,(S+L-d+1)/3)}];
  const calm=createMarket({salt:1,events:false}),under=id=>createMarket({salt:1,events:only(id)});
  const over=(m,g,d)=>m.price(g,d)/calm.price(g,d),peak=(m,g)=>{let r=0;for(let d=S;d<S+L+25;d++)r=Math.max(r,over(m,g,d));return r};
  const ship=(m,d,r)=>m.shipments(d).find(s=>s.id===r);
  // a failed harvest is felt only once it has had time to travel, and then in the bread too
  const f=under('famine_attaria'),days=REGIONS.attaria.days;
  // (the same famine as talk only: the city already buys up grain for relief, but nothing is short at the source)
  const talked=createMarket({salt:1,events:d=>only('famine_attaria')(d).map(e=>({...e,part:'lead'}))});
  for(let d=S-3;d<S+days;d++){assert.equal(ship(f,d,'attaria').pct,100,'day '+(d-S));for(const g of ['bread','wheat'])assert.equal(f.at(d)[g],talked.at(d)[g],`${g} too soon: day ${d-S}`)}
  const hungry=ship(f,S+days+3,'attaria');
  assert.ok(hungry.pct<60&&['few','none'].includes(hungry.state)&&hungry.cause==='the famine in Attaria'&&hungry.short==='famine',JSON.stringify(hungry));
  assert.ok(peak(f,'wheat')>=1.5&&peak(f,'bread')>=1.5,`wheat ${peak(f,'wheat')}, bread ${peak(f,'bread')}`);
  assert.ok(f.at(S+days+2).wheat<talked.at(S+days+2).wheat&&f.at(S+days+2).bread<talked.at(S+days+2).bread,'and then it is');
  assert.ok(over(f,'bread',S+days+20)>1.3&&f.why('wheat',S+days+20)==='the famine in Attaria');
  assert.equal(f.why('bread',S+days+20),'the famine in Attaria keeping wheat short');
  // bread is a staple: it follows wheat up but never outruns it, and over a year it holds fairly steady
  assert.ok(peak(f,'wheat')>=1.9&&peak(f,'wheat')<=2.6&&peak(f,'bread')>=1.7&&peak(f,'bread')<=2.2&&peak(f,'wheat')>=peak(f,'bread'),`wheat ${peak(f,'wheat')}, bread ${peak(f,'bread')}`);
  assert.ok(spread.bread>=0.12&&spread.bread<=0.25,`bread varies ${(spread.bread*100).toFixed(1)}%`);
  // grain that never came from the hungry country is dear because it is being sent there, in words that fit both sentences
  for(const [id,words] of [['famine_maradell','the grain going to Maradell'],['famine_reshav','the grain going to the Reshav']]){
    // whether wheat runs short enough to show in the loaf turns on the season and each run's luck, so every run is heard
    const ms=SALTS.map(salt=>createMarket({salt,events:only(id)})),said=g=>new Set(ms.flatMap(m=>Array.from({length:L},(_,i)=>m.why(g,S+i))));
    assert.ok(said('wheat').has(words),`${id} wheat: ${[...said('wheat')]}`);
    assert.ok(said('bread').has(words+' keeping wheat short'),`${id} bread: ${[...said('bread')]}`);
    for(const g of ['wheat','chedam','bread','beer'])for(const w of said(g))assert.ok(!w.startsWith('the famine')&&!w.startsWith('the dry wells')&&!/blight/.test(w),`${id} ${g}: ${w}`);
    for(const s of [`It is ${words}.`,`Bring a full purse if you are after wheat, what with ${words}.`])say(s,id);
  }
  // and so for every famine far from the grain: wheat and bread never blame a failed crop there, and every sentence a townsperson can build
  // from the relief reads right (too long a one is said without its cause)
  const grain=new Set([...Object.keys(GOODS.wheat.from),...Object.keys(GOODS.chedam.from)]);
  for(const e of FAMINES){
    if(Object.keys(e.regions).some(r=>grain.has(r)))continue;
    const m=under(e.id),words=e.relief;
    assert.ok(words.startsWith('the grain going to '),`${e.id}: ${words}`);
    assert.ok(Array.from({length:L},(_,i)=>m.why('wheat',S+i)).includes(words),`${e.id}: wheat is never dear for the relief`);
    for(const g of ['wheat','chedam','bread','beer'])for(let d=S;d<S+L+25;d++)assert.ok(!m.why(g,d).includes(e.cause),`${e.id} ${g}: ${m.why(g,d)}`);
    for(const [g,why] of [['wheat',words],['chedam',words],['bread',words+' keeping wheat short'],['beer',words+' keeping chedam grain short']])
      for(const pattern of TALK.up){
        const s=line(pattern,GOODS[g].say,why),bare=line(pattern,GOODS[g].say,'');
        assert.ok(s===bare||s.endsWith(why+'.')&&/(It is|what with) the grain going to /.test(s),s);say(s,e.id);
        if(tables&&g==='bread')console.log(s);
      }
  }
  {const m=under('famine_spadilla'),said=g=>Array.from({length:L},(_,i)=>m.why(g,S+i));
    assert.ok(said('wheat').includes('the grain going to Spadilla')&&!said('chedam').includes('the grain going to Spadilla'),'spadilla grows chedam, not wheat')}
  // but what does come from there is still blamed on the hunger (chedam is partly Attaria's)
  for(const g of ['wheat','chedam'])for(let d=S;d<S+L;d++)assert.ok(!f.why(g,d).startsWith('the grain going'),`${g}: ${f.why(g,d)}`);
  // a closed road bites at once
  const r=under('war_reshav');
  assert.ok(ship(r,S+2,'reshav').pct<70,'the road');
  for(const g of ['iron','sword','nails'])assert.ok(peak(r,g)>=1.2,`${g} ${peak(r,g)}`);
  assert.ok(over(r,'sword',S+30)>over(r,'sword',S+2),'the blades follow the iron');
  const snake=under('war_snake');
  assert.ok(ship(snake,S+5,'nandoora').pct<60&&ship(snake,S+5,'nandoora').short==='closed sea');assert.ok(peak(snake,'silk')>=1.5);
  // a second source softens a shortage
  const lost=share=>arrival(share,()=>0.4);
  assert.ok(Math.abs(lost([['reshav',1]])-0.4)<1e-9&&lost([['reshav',0.7],['nefar',0.3]])>0.5&&lost([['reshav',0.5],['city',0.5]])>0.7);
  assert.equal(arrival([],()=>0),1);
  assert.ok(peak(r,'codov')>peak(r,'iron'),'codov has one source, iron two');
  // every war and famine is felt in something from its own country
  for(const e of [...WARS,...FAMINES]){
    const m=under(e.id),own=Object.keys(e.regions).flatMap(x=>REGIONS[x].sends);
    const best=Math.max(...own.map(g=>peak(m,g)));assert.ok(best>=1.2,`${e.id}: ${best.toFixed(2)}`);
  }
  if(tables){
    console.log('famine_attaria peaks: bread',peak(f,'bread').toFixed(2),'wheat',peak(f,'wheat').toFixed(2),'bread yearly spread',(spread.bread*100).toFixed(1)+'%');
    // made goods that one event pushes much harder than what they are mostly made of
    const hard={};
    for(const e of EVENTS){
      const m=under(e.id);
      for(const g of ids){
        const main=Object.entries(GOODS[g].needs||{}).sort((a,b)=>b[1]-a[1])[0]?.[0];if(!main)continue;
        const a=peak(m,g),b=peak(m,main),r=a/b;
        const own=eventFactors([{id:e.id,part:'on',strength:1}],g);
        if(r>1.3&&r>(hard[g]?.r||0))hard[g]={r,line:`${g} ${a.toFixed(2)}x against ${main} ${b.toFixed(2)}x (${r.toFixed(2)}) in ${e.id}; own demand ${own.demand.toFixed(2)}, own supply ${own.supply.toFixed(2)} in it`};
      }
    }
    console.log('made goods over 1.3x their main input:\n'+(Object.values(hard).map(h=>h.line).join('\n')||'none'));
  }
  // shipments: the same for one salt and day, whatever was asked before; different between salts
  const a=createMarket({salt:8}),b=createMarket({salt:8}),c=createMarket({salt:9});b.at(D0+400);
  assert.deepEqual(a.shipments(D0+100),b.shipments(D0+100));
  assert.ok(Array.from({length:20},(_,i)=>i*40).some(d=>JSON.stringify(a.shipments(D0+d))!==JSON.stringify(c.shipments(D0+d))));
  for(let d=D0;d<D0+600;d+=3)for(const s of a.shipments(d)){
    assert.ok(Number.isInteger(s.pct)&&s.pct>=0&&s.pct<300&&s.state===stateOf(s.pct)&&s.sends.length,JSON.stringify(s));
    if(s.state==='usual')assert.equal(s.cause,'');else assert.ok(s.cause&&s.short,JSON.stringify(s));
  }
  assert.deepEqual([0,24,25,60,92,112,113].map(stateOf),['none','none','few','fewer','usual','usual','more']);
  // every cause reads in every sentence that takes one, and places badly short are talked of, two at most
  const causes=new Set(),lines=new Set();
  for(const salt of SALTS){const m=createMarket({salt});
    for(let d=D0;d<D0+900;d+=2){
      for(const g of ids){const w=m.why(g,d);if(w)causes.add(w)}
      const from=m.news(d).filter(n=>n.key.includes(':from:'));assert.ok(from.length<=2);
      for(const n of from){lines.add(n.text);assert.equal(n.tone,-1)}
    }
  }
  for(const s of lines)say(s,'short of a place');
  assert.ok(lines.size>=6);
  assert.ok([...causes].filter(c=>c.includes(' keeping ')).length>=5,'no shortage is followed to what things are made of');
  for(const c of causes)assert.ok(c.length<90&&!/[|.]/.test(c)&&!/^(a|an|the) .*keeping .* keeping/.test(c),c);
  if(tables){console.log([...causes].sort().join('\n'));console.log([...lines].join('\n'))}
}

// ---- coins
assert.equal(coinWords(2*64+3*8+1),'2 gado, 3 duoa and 1 setil');assert.equal(coinWords(8),'1 duoa');assert.equal(coinWords(65),'1 gado and 1 setil');
assert.equal(coinWords(0),'nothing');assert.equal(coinWords(NaN),'nothing');assert.equal(coinShort(153),'2g 3d 1s');assert.equal(coinShort(0),'0s');
assert.equal(SETIL_PER.gado,64);

// ---- the account
const rich=(market,gems=1e6,more={})=>{
  const bag={gems};
  const make=(saved,day=D0)=>createAccount({saved,market,day,purse:()=>bag.gems,takeGems:n=>bag.gems>=n?(bag.gems-=n,true):false,giveGems:n=>bag.gems+=n,...more});
  return {bag,make};
};
const fund=(acc,n)=>{while(acc.setil<n)assert.ok(acc.change('buyCoins').ok)};
const districts=Object.keys(DISTRICT);
{
  // buying and selling in one place loses, at any reputation
  const m=createMarket({salt:3});
  for(const standing of [priceFactor(100),1,priceFactor(-30),priceFactor(-100)])for(let d=D0;d<D0+200;d+=41){
    const {make}=rich(m,1e6,{standing:()=>standing}),a=make(undefined,d);fund(a,2000);
    for(const id of ids)for(const district of districts){
      const before=a.setil,b=a.buy(id,district);assert.ok(b.ok,b.why);const s=a.sell(id,district);
      assert.ok(s.ok&&s.price<b.price&&a.setil<before,`${id} ${district}: paid ${b.price}, got ${s.price}`);
      fund(a,2000);
    }
  }
}
{
  // several buys then several sells, or the other way round: every tier factor, from a fresh mark, and from a mark at either clamp
  const m=createMarket({salt:3}),factors=[0.8,0.9,0.95,1,1.25,1.5];
  let trips=0;
  for(const [k,d] of [D0,D0+61,D0+140,D0+222].entries())for(const standing of factors)for(const start of [0,1.2,-1.2,1.17,-1.17])
    for(const [j,id] of ids.entries()){
      const district=districts[(j+k)%districts.length],n=[1,2,5,CAPACITY][(j+k)%4];
      const held=[[id,n,0]],saved={v:1,setil:100000,visits:0,lots:held,mark:{[district]:{[id]:start}}};
      const {make}=rich(m,1e6,{standing:()=>standing});
      // buy n, sell n
      let a=make({...saved,lots:[]},d),before=a.setil;
      for(let i=0;i<n;i++)assert.ok(a.buy(id,district).ok);
      for(let i=0;i<n;i++){assert.ok(a.sell(id,district).ok);}
      assert.ok(before-a.setil>=n,`${id} ${district} x${n} at ${standing}, mark ${start}: lost only ${before-a.setil}`);
      // sell n already carried, buy them back
      a=make(saved,d);before=a.setil;
      for(let i=0;i<n;i++)assert.ok(a.sell(id,district).ok);
      for(let i=0;i<n;i++)assert.ok(a.buy(id,district).ok);
      // at a clamp the mark stops moving, so the way back may not be the way there: the total still loses
      assert.ok(before-a.setil>=1,`${id} ${district} sell first x${n} at ${standing}, mark ${start}: ${a.setil-before}`);
      // and turn about
      a=make({...saved,lots:[]},d);
      for(let i=0;i<4;i++){before=a.setil;a.buy(id,district);a.sell(id,district);assert.ok(a.setil<before)}
      trips++;
    }
  assert.ok(trips>5000);assert.ok(unitShare('sword')>0);
}
{
  // the player's own trading moves the price against them
  const m=createMarket({salt:4}),{make}=rich(m),a=make();fund(a,20000);
  for(const id of ['bread','sword','silk','gobum']){
    let last=0;const first=a.quote(id,'market').buy;
    for(let i=0;i<CAPACITY;i++){const r=a.buy(id,'market');assert.ok(r.ok&&r.price>=last);last=r.price}
    assert.ok(last>first,id);assert.equal(a.buy(id,'market').why,'full');assert.equal(a.room(),0);
    let prev=1e9;for(let i=0;i<CAPACITY;i++){const r=a.sell(id,'market');assert.ok(r.ok&&r.price<=prev);prev=r.price}
    assert.equal(a.sell(id,'market').why,'none');assert.equal(a.count(id),0);assert.ok(a.setil>=0);
  }
  const b=make(undefined);assert.equal(b.buy('bread','old').why,'poor');assert.equal(b.setil,0);assert.equal(b.buy('__proto__','old').why,'none');
  assert.equal(createAccount({market:m,day:D0,willTrade:()=>false}).buy('bread','old').why,'noTrade');
}
{
  // gems: never a profit, and only so many back a visit
  const {bag,make}=rich(createMarket(),100),a=make();
  assert.ok(GEM_BACK>GEM_SETIL);
  fund(a,GEM_SETIL*40);
  let got=0;while(a.change('buyGem').ok)got++;
  assert.equal(got,GEMS_A_VISIT);assert.ok(bag.gems<100);
  for(let i=0;i<50;i++){a.change('buyCoins');assert.equal(a.change('buyGem').why,'shut')}
  assert.equal(rich(createMarket(),0).make().change('buyCoins').why,'poor');
}
{
  // carrying goods across the city: a little in it, and it soon dries up
  let most=0,longest=0,found=0,days=0;
  for(const salt of SALTS){
    const m=createMarket({salt});
    for(let d=D0;d<D0+300;d+=53){
      let route=null;
      for(const id of ids){
        for(const from of districts)for(const to of districts){
          const buy=m.price(id,d,{district:from}),r=(m.sellPrice(id,d,{district:to})-buy)/buy;
          if(!route||r>route.r)route={r,id,from,to};
        }
      }
      days++;most=Math.max(most,route.r);
      if(route.r<=0)continue;
      found++;
      const {make}=rich(m),a=make(undefined,d);fund(a,20000);
      let units=0;
      for(;units<CAPACITY;units++){const b=a.buy(route.id,route.from),s=a.sell(route.id,route.to);assert.ok(b.ok&&s.ok);if(s.price<=b.price)break}
      longest=Math.max(longest,units);
    }
  }
  assert.ok(most<=0.35,'best route pays '+most);assert.ok(longest<=8,'a route lasts '+longest+' units');assert.ok(found>days/2,'trading never pays');
  if(tables)console.log('best route',most.toFixed(2),'units before it dries',longest);
}
{
  // days, spoiling, saves, visits
  const m=createMarket({salt:6}),{make}=rich(m),a=make();fund(a,3000);
  assert.equal(a.visits,1);
  a.buy('jecooth','harbor');a.buy('bread','old');a.buy('sword','smith');a.buy('sword','smith');
  assert.deepEqual(a.goods().map(g=>[g.id,g.n,g.fresh]),[['jecooth',1,1],['bread',1,1],['sword',2,null]]);
  assert.deepEqual(a.setDay(D0+1).spoiled,[]);assert.equal(a.goods()[0].fresh,0.5);
  assert.deepEqual(a.setDay(D0-30).spoiled,[]);assert.equal(a.goods()[0].fresh,0.5);
  assert.deepEqual(a.setDay(D0+1).spoiled,[]);assert.equal(a.goods()[0].fresh,0.5);
  assert.deepEqual(a.setDay(D0+2).spoiled,['jecooth']);assert.deepEqual(a.setDay(D0+3).spoiled,['bread']);assert.equal(a.count('sword'),2);
  // the mark on the market fades
  const marked=a.data().mark.smith.sword;a.setDay(D0+9);assert.ok(Math.abs(a.data().mark.smith.sword/marked-Math.exp(-1))<0.01);
  a.see('fish','harbor','1st day of Ada');assert.equal(a.data().seen.jecooth.title,'1st day of Ada');
  a.seeRegions(m.shipments(D0),'1st <day>');
  assert.equal(Object.keys(a.data().regions).length,14);assert.ok(Object.hasOwn(STATES,a.data().regions.attaria.state));assert.equal(a.data().regions.attaria.title,'1st  day ');
  // a save from before there were regions
  const {regions:_,...old}=a.data();assert.deepEqual(make(old).data().regions,{});
  a.buy('jecooth','harbor');a.buy('bread','old');
  const save=JSON.parse(JSON.stringify(a.data())),b=make(save);
  assert.equal(b.visits,2);assert.equal(b.setil,a.setil);assert.equal(b.count('sword'),2);assert.equal(b.goods().find(g=>g.id==='jecooth').fresh,0.5);
  const c=make(b.data());assert.deepEqual(c.spoiledOnEntry,['jecooth']);assert.deepEqual(c.setDay(D0).spoiled,['jecooth']);assert.deepEqual(c.setDay(D0).spoiled,[]);
  c.setMarket(createMarket({salt:c.visits}));assert.ok(c.quote('sword','old').buy>0);
  // any old rubbish
  const junk=[undefined,null,0,'x',[],{},{v:2},{v:1,setil:NaN,visits:-4,lots:'no'},{v:1,setil:1e99,visits:Infinity,lots:[null,['nothing',3],['__proto__',1],['constructor',1],['sword',1e9,-5],['mail',5,NaN]]},
    JSON.parse('{"v":1,"__proto__":{"setil":5},"mark":{"__proto__":{"x":1},"old":{"__proto__":1,"toString":2,"bread":1e300},"moon":{"bread":1}},"seen":{"__proto__":{},"bread":{"price":"a","title":9,"district":"constructor"},"x":1}}')];
  for(const j of junk){
    const s=cleanAccount(j);
    for(const [r,x] of Object.entries(s.regions))assert.ok(Object.hasOwn(REGIONS,r)&&Object.hasOwn(STATES,x.state)&&typeof x.title==='string');
    assert.ok(Number.isInteger(s.setil)&&s.setil>=0&&s.setil<=1e7&&Number.isInteger(s.visits)&&s.visits>=0);
    assert.ok(s.lots.reduce((n,l)=>n+l[1],0)<=CAPACITY);
    const acc=make(j);acc.setDay(D0+1);acc.buy('bread','old');assert.ok(acc.setil>=0);JSON.stringify(acc.data());
  }
  assert.deepEqual(cleanAccount({v:1,regions:{attaria:{state:'few',title:5},moon:{state:'few'},kosha:{state:'constructor'},nefar:null,__proto__:{state:'few'}}}).regions,{attaria:{state:'few',title:''}});
  assert.equal({}.setil,undefined);
}

if(tables){
  const m=createMarket({salt:1}),sample=['bread','wheat','gobum','jecooth','wine','coat','silk','lantern','iron','sword','mail','gadinium'];
  console.log('\ngood                     base  min  mean  max  spread (one year, salt 1)');
  for(const id of sample){
    const a=[];for(let d=D0;d<D0+CALENDAR_YEAR;d++)a.push(m.price(id,d));
    console.log(GOODS[id].name.padEnd(24),String(GOODS[id].base).padStart(4),String(Math.min(...a)).padStart(4),mean(a).toFixed(1).padStart(6),String(Math.max(...a)).padStart(4),'',(spread[id]*100).toFixed(0)+'%');
  }
  console.log('\nall event texts');
  for(const e of EVENTS){console.log(`${e.id} (${e.kind}) "${e.name}", cause: ${e.cause}`);for(const part of ['lead','on','over'])for(const s of e.talk[part])console.log('   ',part.padEnd(5),s)}
  console.log('\nnews lines at the opening, salt 1');for(const s of newsLines(m,D0))console.log('   ',s);
  console.log('\n100 days from the opening, salt 1');
  let last=new Set();
  for(let d=D0;d<D0+100;d++){
    const now=m.events(d),keys=new Set(now.map(e=>e.key));
    for(const e of now)if(!last.has(e.key))console.log('day +'+(d-D0),e.id.padEnd(16),e.part.padEnd(5),e.text);
    last=keys;
  }
}
console.log('aritor trade: ok ('+ids.length+' goods, '+EVENTS.length+' events)');
