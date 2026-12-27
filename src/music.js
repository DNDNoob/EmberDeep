/* ---------- music channel: streamed tracks under the synthesized sound ----------
   Tracks live in music/*.ogg next to index.html (60 s ACE-Step loops, fetched lazily). Add more by adding URLs to MUSIC_TRACKS (below, or from anywhere before the floor
   loads: MUSIC_TRACKS.moss.push('audio/moss1.ogg') or __game.music.register('moss',[...])). With every list empty this module
   does nothing per frame and creates no nodes beyond three idle gains.

   Graph:  sfxBus ------------------------\
           ambience bus -> ambBus ---------+--> master -> destination
           voices -> duck -> musicBus -----/
   master is the mute switch (game.js). The three buses carry the Music / Effects / Ambience sliders (persisted, 0..1).

   WHICH TRACK A FLOOR GETS (same order as ambience.js; the first key with at least one URL wins)
     1. F.music     an explicit key a floor may set
     2. F.kind      'cave' and 'cavern' -> hollow, 'dark' -> blackhush, 'forest' -> forest, 'glass' -> The Glimmer Veins ('back' = Humming Rooms: always silent)
     3. F.biome.name  the biome's own key (BIOME_KEY below) or the biome name itself, e.g. 'The Rustworks'
   The walkable lobby (game state 'title': menu room, archives, lift ride) plays 'lobby', and 'elevator' while riding the lift down (info.lift); a chase plays 'chase' if it has tracks, otherwise ducks the floor track by CHASE_DUCK_DB.
   Silent: strange-door rooms (except those in ROOM_KEY, e.g. the still wood, which plays 'stillwood' via info.room), the Humming Rooms, dead. Paused: lowered. A voice-chat peer talking ducks by VOICE_DUCK_DB.
   Each list holds one or more URLs; one is picked at random when the track starts. Tracks loop. */
import {clampMM as clamp} from './lib/math.js';
import {ROOM_MUSIC} from './door-rooms/index.js';
export const MUSIC_TRACKS={lobby:['music/lobby-1.ogg','music/lobby-2.ogg'],elevator:['music/elevator-1.ogg','music/elevator-2.ogg'],stonework:['music/stonework-1.ogg','music/stonework-2.ogg'],moss:['music/moss-1.ogg','music/moss-2.ogg'],cinder:['music/cinder-1.ogg','music/cinder-2.ogg'],
  frost:['music/frost-1.ogg','music/frost-2.ogg'],hollow:['music/hollow-1.ogg','music/hollow-2.ogg'],blackhush:['music/blackhush-1.ogg','music/blackhush-2.ogg'],chase:['music/chase-1.ogg','music/chase-2.ogg'],
  'The Bone Galleries':['music/bones-1.ogg','music/bones-2.ogg'],'The Rustworks':['music/rust-1.ogg','music/rust-2.ogg'],'The Glimmer Veins':['music/glimmer-1.ogg','music/glimmer-2.ogg'],forest:['music/forest-1.ogg','music/forest-2.ogg'],
  // the still wood: the sparsest, quietest of the existing loops (a few bright, slow notes), re-used rather than a new file
  stillwood:['music/glimmer-1.ogg']};
// strange-door rooms are silent unless listed here (room kind -> track key)
const ROOM_KEY=ROOM_MUSIC;   // declared per room (door-rooms/*.js, `music`)
const BIOME_KEY={'The Old Stonework':'stonework','Mossgrown Halls':'moss','Cinder Warrens':'cinder','The Frostvault':'frost','The Dark Forest':'forest'};
const KIND_KEY={cave:'hollow',cavern:'hollow',dark:'blackhush',forest:'forest',glass:'The Glimmer Veins',meadow:'stillwood'};
export const DEFAULT_VOL={music:0.35,sfx:1,ambience:1,voices:1,mic:1,npc:1};   // npc: spoken NPC lines (npc-voice.js)
// friends' voices and your own mic live in voice.js; they are kept here so every volume persists and syncs the same way
export const VOL_MAX={mic:2};
const vmax=k=>VOL_MAX[k]||1;
let volHook=null;
export function onVolumes(fn){volHook=fn;if(fn)fn({...vol})}
const FADE_TAU=1.0;           // seconds; 3 tau is the ~3 s crossfade
const DUCK_TAU=0.35,CHASE_DUCK_DB=-6,VOICE_DUCK_DB=-8,PAUSE_LEVEL=0.35,CHASE_HOLD=2.5,DIE_AFTER=4.2;
const db=x=>Math.pow(10,x/20);

let ac=null,mst=null,musicBus=null,sfxBus=null,ambBus=null,npcBus=null,duck=null,store=null;
const vol={...DEFAULT_VOL},voices=new Map(),bufs=new Map(),failed=new Set();
let chaseT=0,lastKey=null,duckNow=1,over=null,lastInfo={};

export function resolveMusicKey(F){
  const has=k=>k&&MUSIC_TRACKS[k]&&MUSIC_TRACKS[k].length;
  if(!F)return null;
  if(F.back||F.kind==='back')return null;
  if(F.music==='silent')return null;   // a floor that brings its own music (a boss arena)
  if(has(F.music))return F.music;
  const k=F.kind&&KIND_KEY[F.kind];if(has(k))return k;
  const n=F.biome&&F.biome.name,b=n&&BIOME_KEY[n];if(has(b))return b;
  return has(n)?n:null;
}

// load the persisted volumes (call once at startup so the sliders can show them before audio starts)
export function useStore(storage){
  store=storage||null;
  for(const k of Object.keys(vol)){const v=store?+store.get('vol.'+k,DEFAULT_VOL[k]):DEFAULT_VOL[k];vol[k]=isFinite(v)?clamp(v,0,vmax(k)):DEFAULT_VOL[k]}
}
export function initMusic(ctx,master,storage){
  teardown();ac=ctx;if(storage)useStore(storage);mst=master;
  try{
    musicBus=ac.createGain();sfxBus=ac.createGain();ambBus=ac.createGain();npcBus=ac.createGain();duck=ac.createGain();
    duck.connect(musicBus);for(const g of[musicBus,sfxBus,ambBus,npcBus])g.connect(master);
    apply();
  }catch(e){ac=null}
  return {music:musicBus,sfx:sfxBus,ambience:ambBus,npc:npcBus};
}
function teardown(){for(const v of voices.values())kill(v);voices.clear();ac=null}
function apply(){if(!ac)return;const t=ac.currentTime;musicBus.gain.setTargetAtTime(vol.music,t,0.03);sfxBus.gain.setTargetAtTime(vol.sfx,t,0.03);ambBus.gain.setTargetAtTime(vol.ambience,t,0.03);npcBus.gain.setTargetAtTime(vol.npc,t,0.03)}
export function getVolumes(){return {...vol}}
export function setVolumes(o){
  for(const k of Object.keys(vol))if(o&&o[k]!=null&&isFinite(+o[k])){vol[k]=clamp(+o[k],0,vmax(k));if(store)store.set('vol.'+k,vol[k])}
  apply();if(volHook)volHook({...vol});
}

function load(url){
  if(bufs.has(url))return bufs.get(url);
  // opened straight from disk (file://) browsers refuse fetch: stay silent instead of logging errors
  if(location.protocol==='file:'){failed.add(url);const p=Promise.resolve(null);bufs.set(url,p);return p}
  const p=fetch(url).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no)))
    .catch(e=>{failed.add(url);console.warn('music: could not load',url,e&&e.message||e);return null});
  bufs.set(url,p);return p;
}
function voiceFor(key){
  let v=voices.get(key);if(v)return v;
  const list=MUSIC_TRACKS[key],url=list[(Math.random()*list.length)|0];
  v={key,url,g:ac.createGain(),src:null,target:0,idle:0,dead:false};v.g.gain.value=0;v.g.connect(duck);voices.set(key,v);
  load(url).then(buf=>{
    if(v.dead||!buf)return;
    const s=ac.createBufferSource();s.buffer=buf;s.loop=true;s.connect(v.g);s.start();v.src=s;
  });
  return v;
}
function kill(v){v.dead=true;try{v.src&&v.src.stop()}catch(e){}try{v.src&&v.src.disconnect()}catch(e){}try{v.g.disconnect()}catch(e){}}
function setTarget(v,t){if(v.target===t)return;v.target=t;v.g.gain.setTargetAtTime(t,ac.currentTime,FADE_TAU)}

/* called once per frame. info: {state,F,chasing,nearest,inRoom,voiceActive,lift} */
export function updateMusic(dt,info){
  if(!ac||!duck)return;
  info=over?Object.assign({},info,over):info||{};lastInfo=info;dt=clamp(dt||0,0,0.25);
  try{
    const s=info.state,F=info.F;
    let key=null,floorKey=null;
    if(s==='title')key=info.organ?null:info.lift&&MUSIC_TRACKS.elevator.length?'elevator':MUSIC_TRACKS.lobby.length?'lobby':null;
    else if(s==='dead')key=null;
    else if(info.inRoom||s==='room'){const k=ROOM_KEY[info.room];key=k&&MUSIC_TRACKS[k]&&MUSIC_TRACKS[k].length?k:null}
    else{
      floorKey=resolveMusicKey(F);key=floorKey;
      if(info.chasing>0&&s==='play')chaseT=CHASE_HOLD;else chaseT=Math.max(0,chaseT-dt);
      if(chaseT>0&&!(F&&F.back)&&MUSIC_TRACKS.chase.length)key='chase';
    }
    lastKey=key;
    if(!key&&!voices.size)return;                    // nothing registered / nothing playing: free
    if(key)voiceFor(key);                            // creates + loads lazily
    for(const v of voices.values()){
      if(v.key===key&&!failed.has(v.url)){v.idle=0;setTarget(v,1)}
      else{setTarget(v,0);v.idle+=dt;if(v.idle>DIE_AFTER){kill(v);voices.delete(v.key)}}
    }
    let d=1;
    if(s==='pause')d*=PAUSE_LEVEL;
    if(chaseT>0&&key&&key!=='chase')d*=db(CHASE_DUCK_DB);
    if(info.voiceActive)d*=db(VOICE_DUCK_DB);
    if(d!==duckNow){duckNow=d;duck.gain.setTargetAtTime(d,ac.currentTime,DUCK_TAU)}
  }catch(e){console.warn('music',e)}
}

/* ---------- debug hook (window.__game.music) ---------- */
export const music={
  tracks:MUSIC_TRACKS,resolve:resolveMusicKey,
  register(key,urls){MUSIC_TRACKS[key]=[].concat(urls);return MUSIC_TRACKS[key]},
  setVolumes,getVolumes,
  override(o){over=o||null},                       // test hook: merged into every frame's info
  get key(){return lastKey},
  get ducking(){return duckNow},
  get master(){return mst},get bus(){return musicBus},get sfxBus(){return sfxBus},get ambienceBus(){return ambBus},
  get duckGain(){return duck?duck.gain.value:null},
  get voices(){return [...voices.values()].map(v=>({key:v.key,url:v.url,playing:!!v.src,gain:v.g.gain.value,target:v.target}))},
  get playing(){for(const v of voices.values())if(v.src&&v.g.gain.value>0.01)return v.key;return null},
};
