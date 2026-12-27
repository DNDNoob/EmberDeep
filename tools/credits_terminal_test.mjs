// Credits screen: a button on the Field Guide computer only, built from CREDITS.md, scrollable, and gone when you walk away.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync} from 'node:fs';
import {parseCredits} from '../src/credits.js';

const credits=parseCredits(readFileSync(new URL('../CREDITS.md',import.meta.url),'utf8'));
assert.deepEqual(credits.map(s=>s.title),['Libraries','Models and voices','Data','Services']);
assert.ok(credits.every(s=>s.items.every(item=>item&&!item.includes('`')&&!item.includes('WORDNET-LICENSE'))));
assert.deepEqual(parseCredits('# T\nintro\n- not shown\n## A\n- one `two`\n  three\n\n- four\n'),[{title:'A',items:['one two three','four']}]);
assert.throws(()=>parseCredits('## A\n## B\n- b\n'),/empty/);
assert.throws(()=>parseCredits('# T\nintro\n'),/no sections/);

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.LIFT_BROWSER||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const build=new URL('../index.html?intro=0',import.meta.url);
const shots=process.env.SHOTS;
if(shots)mkdirSync(shots,{recursive:true});
const errors=[];
async function lobby(options){
  const page=await browser.newPage(options);
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(build.href);
  await page.waitForFunction(()=>window.__game?.hub&&window.__game.state==='title');
  await page.waitForFunction(()=>__game.hub.lobbyReady,null,{timeout:60000});
  return page;
}
const open=(page,id,x,z=11.5,yaw=Math.PI)=>page.evaluate(([id,x,z,yaw])=>{__game.hub.place(x,z,yaw,0.1);__game.openStation(id);__game.hub.update(1/60)},[id,x,z,yaw]);
const shot=async(page,name)=>{if(shots){await page.waitForTimeout(500);await page.screenshot({path:`${shots}/${name}.png`})}};
const view=page=>page.evaluate(()=>({
  station:__game.activeStation,
  title:document.getElementById('stationTitle').textContent,
  panels:[...document.querySelectorAll('#title [data-station-panel]')].filter(el=>!el.hidden).map(el=>el.dataset.stationPanel),
  credits:!document.getElementById('creditsOpen').hidden,
  blog:!document.getElementById('bugBlogOpen').hidden,
  stray:[...document.querySelectorAll('[data-screen-id=creditsOpen]')].filter(el=>el.getClientRects().length).length,
}));
const guide={station:'guide',title:'Field Guide',panels:['guide'],credits:true,blog:true,stray:0};
const credit={station:'guide',title:'Credits',panels:['credits'],credits:false,blog:false,stray:0};
const scrollTop=page=>page.evaluate(()=>document.getElementById('title').scrollTop);
// The header's title and buttons never cover each other (layout boxes, so the screen's 3D transform does not matter).
const overlaps=page=>page.evaluate(()=>{
  const boxes=['stationTitle','closeStation','creditsOpen','bugBlogOpen'].map(id=>document.getElementById(id)).filter(el=>!el.hidden)
    .map(el=>[el.id,el.offsetLeft,el.offsetTop,el.offsetLeft+el.offsetWidth,el.offsetTop+el.offsetHeight]);
  const hit=[];
  for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))if(a[1]<b[3]&&b[1]<a[3]&&a[2]<b[4]&&b[2]<a[4])hit.push(a[0]+'/'+b[0]);
  return hit;
});

try{
  const page=await lobby({viewport:{width:1120,height:700},deviceScaleFactor:2});
  for(const [id,...at] of [['settings',-9.35],['news',15.35],['sysai',-17.2,12.2,-Math.PI/2]]){
    await open(page,id,...at);
    assert.equal((await view(page)).station,id,id+' stays open');
    assert.equal((await view(page)).credits,false,`no Credits button on ${id}`);
    await page.evaluate(()=>__game.closeStation());
  }
  await open(page,'guide',9.35);
  assert.deepEqual(await view(page),guide);
  assert.deepEqual(await overlaps(page),[]);
  await shot(page,'guide');

  await page.click('#creditsOpen');
  assert.deepEqual(await view(page),credit);
  assert.deepEqual(await overlaps(page),[]);
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#creditsList section')].map(s=>({
    title:s.querySelector('h2').textContent,items:[...s.querySelectorAll('li')].map(li=>li.textContent)}))),credits);
  await shot(page,'credits-top');

  assert.equal(await scrollTop(page),0);
  await page.keyboard.press('ArrowDown');
  assert.equal(await scrollTop(page),60,'arrow key scrolls');
  await page.keyboard.press('PageDown');
  assert.ok(await scrollTop(page)>60,'page key scrolls');
  for(let i=0;i<6;i++)await page.keyboard.press('PageDown');
  assert.ok(await page.evaluate(()=>{const b=document.getElementById('title');return b.scrollTop>=b.scrollHeight-b.clientHeight-1}),'reaches the end');
  await shot(page,'credits-end');
  await page.keyboard.press('PageUp');

  await page.click('#creditsBack');
  assert.deepEqual(await view(page),guide);
  await page.click('#bugBlogOpen');
  assert.deepEqual(await view(page),{station:'guide',title:'Bug Blog',panels:['bugs'],credits:false,blog:false,stray:0});
  await page.click('#bugBack');
  assert.deepEqual(await view(page),guide);

  // Enter on the focused button goes in and back out, which is what a controller's press does.
  await page.focus('#creditsOpen');
  await page.keyboard.press('Enter');
  assert.deepEqual(await view(page),credit);
  await page.keyboard.press('Enter');
  assert.deepEqual(await view(page),guide);

  await page.click('#creditsOpen');
  await page.evaluate(()=>{__game.hub.place(9.35,2,0,0);__game.hub.update(1/60)});
  assert.equal(await page.evaluate(()=>__game.activeStation),null,'walking away closes the screen');
  await open(page,'guide',9.35);
  assert.deepEqual(await view(page),guide,'reopens on the Field Guide');
  await page.close();

  const phone=await lobby({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  await open(phone,'guide',9.35);
  assert.deepEqual(await overlaps(phone),[]);
  await shot(phone,'phone-guide');
  await phone.click('#creditsOpen');
  assert.deepEqual(await view(phone),credit);
  assert.deepEqual(await overlaps(phone),[]);
  await shot(phone,'phone-credits');

  assert.deepEqual(errors,[]);
  console.log('Credits parser, button, sections, scrolling, Back, walk-away and phone header passed.');
}finally{await browser.close()}
