// Run after rebuilding index.html. LIFT_BROWSER can point to an installed Chromium browser.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {HAUNTED_DEPTH,STORY} from '../src/haunted-house.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.LIFT_BROWSER,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.__norender=true;
    localStorage.setItem('emberdeep.quality',JSON.stringify('low'));
  });
  await page.goto(new URL('../index.html?depth='+HAUNTED_DEPTH,import.meta.url).href);
  await page.waitForFunction(()=>window.__game?.startRun);
  await page.evaluate(({depth,story})=>{
    const G=window.__game,key='emberdeep.spikeBoots';
    const check=(ok,message)=>{if(!ok)throw Error(message)};
    G.startRun('HAUNTED',depth,true);
    const {F,P}=G;
    const expectedMobs=[0,1,2,3,4,5,8,9,10];
    check(expectedMobs.every(type=>F.shades.some(s=>s.type===type)),'regular maze mobs share the mansion');
    check(F.items.filter(it=>it.type==='shard').every(it=>it.z>35),'each shard sits deep in a rear wing');
    for(const mob of F.shades.slice(1))mob.stun=40;
    check(F.name==='Haunted House'&&F.lift?.tx===16&&F.lift?.tz===0,'the lift docks at the front of the mansion');
    check(F.items.filter(it=>it.type==='shard').map(it=>it.y).join() === [0,story,story*2].join(),'one shard per story');
    const place=(x,y,z,yaw=Math.PI/2)=>{
      Object.assign(P,{x,y,z,yaw,vx:0,vz:0,vy:0,inv:3,stam:100,fuel:100,down:false});
      G.onTileChange();
    };
    const walk=(frames,direction)=>{
      const key=direction<0?'KeyS':'KeyW';
      if(direction)G.keys[key]=true;
      for(let i=0;i<frames;i++)G.update(1/120);
      G.keys[key]=false;
    };
    for(const [x,y] of [[7.5,0],[25.5,story]]){
      place(x,y,4.19);
      walk(290,1);
      check(Math.abs(P.y-y-story)<.01&&P.z>10.2,'walk up stairs at '+x);
      walk(325,-1);
      check(Math.abs(P.y-y)<.01&&P.z<4.7,'walk down stairs at '+x);
    }
    for(const d of F.haunted.doors){
      place(d.x+.23,0,d.z-1.1);
      walk(70,1);
      check(P.z<d.z-.18,'closed '+d.name+' blocks movement');
      G.act(false);
      check(d.opened,'interact with '+d.name);
      walk(104,1);
      check(P.z>d.z+.45,'opened '+d.name+' permits movement');
    }
    place(15.5,0,14);
    G.act(false);
    check(!localStorage.getItem(key),'the living Groundskeeper guards the reward');
    const guard=F.shades[0];
    place(15.5,0,11.16);
    P.inv=0;P.hp=3;
    walk(29,0);
    check(P.hp===2,'the Groundskeeper can wound the player');
    const archive=JSON.parse(localStorage.getItem('emberdeep.archive.mobs'));
    check(archive?.groundskeeper&&!archive.mimic,'the Groundskeeper records only its own archive entry');
    guard.stun=15;
    for(let i=0;i<12;i++){
      place(guard.x,0,guard.z-.62);
      G.W.cd=0;
      G.clickL();
    }
    check(guard.dead,'the player can win barehanded');
    place(15.5,0,14);
    G.act(false);
    check(JSON.parse(localStorage.getItem(key)).equipped,'claiming the boots equips and saves them');
    const tr=F.traps[0];
    function stepOnSpikes(){
      place(tr.x,0,tr.z);
      P.inv=0;P.hp=3;
      G.R.time=3.08-tr.ph;
      walk(1,0);
    }
    stepOnSpikes();
    check(P.hp===3,'equipped boots prevent spike damage');
    document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyI',bubbles:true}));
    document.querySelector('[data-a="boots"]').click();
    check(!JSON.parse(localStorage.getItem(key)).equipped,'the inventory can unequip the boots');
    G.closeTalk();
    stepOnSpikes();
    check(P.hp===2,'unequipped boots allow spike damage');
    for(const it of F.items.filter(it=>it.type==='shard')){
      place(it.x,it.y,it.z);
      walk(1,0);
    }
    check(P.shards===3,'all three stories register their shard');
    place(F.exit.x,0,F.exit.z);
    walk(1,0);
    check(G.state==='trans','the three shards open the descent');
  },{depth:HAUNTED_DEPTH,story:STORY});
  assert.deepEqual(errors,[]);
  console.log('Haunted House lift dock, stairs, secret passages, Groundskeeper, boots, shards, and descent passed.');
}finally{
  await browser.close();
}
