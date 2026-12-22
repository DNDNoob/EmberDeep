// node tools/glass_forest_test.mjs  -- checks the Glass Forest floor (needs a built index.html)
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
await pg.goto(pathToFileURL(root+'/index.html').href+'?depth=18');
await pg.waitForFunction(()=>window.__game&&window.__game.genFloor);

const r=await pg.evaluate(()=>{const G=window.__game,o={};
  o.url=G.URL_DEPTH;
  o.kinds=[18,34,66,50,2,10,26].map(d=>G.floorKind(d));
  // bosses come first, and so does anything listed before it in the floor order (the archive has 98)
  o.changed=[];for(let d=1;d<=200;d++){const k=G.floorKind(d);if((k==='glass')!==(d>=18&&d%16===2&&k!=='arena'&&k!=='archive'&&k!=='castle'&&k!=='haunted'))o.changed.push(d)}
  // every seed: a bordered maze with the exit reachable and no stone pillars or secret pockets
  o.solid=['GF1','GF2','GF3','GF4'].every(s=>[18,34].every(d=>{const F=G.genFloor(s,d),{W,H,g}=F;
    let border=true;for(let x=0;x<W;x++)if(g[x]!==1||g[(H-1)*W+x]!==1)border=false;
    const open=g.map(v=>v===2?0:v);   // the locked gate opens with its key
    return F.kind==='glass'&&F.name==='The Glass Forest'&&border&&G.bfs(open,W,H,F.start.tx,F.start.ty)[F.exit.ty*W+F.exit.tx]>0&&!F.sconces.length&&!F.pockets.length}));
  G.startRun('GF1',18,true);G.resize();G.render(1);
  const F=G.F,world=()=>G.scene.children.find(m=>m.userData.glassForest);
  const w=world(),ground=w.children.find(c=>c.name==='glass-ground'),trees=w.children.filter(c=>c.name==='glass-trees');
  o.scene=!!ground&&trees.length>0;o.stats=w.userData.glassForest.stats;o.stone=w.geometry.attributes.position.count/3;
  // every wall tile inside the grid has a tree standing in it (the lift's way in is kept clear)
  const has=new Set();const m=new G.camera.matrixWorld.constructor();
  for(const t of trees)for(let i=0;i<t.count;i++){t.getMatrixAt(i,m);has.add(Math.floor(m.elements[12])+','+Math.floor(m.elements[14]))}
  const L=F.lift;o.bare=0;
  for(let y=0;y<F.H;y++)for(let x=0;x<F.W;x++)if(F.g[y*F.W+x]===1&&!has.has(x+','+y)&&!(L&&(L.fx?y===L.tz:x===L.tx)))o.bare++;
  G.render(1.1);
  return o});
ok(r.url===18,'?depth=18 is accepted');
ok(JSON.stringify(r.kinds.slice(0,4))==='["glass","glass","glass","arena"]'&&!r.kinds.slice(4).includes('glass'),'18, 34 and 66 are the Glass Forest; 50 stays an arena ('+r.kinds+')');
ok(r.changed.length===0,'no other depth is a glass floor'+(r.changed.length?' ('+r.changed+')':''));
ok(r.solid,'glass floors are bordered mazes with a reachable exit, no sconces or pockets');
ok(r.scene&&r.bare===0,'every wall tile has a glass tree ('+r.bare+' bare)');
ok(r.stats.tris<950000&&r.stats.farTris<500000,'tree triangles within budget at 41x41 ('+JSON.stringify(r.stats)+')');

// walk straight at a wall: the player slides to a stop on the open side of it
await pg.evaluate(()=>{const G=window.__game,F=G.F,P=G.P;window.__norender=false;
  for(let y=1;y<F.H-1;y++)for(let x=1;x<F.W-1;x++){
    if(F.g[y*F.W+x]!==0||F.safeMask[y*F.W+x]||F.g[y*F.W+x+1]!==1||F.g[y*F.W+x+2]!==0)continue;
    window.__wall={x,y};P.x=x+.5;P.z=y+.5;P.yaw=0;F.shades&&(F.shades.length=0);F.traps.length=0;return}});
await pg.keyboard.down('KeyW');await pg.waitForTimeout(2500);await pg.keyboard.up('KeyW');
const walk=await pg.evaluate(()=>({x:window.__game.P.x,wx:window.__wall.x,state:window.__game.state}));
ok(walk.x>walk.wx+.6&&walk.x<walk.wx+1,'walking into a glass wall stops at it (x '+walk.x.toFixed(2)+', wall at '+(walk.wx+1)+', '+walk.state+')');
const gone=await pg.evaluate(()=>{window.__norender=true;const G=window.__game,w=G.scene.children.find(m=>m.userData.glassForest);G.loadFloor(2);return !w.parent&&!w.children.length&&!G.scene.children.some(m=>m.userData.glassForest)});
ok(gone,'leaving the floor removes and frees the forest');
ok(errs.length===0,'no page or shader errors'+(errs.length?' -> '+errs.slice(0,3).join(' | '):''));
await b.close();
console.log(fails?fails+' FAILED':'all passed');process.exit(fails?1:0);
