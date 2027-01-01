// node tools/room_check.mjs  -- static check of the strange-door registry (src/door-rooms/). No browser.
// For every registered room: required fields, a builder, an achievement list (empty = explicitly none), a door look that exists,
// every creature it declares is a Mob Archive exhibit with a glass-case model and an o.mob call, and fieldwork specs are complete.
// Also fails when src/game.js gains a kind/why comparison against a registered door kind that is not in ALLOW below, and runs dup_check, floor_check, mob_check, boss_check, mp_check, item_check, glitch_check, hud_check, sfx_check, voice_check, system_ai_check, bazaar_rules_test, gossip_test, conversation_test, listen_test, market_talk_test, aritor_talk_test, aritor_post_test, reputation_test, wanted_poster_test, aritor_ferry_test, aritor_carriage_test, aritor_village_travel_test, aritor_people_test, aritor_society_test, aritor_crime_test, aritor_hunt_test, aritor_street_party_test, aritor_self_test, aritor_threshold_test --node, aritor_trade_test, aritor_hours_test, aritor_clock_test, aritor_merchant_test, aritor_bag_test, aritor_slates_test, aritor_tidewalk_test, journal_test, leave_ask_test, compile_async_test, lobby_wing_test, bazaar_walk_test, market_animals_test, crawler_test, market_languages_test, market_stats_test, market_skills_test, market_library_test, market_quests_test, market_combat_test, market_upgrades_test, market_episodes_test, market_places_test and fabricator_local_check.
// Add new door-room logic to the room's descriptor (src/door-rooms/<id>.js) instead of branching on the kind in game.js.
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=f=>readFileSync(resolve(root,'src',f),'utf8');
const imp=f=>import(pathToFileURL(resolve(root,'src',f)).href);
const fails=[];const bad=m=>fails.push(m);

const {ROOM_DEFS,DOOR_KINDS}=await imp('door-rooms/index.js');
const {ROOM_MOBS}=await imp('room-mobs.js');
const {roomMobExhibit}=await imp('room-mob-exhibits.js');
const gameSrc=src('game.js'),roomsSrc=src('rooms.js');

// ---- game.js kind literals that are intentionally still there ------------------------------------------------------------
// Each row: a regex that matches the whole source line, why it stays, and how many lines it covers (so a new copy is caught).
const ALLOW=[
  {re:/ROOMS\.kind==='stillwood'\)\$\('tFlash'\)/,n:1,why:'Honey combat relabels the touch button; tied to the stillwood room state, no other room has an ACT mode'},
  {re:/D\.kind==='rangerOverlook'&&m\.result==='rescue'/,n:1,why:'host-side rescue reward uses RANGER_RETURN and the ranger reward sets that live in game.js'},
  {re:/D\.kind==='theater'&&room\.shared\?\.st==='crying'/,n:1,why:'host-side frame filter on theater state; needs the frame guard order in doorHostRecv'},
  {re:/D\.kind==='hamlet'&&room\.shared\?\.dead/,n:1,why:'host-side frame filter on hamlet state; needs the frame guard order in doorHostRecv'},
  {re:/res\.why==='rangerOverlook'&&res\.k==='rescue'\?'rescue'/,n:1,why:'party exit reason for the rescue, handled with the ranger reward above'},
  {re:/res\.why==='hamlet'&&res\.k==='win'&&!credit/,n:1,why:'hamlet win without a credit closes the room; credit is party state in game.js'},
  {re:/res\.why==='(rangerOverlook|moose|hamlet|bathroom|neonride|stillwood|theater|mirror)'/,n:9,why:'roomEnd outcome bodies: prizes, deaths, hearts and toasts use game.js state (P, R, wallet, die). Achievements already come from the descriptors'},
  {re:/res\.why==='fall'/,n:1,why:'roomEnd death text for the fall room'},
  {re:/ROOMS\.kind!=='mirror'/,n:1,why:'mirrorBtns drives the mirror room touch buttons from room state'},
  {re:/ROOMS\.kind==='moose'&&ROOMS\.state\(\)\?\.table/,n:1,why:'tabletop camera mode of the moose room reads room state for the pointer lock'},
];

const ids=ROOM_DEFS.map(d=>d.id);
const idAlt=ids.join('|');
const KIND_TEST=new RegExp(`(?:\\bkind|\\bwhy|\\bw|\\broom)\\s*[!=]==?\\s*'(?:${idAlt})'|\\[(?:'(?:${idAlt})',?\\s*){2,}\\]\\.includes`);
const lines=gameSrc.split('\n');
const used=ALLOW.map(()=>0);
lines.forEach((line,i)=>{
  if(/^\s*\/\//.test(line))return;
  // count every comparison on the line: each must be covered by an allow row
  const hits=line.match(new RegExp(KIND_TEST.source,'g'));
  if(!hits)return;
  const k=ALLOW.findIndex(a=>a.re.test(line));
  if(k<0)bad(`src/game.js:${i+1} compares a door kind (${hits[0].trim()}). Put the flag or hook on the room descriptor in src/door-rooms/ and read it with roomDef(kind), or add an ALLOW row in tools/room_check.mjs with a reason.`);
  else used[k]++;
});
ALLOW.forEach((a,k)=>{if(used[k]>a.n)bad(`game.js has ${used[k]} lines matching ${a.re} (allowed ${a.n}): move the new one to a descriptor`);else if(used[k]===0)bad(`stale ALLOW row ${a.re}: remove it from tools/room_check.mjs`)});

// ---- descriptors ---------------------------------------------------------------------------------------------------------
const inline=(roomsSrc.match(/const INLINE=\{([^}]*)\}/)?.[1]||'').split(',').map(s=>s.trim()).filter(Boolean);
const looksBlock=gameSrc.slice(gameSrc.indexOf('const DOOR_LOOKS={'));
const KNOWN=new Set(['id','name','loads','look','mode','action','css','fadeIn','touchUse','disguise','infinite','party','lockedExit','shareFrames','reportFrame',
  'ownLeave','ownHud','boardState','followerMode','warps','clearOnEmpty','cinematic','leaveOnAbort','relockPointer','voiceKey','mobPose','hostEvent','hint',
  'warm','music','achievements','mobs','fieldwork','build','ended','lobbyOnly','preload']);
const PARTY=new Set([undefined,'turn','once','train']);
for(const d of ROOM_DEFS){
  const at=`door room ${d.id}`;
  if(!/^[A-Za-z][A-Za-z0-9]*$/.test(d.id))bad(`${at}: id must be camelCase letters and digits`);
  if(typeof d.name!=='string'||!d.name)bad(`${at}: name is required (the sentence fragment shown for the door, e.g. 'a room behind a mirror')`);
  if(!Array.isArray(d.achievements))bad(`${at}: achievements must be an array (use [] to say the room has none)`);
  else for(const a of d.achievements)if(!a.id||!a.title||!a.desc)bad(`${at}: achievement needs id, title and desc`);
  if(!PARTY.has(d.party))bad(`${at}: party must be 'turn', 'once' or 'train' (or omitted for shared)`);
  if(typeof d.build!=='function'&&!inline.includes(d.id))bad(`${at}: needs build(ctx) or a factory in the INLINE table of src/rooms.js`);
  if(d.look&&!d.disguise&&!new RegExp(`\\n  ${d.look}:\\{`).test(looksBlock))bad(`${at}: look '${d.look}' has no DOOR_LOOKS entry in src/game.js`);
  if(d.mode&&!['look','none','walk'].includes(d.mode))bad(`${at}: mode must be 'look', 'none' or 'walk'`);
  for(const key of Object.keys(d))if(!KNOWN.has(key))bad(`${at}: unknown field '${key}' (add it to KNOWN in tools/room_check.mjs when a feature reads it)`);
  if(d.fieldwork)for(const key of ['name','photo','recording','note','objective','challenge','seed','reward','rules','sign','range'])
    if(d.fieldwork[key]===undefined)bad(`${at}: fieldwork.${key} is missing`);
  // creatures
  for(const id of d.mobs||[]){
    const spec=ROOM_MOBS[id];
    if(!spec)bad(`${at}: creature '${id}' is not in ROOM_MOBS (src/room-mobs.js)`);
    else if(spec.room!==d.id)bad(`${at}: ROOM_MOBS.${id}.room is '${spec.room}'`);
    let model=null;try{model=roomMobExhibit(id)}catch(e){bad(`${at}: exhibit model for '${id}' throws: ${e.message}`)}
    if(model&&!model.children.length)bad(`${at}: creature '${id}' has no glass-case model in src/room-mob-exhibits.js`);
    const spots=[...readdirSync(resolve(root,'src')),...readdirSync(resolve(root,'src/island')).map(f=>'island/'+f),...readdirSync(resolve(root,'src/aritor')).map(f=>'aritor/'+f)].some(f=>{if(!f.endsWith('.js')||/^(game|room-mobs|room-mob-exhibits|mob-research|news)\.js$/.test(f))return false;const t=src(f);return /\b(?:mob|report\w*)\??\.?\(/.test(t)&&t.includes(`'${id}'`)});
    if(!spots)bad(`${at}: nothing calls o.mob for '${id}' (spot it once on a live visit)`);
  }
}
for(const [id,spec] of Object.entries(ROOM_MOBS)){
  const d=DOOR_KINDS[spec.room];
  if(!d)bad(`ROOM_MOBS.${id}: room '${spec.room}' is not a registered door room`);
  else if(!(d.mobs||[]).includes(id))bad(`ROOM_MOBS.${id}: list '${id}' in mobs on src/door-rooms/${spec.room}.js`);
}

// ---- the starter template must stay loadable and unregistered ---------------------------------------------------------------
try{
  const t=(await imp('door-rooms/_template.js')).default;
  if(DOOR_KINDS[t.id])bad(`_template.js is registered as '${t.id}': copy it instead of registering it`);
  for(const key of Object.keys(t))if(!KNOWN.has(key))bad(`_template.js uses unknown field '${key}'`);
}catch(e){bad('src/door-rooms/_template.js does not load: '+e.message)}

// ---- fabricator_local_check (the Fabricator's planner on the player's computer, with a fake model) -----------------------------
const fab=spawnSync(process.execPath,[resolve(root,'tools/fabricator_local_check.mjs')],{encoding:'utf8',timeout:60000});
if(fab.status!==0)bad('fabricator_local_check failed:\n'+(fab.stdout+fab.stderr).trim());
// ---- dup_check -----------------------------------------------------------------------------------------------------------
const dup=spawnSync(process.execPath,[resolve(root,'tools/dup_check.mjs')],{encoding:'utf8'});
if(dup.status!==0)bad('dup_check failed:\n'+(dup.stdout+dup.stderr).trim());
// ---- floor_check (the floor-type registry in src/floors/) -----------------------------------------------------------------
const flr=spawnSync(process.execPath,[resolve(root,'tools/floor_check.mjs')],{encoding:'utf8'});
if(flr.status!==0)bad('floor_check failed:\n'+(flr.stdout+flr.stderr).trim());
// ---- mob_check (the creature registry in src/mobs/ and the standard pose signature) --------------------------------------------
const mob=spawnSync(process.execPath,[resolve(root,'tools/mob_check.mjs')],{encoding:'utf8'});
if(mob.status!==0)bad('mob_check failed:\n'+(mob.stdout+mob.stderr).trim());
// ---- boss_check (the boss registry in src/bosses/: bosses and dance battles as descriptors) ----------------------------------
const bss=spawnSync(process.execPath,[resolve(root,'tools/boss_check.mjs')],{encoding:'utf8'});
if(bss.status!==0)bad('boss_check failed:\n'+(bss.stdout+bss.stderr).trim());
// ---- mp_check (the multiplayer message registry in src/mp/) --------------------------------------------------------------------
const mpc=spawnSync(process.execPath,[resolve(root,'tools/mp_check.mjs')],{encoding:'utf8'});
if(mpc.status!==0)bad('mp_check failed:\n'+(mpc.stdout+mpc.stderr).trim());
// ---- hud_check (the HUD panel registry in src/hud/ and the achievement table) ----
const hud=spawnSync(process.execPath,[resolve(root,'tools/hud_check.mjs')],{encoding:'utf8'});
if(hud.status!==0)bad('hud_check failed:\n'+(hud.stdout+hud.stderr).trim());
// ---- glitch_check (the glitch registry in src/glitches/ and the Glitch Archive) -------------------------------------------------
const glc=spawnSync(process.execPath,[resolve(root,'tools/glitch_check.mjs')],{encoding:'utf8'});
if(glc.status!==0)bad('glitch_check failed:\n'+(glc.stdout+glc.stderr).trim());

// ---- item_check (the potion and weapon registry in src/items/) ----------------------------------------------------------------
const itc=spawnSync(process.execPath,[resolve(root,'tools/item_check.mjs')],{encoding:'utf8'});
if(itc.status!==0)bad('item_check failed:\n'+(itc.stdout+itc.stderr).trim());
// ---- sfx_check (the sound effects table in src/sfx/ and the shared synth in src/sfx.js) --------------------------------------
const sfc=spawnSync(process.execPath,[resolve(root,'tools/sfx_check.mjs')],{encoding:'utf8'});
if(sfc.status!==0)bad('sfx_check failed:\n'+(sfc.stdout+sfc.stderr).trim());
// ---- voice_check (NPC dialogue catalog, voice descriptions and speaker ids for src/npc-voice.js) ----
const vcc=spawnSync(process.execPath,[resolve(root,'tools/voice/voice_check.mjs')],{encoding:'utf8'});
if(vcc.status!==0)bad('voice_check failed:\n'+(vcc.stdout+vcc.stderr).trim());
// ---- bazaar_rules_test (the desert market's rules: spells, bouts, quests and the people to talk to) ----
const bzr=spawnSync(process.execPath,[resolve(root,'tools/bazaar_rules_test.mjs')],{encoding:'utf8'});
if(bzr.status!==0)bad('bazaar_rules_test failed:\n'+(bzr.stdout+bzr.stderr).trim());
// ---- gossip_test (Gossip: profiles that grow, the web of ties, news passed on by each person's nature, quest leads) ----
const gsp=spawnSync(process.execPath,[resolve(root,'tools/gossip_test.mjs')],{encoding:'utf8'});
if(gsp.status!==0)bad('gossip_test failed:\n'+(gsp.stdout+gsp.stderr).trim());
// ---- reputation_test (standing, factions, unseen crimes, wanted levels, the market's book) and wanted_poster_test ----
for(const name of ['reputation_test','wanted_poster_test']){
  const run=spawnSync(process.execPath,[resolve(root,'tools/'+name+'.mjs')],{encoding:'utf8'});
  if(run.status!==0)bad(name+' failed:\n'+(run.stdout+run.stderr).trim());
}
// ---- conversation_test (open talk: who hears and answers, one voice at a time, cleaning, memory) and listen_test (speech from the mic) ----
for(const name of ['conversation_test','listen_test']){
  const run=spawnSync(process.execPath,[resolve(root,'tools/'+name+'.mjs')],{encoding:'utf8',timeout:60000});
  if(run.status!==0)bad(name+' failed:\n'+(run.stdout+run.stderr).trim());
}
// ---- aritor_people_test (who lives in Aritor, what they say), aritor_street_test, aritor_beast_test, aritor_fauna_test and aritor_walk_test (beasts, the island's animals, patrols, padayipms and everybody's feet), aritor_society_test (gossip and reputation at work in the city),
// aritor_crime_test (pockets and blows), aritor_hunt_test (every animal hunted), aritor_street_party_test (both, seen by a party),
// aritor_self_test (who the crawler is in Ari) and aritor_threshold_test --node (the slab they say it at),
// aritor_trade_test (the market's rules), aritor_barber_test (the barbers' glass), aritor_dressing_test (the dressing rooms and the wardrobe), aritor_hours_test and aritor_clock_test (the city's time and its dial) and aritor_slates_test (its slates and boards in the city), aritor_ferry_test (the farm islands and the ferries), aritor_isle_homes_test (the islands' families), aritor_carriage_test (the carriages on the ring),
// aritor_bag_test (what the crawler wears and carries, and selling in bulk), aritor_items_test (the made things without end), aritor_craft_test (making things at a bench), aritor_questplaces_test (the places of the side quests and their states), aritor_doors_test (every front door and street wall), aritor_signs_test (the boards over the streets: a picture for each, headroom, nothing in their way), aritor_courts_test (the courtyard houses),
// aritor_jobs_test (every job played through, the board, the storyteller, the crowd),
// aritor_duel_test (the street duel and the census, to every end),
// aritor_nimroot_test (the living pipes: every run from a seed to a use, clear of doors, windows and paintings),
// aritor_passers_test (anybody in the street can be talked to),
// aritor_directions_test (asking them the way, and a street child who leads there),
// aritor_post_test (the Dragon Post: its offices, and its dragons' flights by the city's clock),
// aritor_talk_test and market_talk_test (open talk with the city's people and the desert market's), hands_test (the player's own hands) ----
for(const [name,...args] of [['aritor_people_test'],['aritor_village_travel_test'],['aritor_duel_test'],['aritor_street_test'],['aritor_beast_test'],['aritor_fauna_test'],['aritor_walk_test','--node'],['aritor_bard_test'],['aritor_questplaces_test'],['aritor_doors_test'],['aritor_signs_test'],['aritor_nimroot_test'],['aritor_courts_test'],['aritor_society_test'],['aritor_crime_test'],['aritor_hunt_test'],['aritor_street_party_test'],['aritor_self_test'],['aritor_threshold_test','--node'],['aritor_trade_test'],['aritor_barber_test','--node'],['aritor_dressing_test','--node'],['aritor_hours_test'],['aritor_clock_test'],['aritor_merchant_test'],['aritor_bag_test'],['aritor_items_test'],['aritor_craft_test'],['aritor_slates_test'],['aritor_ferry_test'],['aritor_isle_homes_test'],['aritor_carriage_test'],['aritor_mounts_test'],['aritor_tidewalk_test'],['aritor_talk_test'],['aritor_passers_test'],['aritor_directions_test'],['aritor_post_test'],['aritor_jobs_test'],['market_talk_test'],['hands_test']]){
  const run=spawnSync(process.execPath,[resolve(root,'tools/'+name+'.mjs'),...args],{encoding:'utf8',timeout:120000});
  if(run.status!==0)bad(name+' failed:\n'+(run.stdout+run.stderr).trim());
}
// ---- journal_test (the journal: what it reads from the saves, its tabs, escaping and spoilers) ----
const jrn=spawnSync(process.execPath,[resolve(root,'tools/journal_test.mjs')],{encoding:'utf8'});
if(jrn.status!==0)bad('journal_test failed:\n'+(jrn.stdout+jrn.stderr).trim());
// ---- leave_ask_test (the "Leave the game?" window: what every press answers, and no press goes straight to the lobby) ----
const lat=spawnSync(process.execPath,[resolve(root,'tools/leave_ask_test.mjs')],{encoding:'utf8'});
if(lat.status!==0)bad('leave_ask_test failed:\n'+(lat.stdout+lat.stderr).trim());
// ---- compile_async_test (compileAsync finishes even when a material is disposed while it waits) ----
const cat=spawnSync(process.execPath,[resolve(root,'tools/compile_async_test.mjs')],{encoding:'utf8',timeout:60000});
if(cat.status!==0)bad('compile_async_test failed:\n'+(cat.stdout+cat.stderr).trim());
// ---- lobby_wing_test (the lobby's west hall: rooms you can reach, walls you cannot walk through, props kept from the older bays) ----
const lwt=spawnSync(process.execPath,[resolve(root,'tools/lobby_wing_test.mjs')],{encoding:'utf8',timeout:60000});
if(lwt.status!==0)bad('lobby_wing_test failed:\n'+(lwt.stdout+lwt.stderr).trim());
// ---- bazaar_walk_test (a headless walk through the whole desert market town: streets, squares, stations, a bout, the crowd) ----
const bzw=spawnSync(process.execPath,[resolve(root,'tools/bazaar_walk_test.mjs')],{encoding:'utf8',timeout:60000});
if(bzw.status!==0)bad('bazaar_walk_test failed:\n'+(bzw.stdout+bzw.stderr).trim());
// ---- market_animals_test (the desert market's camels, donkeys, sheep and cacti: standing, walking, grazing, lying down) ----
const mat=spawnSync(process.execPath,[resolve(root,'tools/market_animals_test.mjs')],{encoding:'utf8',timeout:60000});
if(mat.status!==0)bad('market_animals_test failed:\n'+(mat.stdout+mat.stderr).trim());
// ---- crawler_test (the desert market's crawler: ability points, disadvantage, and that nothing outside the market uses it yet) ----
const crw=spawnSync(process.execPath,[resolve(root,'tools/crawler_test.mjs')],{encoding:'utf8'});
if(crw.status!==0)bad('crawler_test failed:\n'+(crw.stdout+crw.stderr).trim());
// ---- market_languages_test (the DnD app's languages in the desert market, and that nothing outside the market uses them yet) ----
const mlt=spawnSync(process.execPath,[resolve(root,'tools/market_languages_test.mjs')],{encoding:'utf8'});
if(mlt.status!==0)bad('market_languages_test failed:\n'+(mlt.stdout+mlt.stderr).trim());
// ---- market_stats_test (the DnD app's background stat tracking in the desert market, and that nothing outside the market uses it yet) ----
const mst=spawnSync(process.execPath,[resolve(root,'tools/market_stats_test.mjs')],{encoding:'utf8'});
if(mst.status!==0)bad('market_stats_test failed:\n'+(mst.stdout+mst.stderr).trim());
// ---- market_skills_test (the DnD app's skills and weapon ranks in the desert market, and that nothing outside the market uses them yet) ----
const msk=spawnSync(process.execPath,[resolve(root,'tools/market_skills_test.mjs')],{encoding:'utf8'});
if(msk.status!==0)bad('market_skills_test failed:\n'+(msk.stdout+msk.stderr).trim());
// ---- market_library_test (the DnD app's items, spells and abilities libraries in the desert market, and the Crawler app on its phone) ----
const mlb=spawnSync(process.execPath,[resolve(root,'tools/market_library_test.mjs')],{encoding:'utf8'});
if(mlb.status!==0)bad('market_library_test failed:\n'+(mlb.stdout+mlb.stderr).trim());
// ---- market_quests_test (the DnD app's quest steps and tiered rewards in the desert market) ----
const mqt=spawnSync(process.execPath,[resolve(root,'tools/market_quests_test.mjs')],{encoding:'utf8'});
if(mqt.status!==0)bad('market_quests_test failed:\n'+(mqt.stdout+mqt.stderr).trim());
// ---- market_combat_test (the DnD app's fuller fights in the desert market's pit: several foes, reactions, mob loot) ----
const mct=spawnSync(process.execPath,[resolve(root,'tools/market_combat_test.mjs')],{encoding:'utf8'});
if(mct.status!==0)bad('market_combat_test failed:\n'+(mct.stdout+mct.stderr).trim());
// ---- market_upgrades_test (the DnD app's item and spell upgrades, and the Dungeon AI's trees, in the desert market) ----
const mup=spawnSync(process.execPath,[resolve(root,'tools/market_upgrades_test.mjs')],{encoding:'utf8'});
if(mup.status!==0)bad('market_upgrades_test failed:\n'+(mup.stdout+mup.stderr).trim());
// ---- market_episodes_test (episodes made from a prompt by the Dungeon AI's tools, in the desert market) ----
const mep=spawnSync(process.execPath,[resolve(root,'tools/market_episodes_test.mjs')],{encoding:'utf8'});
if(mep.status!==0)bad('market_episodes_test failed:\n'+(mep.stdout+mep.stderr).trim());
// ---- market_places_test (the sky templates, size ranges and catalogs that episode places are built from) ----
const mpl=spawnSync(process.execPath,[resolve(root,'tools/market_places_test.mjs')],{encoding:'utf8'});
if(mpl.status!==0)bad('market_places_test failed:\n'+(mpl.stdout+mpl.stderr).trim());
// ---- system_ai_check (the lobby System AI: its facts come from the registries, nothing from inside a strange door, the ask fits the relay) ----
const sac=spawnSync(process.execPath,[resolve(root,'tools/system_ai_check.mjs')],{encoding:'utf8'});
if(sac.status!==0)bad('system_ai_check failed:\n'+(sac.stdout+sac.stderr).trim());
if(fails.length){console.error('room_check FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log(`room_check ok: ${ROOM_DEFS.length} door rooms (${ids.join(', ')}), ${ALLOW.length} allowed game.js kind branches`);
