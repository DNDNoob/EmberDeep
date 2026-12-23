// The asset catalog: every reusable model, one row each. CHECK THIS BEFORE MAKING A MODEL (see "Reuse, don't copy" in AGENTS.md).
//   id    -> {group:'creature'|'prop'|'character', build:(opts)=>..., note:'one line'}
//   build is exactly how the scenes already build it:
//     creature   build() returns a THREE.Group, with userData.pose(...) where it animates (feet near y=0, units in meters)
//     prop       build({variant=0,seed=0}) returns a model or a Promise of {near,far} BufferGeometry for natureMaterial()
//     character  build() returns the model (toy-person: the rig's .g group; ranger, groundskeeper: a THREE.Group; keeper: the baked NPC recipe parts, posed by src/characters/keeper.js)
// New reusable models go in creatures.js / props.js / characters.js in this folder and get a row here. tools/asset_gallery.mjs draws the table;
// tools/dup_check.mjs fails when a file outside src/assets/ imports one of these builders from anywhere else.
import * as C from './creatures.js';
import * as P from './props.js';
import * as H from './characters.js';
import * as O from './orrery.js';
import * as B from './hoverbike.js';
import * as S from './sdf-mobs.js';
import * as K from './market.js';
import {FURNISHINGS,furnishing} from './furnishings.js';
import * as R from './room-door.js';
import * as G from './siege.js';
import {WEAPON_MODELS,weaponModel} from './weapons.js';
import * as W from './factory.js';

const creature = (build, note) => ({group: 'creature', build, note});
const prop = (kind, note) => ({group: 'prop', build: ({variant = 0, seed = 0} = {}) => P.stillwoodProp(kind + variant, seed), note});

const FOREST_LOOK = {bark: [.17, .1, .065], lit: [.1, .22, .11], dark: [.02, .05, .035]};   // the forest's 'pine' look
export const ASSETS = {
  // creatures (creatures.js)
  goose:        creature(() => C.gooseModel(), 'Canada goose with a posable neck, wings and feet; Moose Defense, Mob Archive'),
  'scout-goose': creature(() => C.scoutGooseModel(), 'goose carrying a four-rotor drone frame; Moose Defense'),
  moose:        creature(() => C.mooseModel(false), 'moose with antlers and walking legs; pose(t,gait,fallen)'),
  'zombie-moose': creature(() => C.mooseModel(true), 'the same moose, green and rotting; tint(factor) fades between the two'),
  fox:          creature(() => C.foxModel(), 'red fox; Still Wood, Mob Archive'),
  bunny:        creature(() => C.bunnyModel(), 'woodland rabbit with swiveling ears'),
  bee:          creature(() => C.beeModel(), 'honeybee with buzzing wings'),
  'honey-bear': creature(() => C.honeyBearModel(), 'upright yellow bear with a red work shirt, honey jar, and rage pose'),
  'stillwood-queen': creature(() => C.queenBeeModel(), 'oversized queen with amber eyes, mandibles and a stinger'),
  rootwalker:   creature(() => C.rootwalkerModel(), 'Still Wood bark-and-moss walker that wakes from a stump; pose(t,pace,strike,awake) or pose(t,{pace,strike,awake}); Mob Archive'),
  cloudback:    creature(() => C.cloudbackModel(), 'giant Aurelia gasbag with a ribbed bladder and trailing feelers'),
  razorfin:     creature(() => C.razorfinModel(), 'crested aerial hunter with membranous wings and an articulated beak'),
  glowbell:     creature(() => C.glowbellModel(), 'floating Aurelia jelly with a glowing bell and pulsing tendrils'),
  fish:         creature(() => C.fishModel(), 'pond fish with a swishing tail'),
  frog:         creature(() => C.frogModel(), 'pond frog with a pulsing throat'),
  squirrel:     creature(() => C.squirrelModel(), 'red squirrel with a curled tail'),
  prismwing:    creature(() => C.prismwingModel({variant: 1}), 'Obera II glider with two membrane wings; pose(t,{flap,rate,phase}); variant 0 teal / 1 coral'),
  sailback:     creature(() => C.grazerModel({kind: 'sailback'}), 'Obera II six-legged grazer with a spined sail; pose(t,{speed,phase})'),
  lanternback:  creature(() => C.grazerModel({kind: 'lanternback'}), 'Obera II grazer in plum and orange with gold lanterns on its back; same pose as the sailback'),
  'cave-jelly':   creature(() => C.caveJellyModel({scale: 1.2}), 'Obera III lumen medusa: translucent glowing jelly with a pulsing bell and eight tendrils; pose(t,{phase})'),
  'cave-crawler': creature(() => C.caveCrawlerModel(), 'Obera III glassback crawler: eight-legged cave stalker with rose spines; pose(t,{phase})'),
  swallow:      creature(() => C.sdfBirdModel({id: 'swallow', scale: 0.42}), 'Still Wood swallow: ray-marched signed-distance bird; pose(t,{phase,mode,fold})'),
  swift:        creature(() => C.sdfBirdModel({id: 'swift', scale: 0.38}), 'Still Wood swift: the same bird, long swept wings and dark plumage'),
  kite:         creature(() => C.sdfBirdModel({id: 'kite', scale: 0.72}), 'Still Wood kite: the same bird, broad rusty wings and a pale head'),
  floodwarden:  creature(() => C.floodwardenModel(), 'the lamp works Floodwarden: four-legged walking industrial floodlight with a caged head; pose(t,{speed,yaw,pitch,glare}); userData.aim is the head (beam along +z); Mob Archive'),
  raccoon:      creature(() => C.sdfRaccoonModel(), 'ray-marched raccoon with a mask and a ringed tail; pose(t,{phase,sniff,wag})'),
  // props (props.js): Still Wood's baked nature kinds, variant 0 at the given seed (seed%3 picks the palette family)
  fir:      prop('fir', 'conifer, 3 variants'),
  oak:      prop('oak', 'lobed-leaf oak, 2 variants'),
  snag:     prop('snag', 'dead tree'),
  shrub:    prop('shrub', 'shrub, 2 variants'),
  mossrock: prop('mossrock', 'mossy rock, 2 variants'),
  boulder:  prop('boulder', 'bare boulder'),
  slab:     prop('slab', 'flat stone slab, 2 variants'),
  bigrock:  prop('bigrock', 'large boulder (size 4.5), 2 variants'),
  bigmoss:  prop('bigmoss', 'large mossy rock (size 4.5)'),
  grass:    prop('grass', 'grass tuft, 3 variants'),
  reed:     prop('reed', 'tall grass for pond edges, 2 variants'),
  tulip:    prop('tulip', 'tulip'),
  daisy:    prop('daisy', 'daisy'),
  forestfir:  {group: 'prop', build: () => P.forestProp('fir', FOREST_LOOK), note: 'Dark Forest fir: the fir restyled dark and muted by a forest look, lean LOD budgets'},
  forestsnag: {group: 'prop', build: () => P.forestProp('snag', FOREST_LOOK), note: 'Dark Forest snag, same treatment'},
  orrery: {group: 'prop', build: () => O.orreryModel(), note: 'the lobby Kepler-47 orrery: table, brass rings, binary stars, planets, moons and station; pose(t) moves the bodies (src/assets/orrery.js)'},
  hoverbike: {group: 'prop', build: () => B.hoverbikeModel(), note: 'rideable hoverbike for surface exploration after exiting the ship; pose(t,{speed,hover})'},
  'sdf-shade': creature(() => S.sdfShadeModel(), 'SDF ray-marched shade; simple body and head'),
  'sdf-slug': creature(() => S.sdfSlugModel(), 'SDF ray-marched slug; elongated body'),
  'sdf-spider': creature(() => S.sdfSpiderModel(), 'SDF ray-marched spider with legs'),
  'market-stall': {group:'prop',build:(o={})=>K.marketStallModel({goods:['spice','rug','lamp','pots','box'][(o.seed|0)%5],...o}),note:'desert market stall: plank counter, poles, striped awning and goods (spice, rug, lamp, pots, box); one merged mesh'},
  'loot-box': {group:'prop',build:(o={})=>K.lootBoxModel({color:[0x6a3e1c,0xb87333,0xb9b9c2,0xe2b23c][(o.variant|0)%4],...o}),note:'loot box with a hinged lid (Dirt, Copper, Silver, Gold); pose(t,{open})'},
  'market-well': {group:'prop',build:()=>K.wellModel(),note:'desert market well: stone curb, crossbeam and bucket'},
  'rope-ring': {group:'prop',build:(o={})=>K.ropeRingModel(o),note:'a fighting ring: posts and rope in a circle with an entrance gap; r, gap, gapAt'},
  'crate-pile': {group:'prop',build:(o={})=>K.cratePileModel(o),note:'stack of trade crates and sacks; seed varies it'},
  'brass-lamp': {group:'prop',build:()=>K.brassLampModel(),note:'small brass oil lamp with a soft glow; pose(t,{glint})'},
  camel: {group:'creature',build:(o={})=>K.camelModel(o),note:'one-humped desert market camel; seed picks the coat, blanket, packs; pose(t,{speed,graze,rest,look}) paces, browses, kneels'},
  donkey: {group:'creature',build:(o={})=>K.donkeyModel(o),note:'desert market donkey with long ears and a shoulder cross; packs; pose(t,{speed,graze,rest,look})'},
  sheep: {group:'creature',build:(o={})=>K.sheepModel(o),note:'fat-tailed desert sheep, cream, grey or black; pose(t,{speed,graze,rest,look})'},
  'desert-cactus': {group:'prop',build:(o={})=>K.cactusModel({kind:['saguaro','barrel','pear','organ'][(o.variant|0)%4],...o}),note:'desert cactus, one merged mesh: variant 0 saguaro, 1 barrel, 2 prickly pear, 3 organ pipe; seed, height, flowers'},
  'honey-loot': {group:'prop',build:()=>C.honeyLootModel(),note:'red shirt, honey jar and bee-eye glasses'},
  'room-builder-door': {group: 'prop', build: (o = {}) => R.roomBuilderDoorModel(o), note: 'the lobby Room Builder door: stone surround, wooden leaf with handle, a status lamp, a screen mount and a threshold; pose(t,{state:\'idle\'|\'building\'|\'ready\'}); setLamp(state) (src/assets/room-door.js)'},
  // Keep Siege (siege.js): soldiers pose(t,{speed,state,attack,fallen}), towers pose(t,{aim,attack,fallen})
  'siege-grunt': creature(() => G.siegeGruntModel(), 'ember imp soldier, red and black, with a spiked mace; Keep Siege, Mob Archive'),
  'siege-runner': creature(() => G.siegeRunnerModel(), 'thin, long-horned ember imp that sprints; Keep Siege, Mob Archive'),
  'siege-brute': creature(() => G.siegeBruteModel(), 'huge ember imp with a great club; Keep Siege, Mob Archive'),
  'siege-guard': creature(() => G.siegeGuardModel(), 'short armored keep soldier in blue with sword and shield; Keep Siege, Mob Archive'),
  'siege-sword': {group: 'prop', build: () => G.siegeSwordModel(), note: 'straight steel sword with a gold guard; grip at the origin, blade up'},
  'siege-cleaver': {group: 'prop', build: () => G.siegeCleaverModel(), note: 'heavy iron cleaver on a wrapped haft; grip at the origin, blade up'},
  'siege-arrow-tower': {group: 'prop', build: () => G.siegeArrowTowerModel(), note: 'stone tower with a swivel crossbow; pose(t,{aim,attack,fallen})'},
  'siege-cannon': {group: 'prop', build: () => G.siegeCannonModel(), note: 'squat stone bastion with a swivel cannon; pose(t,{aim,attack,fallen})'},
  'siege-spikes': {group: 'prop', build: () => G.siegeSpikesModel(), note: 'spike trap plate; pose(t,{attack}) raises the points'},
  'siege-keep': {group: 'prop', build: () => G.siegeKeepModel(), note: 'stone keep with four turrets, a barred gate and a waving flag; faces -x'},
  'siege-barracks': {group: 'prop', build: () => G.siegeBarracksModel(), note: 'small timber guardhouse with a blue roof; door faces -z'},
  'siege-tent': {group: 'prop', build: () => G.siegeTentModel(), note: 'round hide war tent with a pennant; door faces -z'},
  'siege-gate': {group: 'prop', build: () => G.siegeGateModel(), note: 'timber and horn war gate spanning a road along z'},
  'siege-shield': creature(() => G.siegeShieldModel(), 'ember imp behind a door-sized shield of bolted scrap; Keep Siege, Mob Archive'),
  'siege-shaman': creature(() => G.siegeShamanModel(), 'hooded ember shaman with a bone mask and an ember staff; state 1 casts; Keep Siege, Mob Archive'),
  'siege-sapper': creature(() => G.siegeSapperModel(), 'small imp under a powder keg with a lit fuse; state 1 flares it; Keep Siege, Mob Archive'),
  'siege-bat': creature(() => G.siegeBatModel(), 'flying cinder bat with flapping wings, body about 1.3 m up; Keep Siege, Mob Archive'),
  'siege-magma': creature(() => G.siegeMagmaModel(), 'magma slug: black rock crust over a glowing body, eyes on stalks; Keep Siege, Mob Archive'),
  'siege-maglet': creature(() => G.siegeMagletModel(), 'small hopping lump of the magma slug; Keep Siege'),
  'siege-warlord': creature(() => G.siegeWarlordModel(), 'huge imp warlord with horned helm, ragged cape and two-bitted axe; Keep Siege, Mob Archive'),
  'siege-archer': creature(() => G.siegeArcherModel(), 'blue keep archer with hood, feather, quiver and longbow; attack draws and looses; Keep Siege, Mob Archive'),
  'siege-champion': creature(() => G.siegeChampionModel(), 'tall plate knight with a swept plume and greatsword; Keep Siege, Mob Archive'),
  'siege-frost-tower': {group: 'prop', build: () => G.siegeFrostTowerModel(), note: 'floating ice crystal over a stone ring; pose(t,{aim,attack,fallen}), setLevel(1..3)'},
  'siege-flame-tower': {group: 'prop', build: () => G.siegeFlameTowerModel(), note: 'iron brazier with an aiming brass nozzle and flame jet; pose(t,{aim,attack,fallen}), setLevel(1..3)'},
  'siege-storm-tower': {group: 'prop', build: () => G.siegeStormTowerModel(), note: 'copper-ringed spire with a charged ball; pose(t,{aim,attack,fallen}), setLevel(1..3)'},
  'siege-ballista': {group: 'prop', build: () => G.siegeBallistaModel(), note: 'great swivel bow on a stone drum; pose(t,{aim,attack,fallen}), setLevel(1..3)'},
  'siege-tar': {group: 'prop', build: () => G.siegeTarModel(), note: 'tar pit with a tipped barrel and bubbles; pose(t,{attack,spent})'},
  'siege-mine': {group: 'prop', build: () => G.siegeMineModel(), note: 'studded blast mine with a blinking light, blast and crater; pose(t,{attack,spent})'},
  'siege-snare': {group: 'prop', build: () => G.siegeSnareModel(), note: 'staked rope net that springs shut; pose(t,{attack,spent})'},
  'siege-map-table': {group: 'prop', build: () => G.siegeMapTableModel(), note: 'the furnishing table with a framed map board; userData.top takes a canvas texture'},
  'siege-weapon-rack': {group: 'prop', build: () => G.siegeWeaponRackModel(), note: 'standing rack with empty pegs; userData.slot holds a weapon model upright'},
  'siege-banner': {group: 'prop', build: () => G.siegeBannerModel(), note: 'gold victory banner on a pole; pose(t) stirs it'},
  'siege-card': {group: 'prop', build: () => G.siegeCardModel(), note: 'small gold-rimmed slate for an in-world card; userData.face takes a texture'},
  conveyor: {group:'prop',build:(o={})=>W.conveyorModel(o),note:'factory belt conveyor along z, 1 m high: rails, legs, rollers, crawling belt ribs; len, width; pose(t,{speed}) (src/assets/factory.js)'},
  'stamp-press': {group:'prop',build:(o={})=>W.stampPressModel(o),note:'factory stamping press, about 3 m tall: C-frame, flywheel, slamming ram, hazard posts; pose(t,{rate})'},
  'crate-stack': {group:'prop',build:(o={})=>W.crateStackModel(o),note:'pallet with two or three layers of stenciled crates; seed varies it; 1.3 m footprint'},
  'work-lamp-blank': {group:'prop',build:(o={})=>W.workLampBlankModel(o),note:'half-built work lamp (base, arm, open shade) that rides a factory belt; seed picks the color'},
  // characters (characters.js)
  'toy-person': {group: 'character', build: () => H.personModel({skin: 0xc99470, top: 0x1d4f9d, sleeve: 0xf2f2f2, bottom: 0x2a2a30, hair: 0x4a2a16, style: 'bun', w: 1.05, h: 0.98, brow: 0x3a2010}).g, note: 'the Wheel breaks\' toy person (cashier look): parametric humanoid rig; pose(t,{armL,armR,head,chest,mouth,sit})'},
  ranger: {group: 'character', build: () => H.rangerModel(), note: 'park ranger in primitives; overlook, maze companion, Mob Archive'},
  groundskeeper: {group: 'character', build: () => H.groundskeeperModel(), note: 'the haunted house Groundskeeper: merged green-coat guard with glowing eyes; pose(t,{state,x,z,face}); Mob Archive'},
  'market-person': {group:'character',build:(o={})=>K.marketPersonModel(o),note:'robed desert market person with a head wrap, merged into four meshes; seed picks colors; pose(t,{speed,talk,attack,armUp})'},
  keeper: {group: 'character', build: () => H.bakeRecipe(H.KEEPER), note: 'the Keeper: sculpted NPC recipe, baked by the NPC kit, posed in game.js'},
};

// the Blacksmith's weapons (weapons.js): grip at the origin, head up +y
for (const id of WEAPON_MODELS) ASSETS['weapon-' + id] = {group: 'prop', build: () => weaponModel(id), note: 'the Blacksmith\'s ' + id + ' in 3D; grip at the origin, head up +y' + (id === 'crossbow' ? ' (rotation.x=PI/2 aims it)' : '')};

// furnishings (furnishings.js): the room builder's set dressing, one entry each
for (const id of FURNISHINGS) ASSETS['furn-' + id] = {group: 'prop', build: (o = {}) => furnishing(id, o), note: 'room furnishing \'' + id + '\' (primitives; pose(t) animates flames, holograms, crystals where it has them)'};

export const listAssets = (group) => Object.entries(ASSETS).filter(([, a]) => !group || a.group === group).map(([id, a]) => ({id, group: a.group, note: a.note}));
