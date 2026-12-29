// Bundles src/game.js with Three.js and inlines it into one self-contained index.html
import {build} from 'esbuild';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {GLITCHES} from './src/glitches/index.js';
import {parseCredits} from './src/credits.js';
// version hash of the kit sources: keys the baked-mesh cache (IndexedDB) so a changed kit or recipe never loads stale meshes
const kitInputs=readdirSync('src').filter(f=>/^(npc_|sculpt).*\.js$/.test(f)||f==='nature.js'||f==='anthro.js'||f==='ansur2_stats.json').sort();
// the shared helpers in src/lib feed the kit (rng, math), so a change there invalidates baked meshes too
const libInputs=readdirSync('src/lib').filter(f=>f.endsWith('.js')).sort().map(f=>'lib/'+f);
kitInputs.push(...libInputs);
// stillwoodProp's bake recipes (kinds, seeds, palettes) live in src/assets/props.js, so a change there invalidates baked meshes too
kitInputs.push('assets/props.js');
// '\r' is skipped so a CRLF (Windows) checkout hashes the same as an LF one, and builds the same page
let kh=2166136261;for(const f of kitInputs)for(const c of readFileSync('src/'+f,'utf8')){if(c==='\r')continue;kh^=c.charCodeAt(0);kh=Math.imul(kh,16777619)}
const KIT_HASH=(kh>>>0).toString(36);
const dev=process.argv.includes('--dev');
const credits=parseCredits(readFileSync('CREDITS.md','utf8'));
const glitchClips=Object.fromEntries(GLITCHES.map(({id,archive})=>{
  const path=archive.clip;
  const clip=readFileSync(path);
  if(!clip.length)throw new Error(`Glitch Archive clip is empty: ${path}`);
  return [id,`data:video/webm;base64,${clip.toString('base64')}`];
}));
const shipVoice=Object.fromEntries(readdirSync('src/art/ship-voice').filter(file=>file.endsWith('.mp3')).map(file=>[
  file.slice(0,-4),readFileSync('src/art/ship-voice/'+file).toString('base64')
]));
// the journal's two handwriting fonts (src/journal/fonts.js)
const journalFonts={JournalTitle:'homemade-apple',JournalHand:'satisfy'};
for(const [family,name] of Object.entries(journalFonts))journalFonts[family]=readFileSync(`src/journal/fonts/${name}-latin-400-normal.woff2`).toString('base64');
// the AI worker (src/ai/worker.js) is bundled on its own and inlined as a string; local-ai.js starts it from a blob URL
const aiWorker=(await build({entryPoints:['src/ai/worker.js'],bundle:true,format:'esm',minify:!dev,write:false,target:'es2022',legalComments:'none'})).outputFiles[0].text;
// the island's landform worker (src/island/land-worker.js), inlined the same way
const landWorker=(await build({entryPoints:['src/island/land-worker.js'],bundle:true,format:'iife',minify:!dev,write:false,target:'es2020',legalComments:'none'})).outputFiles[0].text;
// the Aritor door room's city plan worker (src/aritor/plan-worker.js), the same way
const aritorWorker=(await build({entryPoints:['src/aritor/plan-worker.js'],bundle:true,format:'iife',minify:!dev,write:false,target:'es2020',legalComments:'none'})).outputFiles[0].text;
const r=await build({entryPoints:['src/game.js'],bundle:true,format:'iife',minify:!dev,write:false,target:'es2020',legalComments:'none',
  define:{__KIT_HASH__:JSON.stringify(KIT_HASH),__GLITCH_CLIPS__:JSON.stringify(glitchClips),__SHIP_VOICE__:JSON.stringify(shipVoice),__AI_WORKER__:JSON.stringify(aiWorker),__LAND_WORKER__:JSON.stringify(landWorker),__ARITOR_WORKER__:JSON.stringify(aritorWorker),__CREDITS__:JSON.stringify(credits),__JOURNAL_FONTS__:JSON.stringify(journalFonts)},
  alias:{'three/addons':'./node_modules/three/examples/jsm'}});
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const shell=readFileSync('src/shell.html','utf8');
const out=shell.replace('/*BUNDLE*/',()=>js);
writeFileSync('index.html',out);
console.log('index.html',(out.length/1024).toFixed(0)+' KB');
