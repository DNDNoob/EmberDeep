// node tools/glitch_park_test.mjs  -- the Act 4 Frozen Frame's park (src/glitch-park.js), headless: the set builds, you can walk,
// the people play in the sunny park and run in the burning one, trees come down near you, the second visit puts you back where
// you left, and the made-up sound schedules without errors. Runs in plain Node (no browser): canvas, WebGL and audio are stubs.
import {build} from 'esbuild';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');

// a do-nothing stand-in that accepts any property read, call or construction
const stub=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='then'?undefined:stub(),apply:()=>stub(),construct:()=>stub(),set:()=>true});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},ellipse(){},fill(){},set fillStyle(v){}})})};
globalThis.window=globalThis;
// enough of Web Audio to schedule every node the park makes
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
let nodes=0;
const node=()=>{nodes++;return {connect(){},disconnect(){},start(){},stop(){},gain:param(),frequency:param(),Q:param(),pan:param(),type:'',buffer:null,loop:false}};
const ac={currentTime:0,sampleRate:8000,destination:node(),createGain:node,createBiquadFilter:node,createOscillator:node,createBufferSource:node,createStereoPanner:node,
  createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)})};

const out=mkdtempSync(resolve(tmpdir(),'park-'));
const r=await build({entryPoints:[root+'/src/glitch-park.js'],bundle:true,format:'esm',platform:'node',write:false,logLevel:'silent'});
writeFileSync(out+'/park.mjs',r.outputFiles[0].text);
const {createGlitchPark,PARK_GLITCH_DEPTH}=await import(pathToFileURL(out+'/park.mjs').href);

let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
let renders=0;
const renderer={compileAsync:()=>Promise.resolve(),getSize:v=>v.set(1280,720),setRenderTarget(){},render(){renders++}};
const PARK=createGlitchPark(renderer,{audio:()=>ac,sfx(){}});
const NO={mx:0,my:0,lx:0,ly:0,jump:false,sprint:false,crouch:false};
const run=(secs,inp)=>{for(let i=0;i<Math.round(secs*60);i++){PARK.step(1/60,inp||NO);PARK.render()}};

ok(PARK_GLITCH_DEPTH===26,'the park starts at floor 26, the first floor of Act 4');
PARK.warm();
ok(!PARK.active,'nothing shows until it starts');

// ---- the sunny park ----
PARK.start('park');
const S=PARK.scene,find=n=>{const a=[];S.traverse(o=>{if(o.isSprite)a.push(o)});return a};
ok(PARK.active&&PARK.mode==='park','the sunny park starts');
const sprites=find();ok(sprites.length>100&&sprites.every(s=>!s.visible),'no fire or smoke in the sunny park ('+sprites.length+' sprites hidden)');
const s0=PARK.state;
run(1.5,{...NO,my:-1});
const s1=PARK.state;
ok(Math.hypot(s1.x-s0.x,s1.z-s0.z)>3,'you can walk around the park: '+Math.hypot(s1.x-s0.x,s1.z-s0.z).toFixed(2)+' m in 1.5 s');
run(1,{...NO,lx:1});ok(Math.abs(PARK.state.yaw-s1.yaw)>0.5,'you can turn');
PARK.look(0.3,0.2);ok(Math.abs(PARK.state.yaw-s1.yaw)>0.8,'mouse look turns you');
ok(renders>100,'it draws every frame');
run(30,{...NO,my:-1,sprint:true});
const far=PARK.state;ok(Math.hypot(far.x,far.z)<=30.01,'the park has an edge you cannot walk past: '+Math.hypot(far.x,far.z).toFixed(2));
ok(nodes>40,'the sunny park has its own sound ('+nodes+' audio nodes)');
const left=PARK.state;
PARK.stop();ok(!PARK.active,'the buzz pulls you out');

// ---- the burning park ----
nodes=0;
PARK.start('burn');
const b0=PARK.state;
ok(Math.hypot(b0.x-left.x,b0.z-left.z)<0.01&&Math.abs(b0.yaw-left.yaw)<1e-6,'the second visit puts you back where you left the park');
ok(sprites.every(s=>s.visible),'fires and smoke burn everywhere');
const ppl=PARK.cast.people;
const p0=ppl.map(g=>g.position.clone());
run(1);
const moved=ppl.filter((g,i)=>g.position.distanceTo(p0[i])>2.5).length;
ok(moved>=ppl.length-1,`people run (${moved} of ${ppl.length} ran more than 2.5 m in a second)`);
const fallen=()=>PARK.cast.trees.filter(g=>g.quaternion.w<0.9).length;
run(4);
ok(fallen()===2,'two trees near you come down ('+fallen()+' down)');
ok(nodes>150,'the burning park screams and crackles ('+nodes+' audio nodes)');
PARK.hush(true);PARK.hush(false);
PARK.stop();
// ---- the next floor starts fresh ----
PARK.forget();PARK.start('park');ok(Math.hypot(PARK.state.x,PARK.state.z-9.8)<0.01,'a new freeze starts back on the path');
ok(fallen()===0,'the trees stand again in the sunny park');PARK.stop();
// without sound
const quiet=createGlitchPark(renderer,{audio:()=>null});quiet.start('burn');for(let i=0;i<60;i++)quiet.step(1/60,NO);quiet.stop();ok(true,'a muted game runs the park without sound');
console.log(fails?fails+' failed':'all passed');process.exit(fails?1:0);
