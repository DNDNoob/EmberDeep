// node tools/crawler_test.mjs -- the crawler sheet: ability points as in the DnD app, what the five stats do in the maze,
// moving an old market crawler over, and the pause menu's creator. No browser.
import assert from 'node:assert';
import * as R from '../src/bazaar-rules.js';
import {CRAWLER_KEY,cleanCrawler,loadCrawler,crawlerPerks,crawlerPrice,statLines,crawlerTitle} from '../src/crawler.js';
import {sheetHtml,sheetAct} from '../src/crawler-sheet.js';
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

// ---- what the stats do in the maze
const none=crawlerPerks(null);
ok(none.dmg===1&&none.speed===1&&none.hearts===0&&none.cure===1&&none.price===1,'no crawler: no change');
const p=crawlerPerks(c);   // human: STR 20+1=21 (+5), DEX 10 (+0), CON 12 (+1), INT 14 (+2), CHA 14+1=15 (+2)
ok(Math.abs(p.dmg-1.2)<1e-9,'Strength +5: weapons hit 20% harder');
ok(p.speed===1,'Dexterity +0: usual speed');
ok(p.hearts===0,'Constitution +1: no extra heart yet');
ok(Math.abs(p.cure-1.2)<1e-9,'Intelligence +2: bad potions wear off 20% sooner');
ok(Math.abs(p.price-0.9)<1e-9&&crawlerPrice(c,10)===9,'Charisma +2: 10% off');
const tough=R.newCrawler(rng,{race:'dwarf',points:{STR:0,DEX:0,CON:5,INT:0,CHA:5}});tough.made=true;
ok(crawlerPerks(tough).hearts===1,'Constitution +3 or better: one extra heart');
ok(crawlerPrice(tough,10)===8&&crawlerPrice(tough,1)===1,'Charisma +5: 25% off, never below 1 gem');
const weak=R.newCrawler(rng,{base:{STR:4,DEX:4,CON:4,INT:4,CHA:4}});weak.made=true;
const pw=crawlerPerks(weak);
ok(pw.dmg===1&&pw.speed===1&&pw.price===1,'a low score never makes the maze harder');
const lines=statLines(c);
ok(lines.length===5&&lines[0].does.includes('20% harder')&&lines[1].weak,'the sheet says what each stat does');
ok(crawlerTitle(c)==='Level 1 Human Brawler','the sheet heading');

// ---- saving: one shared crawler, an old market one moved over, a started-over page stays started over
const mem=()=>{const m=new Map();return {m,get:(k,d)=>m.has(k)?structuredClone(m.get(k)):d,set:(k,v)=>m.set(k,structuredClone(v))}};
let st=mem();
ok(loadCrawler(st)===null,'nothing saved: no crawler');
st.set('bazaar',{v:1,crawler:old,discount:0});
ok(loadCrawler(st)===null,'an unsigned market page is not a crawler');
old.made=true;st.set('bazaar',{v:1,crawler:old,discount:0});
ok(loadCrawler(st)?.base.STR===8&&st.m.has(CRAWLER_KEY),'a market crawler signed before the sheet moves over');
st.set(CRAWLER_KEY,R.newCrawler(rng));
ok(loadCrawler(st)===null,'started over: the old market crawler does not come back');
st=mem();st.set(CRAWLER_KEY,{...c,points:{STR:9,DEX:0,CON:0,INT:0,CHA:1}});
ok(loadCrawler(st)===null,'points that break the rules are not trusted');
ok(cleanCrawler({...c,base:{...c.base,STR:30}}).base.STR===20,'the points decide the scores');

// ---- the pause menu's creator
const view={c:null,page:null,confirm:false};
ok(sheetHtml(view).includes('Make a crawler'),'no crawler: offers to make one');
sheetAct(view,'new',{rng});
sheetAct(view,'minus',{stat:'CHA',rng});
ok(/disabled/.test(sheetHtml(view))&&sheetAct(view,'sign',{rng})===null,'cannot sign with a point left');
sheetAct(view,'plus',{stat:'INT',rng});
view.page.job='mage';view.page.name='  Quill  ';
const signed=sheetAct(view,'sign',{rng});
ok(signed?.made&&signed.name==='Quill'&&R.knowsSpell(signed,'missile'),'signing makes the crawler; a mage knows Magic Missile');
ok(sheetHtml(view).includes('Quill')&&sheetHtml(view).includes('Intelligence'),'the sheet shows the new crawler');
ok(sheetAct(view,'over',{rng})===null&&view.confirm,'starting over asks once');
const page=sheetAct(view,'over',{rng});
ok(page&&!page.made&&view.c===null&&view.page,'then gives a fresh page, saved unsigned');
ok(!sheetHtml({c:{...signed,name:'<b>x</b>'}}).includes('<b>x</b>'),'names are escaped');

console.log('crawler_test ok: 10 points over 5 stats, effects checked, old market crawler moves over');
