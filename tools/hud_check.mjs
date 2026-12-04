// node tools/hud_check.mjs  -- static check of the HUD panel registry (src/hud/) and the achievement table (src/achievements.js). No browser.
// HUD: every registered panel has a unique id, a numeric unique order, visible() and draw(); no orphan files in src/hud/; panels never import
// game.js; and drawHUD in src/game.js stays a loop over the registry (no setText/setHTML/setW, fillText/fillRect, classList or $() inside its body).
// Achievements: every row has an id, a title and a desc; every achieve('x') / achieveRoom('x') call in src/ names an id in the table; every
// ACH_LINE id exists; and game.js does not keep its own copy of the definitions.
// Workflow: docs/hud.md. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const fails=[];const bad=m=>fails.push(m);

// ---- the panel registry ---------------------------------------------------------------------------------------------------
const {HUD_PANELS}=await imp('hud/index.js');
const ids=new Set(),orders=new Set();
for(const p of HUD_PANELS){
  const who=`panel '${p.id}'`;
  if(typeof p.id!=='string'||!p.id)bad('a panel has no id');
  if(ids.has(p.id))bad(`duplicate panel id '${p.id}'`);ids.add(p.id);
  if(!Number.isFinite(p.order))bad(`${who} has no numeric order`);
  else{if(orders.has(p.order))bad(`${who} repeats order ${p.order}`);orders.add(p.order)}
  if(typeof p.visible!=='function')bad(`${who} has no visible(ctx)`);
  if(typeof p.draw!=='function')bad(`${who} has no draw(g,ctx)`);
  for(const k of Object.keys(p))if(!['id','order','visible','draw'].includes(k))bad(`${who} has unknown field '${k}'`);
}
for(let i=1;i<HUD_PANELS.length;i++)if(HUD_PANELS[i-1].order>HUD_PANELS[i].order)bad('HUD_PANELS is not sorted by order');
const dir=resolve(root,'src/hud');
const SUPPORT=new Set(['index.js','dom.js']);
for(const f of readdirSync(dir)){
  if(!f.endsWith('.js')||SUPPORT.has(f))continue;
  const text=readFileSync(join(dir,f),'utf8');
  if(!readFileSync(join(dir,'index.js'),'utf8').includes(`'./${f}'`))bad(`src/hud/${f} is not imported by src/hud/index.js`);
  if(/from\s+['"][./]*\/?game\.js['"]/.test(text))bad(`src/hud/${f} imports game.js; read the game through the ctx argument`);
}

// ---- drawHUD stays a loop -------------------------------------------------------------------------------------------------
const game=readFileSync(resolve(root,'src/game.js'),'utf8');
const at=game.indexOf('function drawHUD(');
if(at<0)bad('src/game.js has no drawHUD');
else{
  // the body ends at the matching closing brace
  let depth=0,i=game.indexOf('{',at),end=i;
  for(;i<game.length;i++){const ch=game[i];if(ch==='{')depth++;else if(ch==='}'&&--depth===0){end=i;break}}
  const body=game.slice(game.indexOf('{',at),end+1);
  const lines=body.split('\n').length;
  if(lines>6)bad(`drawHUD is ${lines} lines: it should only loop over the registry (move drawing into src/hud/)`);
  for(const re of [/\bsetText\s*\(/,/\bsetHTML\s*\(/,/\bsetW\s*\(/,/\bfillText\s*\(/,/\bfillRect\s*\(/,/\bstrokeRect\s*\(/,/\bdrawImage\s*\(/,/\.classList\./,/\$\s*\(\s*['"]/,/\.textContent\s*=/,/\.innerHTML\s*=/,/\.style\./])
    if(re.test(body))bad(`drawHUD draws inline (${re}): put it in a panel in src/hud/`);
  if(!/drawHudPanels\s*\(/.test(body))bad('drawHUD no longer calls the registry (drawPanels)');
}
if(/\bfunction\s+drawMap\s*\(/.test(game))bad('src/game.js defines drawMap again: the minimap is the panel src/hud/map.js');

// ---- the achievement table --------------------------------------------------------------------------------------------------
const {ACHIEVEMENTS,ACH_LINE}=await imp('achievements.js');
for(const [key,a] of Object.entries(ACHIEVEMENTS)){
  if(a.id!==key)bad(`achievement '${key}' has id '${a.id}'`);
  if(typeof a.title!=='string'||!a.title)bad(`achievement '${key}' has no title`);
  if(typeof a.desc!=='string'||!a.desc)bad(`achievement '${key}' has no desc`);
}
for(const id of ACH_LINE)if(!ACHIEVEMENTS[id])bad(`ACH_LINE names '${id}', which is not in the table`);
if(/\bACH_DEFS\b/.test(game))bad('src/game.js has its own ACH_DEFS; definitions live in src/achievements.js');
if(/function\s+achieve\s*\(\s*id\s*,/.test(game))bad('achieve(id,title,desc) takes its text from the table: use achieve(id)');
function walk(d,out=[]){for(const e of readdirSync(d,{withFileTypes:true})){const p=join(d,e.name);if(e.isDirectory())walk(p,out);else if(p.endsWith('.js'))out.push(p)}return out}
let calls=0;
for(const f of walk(resolve(root,'src'))){
  if(f.endsWith('classic.js'))continue;
  const text=readFileSync(f,'utf8');
  for(const m of text.matchAll(/\bachieve(?:Room)?\(\s*(['"`])([^'"`]*)\1/g)){
    calls++;
    if(!ACHIEVEMENTS[m[2]])bad(`${f.slice(root.length+1)}: achieve('${m[2]}') is not in src/achievements.js`);
  }
  // a call with a computed id is allowed only where the ids are listed beside it
  for(const m of text.matchAll(/\bachieve(?:Room)?\(\s*([^'"`)\s][^)]*)\)/g)){
    if(/^(id|archiveRun)\b/.test(m[1])||/function/.test(text.slice(Math.max(0,m.index-9),m.index)))continue;
    bad(`${f.slice(root.length+1)}: achieve(${m[1]}) uses a computed id; call achieve('literal') or list the ids here`);
  }
}

if(fails.length){console.error('hud_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`hud_check ok: ${HUD_PANELS.length} HUD panels (${HUD_PANELS.map(p=>p.id).join(', ')}), ${Object.keys(ACHIEVEMENTS).length} achievements, ${calls} literal achieve calls`);
