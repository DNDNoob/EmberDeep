// Shared by the two runners of tools/scene_probe.js (scene_probe.mjs: headless with Playwright; scene_probe_gpu.mjs: a real graphics
// card with an installed browser): argument reading, running one scenario, saving shots and printing tables. No dependencies.
// `page` is anything with evaluate(fn,arg), as a Playwright page has.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function argReader(argv=process.argv){
  const value=i=>argv[i+1]!==undefined&&!argv[i+1].startsWith('--')?argv[i+1]:true;
  const arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:value(i)};
  arg.all=k=>argv.flatMap((a,i)=>a==='--'+k&&value(i)!==true?[value(i)]:[]);
  return arg;
}
export const list=v=>v&&v!==true?String(v).split(',').filter(Boolean):null;
export const breakdownOption=v=>v===true||v==='all'?true:list(v)||false;

// Starts a scenario and waits for it, printing progress lines. Partial results are fetched each time a new segment starts, so
// they survive a page that dies. Returns {result, error}; error is set when the probe failed, timed out or the page stopped answering.
export async function runProbe(page,name,options,{timeoutMs=3600000,pollMs=2000,tag=name,onPartial}={}){
  const t0=Date.now();
  let result=null,seen='',segment='',error=null;
  const fetch=async()=>{const r=await page.evaluate(n=>window.__probe.results[n],name);if(r){result=r;onPartial?.(r)}};
  try{
    await page.evaluate(([n,o])=>window.__probe.start(n,o),[name,options]);
    for(;;){
      await new Promise(ok=>setTimeout(ok,pollMs));
      const s=await page.evaluate(()=>({...window.__probe.status}));
      const line=`${s.segment} ${s.phase} ${s.progress||''}`;
      if(line!==seen){seen=line;process.stderr.write(`  [${tag} +${Math.round((Date.now()-t0)/1000)}s] ${line}\n`)}
      if(s.state!=='running'){error=s.error||null;break}
      if(s.segment!==segment){segment=s.segment;await fetch()}
      if(Date.now()-t0>timeoutMs){error=`gave up after ${Math.round(timeoutMs/1000)} s (in ${s.segment}, ${s.phase})`;break}
    }
    await fetch();
  }catch(e){error=String(e?.message||e)}
  return {result,error};
}

// writes each segment's jpeg into dir and takes it out of the result
export function saveShots(result,dir,prefix){
  for(const s of result?.segments||[])if(s.shot){
    if(dir)writeFileSync(join(dir,`${prefix}-${s.name}.jpg`),Buffer.from(s.shot.split(',')[1],'base64'));
    delete s.shot;
  }
}

const pad=(s,n)=>String(s??'-').padStart(n);
const firstLines=e=>String(e).split('\n').slice(0,3).join(' | ');
export function printScenario(name,r,seconds){
  console.log(`\n=== ${name}  (${seconds} s)  quality ${r.quality}, buffer ${r.buffer?.w}x${r.buffer?.h}, GPU timer ${r.gpuTimer}`);
  if(r.error){console.log(r.error);return}
  console.log('entry',JSON.stringify(r.entry));
  console.log('segment               update med/p95/max     submit med   total med/p95/max      gpu med   calls med/max     tris med/max       progs linked');
  for(const s of r.segments){
    if(s.error){console.log(s.name.padEnd(20),'ERROR',firstLines(s.error));continue}
    console.log(s.name.padEnd(20),pad(`${s.update?.med}/${s.update?.p95}/${s.update?.max}`,20),pad(s.submit?.med,10),pad(`${s.total?.med}/${s.total?.p95}/${s.total?.max}`,22),
      pad(s.gpu?.med,8),pad(`${s.calls?.med}/${s.calls?.max}`,13),pad(`${s.tris?.med}/${s.tris?.max}`,19),pad(s.programs,6),pad(s.programsLinked,6),s.cutShort||'');
    console.log('   ',JSON.stringify(s.note));
    printBreakdown(s);
  }
}
export function printBreakdown(s){
  if(s.breakdownError)console.log('    breakdown failed:',firstLines(s.breakdownError));
  const b=s.breakdown;if(!b)return;
  console.log('    breakdown base',b.baselineMs,'end',b.baselineEndMs,'unavailable',b.unavailable);
  for(const f of b.features)console.log('      off',f.off.padEnd(44),'saves',f.saved);
  for(const g of b.groups)console.log('      hide saves',pad(g.saved,8),g.what);
}

export const fps=s=>s?.total?.med>0?Math.round(1000/s.total.med*10)/10:null;
const METRICS=[
  ['frame ms median',s=>s.total?.med],['frame ms p95',s=>s.total?.p95],['frame ms max',s=>s.total?.max],['fps (1000/median)',fps],
  ['GPU ms median',s=>s.gpu?.med],['JS update ms median',s=>s.update?.med],['draw calls median',s=>s.calls?.med],['triangles median',s=>s.tris?.med],
];
const ENTRY=[
  ['build call ms',e=>e.previewCallMs??e.startRunMs],['ready after ms',e=>e.readyMs],['longest task ms',e=>e.longestTaskMs],
  ['first frame ms',e=>e.firstFrameMs],['programs linked',e=>e.programsLinked],
];
// one scenario across several builds: runs is [{label,result}]; the change column is the last build against the first
export function printComparison(name,runs){
  const many=runs.length>1,width=Math.max(12,...runs.map(r=>r.label.length+2));
  const row=(title,values)=>{
    const a=values[0],b=values[values.length-1];
    const change=many&&typeof a==='number'&&typeof b==='number'&&a!==0?`${b>a?'+':''}${Math.round((b-a)/a*1000)/10}%`:many?'-':'';
    console.log('  '+title.padEnd(22)+values.map(v=>pad(v,width)).join('')+pad(change,10));
  };
  const head=title=>console.log(title.padEnd(24)+runs.map(r=>pad(r.label,width)).join('')+(many?pad('change',10):''));
  const b=runs.map(r=>r.result?.buffer);
  console.log(`\n=== ${name}  quality ${runs.map(r=>r.result?.quality??'-').join('/')}, buffer ${b.map(x=>x?`${x.w}x${x.h}`:'-').join(' / ')}`);
  for(const r of runs)if(r.result?.error||r.error)console.log(`  ${r.label} FAILED: ${firstLines(r.result?.error||r.error)}`);
  head('entry');
  for(const [title,get] of ENTRY)row(title,runs.map(r=>r.result?.entry?get(r.result.entry):null));
  const segments=[...new Set(runs.flatMap(r=>(r.result?.segments||[]).map(s=>s.name)))];
  for(const seg of segments){
    const found=runs.map(r=>r.result?.segments?.find(s=>s.name===seg));
    console.log('');head(seg);
    found.forEach((s,i)=>{
      if(s?.error)console.log(`  ${runs[i].label} ERROR ${firstLines(s.error)}`);
      if(s?.cutShort)console.log(`  ${runs[i].label} CUT SHORT: ${s.cutShort}`);
    });
    for(const [title,get] of METRICS)row(title,found.map(s=>s&&!s.error?get(s):null));
    found.forEach((s,i)=>{if(s?.note)console.log(`  ${runs[i].label}: ${JSON.stringify(s.note)}`)});
    found.forEach((s,i)=>{if(s?.breakdown||s?.breakdownError){console.log('  '+runs[i].label+':');printBreakdown(s)}});
  }
}
