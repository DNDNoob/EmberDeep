// node tools/lifelike_test.mjs [--browser]  -- the mirror's Lifelike tab: save codes, pages, the random face and the packed files.
// --browser (needs Playwright and a built index.html) also opens the tab in the bunk room, changes the face and goes back to Classic.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {FACE_FIELDS,FACE_PAGES,FACE_SLIDERS,STARTING_FACES,HAIR_STYLES,BEARDS,STOPS,defaultFace,faceCode,randomFace,readFace,readFaceSave} from '../src/player-face.js';
import {mulberry32} from '../src/lib/rng.js';

const root=new URL('../',import.meta.url);
// ---- codes: what goes in comes out, and nothing unreadable breaks a save
const near=(a,b)=>FACE_FIELDS.forEach(f=>assert.ok(Math.abs(a[f.key]-b[f.key])<=.5/STOPS+1e-9,f.key));
near(readFace(faceCode(defaultFace())),defaultFace());
for(let i=0;i<300;i++){
  const face=randomFace(mulberry32(i)),code=faceCode(face);
  assert.equal(code.length,FACE_FIELDS.length+1);assert.match(code,/^1[\w-]+$/);
  near(readFace(code),face);assert.equal(faceCode(readFace(code)),code);
  for(const f of FACE_FIELDS)assert.ok(f.slider?face[f.key]>=0&&face[f.key]<=1:Number.isInteger(face[f.key])&&face[f.key]>=0&&face[f.key]<f.choices.length,f.key);
}
for(const bad of [undefined,null,'',7,'2AAAA','1','1!!!!!',{},'1'+'_'.repeat(99)])for(const f of FACE_FIELDS){const v=readFace(bad)[f.key];assert.ok(v>=0&&v<=(f.slider?1:f.choices.length-1))}
assert.deepEqual(readFaceSave(null),{style:'classic',face:defaultFace()});
assert.equal(readFaceSave({style:'nonsense'}).style,'classic');assert.equal(readFaceSave({style:'lifelike'}).style,'lifelike');
// ---- every field is on exactly one page, and no page is longer than the screen
const paged=FACE_PAGES.flatMap(p=>p.fields.map(f=>f.key)).sort();
assert.deepEqual(paged,FACE_FIELDS.map(f=>f.key).sort());assert.ok(FACE_PAGES.every(p=>p.fields.length<=8));
// ---- the packed files hold what the code asks for
const head=file=>{const b=gunzipSync(readFileSync(new URL('models/lifelike/'+file,root)));return JSON.parse(b.subarray(4,4+b.readUInt32LE(0)))};
const shapes=head('head.bin').shapes;
for(const name of [...FACE_SLIDERS.map(f=>f.shape).filter(Boolean),...Array.from({length:STARTING_FACES},(_,i)=>'start'+i),'blink','smile'])assert.ok(shapes.includes(name),'head.bin has '+name);
for(const {mesh} of [...HAIR_STYLES,...BEARDS])if(mesh)assert.ok(head('hair-'+mesh+'.bin').worn[mesh],mesh);
for(const t of ['skin','relief','stubble','masks'])assert.ok(existsSync(new URL('models/lifelike/'+t+'.webp',root)),t);
console.log('lifelike: codes, pages and files ok');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('playwright'),{serve}=await import('./serve.mjs'),{BUNK_DOOR}=await import('../src/bunk-room.js');
  const server=await serve(fileURLToPath(root)),browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1100,height:700}}),errors=[],fetched=[];
  try{
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text())});
    page.on('request',r=>{if(r.url().includes('models/lifelike'))fetched.push(r.url().split('/').pop())});
    await page.addInitScript(()=>{
      localStorage.setItem('emberdeep.quality','"low"');localStorage.setItem('emberdeep.appearance','1234');
      window.requestAnimationFrame=frame=>{window.nextFrame=frame};
      window.tick=(n=1,draw=false)=>{window.__norender=!draw;for(let i=0;i<n;i++)nextFrame(window.testClock=(window.testClock??performance.now())+32);__game.renderer.getContext().finish()};
    });
    await page.goto(server.url+'index.html?intro=0');await page.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});
    await page.evaluate(({x,z})=>{__game.hub.place(x-4.2,z,-Math.PI/2,.1);tick(2,true)},BUNK_DOOR);
    const saved=()=>page.evaluate(()=>[localStorage['emberdeep.appearance'],JSON.parse(localStorage['emberdeep.face']||'null')]);
    const tap=(x,y)=>page.evaluate(([x,y])=>{const r=__game.hub.tap(x/550-1,1-y/350);tick();return r},[x,y]);
    assert.equal(fetched.length,0,'nothing is fetched before the tab is used');
    assert.ok(await tap(840,149),'the Lifelike tab takes a press');
    assert.equal((await saved())[1].style,'lifelike');
    await page.evaluate(()=>{const R=__game.renderer,render=R.render;R.render=function(scene,...a){if(!scene.seen){scene.seen=1;scene.traverse(o=>{if(o.name==='Lifelike reflection')window.glass=o;if(o.name==='Mirror portrait')window.portrait=o})}return render.call(this,scene,...a)}});
    let up=false;for(let i=0;i<100&&!up;i++){up=await page.evaluate(()=>{tick(1,true);return !!window.glass?.visible&&!window.portrait.visible});if(!up)await page.waitForTimeout(80)}
    assert.ok(up,'the face arrives in the glass');
    const before=(await saved())[1].face;await tap(802,186);
    const [look,{face}]=await saved();assert.notEqual(face,before,'Surprise me changes the face');assert.equal(look,'1234','the Classic look is untouched');
    await tap(660,149);
    assert.equal((await saved())[1].style,'classic');assert.equal((await saved())[1].face,face,'the face is kept for next time');
    assert.deepEqual(await page.evaluate(()=>{tick(1,true);return [glass.visible,portrait.visible]}),[false,true],'Classic brings the portrait back');
    assert.deepEqual(errors,[]);console.log('lifelike: the tab works in the bunk room');
  }finally{await browser.close();server.close()}
}
