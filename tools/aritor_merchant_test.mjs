// The merchant skill, the daily news and the forecasts (docs/aritor-trade.md), headless: skills and what teaches them, what each rank is
// shown, the paper, and that the reliability of a source and the chance on a forecast are honest.   node tools/aritor_merchant_test.mjs
// (--tables also prints the calibration and a sample paper)
import assert from 'node:assert/strict';
import {createSkills,cleanSkills,headStart,SKILLS,MAX_RANK,rankForXp,xpAt} from '../src/aritor/skills.js';
import {newSelf,writeAnswer,cleanSelf} from '../src/aritor/self/self.js';
import {createAccount,cleanAccount,XP,CAPACITY} from '../src/aritor/trade/account.js';
import {createNewsBook,cleanNews,XP_A_DAY,LIMITS,BOARD} from '../src/aritor/news-book.js';
import {createWord,reason,tellLine,boardStories,openness,kinOf,WAYS} from '../src/aritor/trade/word.js';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {cityBook} from '../src/aritor/people/book.js';
import {REGIONS} from '../src/aritor/trade/regions.js';
import {MAX_HOPS} from '../src/gossip.js';
import {createMarket} from '../src/aritor/trade/market.js';
import {stories,truthOf,falseRumors,SOURCES,CITY,MOST_STORIES,LEAST_STORIES} from '../src/aritor/trade/stories.js';
import {effects,forecast,forecastGood,prepare,MOVE,WIDER} from '../src/aritor/trade/forecast.js';
import {whereWords} from '../src/aritor/trade/titles.js';
import {newsView,priceView,slateNote,slateRows,storyLines,bestSale,sellersOf,ASK_NOTE,CHANCE_NOTE,NOTHING_HEARD} from '../src/aritor/trade/views.js';
import {EVENTS,eventDef} from '../src/aritor/trade/world-events.js';
import {GOODS,goodsFor,DISTRICT} from '../src/aritor/trade/goods.js';
import {dayNumber} from '../src/aritor/agravosk-system.js';
import {OPENING} from '../src/aritor/config.js';

const tables=process.argv.includes('--tables'),D0=dayNumber(OPENING),ids=Object.keys(GOODS),districts=Object.keys(DISTRICT);

/* ---- skills: the curve, the save, the head start ---- */
{
  assert.deepEqual([1,2,3,4,5].map(xpAt),[50,150,300,500,750]);assert.equal(xpAt(9),750);
  assert.deepEqual([0,49,50,299,300,749,750,1e6].map(rankForXp),[0,0,1,2,3,4,5,5]);
  for(const s of Object.values(SKILLS))assert.ok(s.name&&s.ranks.length===MAX_RANK+1&&s.shows.length===MAX_RANK+1);
  const saves=[],a=createSkills({save:v=>saves.push(v)});
  assert.equal(a.rank('merchant'),0);assert.equal(a.toNext('merchant'),50);
  assert.equal(a.earn('merchant',49),0);assert.equal(a.earn('merchant',1),1,'a rise is told once');assert.equal(a.earn('merchant',1),0);
  assert.deepEqual(saves.at(-1),{v:1,xp:{merchant:51}});assert.equal(a.toNext('merchant'),99);
  for(const bad of [0,-5,NaN,Infinity])assert.equal(a.earn('merchant',bad),0);
  assert.equal(a.earn('__proto__',10),0);assert.equal(a.rank('toString'),0);
  assert.equal(a.earn('merchant',1e9),5);assert.equal(a.toNext('merchant'),0);
  for(const junk of [undefined,null,3,'x',[],{},{v:2,xp:{merchant:9}},{v:1},{v:1,xp:{merchant:'9'}},{v:1,xp:{merchant:-4}},{v:1,xp:{merchant:NaN}},JSON.parse('{"v":1,"xp":{"__proto__":{"merchant":9},"other":5}}')])
    assert.deepEqual(cleanSkills(junk),{v:1,xp:{merchant:0}},JSON.stringify(junk));
  // a head start is a floor, not a gift each time
  const h=createSkills({head:{merchant:1}});assert.equal(h.xp('merchant'),50);
  h.earn('merchant',10);assert.equal(createSkills({saved:h.data(),head:{merchant:1}}).xp('merchant'),60);
  assert.equal(createSkills({saved:{v:1,xp:{merchant:400}},head:{merchant:1}}).xp('merchant'),400);
  // who gets one: a crawler whose skill is persuasion (a peddler), read from the identity as it is saved
  const who=work=>{const s=newSelf(()=>0.3);writeAnswer(s,'work',work);return s};
  assert.equal(who('a peddler').skill,'persuasion');
  assert.deepEqual(headStart(who('a peddler')),{merchant:1});
  assert.deepEqual(headStart(who('I sold pots from a stall')),{merchant:1});
  assert.deepEqual(headStart(cleanSelf(JSON.parse(JSON.stringify(who('a peddler'))),{made:false})),{merchant:1});
  for(const s of [who('a dock hand'),null,undefined,{},{skill:'x'}])assert.deepEqual(headStart(s),{});
  assert.equal(createSkills({head:headStart(who('a peddler'))}).rank('merchant'),1);
}

/* ---- what teaches ---- */
const rich=(salt=3,day=D0,saved={v:1,setil:1e6})=>createAccount({saved,market:createMarket({salt}),day});
{
  const a=rich();
  const b1=a.buy('bread','market'),b2=a.buy('bread','market');assert.ok(b1.first&&!b2.first,'the first of a good, ever');
  assert.ok(!createAccount({saved:a.data(),market:createMarket({salt:3}),day:D0}).buy('bread','old').first,'and remembered');
  assert.equal(a.data().lots[0].length,4);assert.equal(a.data().lots[0][3],b1.price);
  // a lot from an older save has no price on it, and teaches nothing
  const old=rich(3,D0,{v:1,setil:0,lots:[['sword',3,0]]});for(let i=0;i<3;i++)assert.equal(old.sell('sword','old').xp,0);
  // profit: two a setil, and no more than 25 a sale
  const sale=paid=>rich(3,D0,{v:1,setil:0,lots:[['sword',1,0,paid]]}).sell('sword','old');
  const got=sale(1).price;assert.ok(got>20);assert.equal(sale(1).xp,XP.sale);assert.equal(sale(got-3).xp,3*XP.setil);assert.equal(sale(got).xp,0);assert.equal(sale(got+5).xp,0);
  // what the save holds is untrusted
  // (an older save's last read paper is dropped)
  const s=cleanAccount({v:1,lots:[['bread',1,0,-3],['sword',1,0,'9'],['mail',1,0,12]],tried:{bread:1,nothing:1},read:4,world:{salt:-1,day:5},
    paper:{title:'Market day 1',stories:[{head:'a',text:'b'}]}});
  assert.deepEqual(s.lots,[['bread',1,0],['sword',1,0],['mail',1,0,12]]);assert.ok(!('read' in s)&&!('paper' in s));assert.equal(s.world,null);
  assert.ok(!('nothing' in s.tried));
  assert.deepEqual(cleanAccount({v:1,world:{salt:4,day:300,first:250}}).world,{salt:4,day:300,first:250});
}
// buying and selling on the spot never teaches, however it is gone about: 200 trades, one day, one district
{
  let worst=0,trades=0;
  for(const salt of [1,2,3])for(const district of districts){
    const a=rich(salt);
    const worth=ids.map(id=>({id,p:a.quote(id,district).buy})).sort((x,y)=>y.p-x.p).slice(0,6).map(q=>q.id);
    let n=0,k=0;
    // fill, empty, half fill, sell the lot again, and by turns across several goods
    const moves=[];for(const id of worth)moves.push(...Array(CAPACITY).fill(['buy',id]),...Array(CAPACITY).fill(['sell',id]),...Array(10).fill(['buy',id]),
      ...Array(5).fill(['sell',id]),...Array(8).fill(['buy',id]),...Array(13).fill(['sell',id]));
    while(n<200){const [act,id]=moves[k++%moves.length],r=a[act](id,district);if(k>moves.length*3)break;if(!r.ok)continue;n++;if(act==='sell')worst=Math.max(worst,r.xp)}
    for(let i=0;i<200;i++){const id=worth[(i*7)%3],act=(i*13)%5<3?'buy':'sell',r=a[act](id,district);if(r.ok){trades++;if(act==='sell')worst=Math.max(worst,r.xp)}}
    trades+=n;
  }
  assert.ok(trades>2000);assert.equal(worst,0,'a trade on the spot taught something');
}
// the pace: somebody sensible, who hears all the news a day can teach, buys what is cheap in one district and sells it where it is dearer
{
  const runs=[];
  for(const salt of [1,2,7,11,31]){
    const market=createMarket({salt}),skills=createSkills(),a=createAccount({saved:{v:1,setil:2000},market,day:D0});
    const book=createNewsBook();
    let trades=0,day=D0,first=0;const at={};
    for(let visit=0;visit<60&&skills.rank('merchant')<5;visit++,day++){
      a.setDay(day);skills.earn('merchant',book.earn(day,XP_A_DAY));
      // a few runs a day: the best routes going, each until it no longer pays
      const routes=[];
      for(const id of ids)for(const from of districts)for(const to of districts){const b=market.price(id,day,{district:from}),s=market.sellPrice(id,day,{district:to});if(s>b)routes.push({id,from,to,gain:s-b})}
      routes.sort((x,y)=>y.gain-x.gain);
      const done=new Set();
      for(const r of routes){
        if(done.size>=(visit?4:5))break;if(done.has(r.id))continue;
        let n=0;
        for(;n<3;n++){const q=a.quote(r.id,r.from).buy,s=a.quote(r.id,r.to).sell;if(s<=q)break;const b=a.buy(r.id,r.from);if(!b.ok)break;if(b.first)skills.earn('merchant',XP.firstBuy);
          const x=a.sell(r.id,r.to);skills.earn('merchant',x.xp);if(x.xp){trades++;const k=skills.rank('merchant');for(let i=1;i<=k;i++)at[i]??=trades}}
        if(n)done.add(r.id);
      }
      if(!visit)first=skills.rank('merchant');
    }
    runs.push({first,at,days:day-D0,xp:skills.xp('merchant')});
  }
  console.log('  pace (salt by salt), good sales to rank 1..5: '+runs.map(r=>[1,2,3,4,5].map(i=>r.at[i]??'-').join('/')).join('  ')+'; rank after the first visit: '+runs.map(r=>r.first).join(','));
  for(const r of runs)assert.ok(r.first>=1&&r.first<3&&r.at[3]>=15&&r.at[3]<=45&&(r.at[5]??1e9)>=50,JSON.stringify(r));
}

/* ---- the paper ---- */
const BRITISH=/colour|armour|harbour|centre|grey|favour|neighbour|travell|metre|jewell|flavour/i;
const clean=(s,where,most=90)=>{
  assert.ok(typeof s==='string'&&s.length>0&&s.length<most,`${where}: ${s}`);assert.ok(!/[“”‘’"|<>]/.test(s),`${where}: ${s}`);assert.ok(!BRITISH.test(s),`${where}: ${s}`);
  assert.ok(!/\b(rain\w*|washed|stars?|kings?|princess|succession|slaves?|fishwi\w+|lady|ladies|vines?|undefined|NaN)\b/i.test(s),`${where}: ${s}`);
};
assert.ok(CITY.length>=24);for(const [head,text] of CITY){clean(head,'city');clean(text,'city')}
for(const s of Object.values(SOURCES)){clean(s.name,'source');clean(s.trust,'source')}
for(const s of Object.values(SKILLS))for(const t of [...s.ranks,...s.shows])clean(t,'skill');
clean(ASK_NOTE,'hint');clean(NOTHING_HEARD,'hint');
{
  const a=createMarket({salt:5}),b=createMarket({salt:5}),cities=new Set();let changed=0,days=0,asked=0;
  stories(b,D0+200);
  let last=null;
  for(let d=D0;d<D0+500;d++){
    const p=stories(a,d);assert.deepEqual(p,stories(b,d),'the same paper for everybody');days++;
    assert.ok(p.length>=LEAST_STORIES&&p.length<=MOST_STORIES,'stories: '+p.length);
    assert.ok(p.some(s=>s.key.includes(':city:')));
    assert.equal(new Set(p.map(s=>s.key)).size,p.length);
    for(const s of p){clean(s.head,'head');clean(s.text,'text');assert.ok(s.kind==='news'||s.kind==='rumor');assert.ok(SOURCES[s.source]);
      assert.ok(!('real' in {...s})&&!JSON.stringify(s).includes('real"'),'the truth is not for views');
      if(s.kind==='news')assert.equal(s.source,'crier');
      if(s.key.includes(':city:'))cities.add(s.key)}
    if(last){
      assert.notDeepEqual(p.map(s=>s.text),last.map(s=>s.text),'a new paper every day');changed++;
      // the same thing is never told in the same words two days running
      for(const s of p){const was=last.find(q=>q.head===s.head&&q.event&&q.event===s.event&&q.part===s.part&&q.start===s.start);if(was){assert.notEqual(was.text,s.text,s.head+': '+s.text);asked++}}
      for(const s of p)if(s.key.includes(':city:'))assert.ok(!last.some(q=>q.key===s.key),'a city story two days running');
    }
    last=p;
  }
  assert.ok(cities.size>=24&&asked>300&&changed===days-1,cities.size+' city stories');
  assert.notDeepEqual(stories(createMarket({salt:6}),D0+3).map(s=>s.text),stories(a,D0+3).map(s=>s.text));
  assert.deepEqual(falseRumors(createMarket({salt:5,events:false}),D0).length>=0,true);
}
// a source is right as often as it is said to be, and a false rumor is never about what is going on
{
  const by={};let shown=0;
  for(let salt=500;salt<560;salt++){
    const m=createMarket({salt});
    for(let d=200;d<1400;d++){
      for(const s of stories(m,d))if(s.event&&s.kind==='rumor'){const q=by[s.source]||(by[s.source]=[0,0]);q[0]+=truthOf(s);q[1]++}
      if(d%9===0)for(const s of falseRumors(m,d)){shown++;const def=eventDef(s.event);
        for(const e of m.events(d)){assert.notEqual(e.id,s.event);assert.ok(!Object.keys(eventDef(e.id).regions).some(r=>r in def.regions),s.event+' while '+e.id)}}
    }
  }
  assert.ok(shown>500);
  const line=Object.entries(by).map(([k,[a,n]])=>`${k} said ${SOURCES[k].r} was ${(a/n).toFixed(3)} (${n})`).join(', ');
  console.log('  rumors: '+line);
  assert.equal(Object.keys(by).length,4);
  for(const [k,[a,n]] of Object.entries(by))assert.ok(Math.abs(a/n-SOURCES[k].r)<=0.07,line);
}

/* ---- forecasts ---- */
// Each slice is timed by the CPU time it takes, not by the clock on the wall, so that a busy machine does not fail it. The slices are the same
// on every run, so each is run three times, on fresh copies of the module (with no tables yet), and counts at its best: what another thread of
// this process or a busy neighbor adds now and then does not stay with one slice, and a slice that really is long is long every time
const cpuMs=()=>{const u=process.cpuUsage();return (u.user+u.system)/1000};
{
  const best=[];
  for(let run=0;run<3;run++){
    const make=run?(await import('../src/aritor/trade/forecast.js?run='+run)).prepare:prepare;
    let t=performance.now();const g=make(EVENTS.map(e=>e.id));let n=0;
    for(;;n++){const a=cpuMs(),r=g.next(),took=cpuMs()-a;best[n]=Math.min(best[n]??Infinity,took);if(r.done)break}
    console.log(`  tables: ${(performance.now()-t).toFixed(0)} ms in ${n+1} steps`);
  }
  const steps=best.sort((a,b)=>b-a),nearly=steps[Math.floor(steps.length/1000)];
  console.log(`  tables: all but one step in a thousand under ${nearly.toFixed(1)} ms of CPU, the longest ${steps[0].toFixed(1)} ms`);
  assert.ok(nearly<4,'a slice takes too long: '+nearly);
}
{
  const bins={},sources={};
  for(let salt=900;salt<924;salt++){
    const m=createMarket({salt});
    for(let d=300;d<1500;d+=7){
      const paper=stories(m,d),told=[];
      for(const s of paper){const f=forecast(m,d,s);assert.ok(f.length<=3);
        for(const e of f){told.push(e);assert.ok(GOODS[e.good]&&(e.way===1||e.way===-1)&&e.chance>0&&e.chance<=0.95&&e.days[0]>=1&&e.days[1]>=e.days[0]+2&&e.mid>=e.days[0]&&e.mid<=e.days[1]&&Math.sign(e.size)===e.way,JSON.stringify(e));
          assert.ok(!('x' in e))}}
      if(d%70===6)for(const id of ids){const e=forecastGood(m,d,id);if(e)told.push(e)}
      for(const e of told){
        const p=m.price(e.good,d);let moved=0;
        for(let k=1;k<=e.days[1]+WIDER;k++)if((m.price(e.good,d+k)/p-1)*e.way>=MOVE-1e-9){moved=1;break}
        const q=bins[Math.min(4,e.chance*5|0)]||(bins[Math.min(4,e.chance*5|0)]=[0,0,0]);q[0]+=moved;q[1]+=e.chance;q[2]++;
      }
      for(const s of paper)for(const e of forecast(m,d,s)){
        const p=m.price(e.good,d);let moved=0;for(let k=1;k<=e.days[1]+WIDER;k++)if((m.price(e.good,d+k)/p-1)*e.way>=MOVE-1e-9){moved=1;break}
        const who=s.kind==='news'?'news':s.source,z=sources[who]||(sources[who]=[0,0,0]);z[0]+=moved;z[1]+=e.chance;z[2]++;
      }
    }
  }
  const show=o=>Object.entries(o).map(([k,[a,p,n]])=>`${k}: said ${(p/n).toFixed(2)} did ${(a/n).toFixed(2)} (${n})`).join(', ');
  console.log('  forecasts by chance said: '+show(bins));console.log('  forecasts by who told it: '+show(sources));
  for(const [k,[a,p,n]] of Object.entries(bins)){assert.ok(n>100,'bin '+k);assert.ok(Math.abs(a-p)/n<=0.12,'bin '+k+': '+show(bins))}
  for(const [a,p,n] of Object.values(sources))assert.ok(Math.abs(a-p)/n<=0.12,show(sources));
  // a forecast reads nothing but what the story says: the same story told falsely or truly gets the same one
  const m=createMarket({salt:901});
  for(let d=300;d<900;d+=3)for(const s of stories(m,d))if(s.kind==='rumor'&&s.event){
    const twin={...s};Object.defineProperty(twin,'real',{value:!truthOf(s)});assert.deepEqual(forecast(m,d,twin),forecast(m,d,s));
    // and a rumor that is going on does not tell when the thing will end
    assert.deepEqual(forecast(m,d,{...s,end:s.end+40}),forecast(m,d,s));
  }
}

/* ---- each rank sees its own, and no more ---- */
{
  const market=createMarket({salt:2});let day=D0;
  while(stories(market,day).filter(s=>s.event&&effects(market,day,s).length).length<2)day++;
  const paper=stories(market,day),account=createAccount({saved:{v:1,setil:100},market,day}),at=rank=>({market,paper,day,rank,title:'Market day 1'});
  const goodOf=effects(market,day,paper.find(s=>s.event&&effects(market,day,s).length))[0].good;
  const all=rank=>({news:newsView(at(rank)),price:priceView(at(rank)),rows:slateRows({market,account,day,rank,trade:'baker',district:'market'}),
    note:slateNote({market,day,rank,number:1,good:goodOf,district:'market',heard:paper,sellers})});
  // a keeper of every trade in every district, so that there is always somewhere to sell
  const sellers=Object.fromEntries(Object.keys(DISTRICT).map(d=>[d,[...new Set(ids.flatMap(id=>GOODS[id].trades))]]));
  const v=[0,1,2,3,4,5].map(all);
  for(const r of [0,1]){
    assert.ok(v[r].news.stories.every(s=>!s.lines.length),'rank '+r+': no forecast');
    assert.ok(!/\d+%|will go|days?\b|No word of a change/.test(JSON.stringify([v[r].news,v[r].note]).replace(/"text":"[^"]*"|"head":"[^"]*"/g,'').replace(/market day \d+/gi,'')),'rank '+r);
  }
  assert.ok(v[0].rows.every(r=>!('trend' in r)&&!('word' in r)),'a newcomer gets no arrow');
  assert.ok(v[1].rows.every(r=>'trend' in r&&!('word' in r)));assert.ok(v[2].rows.every(r=>'trend' in r&&/^(dear|cheap|usual)$/.test(r.word)));
  assert.ok(v[0].price.list.length===8&&!('up' in v[0].price)&&!/pct|"up"|down/.test(JSON.stringify(v[0].price)),'a plain list');
  assert.ok(v[1].price.up&&v[1].price.down&&!v[1].price.list);
  const lines=r=>v[r].news.stories.flatMap(s=>s.lines);
  assert.ok(lines(2).length&&lines(2).every(l=>/ will (go (up|down)|ease)$/.test(l)),lines(2));
  assert.ok(lines(3).every(l=>/ (up|down|easing) in \d+ to \d+ days \(\d?0%\)$/.test(l)),lines(3));
  assert.ok(lines(4).every(l=>/ [+-]\d+% in \d+ days? \(\d?[05]%\)$/.test(l)),lines(4));
  assert.ok(!v[4].news.stories.some(s=>/seldom|mostly|half/.test(s.source)));
  assert.ok(v[5].news.stories.filter(s=>s.mark==='rumor').every(s=>/, (seldom wrong|mostly right|right half the time|mostly wrong)$/.test(s.source)));
  assert.match(v[3].note[1],/%|You have heard nothing/);assert.equal(v[2].note.length,1);assert.match(v[5].note[1],/^Sells best .+\.$/);assert.equal(v[5].note.length,3);assert.equal(v[4].note.length,2);
  for(const r of [0,1,2])assert.equal(v[r].news.hint,ASK_NOTE);
  for(const r of [3,4,5])assert.equal(v[r].news.hint,CHANCE_NOTE+' '+ASK_NOTE);clean(v[3].news.hint,'hint');
  // with nothing in brackets on the board, nothing to explain
  const quiet=paper.filter(s=>!s.event);
  for(const r of [3,5])assert.equal(newsView({...at(r),paper:quiet}).hint,ASK_NOTE);
  assert.ok(v.every(q=>!('news' in q.price)),'no word of the world on the price board');assert.ok(v[1].price.up.length>4&&v[1].price.up.length<=7,'a longer list');
  for(const r of [0,1,2,3,4,5]){
    for(const s of v[r].news.stories)for(const l of s.lines)clean(l,'story line',60);
    for(const good of [null,...ids])for(const l of slateNote({market,day,rank:r,number:3,good,district:'harbor'}))clean(l,'note',80);
  }
  assert.deepEqual(storyLines([],5),[]);
  // the best place to sell is one where somebody takes the good, and when nobody does nothing is said
  const only=sellersOf([{district:'slum',trade:'arms'},{district:'villa',trade:'baker'},{district:'slum',trade:'arms'}]);
  assert.deepEqual(only,{slum:['arms'],villa:['baker']});
  assert.equal(bestSale(market,day,'sword',only),whereWords('slum'));assert.equal(bestSale(market,day,'bread',only),whereWords('villa'));
  assert.equal(bestSale(market,day,'jecooth',only),'');assert.equal(bestSale(market,day,'coat',{old:['secondhand']}),whereWords('old'),'second-hand stalls take what can be worn');
  assert.equal(slateNote({market,day,rank:5,number:1,good:'jecooth',district:'market',sellers:only}).length,2,'nobody takes it: nothing said');
  // the forecast on a slate, as a sentence, for every good over many days
  let said=[0,0];
  for(let d=day;d<day+200;d+=7)for(const good of ids)for(const rank of [3,4,5]){
    const line=slateNote({market,day:d,rank,number:1,good,district:'market',heard:stories(market,d)}).at(-1);
    // and nothing to somebody who has heard nothing
    assert.equal(slateNote({market,day:d,rank,number:1,good,district:'market'}).at(-1),NOTHING_HEARD);
    if(line===NOTHING_HEARD)continue;
    assert.match(line,rank===3?/^\d?0% chance: (up|down|easing) in \d+ to \d+ days\.$/:/^\d?[05]% chance: (up|down) \d+% in about (1 day|([2-9]|\d\d) days)\.$/,'rank '+rank);
    said[rank===3?0:1]++;
  }
  assert.ok(said[0]>20&&said[1]>40,said.join());
  // a fall that follows from what is already here, in a dear thing, is a price easing back, on the board and on the slate alike
  const seen={ease:0,plain:0,slate:0};
  for(let d=D0;d<D0+600;d++)for(const s of stories(market,d)){
    if(!s.event)continue;
    const list=effects(market,d,s).slice(0,3),two=newsView({market,paper:[s],day:d,rank:2,title:''}).stories[0].lines,
      three=newsView({market,paper:[s],day:d,rank:3,title:''}).stories[0].lines,four=newsView({market,paper:[s],day:d,rank:4,title:''}).stories[0].lines;
    list.forEach((e,i)=>{
      const ease=e.way<0&&s.part!=='lead'&&market.price(e.good,d)>GOODS[e.good].base;
      assert.equal(/ will ease$/.test(two[i]),ease,two[i]);assert.equal(/ easing in /.test(three[i]),ease,three[i]);assert.ok(!/\beas(e|ing)\b/.test(four[i]),four[i]);
      if(e.way<0)seen[ease?'ease':'plain']++;
    });
    if(d%5===0)for(const e of list){const line=slateNote({market,day:d,rank:3,number:1,good:e.good,district:'market',heard:stories(market,d)}).at(-1);
      if(/easing/.test(line)){seen.slate++;assert.ok(market.price(e.good,d)>GOODS[e.good].base&&forecastGood(market,d,e.good).way<0,line)}}
  }
  assert.ok(seen.ease>20&&seen.plain>20&&seen.slate>0,JSON.stringify(seen));
  assert.deepEqual(storyLines([{good:'wheat',way:-1,chance:0.9,days:[5,7],mid:6,size:-10}],3,()=>true),['Wheat easing in 5 to 7 days (90%)']);
  assert.deepEqual(storyLines([{good:'wheat',way:1,chance:0.9,days:[1,3],mid:1,size:70}],4),['Wheat +70% in 1 day (90%)']);
  if(tables)console.log(JSON.stringify(v[4],null,1));
}
/* ---- word of mouth: threads, who knows what, the board, and the book of what was heard ---- */
{
  const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
  const town=cityBook(P),mouth=createWord(town),folk=Object.entries(town.people).map(([id,p])=>({...p,id}));
  const person=(id,o={})=>({id,kind:'stall',role:'a baker',trade:'baker',district:'market',faction:'market',square:true,traits:{talk:3,tight:3,memory:3},...o});

  // nobody knows a thing for no reason: every event at every part, its denial, a shortage from every region, every source and every city bit
  const made=(o)=>({thread:'1.x',stage:1,city:false,regions:[],kind:'news',source:'crier',head:'',text:'x',event:null,about:null,...o});
  const all_=[];
  for(const e of EVENTS){const regions=Object.keys(e.regions);
    for(const source of Object.keys(SOURCES))all_.push(made({event:e.id,regions,source,stage:0,kind:source==='crier'?'news':'rumor'}));
    all_.push(made({about:e.id,regions,stage:2}))}
  for(const r in REGIONS)all_.push(made({regions:[r]}));
  for(const [head,text,tag] of CITY){assert.ok(/^([dtkf]:[a-z,]+)( [dtkf]:[a-z,]+)*$/.test(tag),head);
    for(const source of Object.keys(SOURCES))all_.push(made({city:true,head,text,source}))}
  for(const s of all_){const n=folk.filter(p=>reason(s,p)).length;
    assert.ok(n>0,'somebody can know it: '+(s.event||s.about||s.head||s.regions));
    assert.ok(n<folk.length*0.8,'and not everybody: '+(s.event||s.about||s.head||s.regions)+' '+n)}
  // the reasons come from the book's own facts
  const war=made({event:'war_north',regions:['north','attaria','woods'],source:'pilot',stage:0,kind:'rumor'}),dearth=made({event:'famine_attaria',regions:['attaria']});
  for(const trade of ['armor','arms','smith','apothecary'])assert.equal(reason(war,person('a',{trade,district:'old'})),'goods',trade);
  assert.equal(reason(war,person('a',{kind:'guard',trade:undefined,district:'old'})),'work');
  assert.equal(reason(dearth,person('a',{district:'old'})),'goods','a baker knows of grain');
  assert.equal(reason(dearth,person('a',{kind:'keeper',role:'a tavern keeper',trade:'wine',district:'old'})),'goods','and a tavern keeper');
  const fever=made({event:'fever'});
  assert.equal(reason(fever,person('a',{kind:'worker',trade:undefined,district:'slum',faction:'low'})),'place');
  assert.equal(reason(fever,person('a',{kind:'worker',trade:undefined,district:'old',faction:'market'})),null);
  assert.equal(reason(fever,person('a',{kind:'sercie',trade:undefined,district:'college'})),'work');
  const lock=made({event:'canal_lock',regions:Object.keys(eventDef('canal_lock').regions),source:'regular',stage:0,kind:'rumor'});
  const idle=o=>person('a',{kind:'worker',role:'a porter',trade:undefined,district:'old',faction:'market',square:false,...o});
  assert.equal(reason(lock,idle({district:'harbor'})),'place');assert.equal(reason(lock,idle({district:'shipyard'})),'place');
  assert.equal(reason(made({source:'pilot',event:'eclipse'}),idle({district:'harbor'})),'company');
  assert.equal(reason(made({source:'singer',event:'eclipse'}),idle({kind:'child'})),'company');
  // the crier is for those with a counter on a square
  assert.equal(reason(made({event:'weddings'}),idle({kind:'keeper',square:true})),'company');assert.equal(reason(made({event:'weddings'}),idle({kind:'keeper'})),null);
  const goat=made({city:true,head:'A goat on the roof'});assert.equal(reason(goat,person('a')),'city');assert.equal(reason(goat,idle({district:'harbor'})),null);
  assert.ok(folk.filter(p=>p.square).length>100&&folk.filter(p=>p.square).length<folk.length/2,'market squares');

  const byThread=new Map(),counts={};let all=0,denied=0;
  const salts=[1,2,3,4,5];
  for(const salt of salts){
    const m=createMarket({salt});
    for(let d=D0;d<D0+300;d++){
      const p=stories(m,d);
      assert.equal(new Set(p.map(s=>s.thread)).size,p.length,'one story a matter a day');
      for(const s of p){
        // every thread looks alike, whatever it is and whether it will come true
        assert.match(s.thread,new RegExp('^'+salt+'\\.[0-9a-z]{1,7}$'));
        assert.ok([0,1,2].includes(s.stage)&&Array.isArray(s.regions)&&typeof s.city==='boolean');
        const was=byThread.get(s.thread);
        if(was){assert.ok(s.stage>=was.stage,'a matter only goes on');if(!s.city&&s.stage===2&&s.status==='came to nothing'){denied++;assert.equal(was.stage,0)}}
        byThread.set(s.thread,s);
      }
      const b=boardStories(m,d),priced=b.filter(s=>!s.city).length;
      assert.ok(b.length>=2&&b.length<=3&&b.every(s=>p.includes(s))&&priced<=2,'board: '+b.length+' '+priced);
      assert.deepEqual(b,boardStories(createMarket({salt}),d));counts[priced]=(counts[priced]||0)+1;
    }
  }
  assert.ok(denied>0);assert.ok((counts[1]||0)>(counts[2]||0),'mostly one that moves prices: '+JSON.stringify(counts));

  // many days, everybody: whoever knows a story has it first hand for a reason, or by a tie from somebody who does, at most MAX_HOPS out
  const tied=new Set(town.ties.flatMap(t=>[t.a+'|'+t.b,t.b+'|'+t.a])),again=createWord(town),hops=[0,0,0,0];let fit=0,fitN=0,any=0,anyN=0;
  for(const salt of [1,2,3])for(let d=D0;d<D0+90;d+=3){
    const m=createMarket({salt});
    for(const s of stories(m,d)){
      const T=mouth.table(m,d,s);all++;assert.ok(T.size>0,'somebody knows: '+s.head);
      assert.deepEqual([...again.table(createMarket({salt}),d,stories(createMarket({salt}),d).find(q=>q.thread===s.thread))],[...T],'the same for a whole party');
      for(const [id,q] of T){
        hops[q.hops]++;
        if(!q.via){assert.equal(q.hops,0);assert.equal(q.why,reason(s,{...town.people[id],id}));assert.ok(q.why,'first hand only with a reason');continue}
        assert.ok(tied.has(id+'|'+q.via),'by a tie');assert.equal(q.hops,T.get(q.via).hops+1);assert.ok(q.hops<=MAX_HOPS);
        let at=id,n=0;while(T.get(at).via){at=T.get(at).via;assert.ok(++n<=MAX_HOPS)}assert.ok(reason(s,{...town.people[at],id:at}),'the chain goes back to somebody with a reason');
      }
      for(const p of folk){const has=T.has(p.id);if(reason(s,p)){fitN++;fit+=has}anyN++;any+=has}
    }
    for(const p of folk){const k=mouth.knows(m,d,p.id),h=mouth.holds(m,d,p.id);
      assert.ok(k.length<=2&&k.length===Math.min(2,h.length));
      for(const q of k){const line=mouth.say(m,d,p.id,q);assert.ok(line.includes(q.story.text)&&line.length<170&&!/\{|\b(he|she)\b/i.test(line.replace(q.story.text,'')),line);
        if(q.via){const v=town.people[q.via];assert.ok(line.includes(v.short),line);assert.ok(q.story.kind!=='rumor'||line.includes(SOURCES[q.story.source].name),line)}
        else if(q.story.kind==='rumor')assert.ok(line.toLowerCase().includes(SOURCES[q.story.source].name),line)}}
  }
  assert.ok(hops[1]>0&&hops[2]>0);assert.ok(fit/fitN>2*any/anyN,'the right kind of person beats anybody: '+(fit/fitN)+' '+(any/anyN));
  // what somebody has is had for good while the matter stands, and more have it as the days pass
  {const m=createMarket({salt:1});for(let d=D0;d<D0+60;d++)for(const s of stories(m,d)){if(s.city)continue;const next=stories(m,d+1).find(q=>q.thread===s.thread&&q.stage===s.stage);
    if(!next||d%5)continue;const a=mouth.table(m,d,s),b=mouth.table(m,d+1,next);for(const id of a.keys())assert.ok(b.has(id),'not forgotten');assert.ok(b.size>=a.size)}}
  assert.ok(openness(person('a',{traits:{talk:1,tight:5,memory:1}}))<openness(person('a'))&&openness(person('a'))<openness(person('a',{traits:{talk:5,tight:1,memory:5}})));
  // a relation is named only where the tie's own words say it
  assert.equal(kinOf({a:'dorit',b:'linny',label:'is mother to',back:'is daughter to'},'dorit'),'mother');
  assert.equal(kinOf({a:'dorit',b:'linny',label:'is mother to',back:'is daughter to'},'linny'),'daughter');
  assert.equal(kinOf({a:'x',b:'y',label:'shares a boat with',back:'shares a boat with'},'x'),'');
  const told=tellLine({...war,text:'Spears.',head:'War'},person('a'),D0,{why:'company',via:{name:'Dorit',kin:'mother'},hops:1});
  assert.ok(/my mother Dorit|^My mother Dorit/.test(told)&&told.includes('a harbor pilot'),told);
  assert.match(tellLine({...dearth,text:'x.'},person('c',{kind:'child'}),D0,{why:'place'}),/^(Guess what!|Did you know\?) /);
  assert.match(tellLine({...dearth,text:'x.'},person('a'),D0,{why:'goods'}),/so I know/);
  for(const q of Object.values(WAYS))for(const list of Object.values(q))for(const w of Array.isArray(list)?list:Object.values(list).flat())clean(w.replace('{t}','x').replace(/\{(who|n)\}/gi,'y'),'way');
  console.log('  word of mouth ok: '+byThread.size+' matters, board '+JSON.stringify(counts)+', hops '+hops.join()+', fitting '+(fit/fitN).toFixed(2)+' against '+(any/anyN).toFixed(2));

  // the book: only what was heard, a later part is news again, caps, and a save that cannot be trusted
  const saves=[],book=createNewsBook({save:v=>saves.push(v)}),who={name:'Maren Oakes',role:'a tavern keeper by the harbor'};
  const story=(t,stage,o={})=>({thread:'1.'+t,stage,status:['','it has begun','it is easing'][stage],city:false,kind:stage?'news':'rumor',head:'War'+(stage===2?', easing':''),text:'part '+stage,...o});
  assert.ok(!book.has(story('a',0),100));assert.ok(book.hear(story('a',0),who,{day:100,number:3,source:'a harbor pilot'}));
  assert.ok(book.has(story('a',0),101)&&!book.has(story('a',1),101)&&!book.has(story('b',0),101));
  assert.ok(!book.hear(story('a',0),who,{day:101,number:4}),'not twice');assert.ok(!book.hear(story('a',0),BOARD,{day:101,number:4}));
  assert.deepEqual(book.data().stories[0].also,[BOARD]);assert.equal(book.data().stories.length,1);
  assert.equal(book.data().stories[0].status,'');
  assert.ok(book.hear(story('a',1),{name:'Bo',role:''},{day:105,number:8}));let e=book.data().stories[0];
  assert.deepEqual([e.n,e.latest,e.status,e.by.name,e.also.length,e.text],[3,8,'it has begun','Bo',2,'part 1']);
  assert.ok(!book.hear(story('a',0),who,{day:104,number:7}),'an earlier part after a later one is nothing new');
  assert.ok(book.hear(story('a',2,{status:'came to nothing',head:'No truth in it'}),who,{day:106,number:9}));assert.equal(book.data().stories[0].head,'War');
  // a city bit comes round again, and after long enough anything does
  assert.ok(book.hear(story('c',0,{city:true}),who,{day:100,number:3}));assert.ok(book.has(story('c',0,{city:true}),105)&&!book.has(story('c',0,{city:true}),107));
  assert.ok(book.has(story('a',2),126)&&!book.has(story('a',2),127));
  // lines only while the paper has the heard part
  book.hear(story('d',0),who,{day:110,number:13});
  const lines=()=>({lines:['Iron up in 3 to 6 days (40%)'],trust:''}),of=t=>book.data().stories.find(q=>q.t==='1.'+t);
  book.refresh([story('d',0)],111,lines);assert.ok(of('d').now&&of('d').lines.length===1&&!of('a').now&&!of('a').lines.length);
  book.refresh([story('d',0)],112,()=>null);assert.equal(of('d').lines.length,1,'kept while they cannot be worked out');
  book.refresh([story('d',1)],113,lines);assert.ok(!of('d').now&&!of('d').lines.length,'a part nobody has told is not let slip');
  assert.ok(!JSON.stringify(of('d')).includes('part 1'));
  for(let i=0;i<60;i++){book.hear(story('x'+i,0),who,{day:120,number:20});book.town('Bo told me: thing '+i+'.',who,20)}
  assert.equal(book.data().stories.length,LIMITS.stories);assert.equal(book.data().town.length,LIMITS.town);assert.equal(of('x0'),undefined);
  assert.ok(!book.town('Bo told me: thing 59.',who,21),'not twice');
  assert.deepEqual(createNewsBook({saved:JSON.parse(JSON.stringify(saves.at(-1)))}).data(),book.data(),'the save holds it all');
  // so much a day, and never on an earlier day than the last that taught
  const x=createNewsBook();
  assert.deepEqual([x.earn(10,2),x.earn(10,1),x.earn(10,9),x.earn(10,2),x.earn(9,2),x.earn(11,2),x.earn(10,2),x.earn(11,0)],[2,1,XP_A_DAY-3,0,0,2,0,0]);
  const y=createNewsBook({saved:x.data()});assert.equal(y.earn(10,2),0);assert.equal(y.earn(11,20),XP_A_DAY-2);
  assert.deepEqual([x.note(),x.note(),x.note(),x.note()],[true,true,true,false]);assert.ok(!createNewsBook({saved:x.data()}).note());
  const empty=cleanNews(null);
  for(const junk of [undefined,3,'x',[],{},{v:2,stories:[of('x59')]},{v:1,stories:'x',town:7,xpDay:'3',xpGot:1e9,notes:-1},{v:1,stories:[null,7,{},{t:'__proto__'},{t:'1.a',head:'h',text:'t'}],town:[null,{name:'a'},{text:'t'}]}])
    assert.deepEqual(cleanNews(junk),empty,JSON.stringify(junk));
  const dirty=cleanNews({v:1,stories:[{t:'1.a',head:'<b>'.repeat(90),text:'x\u0001',by:{name:'<n>',role:7},also:[null,{name:'q'}],lines:[1,'a','b','c','d'],n:-4,stage:9},{t:'1.a',head:'h',text:'t',by:{name:'n'}}]}).stories;
  assert.equal(dirty.length,1);assert.ok(!/[<>\u0001]/.test(JSON.stringify(dirty))&&dirty[0].head.length<=60&&dirty[0].lines.length===3&&dirty[0].n===0&&dirty[0].stage===2);
}
console.log('aritor merchant: ok');
