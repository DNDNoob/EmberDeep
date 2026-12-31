// node tools/crawler_test.mjs -- the desert market's crawler: ability points as in the DnD app, disadvantage, the saved copy,
// and that it stays in the market for now (Andrew, Dec 15: features stay isolated to the desert market). No browser.
import assert from 'node:assert';
import * as R from '../src/bazaar-rules.js';
import {cleanCrawler} from '../src/crawler.js';
import {readFileSync,readdirSync} from 'node:fs';
import {mulberry32} from '../src/lib/rng.js';

const rng=mulberry32(7);
const ok=(v,msg)=>assert.ok(v,msg);

// ---- ability points
const c=R.newCrawler(rng,{name:'Ash',race:'human',job:'brawler'});
ok(R.pointsLeft(c.points)===0&&R.STATS.every(s=>c.points[s]===2&&c.base[s]===14),'a new page starts with 2 points in each stat (score 14)');
ok(R.shiftPoint(c,'STR',1)===false,'no point to add while none is left');
ok(R.shiftPoint(c,'DEX',-1)&&R.shiftPoint(c,'DEX',-1)&&!R.shiftPoint(c,'DEX',-1),'a stat cannot go below 0 points');
ok(c.base.DEX===10&&R.disadvantage(c,'DEX'),'0 points: score 10, rolls with disadvantage');
ok(!R.disadvantage({...c,points:{...c.points,CHA:0}},'CHA'),'as in the DnD app, a race bonus above 10 lifts it');
for(let i=0;i<2;i++)ok(R.shiftPoint(c,'STR',1),'points move into Strength');
ok(R.shiftPoint(c,'CON',-1)&&R.shiftPoint(c,'STR',1),'a point taken back can go elsewhere');
ok(!R.shiftPoint(c,'STR',1)&&c.points.STR===5,'at most 5 points in one stat');
ok(R.pointsLeft(c.points)===0&&R.validPoints(c.points),'still 10 points in all');
c.made=true;
ok(!R.shiftPoint(c,'INT',-1),'a signed crawler keeps its points');
const old=R.newCrawler(rng,{base:{STR:8,DEX:10,CON:10,INT:10,CHA:10}});
ok(!old.points&&!R.disadvantage(old,'STR'),'a crawler from rolled stats never rolls with disadvantage');
// disadvantage takes the lower of two dice
let lo=0,hi=0;const r1=mulberry32(1),r2=mulberry32(1);
for(let i=0;i<4000;i++){lo+=R.d20(r1,c,'DEX');hi+=R.d20(r2,c,'STR')}
ok(lo/4000<9&&hi/4000>10,'disadvantage rolls lower on average ('+(lo/4000).toFixed(1)+' vs '+(hi/4000).toFixed(1)+')');

// ---- a new page in the registry keeps nothing of the old crawler's but what is not the page's to tear out
{const old={...R.newCrawler(rng),made:true,xp:500,level:4,gear:{weapon:'ari-sword',ring:'luckring'},pack:['dates','ari-coat'],quests:{pit:'paid'},questSteps:{pit:['fight','win']},questClaims:{pit:['pit-r0']},
    upgrades:{'item:ari-sword':{xp:40},'item:luckring':{xp:9},'spell:missile':{xp:3}},tomes:['dead'],languages:['dervish','mewmew'],langsSet:true,backstory:{hobby:'Karaoke'},discoveries:{mobs:{jackal:2}}};
  const was=old,n=R.startOver(old,rng,id=>id.startsWith('ari-'));
  ok(n===was&&!n.made&&n.level===1&&!n.xp,'the same record, a new crawler');
  ok(!['questSteps','questClaims','tomes','languages','langsSet','backstory','discoveries'].some(k=>k in n)&&!Object.keys(n.quests).length,'nothing of the old one: '+Object.keys(n).join());
  ok(n.pack.join()==='ari-sword,ari-coat'&&!Object.keys(n.gear).length&&Object.keys(n.upgrades).join()==='item:ari-sword','Aritor\'s things stay, with their upgrades');}

// ---- the saved copy
ok(cleanCrawler(null)===null&&cleanCrawler({v:2})===null,'nothing or a wrong shape: no crawler');
ok(cleanCrawler(R.newCrawler(rng))===null&&cleanCrawler(R.newCrawler(rng),{signed:false}),'an unsigned page counts only where asked');
ok(cleanCrawler({...c,points:{STR:9,DEX:0,CON:0,INT:0,CHA:1}})===null,'points that break the rules are not trusted');
ok(cleanCrawler({...c,base:{...c.base,STR:30}}).base.STR===20,'the points decide the scores');

// ---- the crawler stays in the desert market and Aritor, whose bag wears the same gear (docs/aritor-bag.md) and whose arena reads a fighter's strength from the sheet: nothing outside them reads crawler.js (the journal only shows it)
const users=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).filter(f=>/\.js$/.test(f)&&!/^(crawler|bazaar|bazaar-rules|journal[\\/]data|aritor[\\/](?:bag[\\/]gear|room|arena[\\/]script))\.js$/.test(f))
  .filter(f=>/from '(\.\.?\/)+crawler\.js'/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
ok(users.length===0,'only the desert market and Aritor\'s bag use the crawler, not '+users.join(', '));

console.log('crawler_test ok: 10 points over 5 stats, disadvantage as in the DnD app, used only in the desert market');
