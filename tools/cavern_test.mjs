// node tools/cavern_test.mjs  -- checks The Great Caverns floor (needs a built index.html)
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const b=await chromium.launch({executablePath:process.env.LIFT_BROWSER||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let fails=0;const ok=(c,m)=>{if(!c)fails++;console.log(c?'ok  ':'FAIL',m)};
const pg=await b.newPage({viewport:{width:480,height:270}}),errs=[];
pg.on('pageerror',e=>errs.push(String(e)));
pg.on('console',m=>{if(m.type()==='error'&&!/api\/fabrication/.test(m.text()))errs.push(m.text().slice(0,300))});
await pg.addInitScript(()=>{window.__norender=true;localStorage.setItem('emberdeep.quality','"low"')});
await pg.goto(pathToFileURL(root+'/index.html').href+'?depth=42');
await pg.waitForFunction(()=>window.__game&&window.__game.genFloor);

const r=await pg.evaluate(()=>{const G=window.__game,o={bad:[]};
  o.kinds=[3,42,58,106].map(d=>G.floorKind(d));
  o.inRock=[];
  for(let i=0;i<8;i++)for(const d of [42,58]){
    const F=G.genFloor('CAVERN'+i,d),open=F.g.map(v=>v===2?0:v);   // the locked gate opens with its key
    const reach=G.bfs(open,F.W,F.H,F.start.tx,F.start.ty),at=(x,z)=>reach[Math.floor(z)*F.W+Math.floor(x)]>=0;
    const shards=F.items.filter(q=>q.type==='shard');
    if(F.kind!=='cavern'||shards.length!==3||!at(F.exit.x,F.exit.z)||!shards.every(q=>at(q.x,q.z)))o.bad.push('CAVERN'+i+'@'+d);
    for(const q of F.items)if(F.g[Math.floor(q.z)*F.W+Math.floor(q.x)]!==0)o.inRock.push(q.type+' CAVERN'+i+'@'+d);
  }
  G.startRun('CAVERN0',42,true);G.resize();G.render(1);
  o.kind=G.F.kind;o.mesh=G.scene.children.some(m=>m.userData.cavern);
  return o});
ok(JSON.stringify(r.kinds)==='["cave","cavern","cavern","cavern"]','depth 3 is still The Hollow; 42, 58 and 106 are The Great Caverns: '+r.kinds);
ok(r.bad.length===0,'three shards and the way down are reachable on 16 seeded floors'+(r.bad.length?' ('+r.bad+')':''));
ok(r.inRock.length===0,'nothing to pick up is buried in a column or a wall'+(r.inRock.length?' ('+r.inRock.slice(0,5)+')':''));
ok(r.kind==='cavern'&&r.mesh,'depth 42 loads with the cavern mesh');
ok(errs.length===0,'no page or shader errors'+(errs.length?' -> '+errs.slice(0,3).join(' | '):''));
await b.close();
console.log(fails?fails+' FAILED':'all passed');process.exit(fails?1:0);
