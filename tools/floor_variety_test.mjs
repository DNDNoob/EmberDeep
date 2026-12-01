// node tools/floor_variety_test.mjs  -- checks the floor types and per-floor variants (needs a built index.html)
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
// Layout checksums from the Haunted House build with the corrected strange-door rotation.
const FULL={"ALPHA:1":"9ebc1453","ALPHA:2":"2f7120bf","ALPHA:3":"58230f87","ALPHA:4":"c06bc54b","ALPHA:5":"6d4f8bfe","K7M2QX:1":"36a3bea5","K7M2QX:2":"4fa6b05c","K7M2QX:3":"803e10ff","K7M2QX:4":"e89c75a1","K7M2QX:5":"5cf68f5e","EMBER9:1":"2e200054","EMBER9:2":"c9b3e08e","EMBER9:3":"4a1b7e82","EMBER9:4":"12c7ed95","EMBER9:5":"57728a6c","ZZZZZZ:1":"d196d490","ZZZZZZ:2":"ae96a304","ZZZZZZ:3":"d2876eb","ZZZZZZ:4":"478ab0d4","ZZZZZZ:5":"505904a4","DOOR42:1":"85ed1375","DOOR42:2":"eb53ac34","DOOR42:3":"e9d058a3","DOOR42:4":"73a2a12d","DOOR42:5":"815ddc67"},NOPROPS={"ALPHA:1":"651b2b3a","ALPHA:2":"55798988","ALPHA:3":"6a434c91","ALPHA:4":"9a536aa3","ALPHA:5":"bb0fbda7","ALPHA:6":"62b4f5f9","ALPHA:7":"a44b74d8","ALPHA:8":"a948b6f1","ALPHA:9":"9369fe7b","ALPHA:10":"d2fa2959","ALPHA:11":"4017a8a2","ALPHA:12":"4b07cffe","K7M2QX:1":"5da4e711","K7M2QX:2":"9fef8fd1","K7M2QX:3":"57689a15","K7M2QX:4":"20c81f99","K7M2QX:5":"4561cae0","K7M2QX:6":"e312d0f6","K7M2QX:7":"d7c03f78","K7M2QX:8":"f6aa1905","K7M2QX:9":"9f740964","K7M2QX:10":"7aaa0e8d","K7M2QX:11":"3708c11f","K7M2QX:12":"7b85a9e","EMBER9:1":"b10bc8ac","EMBER9:2":"96f7fbe7","EMBER9:3":"194b6d47","EMBER9:4":"b01a5286","EMBER9:5":"f64d5bfa","EMBER9:6":"24aa6c29","EMBER9:7":"375cd6f6","EMBER9:8":"8f14f7be","EMBER9:9":"c5830f42","EMBER9:10":"2b0f3fd5","EMBER9:11":"a198161d","EMBER9:12":"9187271","ZZZZZZ:1":"3e73520","ZZZZZZ:2":"d5fcf88b","ZZZZZZ:3":"eef4362","ZZZZZZ:4":"c71d8211","ZZZZZZ:5":"be23dcdb","ZZZZZZ:6":"4cee2501","ZZZZZZ:7":"64bdea6c","ZZZZZZ:8":"8ba53c8","ZZZZZZ:9":"8d0d3730","ZZZZZZ:10":"7c45d938","ZZZZZZ:11":"4d30a18c","ZZZZZZ:12":"31dc5bc7","DOOR42:1":"420409bf","DOOR42:2":"b2a54d58","DOOR42:3":"3b35d593","DOOR42:4":"bb20f810","DOOR42:5":"d86a0cf4","DOOR42:6":"e6ba96c2","DOOR42:7":"704f555c","DOOR42:8":"c4b02e19","DOOR42:9":"1cbea288","DOOR42:10":"b839bd5c","DOOR42:11":"93cf8d2c","DOOR42:12":"24c4c9c6"};
const b=await chromium.launch({executablePath:process.env.LIFT_BROWSER,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let fails=0;const bad=m=>{fails++;console.log('FAIL',m)},ok=(c,m)=>{if(!c)bad(m);else console.log('ok  ',m)};
const open=async(q,query)=>{
  const pg=await b.newPage({viewport:{width:640,height:360}}),errs=[];
  pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
  await pg.addInitScript(([q])=>{window.__norender=true;localStorage.setItem('emberdeep.quality',JSON.stringify(q))},[q]);
  await pg.goto(pathToFileURL(root+'/index.html').href+(query||''));await pg.waitForFunction(()=>window.__game&&window.__game.genFloor);
  return {pg,errs};
};
const {pg,errs}=await open('low');
const ev=(f,a)=>pg.evaluate(f,a);
// ---- pinned layouts
const sums=await ev(()=>{const G=window.__game,out={};
  // the Wheel of Misfortune and Pat Sajak are placed without drawing from the floor's rng; leaving them out shows nothing else moved
  const skip=new Set(['bi','biome','base','name','variant','litter','stone','wet','fogK','ambK','ambT','torchT','tex','seen','dist','wheel','brew','smith']);
  const hs=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)};
  for(const s of ['ALPHA','K7M2QX','EMBER9','ZZZZZZ','DOOR42'])for(let d=1;d<=12;d++){const F=G.genFloor(s,d);
    for(const nt of [0,1])out[s+':'+d+(nt?':nt':'')]=hs(JSON.stringify(F,(k,v)=>k==='shades'?v.filter(q=>q.type<4):k==='npcs'?v.filter(n=>n.type!=='pat'&&n.type!=='brewer'&&n.type!=='smith'):k==='items'?v.filter(i=>i.type!=='ingr'):skip.has(k)||(nt&&k==='discs')||(nt&&k==='t'&&typeof v==='string'&&/^(urn|shroom|ice|ember|barrel|bones|crate|sack|log|stump|fern)$/.test(v))?undefined:v instanceof Uint8Array||v instanceof Int16Array||v instanceof Int32Array?Array.from(v):v))}
  return out});
let badL=[];for(const k in FULL)if(sums[k]!==FULL[k])badL.push(k);
ok(badL.length===0,'grid, items, doors and props match the fixture for 5 seeds x depths 1-5'+(badL.length?' ('+badL.join(',')+')':''));
badL=[];for(const k in NOPROPS)if(sums[k+':nt']!==NOPROPS[k])badL.push(k);
ok(badL.length===0,'layout matches the fixture for 5 seeds x depths 1-12 (ignoring prop types)'+(badL.length?' ('+badL.join(',')+')':''));
// ---- biomes
const B=await ev(()=>{const G=window.__game;return {n:G.BIOMES.length,names:G.BIOMES.map(b=>b.name),base:G.BIOMES.map(b=>b.base),
  early:[1,2,3,4,5].map(d=>G.biomeIx(d)),old:[1,2,3,4,5].map(d=>(d-1-Math.floor(d/4))%4),
  rot:Array.from({length:14},(_,i)=>G.biomeIx(i+1))}});
ok(B.n===12&&B.names[4]==='The Humming Rooms'&&B.names[8]==='The Dark Forest'&&B.names[9]==='Forgotten Archive'&&B.names[10]==='Abandoned Castle'&&B.names[11]==='Haunted House','twelve biomes including the Haunted House');
ok(B.names[5]==='The Bone Galleries'&&B.names[6]==='The Rustworks'&&B.names[7]==='The Glimmer Veins','new biome names');
ok(JSON.stringify(B.early)===JSON.stringify(B.old),'depths 1-5 use the same biomes as before');
const seen=await ev(()=>{const G=window.__game,s=new Set();for(let d=1;d<=40;d++)s.add(G.genFloor('ROT',d).bi);return [...s].sort((a,b)=>a-b)});
ok(JSON.stringify(seen)==='[0,1,2,3,4,5,6,7,8,9,10,11]','rotation reaches every biome ('+seen+')');
const rot=await ev(()=>{const O=[0,1,2,3,5,6,7];return Array.from({length:60},(_,i)=>window.__game.biomeIx(i+1)===O[(i-Math.floor((i+1)/4))%7]).every(Boolean)});
ok(rot,'biomeIx follows ORDER[(depth-1-floor(depth/4)) % 7]');
const bases=await ev(()=>{const G=window.__game;return G.BIOMES.every((b,i)=>b.base===[0,3,6,9,13,17,20,23,26,0,0,0][i])});
ok(bases,'every biome has an explicit base surface layer');
// ---- variants
const V=await ev(()=>{const G=window.__game;
  const a=G.genFloor('VARSEED',6),a2=G.genFloor('VARSEED',6);
  const ixs=new Set(),seeds=new Set();for(let i=0;i<40;i++){const f=G.genFloor('S'+i,6);ixs.add(f.variant.ix);seeds.add(f.variant.seed)}
  const lay=[];for(let i=0;i<4;i++)lay.push(G.genFloor('VARSEED',6,{bi:5,ix:i}).g.join(''));
  return {same:JSON.stringify(a.variant)===JSON.stringify(a2.variant)&&JSON.stringify(a.tex)===JSON.stringify(a2.tex),ixs:[...ixs],seeds:seeds.size,layoutSame:lay.every(x=>x===lay[0]),
    four:G.VARIANTS.length===12&&G.VARIANTS.every(v=>v.length===4&&new Set(v.map(x=>x.name)).size===4),
    base:G.VARIANTS.map(v=>v[0].tex===0)}});
ok(V.same,'variant is deterministic per seed and depth');
ok(V.ixs.length===4,'all four variants turn up across seeds ('+V.ixs+')');
ok(V.seeds>=35,'noise seed jitter differs between floors ('+V.seeds+' of 40)');
ok(V.four&&V.base.every(Boolean),'twelve biomes x four named variants, variant 0 is the classic one');
ok(V.layoutSame,'variant never changes the maze layout');
// ---- every biome x variant loads and renders, low then medium
const renderAll=async(pg,errs,label,flat)=>{
  const before=errs.length;let n=0;
  for(let bi=0;bi<8;bi++)for(let ix=0;ix<4;ix++){
    const r=await pg.evaluate(([bi,ix])=>{const G=window.__game;G.startRun('RND'+bi,bi===4?8:6,true);G.loadFloor(bi===4?8:6,{bi,ix});G.resize();G.render(1+bi);G.renderer.getContext().finish();
      return {name:G.F.biome.name,v:G.F.variant.name,mats:G.worldMats.size,surfs:G.SURFS.size(),err:G.renderer.getContext().getError()}},[bi,ix]);
    n++;
    if(r.err)bad(label+' GL error '+r.err+' on '+r.name+' / '+r.v);
    if(r.mats>14||r.surfs>14)bad(label+' resources grow: '+r.mats+' materials, '+r.surfs+' surfaces after '+r.name+' / '+r.v);
  }
  ok(errs.length===before,label+': '+n+' biome x variant floors render without page errors or shader errors'+(errs.length>before?' -> '+errs.slice(before,before+3).join(' | '):''));
};
await renderAll(pg,errs,'low quality');
await pg.close();
{const m=await open('medium');await renderAll(m.pg,m.errs,'medium quality');await m.pg.close()}
// ---- toast, ?depth=N
{const m=await open('low','?depth=6');
  const r=await m.pg.evaluate(()=>{const G=window.__game;const before=localStorage.getItem('emberdeep.deepest');G.startRun();
    const t1=document.getElementById('toast').textContent;const d=G.R.depth,ix=G.F.variant.ix,nm=G.F.name,vn=G.F.variant.name;
    return {before,d,ix,nm,vn,t1,after:localStorage.getItem('emberdeep.deepest'),url:G.URL_DEPTH,
      tag:(()=>{for(let s=0;s<30;s++){const f=G.genFloor('T'+s,6);if(f.variant.ix){G.R.seed='T'+s;G.startRun('T'+s,6,true);return {t:document.getElementById('toast').textContent,n:G.F.name,v:G.F.variant.name}}}})()}});
  ok(r.d===6&&r.url===6,'?depth=6 starts a new run at depth 6');
  ok(r.after===r.before,'?depth does not raise the saved deepest record ('+r.before+' -> '+r.after+')');
  ok(r.t1==='Depth 6: '+r.nm+(r.ix?' ('+r.vn+')':''),'arrival toast: '+r.t1);
  ok(r.tag&&r.tag.t==='Depth 6: '+r.tag.n+' ('+r.tag.v+')','toast names a non-plain variant: '+(r.tag&&r.tag.t));
  ok(!(r.tag&&r.tag.n.includes('(')),'F.name has no variant suffix');
  ok(m.errs.length===0,'no page errors with ?depth'+(m.errs.length?' '+m.errs[0]:''));
  await m.pg.close();
}
{const m=await open('low','?depth=99');const d=await m.pg.evaluate(()=>window.__game.URL_DEPTH);ok(d===0,'?depth=99 is ignored');await m.pg.close()}
await b.close();
console.log(fails?fails+' FAILED':'all passed');process.exit(fails?1:0);
