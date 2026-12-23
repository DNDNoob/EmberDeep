// node tools/meadow_test.mjs  -- checks the High Meadow floor (needs a built index.html)
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch({executablePath:process.env.LIFT_BROWSER||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
const pg=await b.newPage({viewport:{width:480,height:270}}),errs=[];
pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error'&&!/fabrication/.test(m.text()))errs.push(m.text().slice(0,300))});
await pg.addInitScript(()=>{window.__norender=true;localStorage.setItem('emberdeep.quality','"low"')});
await pg.goto(pathToFileURL(root+'/index.html').href+'?depth=34');await pg.waitForFunction(()=>window.__game&&window.__game.genFloor);
const ev=(f,a)=>pg.evaluate(f,a);

const r=await ev(()=>{const G=window.__game,o={};
  o.kinds=[18,34,42,66,82,130].map(d=>G.floorKind(d));
  o.floors=['A','B','C','D','E','F'].map(s=>{const F=G.genFloor(s,34),sh=F.items.filter(i=>i.type==='shard');
    const clear=(x0,z0,x1,z1)=>{for(let k=0;k<=100;k++){const x=x0+(x1-x0)*k/100,z=z0+(z1-z0)*k/100;if(F.g[Math.floor(z)*F.W+Math.floor(x)]!==0)return false}return true};
    const sx=F.start.tx+.5,sz=F.start.ty+.5;
    return {kind:F.kind,mobs:F.shades.length,npcs:F.npcs.length,traps:F.traps.length,doors:F.sdoors.length,gate:!!F.door,pockets:F.pockets.length,safe:!!F.safe,extra:!!(F.latch||F.riddler),
      shards:sh.length,far:Math.max(...sh.map(i=>Math.hypot(i.x-F.exit.x,i.z-F.exit.z))),
      seen:clear(sx,sz,F.exit.x,F.exit.z)&&sh.every(i=>clear(sx,sz,i.x,i.z)),
      // nothing solid standing on the lines from the start to the way down and the shards
      open:[F.exit,...sh].every(t=>F.discs.filter(d=>d[2]>.15).every(([x,z,rad])=>{const dx=t.x-sx,dz=t.z-sz,u=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(dx*dx+dz*dz)));
        return Math.hypot(x-sx-dx*u,z-sz-dz*u)>rad||Math.hypot(x-t.x,z-t.z)<1.2}))}});
  return o});
ok(JSON.stringify(r.kinds)==='["glass","meadow","cavern","glass","meadow","arena"]','the meadow is every 48 floors from 34, and bosses come first: '+r.kinds);
ok(r.floors.every(f=>f.kind==='meadow'),'depth 34 is the High Meadow on every seed');
ok(r.floors.every(f=>!f.mobs&&!f.npcs&&!f.traps&&!f.doors&&!f.gate&&!f.pockets&&!f.safe&&!f.extra),'no creatures, people, traps, doors, gate or pockets: '+JSON.stringify(r.floors[0]));
ok(r.floors.every(f=>f.shards===3&&f.far<=3),'three shards within '+r.floors[0].far.toFixed(2)+' of the way down');
ok(r.floors.every(f=>f.seen&&f.open),'the way down and every shard are in clear sight of the start');

await ev(()=>{const G=window.__game;G.startRun('MEADOW',34,true);G.loadFloor(34)});
// half a minute of floor time, standing still and then by the far edge
const step=sec=>ev(async sec=>{const G=window.__game;for(let t=0;t<sec;t+=.05)G.update(.05)},sec);
ok(await ev(()=>typeof window.__game.update==='function'),'the game can be stepped');
const fuel=await ev(()=>window.__game.P.fuel);
await step(15);
await ev(()=>{const G=window.__game;G.P.x=3.5;G.P.z=4.5});await step(15);
const q=await ev(()=>{const G=window.__game;return {n:G.F.shades.length,npc:G.F.npcs.length,hp:G.P.hp,fuel:G.P.fuel,dock:G.F.lift&&[G.F.lift.fx,G.F.lift.fz]}});
ok(q.n===0&&q.npc===0,'still nobody there after 30 simulated seconds');
ok(q.fuel===fuel,'the torch does not burn down ('+fuel+' -> '+q.fuel+')');
ok(JSON.stringify(q.dock)==='[0,-1]','the lift comes in from the south, behind you: '+q.dock);

// the way down asks first
const at=()=>ev(()=>{const G=window.__game,el=document.getElementById('talk');return {state:G.state,depth:G.R.depth,shown:!el.classList.contains('hidden'),text:el.textContent}});
const stand=(dz)=>ev(dz=>{const G=window.__game;G.P.x=G.F.exit.x;G.P.z=G.F.exit.z+dz},dz);
await ev(()=>{window.__game.P.shards=3});await stand(0);await step(.2);
let s=await at();
ok(s.state==='talk'&&s.shown&&/Descend/.test(s.text)&&/Stay a little longer/.test(s.text),'stepping on the open way down shows the choice');
await pg.keyboard.press('Enter');   // the default answer is to stay
s=await at();ok(s.state==='play'&&!s.shown&&s.depth===34,'Enter keeps you here (stay is picked already)');
await step(1);s=await at();ok(s.state==='play'&&!s.shown&&s.depth===34,'no second question while you stand there');
await stand(2);await step(.2);await stand(0);await step(.2);
s=await at();ok(s.state==='talk'&&s.shown,'stepping off and back on asks again');
// a controller: a stick still pushed from walking on must not move the pick, and A takes it
const padState=(btn,ay=0)=>ev(([btn,ay])=>{navigator.getGamepads=()=>[{id:'Test Pad',index:0,connected:true,mapping:'standard',axes:[0,ay,0,0],
  buttons:Array.from({length:17},(_,i)=>({pressed:btn.includes(i),value:btn.includes(i)?1:0}))}]},[btn,ay]);
await padState([],-1);await pg.waitForTimeout(800);
ok(await ev(()=>window.__game.talk?.sel===1),'a stick still pushed leaves "stay" picked');
await padState([]);await pg.waitForTimeout(400);await padState([0]);
await pg.waitForFunction(()=>window.__game.state==='play',null,{timeout:30000});await padState([]);
s=await at();ok(!s.shown&&s.depth===34,'A on a controller keeps you here');
await stand(2);await step(.2);await stand(0);await step(.2);
await pg.keyboard.press('Digit1');
await pg.waitForFunction(()=>window.__game.R.depth===35&&window.__game.state==='play',null,{timeout:180000});
ok(true,'choosing Descend goes to depth 35');
ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
await b.close();
console.log(fails?fails+' FAILED':'all passed');process.exit(fails?1:0);
