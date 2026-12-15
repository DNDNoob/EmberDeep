// node tools/voice/voice_check.mjs  -- static check that NPC dialogue is wired for voice (src/npc-voice.js). No browser.
// Fails when: src/voice-lines.js is stale against tools/voice/voice-lines.json; a catalog speaker has no voice description in
// tools/voice/voices.json (the live voice server builds doorsim.<speaker> from it); a `speaker:'name'` literal passed to speak/sayText
// is not a known speaker; or a boss's intro/taunt is passed to speak() (narration that is not a catalog line goes through sayKnown,
// so it stays silent instead of reaching the live server with no voice). Run by tools/room_check.mjs.
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,relative} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const fails=[];const bad=m=>fails.push(m);
const read=f=>readFileSync(resolve(root,f),'utf8');
const walk=d=>readdirSync(resolve(root,d)).flatMap(f=>{const p=d+'/'+f;return statSync(resolve(root,p)).isDirectory()?walk(p):p.endsWith('.js')?[p]:[]});

const {lines}=JSON.parse(read('tools/voice/voice-lines.json'));
const {voices}=JSON.parse(read('tools/voice/voices.json'));
const {VOICE_LINES}=await import(pathToFileURL(resolve(root,'src/voice-lines.js')).href);
const flag=l=>l.dynamic?1:l.currently_voiced==='other'?2:0;
if(Object.keys(VOICE_LINES).length!==lines.length)bad('src/voice-lines.js is stale: run node tools/voice/build_catalog.mjs');
for(const l of lines){const e=VOICE_LINES[l.id];if(!e||e[0]!==l.speaker||e[1]!==l.text||e[2]!==flag(l))bad(`src/voice-lines.js is stale at ${l.id}: run node tools/voice/build_catalog.mjs`)}
const ids=new Set();for(const l of lines){if(ids.has(l.id))bad('voice line id used twice: '+l.id);ids.add(l.id)}
const speakers=new Set(lines.map(l=>l.speaker));
for(const s of speakers)if(!voices[s])bad(`speaker '${s}' has lines but no voice description in tools/voice/voices.json`);
for(const s of Object.keys(voices))if(!speakers.has(s))bad(`voices.json describes '${s}' but no line uses it`);

for(const f of walk('src')){
  if(f==='src/voice-lines.js')continue;
  const src=read(f);
  for(const m of src.matchAll(/\b(?:speak|sayText|playLine|sayKnown)\([^;]*?speaker:\s*'([a-z_0-9]+)'/g))
    if(!speakers.has(m[1]))bad(`${f}: speaker '${m[1]}' is not in tools/voice/voice-lines.json / voices.json`);
  for(const m of src.matchAll(/\bspeak\(\s*D\.(intro|taunt)\b/g))bad(`${f}: speak(D.${m[1]}) sends boss narration to the live voice server; use sayKnown`);
}
// inside a door room, placed voices are heard from the room's walker (the maze position stays at the door), with the room's facing
{
  const {roomListener}=await import(pathToFileURL(resolve(root,'src/npc-voice.js')).href);
  const pan=(L,x,z)=>{const dx=x-L.x,dz=z-L.z,d=Math.hypot(dx,dz);return (dx*-Math.sin(L.yaw)+dz*Math.cos(L.yaw))/d};
  if(roomListener(null)!==null||roomListener({})!==null)bad('roomListener: a room without a walker must give no listener');
  const L=roomListener({walker:{b:{x:-1,z:-9}},yaw:0});
  if(L?.x!==-1||L?.z!==-9)bad('roomListener: the listener must stand where the room walker stands');
  else if(Math.abs(pan(L,2,-9)-1)>1e-9||Math.abs(pan(L,-1,-15))>1e-9)bad('roomListener: facing -z, a voice to the right must pan right and one ahead must pan center');
  const T=roomListener({walker:{b:{x:0,z:0}},yaw:Math.PI/2});
  if(Math.abs(pan(T,0,3)-1)>1e-9)bad('roomListener: turned to +x, a voice at +z must be on the right');
  if(!/listener:\(\)=>\(ROOMS\.active&&npcVoice\.roomListener\(ROOMS\.state\(\)\)\)/.test(read('src/game.js')))
    bad('src/game.js: initNpcVoice must hear from the room walker (npcVoice.roomListener) while a door room is active');
}
if(fails.length){console.error('voice_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`voice_check ok: ${lines.length} lines, ${speakers.size} speakers`);
