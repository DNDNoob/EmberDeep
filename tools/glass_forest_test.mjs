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
  o.kinds=[18,66,114,50,2,10,34].map(d=>G.floorKind(d));
  // every 48 floors from 18; bosses come first
  o.changed=[];for(let d=1;d<=200;d++){const k=G.floorKind(d);if((k==='glass')!==(d%48===18&&k!=='arena'))o.changed.push(d)}
  // every seed: a bordered wood with the exit reachable and no stone pillars or secret pockets
  o.solid=['GF1','GF2','GF3','GF4'].every(s=>[18,66].every(d=>{const F=G.genFloor(s,d),{W,H,g}=F;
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
ok(JSON.stringify(r.kinds.slice(0,4))==='["glass","glass","glass","arena"]'&&!r.kinds.slice(4).includes('glass'),'18, 66 and 114 are the Glass Forest; 50 stays an arena ('+r.kinds+')');
ok(r.changed.length===0,'no other depth is a glass floor'+(r.changed.length?' ('+r.changed+')':''));
ok(r.solid,'glass floors are bordered, with a reachable exit, no sconces or pockets');
ok(r.scene&&r.bare===0,'every wall tile has a glass tree ('+r.bare+' bare)');
ok(r.stats.tris<950000&&r.stats.farTris<500000,'tree triangles within budget at 41x41 ('+JSON.stringify(r.stats)+')');

// the trails, over many seeds: one connected wood, open but winding, with everything where it can be reached
const t=await pg.evaluate(()=>{const G=window.__game,o={n:0,bad:[],share:[],ratio:[],run:0};
  for(let s=0;s<40;s++)for(const d of [18,66]){
    const seed='T'+s,F=G.genFloor(seed,d),{W,g}=F,H=F.ch*2+1,at=seed+'@'+d;o.n++;   // H: the wood itself; the sanctuary room is added below it
    const dist=G.bfs(g,W,F.H,F.start.tx,F.start.ty),say=m=>o.bad.push(at+' '+m);
    let cut=0;for(let i=0;i<g.length;i++)if(g[i]===0&&dist[i]<0)cut++;
    if(cut)say('cut off '+cut);
    const shards=F.items.filter(q=>q.type==='shard');
    if(!(dist[F.exit.ty*W+F.exit.tx]>0))say('no way to the exit');
    if(shards.length!==3||!shards.every(q=>dist[q.ty*W+q.tx]>0))say('shards '+shards.length);
    if(!F.safe?.room)say('no sanctuary');
    if(F.door||F.items.some(q=>q.type==='key'))say('a gate or key');
    let open=0;for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(g[y*W+x]!==1&&!F.safeMask[y*W+x])open++;
    o.share.push(open/((W-2)*(H-2)));
    // the longest straight stretch with trees on both sides of a one-tile way
    for(const [a,b,na,nb] of [[1,W,W,H],[W,1,H,W]])for(let u=1;u<nb-1;u++){let r=0;for(let v=1;v<na-1;v++){const i=u*b+v*a;r=g[i]===0&&!F.safeMask[i]&&g[i-b]===1&&g[i+b]===1?r+1:0;o.run=Math.max(o.run,r)}}
    o.ratio.push(dist[F.exit.ty*W+F.exit.tx]/Math.hypot(F.exit.tx-F.start.tx,F.exit.ty-F.start.ty));
    if(!F.traps.length||!F.traps.every(q=>g[q.ty*W+q.tx]===0))say('traps');
    if(!F.sdoors.length||!F.sdoors.every(q=>g[q.ty*W+q.tx]===0&&g[(q.ty+q.dz)*W+q.tx+q.dx]===1))say('strange doors '+F.sdoors.length);
    const again=G.genFloor(seed,d),key=f=>[f.g.join(''),f.start.tx,f.start.ty,f.exit.tx,f.exit.ty,JSON.stringify(f.items.map(q=>[q.type,q.tx,q.ty]))].join('|');
    if(key(F)!==key(again))say('not the same twice');
  }
  const mm=a=>{a.sort((p,q)=>p-q);return [a[0],a[a.length>>1],a[a.length-1]].map(v=>+v.toFixed(2))};
  o.share=mm(o.share);o.ratio=mm(o.ratio);return o});
ok(t.n===80&&!t.bad.length,'40 seeds at 18 and 66: connected, exit and 3 shards reachable, sanctuary, traps, doors, same seed same floor'+(t.bad.length?' -> '+t.bad.slice(0,6).join('; '):''));
ok(t.share[0]>=.5&&t.share[2]<=.65,'open share of the wood is 50-65% (min, median, max '+t.share+')');
ok(t.run<=6,'no one-tile way runs straight for more than 6 tiles (longest '+t.run+')');
ok(t.ratio[0]>=1.35,'the walk to the exit is well longer than the straight line (min, median, max '+t.ratio+')');
// no trunk stands where the player can walk: the foot of every tree (widest trunk .098 at scale 1) is inside tree tiles
const feet=await pg.evaluate(()=>{const G=window.__game,F=G.F,{W,H,g}=F,w=G.scene.children.find(m=>m.userData.glassForest);
  const m=new G.camera.matrixWorld.constructor();let n=0,bad=0;
  for(const c of w.children)if(c.name==='glass-trees'&&c.userData.near!==c.userData.far)for(let i=0;i<c.count;i++){
    c.getMatrixAt(i,m);const e=m.elements,x=e[12],z=e[14],r=.098*Math.hypot(e[0],e[1],e[2]);
    if(x<0||z<0||x>=W||z>=H)continue;n++;
    for(let k=0;k<8;k++){const px=x+Math.cos(k*Math.PI/4)*r,pz=z+Math.sin(k*Math.PI/4)*r;
      if(px>=0&&pz>=0&&px<W&&pz<H&&g[(pz|0)*W+(px|0)]!==1){bad++;break}}
  }
  return {n,bad}});
ok(feet.n>500&&feet.bad===0,'no trunk stands on a trail ('+feet.bad+' of '+feet.n+')');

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
