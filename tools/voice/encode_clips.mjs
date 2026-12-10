// node tools/voice/encode_clips.mjs <source-dir> [ffmpeg-path]
// Encodes <source-dir>/<speaker>/<id>.wav into voice/<speaker>/<id>.ogg (mono Ogg Opus, 32 kbps, voip).
// Per clip: trims leading/trailing silence (keeps ~50 ms padding; mid-line pauses are left alone), then two-pass loudnorm to -16 LUFS, TP -1.5.
// (Clips too short for an integrated-loudness reading, under ~0.4 s, are peak-normalized to -3 dBFS instead.)
// Only ids that src/voice-lines.js marks flags 0 are encoded; other wavs are reported and skipped.
import {readdirSync,mkdirSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const src=process.argv[2],ff=process.argv[3]||'ffmpeg';
if(!src){console.error('usage: node tools/voice/encode_clips.mjs <source-dir> [ffmpeg-path]');process.exit(1)}
const {VOICE_LINES}=await import(pathToFileURL(resolve(root,'src/voice-lines.js')).href);
// silenceremove at the start, reverse, again (= the end), reverse back; start_silence keeps the padding.
const TRIM='silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05:detection=peak,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05:detection=peak,areverse';
const LN='I=-16:TP=-1.5:LRA=11';
const run=a=>spawnSync(ff,a,{encoding:'utf8',maxBuffer:1<<26});
let n=0;const skipped=[];
for(const spk of readdirSync(src)){
  const dir=join(src,spk);if(!statSync(dir).isDirectory())continue;
  for(const f of readdirSync(dir)){
    if(!f.endsWith('.wav'))continue;
    const id=f.slice(0,-4),e=VOICE_LINES[id];
    if(!e||e[0]!==spk||e[2]!==0){skipped.push(spk+'/'+id);continue}
    const inp=join(dir,f),out=resolve(root,'voice',spk,id+'.ogg');
    mkdirSync(dirname(out),{recursive:true});
    const p1=run(['-hide_banner','-nostdin','-i',inp,'-af',`${TRIM},loudnorm=${LN}:print_format=json`,'-f','null','-']);
    const j=p1.stderr.slice(p1.stderr.lastIndexOf('{'),p1.stderr.lastIndexOf('}')+1);
    let m;try{m=JSON.parse(j)}catch{console.error('loudnorm analysis failed: '+id);process.exit(1)}
    let ln;
    if(isFinite(parseFloat(m.input_i)))ln=`loudnorm=${LN}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
    else{ // clips under ~0.4 s have no integrated loudness: peak-normalize to -3 dBFS instead
      const v=run(['-hide_banner','-nostdin','-i',inp,'-af',TRIM+',volumedetect','-f','null','-']).stderr.match(/max_volume: (-?[\d.]+) dB/);
      ln='volume='+(-3-parseFloat(v[1])).toFixed(2)+'dB';
    }
    const p2=run(['-hide_banner','-nostdin','-y','-i',inp,'-af',`${TRIM},${ln}`,'-ac','1','-c:a','libopus','-b:a','32k','-application','voip',out]);
    if(p2.status!==0){console.error('encode failed: '+id+'\n'+p2.stderr);process.exit(1)}
    n++;
  }
}
console.log(`encoded ${n} clips into voice/`+(skipped.length?`; skipped (not flags 0): ${skipped.join(', ')}`:''));
