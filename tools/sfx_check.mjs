// node tools/sfx_check.mjs  -- static check of the sound effects table (src/sfx.js, src/sfx/). No browser.
// Fails when: src/game.js gains a sound switch (a `function sfx(`, or its own `function tone(`/`noise(` synth); any file outside src/sfx.js defines the
// tone/noise primitives; a sound name is defined twice or has a malformed step (t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when));
// any sfx('name') / o.snd('name') literal, or a creature's `sound:'name'`, is not in the table; or a file writes a NEW inline sequence of two or
// more consecutive tone()/noise() calls (name it in src/sfx/<feature>.js instead). The LEGACY list below is the inline sequences still left;
// it may only shrink: lower the count when you convert one. src/ambience.js (beds), src/music.js (soundtrack) and src/classic.js are separate systems.
// Workflow: docs/sound.md ("Adding a sound"). Run by tools/room_check.mjs.
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,relative} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const fails=[];const bad=m=>fails.push(m);
const read=f=>readFileSync(resolve(root,f),'utf8');
const walk=d=>readdirSync(resolve(root,d)).flatMap(f=>{const p=d+'/'+f;return statSync(resolve(root,p)).isDirectory()?walk(p):p.endsWith('.js')?[p]:[]});

// Inline sequences left in files that own a private synth or are not worth a table entry yet: file -> how many sequences (2+ consecutive calls).
// glitch-park.js synthesizes its own crowd on its own graph (its noise() is a local helper with another signature), so it is not counted.
const LEGACY={};
const SKIP=new Set(['src/classic.js','src/ambience.js','src/music.js','src/sfx.js','src/glitch-park.js']);

const {SOUNDS,SOUND_GROUPS}=await import(pathToFileURL(resolve(root,'src/sfx/index.js')).href).catch(e=>{bad('src/sfx/index.js does not load: '+e.message);return{}});
const names=new Set();
if(SOUND_GROUPS){
  for(const [group,table] of Object.entries(SOUND_GROUPS)){
    if(!existsFile(`src/sfx/${group}.js`))bad(`sound group '${group}' has no file src/sfx/${group}.js`);
    for(const [name,def] of Object.entries(table)){
      if(names.has(name))bad(`sound '${name}' is defined twice (second time in src/sfx/${group}.js)`);
      names.add(name);
      if(!/^[a-z][A-Za-z0-9]*$/.test(name))bad(`sound '${name}': names are camelCase letters and digits`);
      if(typeof def==='function')continue;
      if(!Array.isArray(def)||!def.length){bad(`sound '${name}' (${group}): a sound is a non-empty list of t()/n() steps or a function`);continue}
      for(const [i,s] of def.entries()){
        const at=`sound '${name}' step ${i}`;
        if(!Array.isArray(s)||(s[0]!=='t'&&s[0]!=='n')){bad(`${at}: not a t(...) or n(...) step`);continue}
        const a=s.slice(1);
        if(a.some((v,k)=>v!==undefined&&!(k===2&&s[0]==='t'?typeof v==='string':Number.isFinite(v))))bad(`${at}: arguments must be numbers (the oscillator type is a string)`);
        if(s[0]==='t'){
          if(!(a[0]>0)||!(a[1]>0))bad(`${at}: tone needs a frequency and a duration`);
          if(a[2]!==undefined&&!['sine','square','sawtooth','triangle'].includes(a[2]))bad(`${at}: oscillator type '${a[2]}'`);
          if(a[3]!==undefined&&!(a[3]>0&&a[3]<=1))bad(`${at}: volume ${a[3]} is outside 0-1`);
        }else{
          if(!(a[0]>0)||!(a[1]>0&&a[1]<=1)||!(a[2]>0))bad(`${at}: noise needs a duration, a volume 0-1 and a centre frequency`);
        }
      }
    }
  }
}
function existsFile(f){try{return statSync(resolve(root,f)).isFile()}catch{return false}}

// ---- source scan ------------------------------------------------------------------------------------------------------------
// every tone(...)/noise(...) call (also o.tone, X.noise) with its balanced argument list
function calls(src){
  const re=/(?<![\w$.])(?:[Xo]\.)?(tone|noise)\(/g;const out=[];let m;
  while((m=re.exec(src))){
    if(/function\s+$/.test(src.slice(Math.max(0,m.index-12),m.index)))continue;
    let i=m.index+m[0].length,depth=1,q=null;
    for(;i<src.length&&depth>0;i++){
      const c=src[i];
      if(q){if(c==='\\')i++;else if(c===q)q=null;continue}
      if(c==="'"||c==='"'||c==='`')q=c;else if(c==='('||c==='['||c==='{')depth++;else if(c===')'||c===']'||c==='}')depth--;
    }
    out.push({start:m.index,end:i});re.lastIndex=i;
  }
  return out;
}
// runs of calls joined by ';' (a call after `)`, else or an operator is the only conditional one, so it ends the run)
function sequences(src){
  const cs=calls(src),seq=[];let k=0;
  while(k<cs.length){
    const pre=src.slice(0,cs[k].start).replace(/\s+$/,'');
    let len=1;
    if(!/(\)|\belse|=>|[&|?:,=])$/.test(pre))while(k+len<cs.length&&/^;\s*$/.test(src.slice(cs[k+len-1].end,cs[k+len].start)))len++;
    if(len>=2)seq.push(src.slice(0,cs[k].start).split('\n').length);
    k+=len;
  }
  return seq;
}
const files=walk('src').filter(f=>!SKIP.has(f)&&!f.startsWith('src/sfx/'));   // the table files are where tone()/noise() sequences belong
const seen=new Set();
for(const f of files){
  const src=read(f);
  // the synth lives in src/sfx.js
  if(/function\s+(?:tone\s*\(\s*freq\b|noise\s*\(\s*dur\b)/.test(src))bad(`${f} defines its own tone()/noise() synth: use src/sfx.js (import {tone,noise,sfx} from './sfx.js')`);
  if(/function\s+sfx\s*\(/.test(src))bad(`${f} defines sfx(): the named sounds live in src/sfx/ (docs/sound.md)`);
  if(f==='src/game.js'&&/\bswitch\s*\(\s*n\s*\)\s*\{\s*case\s+'(?:shipWarning|pick|gem|key|hurt)'/.test(src))bad('src/game.js has a sound switch: add the sound to src/sfx/<feature>.js');
  // names used
  for(const m of src.matchAll(/(?<![\w$])(?:[\w$]+\.)?(?:sfx|snd)\(\s*'([^']*)'/g)){
    seen.add(m[1]);
    if(!names.has(m[1]))bad(`${f}:${src.slice(0,m.index).split('\n').length} plays sound '${m[1]}', which is not in src/sfx/`);
  }
  for(const m of src.matchAll(/\bsound:\s*'([^']*)'/g)){
    if(!names.has(m[1]))bad(`${f}:${src.slice(0,m.index).split('\n').length} sound:'${m[1]}' is not in src/sfx/`);
  }
  // inline sequences
  const seq=sequences(src),allow=LEGACY[f]||0;
  if(seq.length>allow)bad(`${f} has ${seq.length} inline tone()/noise() sequences (lines ${seq.join(', ')}; allowed ${allow}): name the sound in src/sfx/<feature>.js and play it with sfx('name')`);
  else if(seq.length<allow)bad(`${f} has ${seq.length} inline sequences but LEGACY allows ${allow}: lower the count in tools/sfx_check.mjs`);
}
for(const f of Object.keys(LEGACY))if(!files.includes(f))bad(`stale LEGACY row ${f}`);
// a sound nobody plays is fine (it may be played by name from data), but a typo in a table file is not: list every group file in the index
for(const f of readdirSync(resolve(root,'src/sfx'))){
  if(!f.endsWith('.js')||f==='index.js'||f==='steps.js')continue;
  if(!/index\.js/.test(f)&&!read('src/sfx/index.js').includes(`'./${f}'`))bad(`src/sfx/${f} is not imported by src/sfx/index.js`);
}
if(fails.length){console.error('sfx_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`sfx_check ok: ${names.size} named sounds in ${Object.keys(SOUND_GROUPS).length} groups, ${seen.size} played by literal name, ${Object.values(LEGACY).reduce((a,b)=>a+b,0)} legacy inline sequences`);
