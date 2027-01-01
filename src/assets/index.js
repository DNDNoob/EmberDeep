// The asset catalog: every reusable model, one row each. CHECK THIS BEFORE MAKING A MODEL (see "Reuse, don't copy" in AGENTS.md).
//   id    -> {group:'creature'|'prop'|'character', build:(opts)=>..., note:'one line'}
//   build is exactly how the scenes already build it:
//     creature   build() returns a THREE.Group, with userData.pose(...) where it animates (feet near y=0, units in meters)
//     prop       build({variant=0,seed=0}) returns a model or a Promise of {near,far} BufferGeometry for natureMaterial()
//     character  build() returns the model (toy-person: the rig's .g group; ranger, groundskeeper: a THREE.Group; keeper: the baked NPC recipe parts, posed by src/characters/keeper.js)
// New reusable models go in creatures.js / props.js / characters.js in this folder and get a row here. tools/asset_gallery.mjs draws the table;
// tools/dup_check.mjs fails when a file outside src/assets/ imports one of these builders from anywhere else.
import * as THREE from 'three';
import {civicFurnitureModel,latrineFurnitureModel,postFurnitureModel,nimrootModel} from './aritor-civic.js';
import * as C from './creatures.js';
import * as P from './props.js';
import * as H from './characters.js';
import * as O from './orrery.js';
import {agravoskOrreryModel} from './agravosk-orrery.js';
import * as B from './hoverbike.js';
import * as S from './sdf-mobs.js';
import * as K from './market.js';
import * as LH from './lifelike-head.js';
import * as SP from './shared-person.js';
import {classicHandModel} from './classic-hand.js';
import {createOwnArms} from './own-arms.js';
import {heldModel} from './held-things.js';
import {aritorLook,personRecipe} from './aritor-people.js';
import {stripes} from './aritor-bodies.js';
import {FURNISHINGS,furnishing} from './furnishings.js';
import * as R from './room-door.js';
import * as VX from './voxel-props.js';
import {logCabinModel} from './cabin.js';
import {CABIN_PROPS,cabinPropModel,cabinPassageModel,cabinDecoyModel,cabinRoomModel,cabinHatchModel} from './cabin-rooms.js';
import * as VM from './voxel-made.js';
import * as VS from './voxel-sky.js';
import * as G from './siege.js';
import * as SN from './siege-nature.js';
import {WEAPON_MODELS,weaponModel} from './weapons.js';
import * as W from './factory.js';
import {stone,glow} from '../lib/materials.js';
import * as L from './landscape.js';
import * as V from './voxel.js';
import * as M from './hamlet.js';
import {hamletRemainsModel} from './hamlet-remains.js';
import {tropicalModel} from './tropical.js';
import {islandProp} from './island-props.js';
import {islandAnimal} from './island-life.js';
import {islandBeast} from './island-fauna.js';
import {islandCrystal} from './island-cave.js';
import * as NK from './neon-kit.js';
import * as CP from './carnival-people.js';
import * as CB from './carnival-booths.js';
import * as CY from './carnival-yard.js';
import * as KT from './kart.js';
import * as KW from './kart-wear.js';
import * as KD from './kart-deep.js';
import * as BW from './below.js';
import * as SW from './show.js';
import * as CR from './carnival-rides.js';
import * as PZ from './prizes.js';
import {lifeModel, citizenModel} from './aritor-life.js';
import {arenaHillModel,spectator} from './aritor-arena.js';
import {vineHive} from './aritor-fauna.js';
import {LANDMARKS as ARITOR_LANDMARKS,skideramTree} from './aritor-landmarks.js';
import * as AR from './aritor-props.js';
import * as AB from './aritor-boats.js';
import * as AIS from './aritor-isles.js';
import * as AT from './aritor-trade.js';
import * as AG from './aritor-gardens.js';
import {courtyard} from './aritor-courts.js';
import * as AM from './aritor-monuments.js';
import {WAYSIDE,waysidePiece} from './aritor-wayside.js';
import * as AP from './aritor-plants.js';
import * as StP from './setil-plants.js';
import * as StB from './setil-buildings.js';
import {mountYard} from './aritor-stables.js';
import {Kit,catalogMesh as aritorMesh} from './aritor-kit.js';
import {tideRocks} from './aritor-tiderocks.js';
import {EVENT_MODELS} from './aritor-events.js';
import {greatScope} from './aritor-college.js';
import * as AQ from './aritor-quest.js';
import {fireShowModel} from './aritor-fireshow.js';
import {metalDragon} from './metal-dragon.js';
import {adaptPose} from '../lib/anim.js';
import {storeModel,barberModel} from './aritor-interiors.js';
import {hungSign} from './aritor-signs.js';
import {houseInside} from './aritor-homes.js';
import {housewaresModel} from './aritor-housewares.js';

const creature = (build, note) => ({group: 'creature', build, note});
const prop = (kind, note) => ({group: 'prop', build: ({variant = 0, seed = 0} = {}) => P.stillwoodProp(kind + variant, seed), note});

const tropical = (kind, note) => ({group: 'prop', build: ({seed = 1} = {}) => tropicalModel(kind, {seed: seed || 1}), note}), beach = (kind, note) => ({group: 'prop', build: ({seed = 1} = {}) => islandProp(kind, {seed: seed || 1}), note});
const life = (kind, note, seed = 0) => creature(() => islandAnimal(kind, {seed}), note);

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
  // the island's animals (island-life.js), seen there in the hundreds as instances of these meshes
  tern:          life('tern', 'black-capped tern, 1 m wings; pose(t,{speed})'),
  'reef-fish':   life('fish', 'yellow reef fish; islandAnimal(kind,{seed}) has five colorings', 0),
  'banded-fish': life('fish', 'the same fish with dark bands', 2),
  turtle:        life('turtle', 'green sea turtle with rowing flippers'),
  butterfly:     life('butterfly', 'blue butterfly; seeds 1 and 2 are orange and cream'),
  // more of them (island-fauna.js); pose(t,{speed})
  whale:         creature(() => islandBeast('whale'), 'humpback whale, 14 m, ridged throat and long white flippers'),
  dolphin:       creature(() => islandBeast('dolphin'), 'bottlenose dolphin'),
  'manta-ray':   creature(() => islandBeast('ray'), 'reef manta with a slow wingbeat'),
  'ghost-crab':  creature(() => islandBeast('crab'), 'pale beach crab with stalked eyes'),
  'jungle-fowl': creature(() => islandBeast('fowl'), 'red rooster; islandBeast(kind,{seed:1}) is the hen'),
  macaw:         creature(() => islandBeast('macaw'), 'scarlet macaw, wings spread'),
  'fruit-bat':   creature(() => islandBeast('bat'), 'small fruit bat, 0.5 m wings'),
  'cave-crystal': {group: 'prop', build: ({seed = 1} = {}) => islandCrystal({seed}), note: 'glowing crystal cluster in three colors; pose(t) breathes the glow'},
  'island-glider': beach('glider', 'bamboo and sailcloth hang glider, 10 m span; the origin is the pilot\'s head'),
  // the island (tropical.js, island-props.js): grown or built from a seed; tropicalGeometry(kind,{seed,lod}) has lighter levels
  'island-palm': tropical('palm', 'coconut palm with nuts and a dry skirt'),
  'island-canopy': tropical('canopy', 'broad jungle tree'),
  'island-round': tropical('round', 'dense round-crowned jungle tree'),
  'island-feather': tropical('feather', 'umbrella-crowned tree with fine leaves'),
  'island-flame': tropical('flame', 'flame tree in red blossom'),
  'island-plumeria': tropical('plumeria', 'frangipani in flower'),
  'island-treefern': tropical('treefern', 'tree fern'),
  'island-banana': tropical('banana', 'banana plant'),
  'island-taro': tropical('taro', 'taro clump'),
  'island-fern': tropical('fern', 'sword fern'),
  'island-heliconia': tropical('heliconia', 'lobster-claw heliconia'),
  'island-vine': tropical('vine', 'hanging vines'),
  'island-hibiscus': tropical('hibiscus', 'red hibiscus shrub'),
  'island-bougain': tropical('bougain', 'bougainvillea shrub'),
  'island-wild': tropical('wild', 'patch of wildflowers'),
  'island-driftwood': tropical('driftwood', 'bleached driftwood log'),
  'island-coconut': tropical('coconut', 'fallen coconut'),
  'island-coral': tropical('coral', 'branching coral'),
  'island-shell': tropical('shell', 'seashell'),
  'island-starfish': tropical('starfish', 'starfish'),
  'island-door-frame': beach('doorFrame', 'weathered freestanding door frame in flowering creeper'),
  'island-door-leaf': beach('doorLeaf', 'teal plank door with a sea-glass window; hinge at x=0'),
  'island-jetty': beach('jetty', '30 m plank jetty with rope rails and lanterns; geometry.userData.lamps'),
  'island-canoe': beach('canoe', 'outrigger canoe with a paddle'),
  'island-sundial-base': beach('sundialBase', 'fluted stone pedestal with bronze hour marks'),
  'island-sundial-plate': beach('sundialPlate', 'bronze gnomon plate that turns on the pedestal'),
  'island-fire-ring': beach('fireRing', 'campfire ring with log seats'),
  'island-fale': beach('fale', 'thatched beach shelter with a bench and a lantern'),
  'island-hanging-lantern': beach('hangingLantern', 'bronze hurricane lantern'),
  'island-hammock': beach('hammock', 'striped hammock'),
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
  'cave-spike':    {group: 'prop', build: ({seed = 0} = {}) => P.caveModel(P.caveSpike(seed), stone({color: 0x7a6a5c, flatShading: true})), note: 'stalagmite (flip it for a stalactite), height 1; The Great Caverns'},
  'cave-column':   {group: 'prop', build: ({seed = 0} = {}) => P.caveModel(P.caveColumn(seed), stone({color: 0x7a6a5c, flatShading: true})), note: 'floor-to-ceiling stone column, height 1; The Great Caverns'},
  'cave-crystals': {group: 'prop', build: ({seed = 0} = {}) => P.caveModel(P.caveCrystals(seed), glow({color: 0x66d8e8})), note: 'glowing crystal cluster, height 1; The Great Caverns'},
  'glass-tree': {group: 'prop', build: ({variant = 0, seed = 1} = {}) => P.glassTreeModel({kind: P.GLASS_TREE_KINDS[variant % 4], seed, hue: ['aqua', 'lilac', 'ice', 'mint'][variant % 4]}), note: 'Glass Forest tree of cut crystal with its bed of shards: variant 0 birch, 1 spire, 2 willow, 3 sapling; pose(t,{glint})'},
  orrery: {group: 'prop', build: () => O.orreryModel(), note: 'the lobby Kepler-47 orrery: table, brass rings, binary stars, planets, moons and station; pose(t) moves the bodies (src/assets/orrery.js)'},
  'agravosk-orrery': {group: 'prop', build: () => agravoskOrreryModel(), note: 'the Agravosk system for the lobby orrery: Gado, Ari, Kalon, Tomah, ringed Tega, Vando and Jada on brass rings; pose(day) takes Ari days (src/assets/agravosk-orrery.js)'},
  hoverbike: {group: 'prop', build: () => B.hoverbikeModel(), note: 'rideable hoverbike for surface exploration after exiting the ship; pose(t,{speed,hover})'},
  'sdf-shade': creature(() => S.sdfShadeModel(), 'SDF ray-marched shade; simple body and head'),
  'sdf-slug': creature(() => S.sdfSlugModel(), 'SDF ray-marched slug; elongated body'),
  'sdf-spider': creature(() => S.sdfSpiderModel(), 'SDF ray-marched spider with legs'),
  'market-stall': {group:'prop',build:(o={})=>K.marketStallModel({goods:['spice','rug','lamp','pots','box'][(o.seed|0)%5],...o}),note:'desert market stall: plank counter, poles, striped awning and goods (spice, rug, lamp, pots, box); one merged mesh'},
  'loot-box': {group:'prop',build:(o={})=>K.lootBoxModel({color:[0x6a3e1c,0xb87333,0xb9b9c2,0xe2b23c][(o.variant|0)%4],...o}),note:'loot box with a hinged lid (Dirt, Copper, Silver, Gold); pose(t,{open})'},
  'market-well': {group:'prop',build:()=>K.wellModel(),note:'desert market well: stone curb, crossbeam and bucket'},
  'rope-ring': {group:'prop',build:(o={})=>K.ropeRingModel(o),note:'a fighting ring: posts and rope in a circle with an entrance gap; r, gap, gapAt'},
  'crate-pile': {group:'prop',build:(o={})=>K.cratePileModel(o),note:'stack of trade crates and sacks; seed varies it'},
  'alms-bowl': {group:'prop',build:()=>K.almsBowlModel(),note:'brass alms bowl with a few coins on a low stone stand (desert market)'},
  'brass-lamp': {group:'prop',build:()=>K.brassLampModel(),note:'small brass oil lamp with a soft glow; pose(t,{glint})'},
  camel: {group:'creature',build:(o={})=>K.camelModel(o),note:'one-humped desert market camel; seed picks the coat, blanket, packs; pose(t,{speed,graze,rest,look}) paces, browses, kneels'},
  donkey: {group:'creature',build:(o={})=>K.donkeyModel(o),note:'desert market donkey with long ears and a shoulder cross; packs; pose(t,{speed,graze,rest,look})'},
  sheep: {group:'creature',build:(o={})=>K.sheepModel(o),note:'fat-tailed desert sheep, cream, grey or black; pose(t,{speed,graze,rest,look})'},
  'desert-cactus': {group:'prop',build:(o={})=>K.cactusModel({kind:['saguaro','barrel','pear','organ'][(o.variant|0)%4],...o}),note:'desert cactus, one merged mesh: variant 0 saguaro, 1 barrel, 2 prickly pear, 3 organ pipe; seed, height, flowers'},
  'honey-loot': {group:'prop',build:()=>C.honeyLootModel(),note:'red shirt, honey jar and bee-eye glasses'},
  'room-builder-door': {group: 'prop', build: (o = {}) => R.roomBuilderDoorModel(o), note: 'the lobby Room Builder door: stone surround, wooden leaf with handle, a status lamp, a screen mount and a threshold; pose(t,{state:\'idle\'|\'building\'|\'ready\'}); setLamp(state) (src/assets/room-door.js)'},
  'voxel-workbench': {group:'prop',build:()=>VX.voxelWorkbenchModel(),note:'workbench built of little cubes with a pixel-lettered recipe board; userData.show({rows,selected,lines})'},
  'voxel-object': {group:'prop',build:()=>VM.voxelObjectModel(),note:'anything built from little blocks of any material, grip at the origin; userData.fill(cells,{size,grip,liquid,burning})'},
  'voxel-shaping-bench': {group:'prop',build:()=>VM.voxelShapingBenchModel(),note:'table with a 10x10x10 block volume and a pixel board of pads; userData.pick(origin,dir,cells), show({cells,aim,hand,stats,lines})'},
  'voxel-pouch': {group:'prop',build:()=>VM.voxelPouchModel(),note:'open tray of up to six heaps or objects with pixel labels; userData.show({items,cursor,page,pages})'},
  'voxel-sky': {group:'prop',build:()=>VS.voxelSkyModel(),note:'sky dome with stars and a square sun and moon; center on the camera, userData.pose(t,{sky}) with voxel/daylight.js skyAt(hour)'},
  'voxel-handful': {group:'prop',build:()=>VX.voxelHandfulModel(),note:'heap of little cubes held in a hand; userData.fill(color,0..1)'},
  'voxel-element-table': {group:'prop',build:()=>VX.voxelElementTableModel(),note:'periodic table wall chart, 3.6 m, pixel-drawn; userData.pick(origin,dir) -> {dist,z}, userData.show({aim})'},
  'voxel-crucible': {group:'prop',build:()=>VX.voxelCrucibleModel(),note:'crucible on a stand with a slate and FUSE / EMPTY pads; userData.pick, show({formula,result,hand,aim}), fill(color,0..1)'},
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
  'siege-pine': {group: 'prop', build: () => SN.siegePineModel(), note: 'tall pine with snow on every tier, one merged mesh'},
  'siege-mesa': {group: 'prop', build: (o = {}) => SN.siegeMesaModel(o.variant ?? o.seed ?? 0), note: 'banded red rock mesa about 8 m tall, 3 variants'},
  'siege-ice-shards': {group: 'prop', build: () => SN.siegeIceShardsModel(), note: 'splinters of blue ice in a snow heap'},
  'siege-bog-pool': {group: 'prop', build: () => SN.siegeBogPoolModel(), note: 'flat black pool with a smoldering rim, 2 m'},
  'siege-dead-tree': {group: 'prop', build: (o = {}) => SN.siegeDeadTreeModel(o.variant ?? o.seed ?? 0), note: 'bare forked dead tree about 5 m tall, 3 variants'},
  'siege-reeds': {group: 'prop', build: () => SN.siegeReedsModel(), note: 'clump of dark marsh reeds with cattail heads'},
  'siege-way-post': {group: 'prop', build: () => SN.siegeWayPostModel(), note: 'war camp signpost with two pointing boards'},
  conveyor: {group:'prop',build:(o={})=>W.conveyorModel(o),note:'factory belt conveyor along z, 1 m high: rails, legs, rollers, crawling belt ribs; len, width; pose(t,{speed}) (src/assets/factory.js)'},
  'stamp-press': {group:'prop',build:(o={})=>W.stampPressModel(o),note:'factory stamping press, about 3 m tall: C-frame, flywheel, slamming ram, hazard posts; pose(t,{rate})'},
  'crate-stack': {group:'prop',build:(o={})=>W.crateStackModel(o),note:'pallet with two or three layers of stenciled crates; seed varies it; 1.3 m footprint'},
  'work-lamp-blank': {group:'prop',build:(o={})=>W.workLampBlankModel(o),note:'half-built work lamp (base, arm, open shade) that rides a factory belt; seed picks the color'},
  // blocky voxel kit (voxel.js): the island room's props, textured from a procedural tile atlas
  'block-sword': {group:'prop',build:()=>V.blockSwordModel(),note:'toy sheriff\'s sword in wood (round-nosed blade, star badge guard, rope grip), grip at the origin; pose(t,{attack}) swings it'},
  'block-stump': {group:'prop',build:(o={})=>V.blockStumpModel(o),note:'rope-bound palm stump, top at y=0.62'},
  'block-sign': {group:'prop',build:(o={})=>V.blockSignModel(o),note:'plank sign with pixel lettering, board centered at the origin; o.lines'},
  'block-fence': {group:'prop',build:(o={})=>V.blockFenceModel(o),note:'post-and-rail fence along +x; o.length in meters'},
  'block-door': {group:'prop',build:(o={})=>V.blockDoorModel(o),note:'driftwood door in a frame of turf-topped earth blocks, facing +z'},
  'block-palm': {group:'prop',build:(o={})=>V.blockPalmModel(o),note:'voxel palm: ringed slim trunk, star of drooping fronds, coconuts; seed'},
  'block-reeds': {group:'prop',build:(o={})=>V.blockReedsModel(o),note:'one block of broad beach reeds with seed heads; seed'},
  'block-cloud': {group:'prop',build:(o={})=>V.blockCloudModel(o),note:'stepped voxel cumulus with a pink underside (small in the gallery); seed'},
  'block-sun': {group:'prop',build:(o={})=>V.blockSunModel(o),note:'stepped round voxel sun facing +z; o.size'},
  'block-sky': {group:'prop',build:(o={})=>V.blockSkyModel(o),note:'sky dome, peach horizon to turquoise; o.radius'},
  'block-sea': {group:'prop',build:(o={})=>V.blockSeaModel(o),note:'sea with shallow-to-deep bands and a foam line; o.land(x,z); pose(t)'},
  // characters (characters.js)
  'block-islander': {group:'character',build:(o={})=>H.blockIslanderModel(o),note:'squat cube islander in a straw hat and a bright wrap; seed picks colors; pose(t,{speed,state,attack,fallen}), state \'hide\' crouches'},
  'toy-person': {group: 'character', build: () => H.personModel({skin: 0xc99470, top: 0x1d4f9d, sleeve: 0xf2f2f2, bottom: 0x2a2a30, hair: 0x4a2a16, style: 'bun', w: 1.05, h: 0.98, brow: 0x3a2010}).g, note: 'the Wheel breaks\' toy person (cashier look): parametric humanoid rig; pose(t,{armL,armR,head,chest,mouth,sit})'},
  ranger: {group: 'character', build: () => H.rangerModel(), note: 'park ranger in primitives; overlook, maze companion, Mob Archive'},
  groundskeeper: {group: 'character', build: () => H.groundskeeperModel(), note: 'the haunted house Groundskeeper: merged green-coat guard with glowing eyes; pose(t,{state,x,z,face}); Mob Archive'},
  'market-person': {group:'character',build:(o={})=>K.marketPersonModel(o),note:'robed desert market person with a head wrap, merged into four meshes; seed picks colors; pose(t,{speed,talk,attack,armUp})'},
  'lifelike-head': {group:'character',build:(o={})=>LH.lifelikeHeadModel(o.face),note:'a realistic head and shoulders from Google\'s GNM model (models/lifelike/, docs/lifelike-head.md); userData.setFace(face) takes a face from src/player-face.js; empty until its files load; pose(t,{look})'},
  'shared-person': {group:'character',build:(o={})=>SP.sharedPersonModel(o),note:'the shared 3D NPC bodies (body: man, woman, aritea or ezonai; models/npc-*.glb, see docs/npc-base.md) dressed as market people; colors from a recipe; shows the market person until the file loads; hairStyle puts the lifelike head\'s locks on it (figure-hair.js); pose(t,{speed,talk,attack,armUp})'},
  'aritor-held': {group:'prop',build:({kind='basket'}={})=>heldModel(kind),note:'what a townsperson holds or shoulders: basket, sack, bread, stick, mug, broom, hammer, book, lute, bucket, net (HELD_NAMES); the crowd of crowd-person.js fits them to the hands; pose(t)'},
  'aritor-wear': {group:'character',build:(o={})=>{const look=aritorLook(o.seed??1,o);return SP.sharedPersonModel({...personRecipe({...look,items:o.items||[o.item||'cloak']}),finish:stripes(look.stripe)})},note:'a figure of Ari in something tried on at a dressing room: item (or items) of hood, cloak, cap, hat, headscarf, scarf, jewels, satchel, underrobe (aritor-wear.js builds each to the body it is on), body, seed, people; pose(t,{speed,talk,attack,armUp})'},
  'aritor-person': {group:'character',build:(o={})=>{const look=aritorLook(o.seed??1,o);return SP.sharedPersonModel({...personRecipe(look),finish:stripes(look.stripe)})},note:'someone from the streets of Aritor in full detail: seed, people (koshan, attarian, reshavi, braskite, majan, spadillite, nandooran, yorida, grooda, geim, nefarian, maradell), body (carter, merchant, weaver, matron), role (town, merchant, slave); whole crowds that swap detail by distance come from crowd-person.js; pose(t,{speed,talk,attack,armUp})'},
  keeper: {group: 'character', build: () => H.bakeRecipe(H.KEEPER), note: 'the Keeper: sculpted NPC recipe, baked by the NPC kit, posed in game.js'},
  // the hamlet door room (hamlet.js and hamlet-*.js): storybook village, villagers and the night thing
  cottage: {group:'prop',build:(o={})=>M.cottageModel({storeys:(o.variant|0)%2+1,roof:['thatch','slate'][(o.variant|0)>>1&1],...o}),note:'crooked half-timbered cottage (jetty, thatch or slate, shutters, door); pose(t,{lit,shutters,door}); smithy:true adds an open forge'},
  chapel: {group:'prop',build:(o={})=>M.chapelModel(o),note:'enterable stone chapel with bell tower, pews, altar and stained glass; pose(t,{lit,ring})'},
  'lamp-post': {group:'prop',build:()=>M.lampPostModel(),note:'wrought-iron street lamp; userData.head; pose(t,{lit})'},
  'well-house': {group:'prop',build:()=>M.wellHouseModel(),note:'stone well under a little shingled roof'},
  'arch-gate': {group:'prop',build:()=>M.gateModel(),note:'plank door in a stone arch with a warm pane; pose(t,{open})'},
  'dry-stone-wall': {group:'prop',build:(o={})=>M.stoneWallModel({length:3,...o}),note:'dry-stone wall along x; length, seed'},
  'hay-cart': {group:'prop',build:(o={})=>M.cartModel(o),note:'two-wheeled hay cart; seed'},
  'village-barrels': {group:'prop',build:(o={})=>M.barrelsModel(o),note:'coopered barrels and a sack; seed'},
  'bread-table': {group:'prop',build:(o={})=>M.marketTableModel(o),note:'market table with loaves and pumpkins; seed'},
  'washing-line': {group:'prop',build:(o={})=>M.washingLineModel(o),note:'two posts and sagging laundry; pose(t,{wind})'},
  scarecrow: {group:'prop',build:(o={})=>M.scarecrowModel(o),note:'straw scarecrow in a patched coat; seed'},
  signpost: {group:'prop',build:(o={})=>M.signpostModel(o),note:'leaning wooden signpost with carved arrow boards (no lettering)'},
  'obsidian-sword': {group:'prop',build:()=>M.obsidianSwordModel(),note:'knapped obsidian sword, gold and leather hilt, grip at origin; pose(t,{glint})'},
  villager: {group:'character',build:(o={})=>M.villagerModel({role:'baker',...o}),note:'sculpted storybook villager (smith, baker, farmer, widow, priest, boy, girl); pose(t,{speed,state,fallen,scared,attack})'},
  'hamlet-remains': {group:'prop',build:(o={})=>hamletRemainsModel(o),note:'a lost villager\'s hat in a drift of straw (role picks the hat)'},
  'night-thing': {group:'creature',build:()=>M.nightThingModel(),note:'the hamlet night thing; pose(t,{speed,state,attack,fallen,limbs,flinch}); userData.limbs'},
  'night-thing-limb': {group:'prop',build:(o={})=>M.nightThingLimb(['armL','armR','legL','legR'][(o.variant|0)%4]),note:'a severed night thing limb lying on the ground; pose(t,{twitch})'},
  // the living things of Aritor (aritor-life.js): rigid parts the room instances (lifeParts, citizenParts); pose(t,{speed,state}), facing -z
  'aritor-tidewalker': creature(() => lifeModel('tidewalker'), 'Aritor shore crab-like shellfish, 0.35 m, domed ridged shell; walks sideways'),
  'aritor-padayipm':   creature(() => lifeModel('padayipm'), 'black masked glider with a ringed bushy tail; state walk/sit/climb/glide'),
  'aritor-basodor':    creature(() => lifeModel('basodor'), 'armored lake beast, 5 m body and 14 m of rayed fins, harnessed; undulates'),
  'aritor-jecooth':    creature(() => lifeModel('jecooth'), 'lake fish 0.6 m long, deep in the shoulder, a mouth full of sharp teeth; swims, or state still'),
  'aritor-bruskav':    creature(() => lifeModel('bruskav'), 'docile shaggy draft beast, 1.9 m at the hump, with yoke; state walk/trot/canter/harnessed/idle/graze (aritor-beasts.js; moving ones take t as the share of a stride)'),
  'aritor-barber':     {group: 'prop', build: ({piece='chair'} = {}) => adaptPose(barberModel({piece}), () => {}), note: "what an Aritor barber works with (aritor-barber.js): piece chair, mirror (wall glass with shelf, lamps and the slate beside it), pole (the striped staff), washstand or towels"},
  'aritor-horse':      creature(({coat} = {}) => lifeModel('horse', {coat}), 'saddle horse of Kosh, 1.55 m at the withers, with bridle and saddle; coat 0..5; state walk/trot/canter/idle/graze/tied/toss/dead'),
  // the animals of Setil (aritor-fauna.js, aritor-fauna-wild.js; docs/aritor.md "The animals"). coat: a row of PELTS in aritor-beasts.js
  ...Object.fromEntries([['skotter','racing beast of the Attarians, 2.1 m at the back, thin plated legs; walk/trot/canter/idle/graze/lie/dead'],['goat','horned goat, 0.75 m; walk/trot/canter/idle/graze/lie/dead'],['dog','yard dog, 0.6 m; walk/trot/canter/idle/graze (sniffs)/sit/lie/dead'],['cat','street cat; walk/trot/canter/idle/sit/lie/dead'],
    ['pig','farm pig, 0.7 m; walk/trot/canter/idle/graze/lie/dead'],['donkey','donkey, 1.05 m, with a cross on its back; walk/trot/canter/idle/graze/lie/dead'],['deer','deer, 0.95 m at the back (antlers: a stag); walk/trot/canter/idle/graze/lie/dead'],['rabbit','rabbit; walk (hops)/canter/idle/graze/sit/lie/dead'],
    ['dragon','small wild dragon the size of an eagle, wings 1.9 m across; fly/glide/perch/preen/call/sleep/dead'],['flomgogem','bald pink climber with a long tongue, on a trunk; cling/climb/call/sleep/dead'],['treeosk','round-eared furry climber, on a trunk; cling/climb/call/sleep/dead'],['vinebug','leaf-winged vine bug, 0.15 m; fly/bask/dead']]
    .map(([k,note])=>['aritor-'+k,creature(({coat,antlers}={})=>lifeModel(k,{coat,antlers}),note)])),
  'aritor-skizat':    creature(({coat,bull}={})=>lifeModel('skizat',{coat,bull}),'two-legged scaled runner of the Reshavi desert, 1.9 m at the back, with yacaks to steer by (bull: blue and red, horned); walk/trot/canter/idle/graze/lie/call (aritor-skizat.js)'),
  'aritor-panther':   creature(()=>lifeModel('panther'),'Majan panther: a black cat 1.25 m at the shoulder with long teeth below its jaw; walk/trot/canter/idle/eat/stalk/leap/hurt/dead/roar (aritor-panther.js)'),
  'aritor-vinehive':   {group:'prop',build:({seed=1}={})=>aritorMesh(vineHive({seed})),note:'a hive of vine bugs: a knot of green vines on a trunk'},
  'aritor-citizen':    {group: 'character', build: ({role, seed = 3, lod = 0} = {}) => citizenModel({role, seed, lod}), note: 'Aritor townsfolk, guards and children by role (CITIZEN_ROLES) and seed; pose(t,{speed,state:walk/idle/carry/sit/talk/hammer/sweep/draw/drink/perform/guard/...})'},
  'metal-dragon': {group:'prop',build:()=>metalDragon(),note:'a flying machine of steel plates and gold, 14 m long and as wide, with railings, a steering column and yellow stones; pose(t,{speed}): 0 stands with folded wings, 1 flies; faces -z (dragonParts, dragonPose for a room of its own)'},
  'aritor-event': {group: 'prop', build: ({kind = 'ball'} = {}) => adaptPose(aritorMesh(EVENT_MODELS[kind]()), () => {}), note: 'the small things of Aritor\'s street events (kind: ball, loaf, gobum, purse, bread, wheel, lamp, pole, firebowl, hearth, padorakCake, table, coin)'},
  // Aritor's walk-in shop or tavern (aritor-interiors.js): front faces -z
  'aritor-house-inside': {group: 'prop', build: ({style=0, district=0} = {}) => adaptPose(aritorMesh(houseInside({style, district})), () => {}), note: 'Aritor ordinary house ground floor: room, windows, furniture (aritor/homes.js picks the floor plan)'},
  'aritor-housewares': {group: 'prop', build: ({seed=3} = {}) => adaptPose(housewaresModel({seed}), () => {}), note: 'the small things of Aritor households, all in rows: crockery, food, candles, books, linen, baskets, tools, toys, plants, wall hangings, rugs'},
  'aritor-courtyard': {group: 'prop', build: ({seed=1, kind='noble', form='pergola', open=true, lod=0} = {}) => adaptPose(aritorMesh(courtyard({seed, kind, form, open, lod})), () => {}), note: 'what turns three houses into a courtyard house: street wall with arched gate (kind noble) or railing (villa), arcade, clipped trees, a pergola (form)'},
  'aritor-store': {group: 'prop', build: ({trade='baker', kind='shop'} = {}) => adaptPose(storeModel({trade, kind}), () => {}), note: 'Aritor ground-floor shop (trade: baker, books, smith, ...) or tavern (kind) with front, sign, interior and furniture'},
  // Aritor's written signs, notice board and curiosities (aritor-props.js); lettering comes from aritor/signs.js in the city's own material
  'aritor-arena-floor': {group:'prop',build:()=>arenaHillModel(),note:'the sand of the Barbitseum in Aritor from above, small: four hills with one ramp each, a hundred school stones, the banners round the wall (aritor-arena.js, numbers in src/aritor/arena/shape.js); static, pose does nothing'},
  'aritor-arena-seat': {group:'character',build:({lod=0}={})=>{const g=spectator(lod),q=new THREE.BufferGeometry();for(const k of ['position','normal','color'])q.setAttribute(k,g.attributes[k]);q.setIndex(g.index);const m=new THREE.Mesh(q,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9})),r=new THREE.Group();r.add(m);return adaptPose(r,()=>{})},note:'one of the thousands in the seats of the Barbitseum (lod 0 or 1); src/aritor/arena/crowd.js draws them all in two calls, dyes them and lets them cheer; static here'},
  'aritor-restroom-furniture': {group: 'prop', build: () => adaptPose(latrineFurnitureModel(), () => {}), note: 'the public restrooms in rows: marble keyhole bench, water channel, painted wall, basins, sponges, tip bowl, mop, herbs, lamp, niche, grate (aritor-latrine-kit.js)'},
  'aritor-post-furniture': {group: 'prop', build: () => adaptPose(postFurnitureModel(), () => {}), note: 'the Dragon Post in rows: pigeonholes, counter with scales and wax, sorting table, letter tubes on pegs, harness, board of who is out, scribe\'s desk, parcels, perch, nest, trough, basket on a rope, landing, handrail (aritor-post-kit.js)'},
  'aritor-nimroot': {group: 'prop', build: () => adaptPose(nimrootModel(), () => {}), note: 'nimroot, the living pipes of Aritor: the seed in its cupboard with spike and wiver stone, a trained run with bronze rings and brackets, a graft, spouts, a street tap over a basin (aritor-nimroot.js)'},
  'aritor-civic-furniture': {group: 'prop', build: () => adaptPose(civicFurnitureModel(), () => {}), note: 'every piece of the civic buildings furniture in rows (aritor-civic.js, aritor-civic-kit.js)'},
  'aritor-sign': {group: 'prop', build: ({key='square', form='stele'} = {}) => adaptPose(aritorMesh(AR.citySign({key, form})), () => {}), note: 'a written sign: form stele (carved marble), post (painted board on two posts) or plate (street plate); key from PLACE_SIGNS'},
  'aritor-hanging-sign': {group: 'prop', build: ({key='h.baker', w=1.06, lamp=false} = {}) => adaptPose(aritorMesh(hungSign({key, w, lamp})), () => {}), note: 'a painted board on an iron arm out over the street, its picture and name on both faces (aritor-signs.js); key h.<trade, tavern, house, road or quarter> from signs.js'},
  'aritor-noticeboard': {group: 'prop', build: ({seed=1} = {}) => adaptPose(aritorMesh(AR.noticeBoard({seed})), () => {}), note: 'blank wooden notice board under a little roof, scraps at its edges'},
  'aritor-price-slate': {group: 'prop', build: ({seed=1} = {}) => adaptPose(aritorMesh(AT.priceSlate({seed})), () => {}), note: 'blank chalk price slate in a timber frame on a little easel, face 0.95 x 0.75 m (aritor/trade/slates.js writes on it)'},
  'aritor-price-board': {group: 'prop', build: ({seed=1} = {}) => adaptPose(aritorMesh(AT.priceBoard({seed})), () => {}), note: 'weathered market price board on two posts under a little tiled roof, face 2.2 x 1.5 m'},
  'aritor-ship-board': {group: 'prop', build: ({seed=1} = {}) => adaptPose(aritorMesh(AT.priceBoard({seed,size:AT.SHIP_BOARD})), () => {}), note: 'the larger market board for the news of the day, face 2.6 x 1.8 m'},
  'aritor-curio': {group: 'prop', build: ({kind='gadoscope', seed=1} = {}) => adaptPose(aritorMesh(AR.curio({kind, seed})), () => {}), note: 'Aritor curiosity: gadoscope, flipstall, moondial, gametable, wishbasin, memorial, puppets, washnest (sleeping padayipm), halfstatue, loft (small dragons)'},
  // Aritor's big buildings seen from outside (aritor-palace.js, aritor-landmarks.js): lod 0 close, 1 mid, 2 skyline; front faces -z
  'aritor-palace': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.palace.build({seed, lod})), note: 'The Grand Palace, 400 x 300 m: central dome held by three tegastones, wings, pillared steps, gardens, dragon eyrie'},
  'aritor-barbitseum': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.barbitseum.build({seed, lod})), note: 'Aritor round arena 180 m across: three tiers of arches, five bannered gates, stands, canopy and the Watch Tower'},
  'aritor-library': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.library.build({seed, lod})), note: 'The Library of Aritor, seven floors with four corner towers, a pillared portico and a dome to 70 m'},
  'aritor-college': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.college.build({seed, lod})), note: 'Aritor college hall with tiled roof and entrance bay (w, d, floors)'},
  'aritor-quad': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.quad.build({seed, lod})), note: 'Aritor college lawn with paths, fountain, benches and trees'},
  'aritor-tega': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.tega.build({seed, lod})), note: 'Aritor Tega School: ten foot wall with ranges built into it, gate, arispring well, skideram tree, training yard'},
  'aritor-school': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.school.build({seed, lod})), note: 'Aritor another gladiator school like Tega, plainer colors by seed'},
  'aritor-oboras': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.oboras.build({seed, lod})), note: 'Aritor four-story flat-roofed apartment house with an outside stair and a chair on the roof'},
  'aritor-belltower': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.belltower.build({seed, lod})), note: 'Aritor 30 m bell tower with an open belfry, three kinds by seed'},
  'aritor-gate': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.gate.build({seed, lod})), note: 'Aritor the West Wall gate: twin towers and closed doors'},
  'aritor-walltower': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.walltower.build({seed, lod})), note: 'Aritor round tower of the West Wall (r, h)'},
  'aritor-sercie': {group: 'prop', build: ({section, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.sercie.build({section, lod})), note: 'Sercie Tower on its crag, with the bridge to it (aritor-sercie.js; section: rock, bridge, halls or tower, all if left out)'},
  'aritor-wall': {group: 'prop', build: ({seed = 1, lod = 0} = {}) => aritorMesh(ARITOR_LANDMARKS.wall.build({seed, lod})), note: 'Aritor a stretch of the West Wall with a crenellated walk (len, d, h, y, y1)'},
};

// Aritor's street things and set pieces (aritor-props.js), in the mesh format of docs/aritor.md
for(const [id,fn,note] of [['aritor-village-cart','villageCart','open bruskav cart with a plank bench down each side, for the road to the village; Kit geometry'],['aritor-lantern','lantern','pole lantern with a red faddras cube and pull-down shade'],['aritor-wall-lantern','wallLantern','faddras lantern on a wall bracket'],['aritor-wiverwell','wiverwell','stone well where wiver keeps the water circling'],['aritor-arispring','arispring','overflowing arispring fountain'],['aritor-spring','spring','source pool ringed with boulders'],['aritor-waterfall','waterfall','stream dropping 24 m off a cliff into foam'],['aritor-mosaic','mosaic','22 m plaza floor of faddras tiles that glows at night'],['aritor-square','square','public square statue with steps, lamps, planters and benches'],['aritor-planter','planter','stone planter with a trimmed tree'],['aritor-flagpole','flagpole','tall standard with a long pennant of Kosh'],['aritor-lake-birds','flock','round violet lake birds with gold crests, pecking about'],['aritor-garden-wall','gardenWall','garden wall covered in tomalt bark'],['aritor-bench','bench','street bench, timber or marble'],['aritor-barrel','barrel','hooped barrel'],['aritor-crate','crate','braced crate'],['aritor-goods','goods','baskets, sacks and jars of market goods'],['aritor-stall','stall','market stall with striped awning (seed picks the goods)'],['aritor-cart','cart','two-wheeled cart for a bruskav'],['aritor-carriage','carriage',"a noble's carriage for a bruskav"],['aritor-carriage-wheel','carriageWheel','one spoked carriage wheel at its axle'],['aritor-hitchrail','hitchrail','timber rail with iron rings to tie horses to'],['aritor-alms-bowl','almsBowl','turned wooden bowl with a few coins, as set before somebody who asks'],['aritor-laundry','laundry','washing on a line'],['aritor-banner','banner','banner of Kosh'],['aritor-shore-rock','rock','shore boulder with the tidewalker brown band'],['aritor-bridge','bridge','stone arch bridge'],['aritor-quay','quay','harbor wall with steps and bollards'],['aritor-pier','pier','plank pier on piles'],['aritor-door-between','aritorDoor','the Door Between: marble frame and ringed leaf, alone on the sand'],['aritor-standing-mirror','standingMirror','tall gadinium-framed standing mirror on marble feet; the glass is added by whoever places it'],['aritor-writing-slab','writingSlab','upright marble slab on a plinth, its face left blank to write on'],['aritor-tryst-dial','trystDial','gadinium dial with rings for the sun, Kalon and Tomah'],['aritor-town-mark','townmark','market odds and district landmarks (mark: sacks, dyevat, bellpost, sphere, stable, forge, keel, vats, gazebo, washhouse, nets and more)'],['aritor-guardhouse','guardhouse','city guard post in deep red and gray'],['aritor-gateway','gateway','arch or pair of pillars where a road enters a quarter'],['aritor-stall-cover','stallCover','night tarpaulin over a market stall']])
  ASSETS[id]={group:'prop',build:({seed,lod}={})=>aritorMesh(AR[fn]({seed,lod})),note};
for(const [id,fn,note] of [['aritor-lake-ship','ship','lake ship, one or two masts by seed'],['aritor-barge','barge','farm barge heaped with produce'],['aritor-fishing-boat','fishingBoat','small fishing boat'],['aritor-patrol-boat','patrolBoat','Koshan patrol boat with shields and blue pennants'],['aritor-trestocur','trestocur','trestocur tree with spiraling trunks'],['aritor-old-trestocur','oldTrestocur','the oldest trestocur of an island: a dozen stems grown into one, 12 m high']])
  ASSETS[id]={group:'prop',build:({seed,lod}={})=>aritorMesh(AB[fn]({seed,lod})),note};
for(const [id,fn,note] of [['aritor-ordus','ordusRow','four ordus plants in a row: tall stalks, white flowers, fruit (ripe: 1 green, 2 orange, 3 purple)'],['aritor-ordus-plot','ordusPlot','a square of ordus rows seen from afar'],
  ['aritor-island-branches','islandDome','trestocur branches woven like a basket turned over, 28 m across (r, h)'],['aritor-island-rim','islandRim','4 m of a farm island\'s rim of roots'],['aritor-island-growth','islandGrowth','fern, root loop or reeds of the mat, by seed'],
  ['aritor-island-hut','islandHut','reed hut under thatch (long: the hamlet\'s)'],['aritor-island-hut-inside','islandHutInside','what a family has in its hut: mats, clay hearth, low table, cradle (long, baby)'],['aritor-island-blanket','islandBlanket','a blanket over a sleeper on a mat'],['aritor-island-doorlog','islandDoorlog','half a log for a doorstep'],['aritor-yard-fowl','yardFowl','the jungle fowl as a yard hen (cock, peck)'],['aritor-island-shed','islandShed','open picking shed with baskets'],['aritor-island-baskets','islandBaskets','three baskets of ordus fruit'],['aritor-jecooth-basket','jecoothBasket','a creel of jecooth'],
  ['aritor-island-crates','islandCrates','three stacked crates'],['aritor-island-rack','islandRack','drying rack of fish or leaves, by seed'],['aritor-island-stool','islandStool','a stump to sit on'],['aritor-island-fire','islandFire','embers in a ring of stones with a pot'],
  ['aritor-island-garden','islandGarden','fenced kitchen garden of the Old Island: greens, beans on poles, gourds'],['aritor-island-wash','islandWash','washing between two forked poles, 5 m'],['aritor-island-nets','islandNets','fishing net hung over a rail'],['aritor-island-skiff','islandSkiff','skiff keel up on trestles'],
  ['aritor-island-wood','islandWood','stacked logs, 2.2 m'],['aritor-island-jars','islandJars','water jars'],['aritor-island-oven','islandOven','bread oven of clay on stones'],['aritor-island-bench','islandBench','bench cut from a log'],['aritor-island-root','islandRoot','a great root arched out of the ground'],['aritor-island-lamp','islandLamp','lantern on a bent pole'],
  ['aritor-island-jetty','islandJetty','small landing of planks'],['aritor-ferry-stage','ferryStage','the lake ferry\'s landing stage with its lanterns'],['aritor-lake-ferry','lakeFerry','broad lake ferry with awning, benches and rails, 16 m; basodors pull it']])
  ASSETS[id]={group:'prop',build:({seed,lod,...o}={})=>aritorMesh(AIS[fn]({seed,lod,...o})),note};
ASSETS['aritor-fire-show']={group:'prop',build:({seed}={})=>fireShowModel({seed}),note:'Aritor the Bard\'s fire: flames, and the figures of smoke and light that tell how Agravosk was made (pose plays it through)'};
ASSETS['aritor-tide-rocks']={group:'prop',build:({seed,lod}={})=>aritorMesh(tideRocks({seed,lod})),note:'Aritor the rocks at the waterline with the four-foot tidewalker band, darkest in the middle (origin at mean lake level)'};

// open-country scenery (landscape.js)
ASSETS['mountain-range']={group:'prop',build:(o={})=>L.mountainRangeModel(o),note:'snowy ridgelines that ride with the camera as a horizon backdrop; Still Wood, High Meadow'};
ASSETS['sky-dome']={group:'prop',build:(o={})=>L.skyDomeModel(o),note:'daytime sky with sun and drifting clouds, a backdrop; High Meadow'};
ASSETS['grass-tuft']={group:'prop',build:(o={})=>L.grassTuftModel(o),note:'a light clump of meadow grass for instancing (daylit, sways)'};
ASSETS['flower-tuft']={group:'prop',build:(o={})=>L.flowerTuftModel(o),note:'a patch of small wildflowers of one color for instancing (daylit, sways)'};
ASSETS.butterfly={group:'creature',build:(o={})=>L.butterflyModel(o),note:'a tiny butterfly; pose(t,{speed}) flaps; High Meadow scenery, harmless'};
// the Blacksmith's weapons (weapons.js): grip at the origin, head up +y
for (const id of WEAPON_MODELS) ASSETS['weapon-' + id] = {group: 'prop', build: () => weaponModel(id), note: 'the Blacksmith\'s ' + id + ' in 3D; grip at the origin, head up +y' + (id === 'crossbow' ? ' (rotation.x=PI/2 aims it)' : '')};

// furnishings (furnishings.js): the room builder's set dressing, one entry each
for (const id of FURNISHINGS) ASSETS['furn-' + id] = {group: 'prop', build: (o = {}) => furnishing(id, o), note: 'room furnishing \'' + id + '\' (primitives; pose(t) animates flames, holograms, crystals where it has them)'};

// the still wood cabin (cabin.js, cabin-rooms.js)
ASSETS['log-cabin'] = {group: 'prop', build: (o = {}) => logCabinModel(o), note: 'log cabin with a porch, chimney and warm windows; pose(t,{open,shut,glow,shake,smoke,inside})'};
ASSETS['cabin-hatch'] = {group: 'prop', build: () => cabinHatchModel(), note: 'cellar doors over a flight of stone steps; pose(t,{bar,open})'};
for (const type of ['bookcase', 'clock', 'wardrobe', 'fireplace', 'painting', 'panel', 'trapdoor']) ASSETS['cabin-passage-' + type] = {group: 'prop', build: (o = {}) => cabinPassageModel(type, o), note: 'secret passage behind a ' + type + '; pose(t,{open,broken})'};
for (const type of ['bookcase', 'clock', 'wardrobe', 'painting', 'fireplace', 'door', 'panel']) ASSETS['cabin-decoy-' + type] = {group: 'prop', build: (o = {}) => cabinDecoyModel(type, o), note: 'a ' + type + ' that only rattles; pose(t,{use})'};
for (const id of Object.keys(CABIN_PROPS)) ASSETS['cabin-prop-' + id] = {group: 'prop', build: (o = {}) => cabinPropModel(id, o), note: 'cabin furniture: ' + id};
for (const kind of ['parlor', 'kitchen', 'study', 'bedroom', 'nursery', 'trophy', 'workshop', 'attic', 'cellar']) ASSETS['cabin-room-' + kind] = {group: 'prop', build: () => cabinRoomModel({id: 1, kind, x0: -3, x1: 3, z0: -5, z1: 0}), note: 'cabin room shell and dressing: ' + kind};

// the Neon Run (neon-kit.js): fluorescent paint that glows under black light
for (const [id, group, build, note] of [
  ['neon-alien', 'creature', (o = {}) => NK.neonAlienModel({kind: (o.variant | 0) % 4, ...o}), 'neon alien; kind 0 gray, 1 octopus, 2 one-eyed blob, 3 bug; pose(t,{phase})'],
  ['neon-astronaut', 'character', () => NK.neonAstronautModel(), 'stranded astronaut, waving; pose(t,{phase})'],
  ['neon-saucer', 'prop', () => NK.neonSaucerModel(), 'little saucer with a pilot; pose(t,{phase})'],
  ['neon-cart', 'prop', () => NK.neonCartModel(), 'dark ride cart with a blaster; color; userData.gun, tip, dash'],
  ['neon-arch', 'prop', () => NK.neonArchModel(), 'arch of light over a track; color; userData.tube'],
  ['neon-robot', 'character', () => NK.neonRobotModel(), 'prize counter robot; pose(t,{cheer})'],
]) ASSETS[id] = {group, build, note};
// the carnival (carnival-people.js, carnival-booths.js, carnival-rides.js)
ASSETS['carnival-person'] = {group: 'character', build: (o = {}) => CP.carnivalPersonModel({role: ['goer', 'kid', 'worker', 'clown'][(o.variant | 0) % 4], ...o}), note: 'carnival goer, kid, striped-vest worker or clown; seed, hold (balloon, candy, popcorn); pose(t,{speed,state,attack,armUp}), state wave/cheer/juggle/point/reach/fume/arms/throw/tickle; userData.mad(on), pied(on)'};
ASSETS['racing-pig'] = {group: 'creature', build: () => CP.racingPigModel(), note: 'racing pig in a colored bib; userData.goggles(on); pose(t,{speed}); Mob Archive'};
ASSETS['toy-duck'] = {group: 'prop', build: (o = {}) => CP.duckyModel({kind: (o.variant | 0) % 3}), note: 'floating bath duck: yellow, pink, or gold in a top hat; pose(t,{phase})'};
for (const [id, build, note] of [
  ['carnival-booth', o => CB.carnivalBoothModel({c: o.seed | 0, ...o}), 'striped carnival game stand with a bulb-lit name sign, plush prizes and a flag; w, d, c (stripes 0-5), name, counter'],
  ['carnival-banner', o => CB.carnivalBannerModel(o), 'bulb-lit show banner on two posts; name, sub, w, h, c'],
  ['ticket-booth', () => CB.ticketBoothModel(), 'round striped ticket kiosk with a cone roof, till and ticket wheel; window on +z'],
  ['carnival-gate', () => CB.carnivalGateModel(), 'two striped towers and an arch: EXIT inside (+z), CARNIVAL outside'],
  ['exit-sign', () => CB.exitSignModel(), 'lit EXIT arrow board on a post; dir -1, 0, 1'],
  ['high-striker', () => CB.highStrikerModel(), '6 m strength tester; userData.puck, lever, bell; pose(t,{ring})'],
  ['skee-alley', () => CB.skeeAlleyModel({hoops: [{x: 0, y: 0.7, r: 0.08, pts: 50, hole: {x: 0, y: 0.66, r: 0.046}}], ten: {x: 0, y: 0.1, r: 0.06}}), 'skee-ball alley; hoops [{x,y,r,pts,hole}]; userData.target is the tilted board'],
  ['mechanical-bull', () => CY.bullModel(), 'mechanical bull in a padded ring; pose(t,{yaw,pitch,roll,dip,side}); userData.saddle'],
  ['circus-cannon', () => CY.cannonModel(), 'human cannon, muzzle toward -z; pose(t,{yaw,pitch,kick,lit})'],
  ['airbag', () => CY.landingModel('net'), 'striped landing airbag; landingModel also makes a paddling pool and a giant teacup'],
  ['sky-hoop', () => CY.skyHoopModel(), 'striped hoop to fly through'],
  ['windsock', () => CY.windsockModel(), 'windsock on a pole; pose(t,{wind})'],
  ['tug-pit', () => CY.tugPitModel(), 'tug of war mud pit and rope; pose(t,{p})'],
  ['log-pond', () => CY.logPondModel(), 'log rolling pond; pose(t,{turn})'],
  ['wire-walk', () => CY.wireWalkModel(), 'tightrope between two towers with a net'],
  ['balance-pole', () => CY.balancePoleModel(), 'tightrope walker\'s pole'],
  ['pigeon', () => CY.pigeonModel(), 'pigeon; pose(t,{fly})'],
  ['greased-pole', () => CY.greasedPoleModel(), 'tall pole with a ham on top; userData.turn'],
  ['bumper-arena', () => CY.bumperArenaModel(), 'bumper car arena with a lit canopy'],
  ['bumper-car', () => CY.bumperCarModel(), 'bumper car, nose toward -z; pose(t,{steer})'],
  ['dunk-tank', () => CY.dunkTankModel(), 'dunk tank; pose(t,{x,y,drop}); userData.seat'],
  ['mole-board', () => CY.moleBoardModel(), 'whack-a-mole cabinet; userData.deck, hole(i)'],
  ['mole', o => CY.moleModel(o), 'mole from the waist up; kind plain/helmet/gold/dodger/boxer; pose(t,{punch})'],
  ['mole-mallet', () => CY.moleMalletModel(), 'soft red mallet'],
  ['eat-pie', () => CY.eatPieModel(3), 'blueberry pie, 0 to 4 quarters left'],
  ['tin-range', () => CY.tinRangeModel({rows: {duck: {y: 0.62}, rabbit: {y: 0.24}}, steel: [{x: 1.2, y: 0.3, r: 0.15}], bell: {x: 0, y: 1.36, r: 0.13}}), 'shooting gallery backdrop with wave boards, steel plates and a hooded bell'],
  ['tin-duck', () => CY.tinModel('duck'), 'flat tin target; duck, rabbit or plate'],
  ['cork-rifle', () => CY.rifleModel(), 'gallery rifle, barrel toward -z'],
  ['knife-wheel', () => CY.knifeWheelModel(), 'knife thrower\'s wheel; userData.wheel'],
  ['throwing-knife', () => CY.throwingKnifeModel(), 'throwing knife, point toward -z'],
  ['big-scale', () => CY.bigScaleModel(), 'tall platform scale; pose(t,{dial})'],
  ['crystal-table', () => CY.crystalTableModel(), 'fortune teller\'s table and crystal ball; pose(t,{glow})'],
  ['mirror-hall', () => CY.mirrorHallModel(), 'hall of mirrors front'],
  ['meteor', () => CY.meteorModel(), 'burning rock flying along -z, radius 1; pose(t,{fire})'],
  ['crater', () => CY.craterModel(), 'scorched crater, radius 1'],
  ['coin-pusher', () => CB.coinPusherModel(), 'coin pusher cabinet with a sliding shelf; pose(t,{face}); userData.y, shelf, chute'],
  ['pie', () => CB.pieModel(), 'cream pie in a tin with a cherry'],
  ['plush-bear', () => PZ.plushBearModel(), 'sitting plush bear with a red bow; pose(t,{squeeze})'],
  ['fish-bowl', () => PZ.fishBowlModel(), 'glass bowl with gravel, weed and a goldfish going round'],
  ['band-organ', () => PZ.bandOrganModel(), '2.4 m fairground organ: pipes, drums, bulbs and a bandmaster; pose(t,{play})'],
  ['hand-mirror', () => PZ.handMirrorModel(), 'gilt hand mirror; userData.show(texture) puts a live picture in the glass'],
  ['moon-piece', () => PZ.moonPieceModel(), 'cratered lump of moon that lights itself'],
  ['whoopee-cushion', () => PZ.whoopeeModel(), 'pink rubber cushion; pose(t,{squash})'],
  ...['candy', 'fish', 'glow', 'nose', 'buzzer', 'boater', 'popcorn', 'dice', 'pass', 'golden', 'tonic', 'coat'].map(id => ['prize-' + id, () => PZ.prizeModel(id), 'carnival prize shelf: ' + id + ' (src/prizes/index.js)']),
  ['pie-table', () => CB.pieTableModel(), 'pie stand table with a stack of pies and a face-hole board'],
  ['shark-fin', () => CB.sharkFinModel(), 'rubber shark, mostly fin'],
  ['comet', () => CB.cometModel(), 'the striker puck red hot with a tail of fire, flying along -z'],
  ['moon', () => CR.moonModel(), 'cratered moon that can be blown to pieces; pose(t,{boom}) seconds since, -1 whole'],
  ['duck-pond', () => CB.duckPondModel({hw: 1.25, r: 0.38}), 'oval trough of running water for a duck game; pose(t)'],
  ['claw-machine', () => CB.clawMachineModel(), 'glass claw machine with a cable claw; pose(t,{drop,open,ox,oz}); userData.carriage'],
  ['ticket-roll', () => CB.ticketRollModel({value: 50, r: 0.12}), 'roll of prize tickets; value 5-100, r'],
  ['rope-ladder', () => CB.ropeLadderModel(), 'long rope ladder over a crash mat, up to a bell; pose(t,{tilt,ring})'],
  ['hang-bar', () => CB.hangBarModel(), 'pull-up bar over a mat'],
  ['pig-track', () => CB.pigTrackModel(), 'four fenced racing lanes with a starting gate; pose(t,{open})'],
  ['popcorn-cart', () => CB.popcornCartModel(), 'red popcorn cart'],
  ['balloon-bunch', () => CB.balloonBunchModel(), 'a weighted bunch of balloons; pose(t)'],
  ['big-top', () => CB.bigTopModel(), 'round striped circus tent'],
  ['milk-bottle', () => CB.milkBottleModel(), 'white milk bottle to knock over'],
  ['coaster', () => CR.coasterModel({points: [[0, 3, 0], [0, 9, -14], [12, 4, -20], [18, 7, -4], [10, 3, 8]]}), 'roller coaster on any closed run of points, banked by the forces, with a running train; wood, lift, cars; pose(t)'],
  ['kart', () => KT.kartModel(), 'go-kart, nose to -z; userData.paint(look); pose(t,{steer,roll,slide,boost,go})'],
  ['kart-driver', () => KT.kartDriverModel(), 'driver for a kart; face: pig, clown, duck, strong, seer, mole, or barker (players sit in as themselves); pose(t,{steer,lean,cheer,back})'],
  ['kart-paddock', () => KT.kartPaddockModel(), 'the go-kart paddock: an open striped roof over a counter, a turntable, a rack of tracksuits and the gate to the track'],
  ['old-elevator', () => KD.oldElevatorModel(), 'an old brass elevator with a dial over the doors; pose(t,{open,lit,dial,shake})'],
  ['deep-gate', () => KD.deepGateModel(), 'a dark opening 9 m wide in a plain frame'],
  ['brain', () => BW.brainModel(), 'a brain, 24 cm, front toward +z'],
  ['brain-jar', () => BW.brainJarsModel(), 'a brain in a jar with a small lamp; brainJarsModel(list) draws any number of them as four instanced meshes'],
  ['cold-cabinet', () => {const g = BW.coldCabinetsModel(); g.add(BW.brainJarsModel(BW.jarSpots({x: 0, y: 0, z: 0, ry: 0}))); return g}, 'refrigerated glass-door cabinet with four lit shelves; coldCabinetsModel(list), jarSpots(cabinet)'],
  ['lab-robot', () => BW.labRobotModel(), 'white wheeled laboratory robot with one lens, two working arms and two thin ones; pose(t,{L,R,grip,look,lean,probe,roll,busy}), hands go where L and R say'],
  ['open-jar', () => {const g = BW.openJarModel(); g.userData.pose(0, 0.8, 1); return g}, 'a brain in a jar whose glass lifts off; pose(t,{lift,glow}), userData.look'],
  ['brain-scanner', () => BW.brainScannerModel(), 'a plate under a crown of needles, with huge cables to the ceiling, the walls and along the floor; pose(t,{down,scan,sweep})'],
  ['lab-screen', () => {const g = BW.labScreenModel(); g.userData.pose(1, 1, 0.7, 3); return g}, 'hanging screen, 3 by 1.7 m; kind map (a maze drawing itself) or wave; pose(t,{scan,k,n})'],
  ['lab-bench', () => BW.labBenchModel(), 'bench with an empty labeled jar and a label printer; name'],
  ['lab-tank', () => BW.labTankModel(), 'tall cryogenic drum with pipes to the ceiling; pose(t)'],
  ['follower', () => BW.followerModel(), 'a heap of hooded Delvers that climbs on its hands and holds out their torches; pose(t,{speed,reach})'],
  ['dropped-torch', () => BW.droppedTorchModel(), 'a torch burning on the floor; pose(t,{lit})'],
  ['misfortune-wheel', () => SW.misfortuneWheelModel(), 'a wheel lying flat, 3 m in radius, twenty wedges on top and twenty more underneath; pose(t,{spin,flip,rise,bad,kick})'],
  ['letter-board', () => SW.letterBoardModel(), 'a wall of 4 by 14 letter cards in a frame of bulbs; userData.show({rows,used,lit,title,left,right,all,big})'],
  ['show-host', () => SW.showHostModel(), 'a game show host in gold sequins with a smile that never moves; pose(t,{walk,go,act,k,talk,look}); act: open, point, aim, clap, bow, shrug, up'],
  ['show-robot', () => SW.showRobotModel(), 'the laboratory robot in a bow tie and a hat (n 0..2); pose(t,{act,k,look,roll}); act: press, think, win, slump, dead, plug, run'],
  ['show-stand', () => SW.showStandModel(), 'a contestant\'s stand with a buzzer; userData.show({name,n,hearts,on})'],
  ['wired-audience', () => SW.wiredAudienceModel(), 'theater seats with a cap and a thick cable over each; stills are the people in them; pose(t,{mood,k,free})'],
  ['head-cap', () => SW.headCapModel(), 'a steel cap with needles inside, on its cable; pose(t,{on})'],
  ['show-hammer', () => SW.showHammerModel(), 'a heavy steel hammer with gold bands'],
  ['show-mallet', () => SW.showMalletModel(), 'a striped, padded mallet'],
  ['kart-wear', () => KW.wearModel('viking'), 'one of the fifty things to wear in a go-kart race; any id in WEARS (src/kart/shop.js); pose(t,{go,boost,steer})'],
  ['kart-item', () => KW.itemModel('soda'), 'something to use in a race; any id in ITEMS (src/kart/shop.js)'],
  ['kart-lid', () => KT.openHelmetModel(), 'open racing helmet for a head of radius 0.1'],
  ['kart-spill', () => KW.spillModel(), 'popcorn across the road'],
  ['kart-floss', () => KW.flossCloudModel(), 'a cotton candy cloud on the road; pose(t)'],
  ['kart-jack', () => KW.jackTrapModel(), 'a jack-in-the-box left on the road; pose(t,{out})'],
  ['start-gantry', () => KT.startGantryModel(), 'start and finish arch over a road; w; userData.lamps(n)'],
  ['clown-tunnel', () => KT.clownTunnelModel(), 'giant clown face with a road into its mouth; len; pose(t)'],
  ['drive-tent', () => KT.driveTentModel(), 'big top open at both ends to drive through; r, h'],
  ['lollipop', () => KT.lollipopModel(0), 'giant lollipop, five kinds'],
  ['candy-cane', () => KT.candyCaneModel(), 'candy cane as tall as a lamp post'],
  ['big-teacup', () => KT.bigTeacupModel(), 'teacup ride car, turning; c; pose(t)'],
  ['big-popcorn', () => KT.bigPopcornModel(), 'box of popcorn as tall as a tree'],
  ['jack-box', () => KT.jackBoxModel(), 'giant jack-in-the-box; at; pose(t)'],
  ['hot-air-balloon', () => KT.hotAirBalloonModel(), 'hot-air balloon; c; pose(t)'],
  ['giant-duck', () => KT.giantDuckModel(), 'enormous rubber duck'],
  ['chevron', () => KT.chevronModel(1), 'corner board with three arrows; dir 1 or -1'],
  ['balloon-arch', () => KT.balloonArchModel(), 'arch of balloons over a road; w, h'],
  ['grandstand', () => KT.grandstandModel(), 'benches under a striped roof; w, rows; userData.seats'],
  ['wingsuit-arms', () => CY.wingsuitArmsModel(), 'your own arms in a wingsuit, held to a camera at the origin; pose(t,{wind,bank,fold})'],
  ['wingsuit-cloth', () => CY.wingsuitClothModel(), 'the cloth of a wingsuit on somebody else, along +y'],
  ['parachute', () => CY.parachuteModel(), 'open canopy and lines over shoulders at the origin; pose(t,{open})'],
  ['bullseye', () => CY.bullseyeModel(), 'landing target on the grass; r'],
  ['flight-hoop', () => CY.flightHoopModel(), 'hoop hung from balloons; r; pose(t,{got})'],
  ['ride-gate', () => CB.rideGateModel(), 'lit arch and turnstile in front of a ride; name, sub, c'],
  ['coaster-station', () => CB.coasterStationModel(), 'roofed platform with stairs for a coaster; len, y, c'],
  ['umbrella', () => CB.umbrellaModel(1), 'umbrella, instanced; n of them in one draw'],
  ['ferris-wheel', () => CR.ferrisWheelModel(), 'lit Ferris wheel with riders; r, n; pose(t)'],
  ['rock-tower', () => CR.rockTowerModel({h: 30}), 'banded rock tower with a flat climbing face on +z; w, h; userData.top'],
  ['dusk-sky', () => CR.duskSkyModel({radius: 12}), 'sunset sky dome with stars; pose(t,{high})'],
  ['cloud-sea', () => CR.cloudSeaModel({radius: 40}), 'sea of clouds to stand above; pose(t,{above})'],
]) ASSETS[id] = {group: 'prop', build: (o = {}) => build(o), note};

export const listAssets = (group) => Object.entries(ASSETS).filter(([, a]) => !group || a.group === group).map(([id, a]) => ({id, group: a.group, note: a.note}));
// the plants and birds of Aritor on their own, as the journal's Nature chapter sketches them
for(const [id,build,note] of [
  ['aritor-pine',({seed=1,lod=0}={})=>AP.plantModel('pine',{seed,lod}),'pine: an umbrella pine or a ragged hill pine'],
  ['aritor-olive',({seed=1,lod=0}={})=>AP.plantModel('olive',{seed,lod}),'olive with a leaning, twisted trunk'],
  ['aritor-palm',({seed=1,lod=0}={})=>AP.shaderModel(AP.islandPlant('palm',{seed,lod})),'the city\'s coconut palm'],
  // wall: the stone it grows over. corner: up the corner of a house and along its side, as ivy does
  ['aritor-tomalt-vine',({variant=0,lod=0,wall=false,corner=false}={})=>{
    if(!wall&&!corner)return AP.vinePanel({variant,lod});
    const G=new THREE.Group().add(aritorMesh(AG.vineWall({corner}))),vine=(v,x,z,yaw,s=1)=>{const p=AP.vinePanel({variant:v,lod});p.position.set(x,0,z);p.rotation.y=yaw;p.scale.setScalar(s);G.add(p)};
    if(corner){vine(variant,-0.45,-0.02,0,0.95);vine(variant+1,-1.02,0.5,-Math.PI/2,0.7)}
    else for(const [v,x] of [[variant,-0.85],[variant+1,0.85]])vine(v,x,0,0,0.95);
    return G;
  },'tomalt vine: alone, over a run of wall (wall) or up a house corner (corner)'],
  ['aritor-bed-daisies',({seed=1}={})=>AP.flowerClump({colors:[0,2,4],seed}),'a clump of the white, blue and lilac daisies of the flower beds'],
  ['aritor-flower-spikes',({seed=1}={})=>AP.flowerClump({spike:true,colors:[3,6],seed}),'a clump of the violet and deep blue spikes of the flower beds'],
  ['aritor-water-lily',o=>aritorMesh(AG.waterLily(o)),'lily pads and their white flowers'],
  ['aritor-school-skideram',({lod=0}={})=>{const k=new Kit();skideramTree(k,0,0,lod);return aritorMesh(k.build())},'the schools\' skideram tree: twisted trunk, wide flat crowns'],
  ['aritor-lake-bird',({seed=4,lod=0}={})=>aritorMesh(AR.flock({seed,lod,n:1})),'one of the violet lake birds with a gold crest'],
])ASSETS[id]={group:'prop',build:(o={})=>adaptPose(build(o),[]),note};
// Aritor's monuments and wiverwells (aritor-monuments.js)
ASSETS['aritor-monument'] = {group: 'prop', build: ({form = 'eloyan', variant, seed = 2, lod = 0} = {}) => aritorMesh(AM.monument({form: variant === undefined ? form : AM.MONUMENTS[variant % AM.MONUMENTS.length], seed, lod})), note: 'Aritor: the gods of Celestion, kings, sercies, beasts, obelisks, reliefs and shrines (form)'};
ASSETS['aritor-wayside'] = {group: 'prop', build: ({kind = 'column', variant, seed = 0.4, lod = 0} = {}) => aritorMesh(waysidePiece({kind: variant === undefined ? kind : Object.keys(WAYSIDE)[variant % Object.keys(WAYSIDE).length], seed, lod})), note: 'Aritor: ruins of an older road (columns, drums, lintel, head and hand of a colossus), flags, gate piers, milestones, driftwood, a wreck, stream edges and washing steps'};
ASSETS['aritor-wiverwell'] = {group: 'prop', build: ({form = 'village', variant, seed = 2, lod = 0} = {}) => aritorMesh(AM.monument({form: variant === undefined ? form : AM.WELLS[variant % AM.WELLS.length], seed, lod})), note: 'Aritor: five wiverwells (village, noble, roofed, trough, stepped)'};
// the public gardens of Aritor (aritor-gardens.js)
for(const [id,fn,note] of [['aritor-froughter',()=>AP.plantModel('froughter'),'spreading tree with low limbs heavy with white and pale blue bloom'],['aritor-broadleaf',o=>AP.plantModel('broad',o),'full round garden tree'],['aritor-cypress',o=>AP.plantModel('cypress',o),'tall dark cypress'],['aritor-hedge','hedge','clipped hedge (w, d, h)'],['aritor-flowerbed',AP.bedModel,'stone-curbed bed of flowers in two colors (w, d)'],['aritor-urn','urn','marble urn planted with flowers'],['aritor-garden-statue','statue','robed figure on a round step'],['aritor-pool','pool','still pool in a marble rim with lilies (w, d)'],['aritor-tomalt-wall',AP.vineModel,'tall wall covered both sides in tomalt bark (w, hole)'],['aritor-pavilion','pavilion','round domed belvedere on eight columns'],['aritor-balustrade','railing','a run of stone balustrade (w)'],['aritor-pot',()=>AP.shaderModel(AG.plantPot()),'clay doorstep pot'],['aritor-reeds',()=>AP.shaderModel(AP.reedGeometry()),'clump of lake reeds with brown heads'],['aritor-roots',()=>AP.shaderModel(AP.rootGeometry()),'surface roots spreading from a trunk']])
  ASSETS[id]={group:'prop',build:({seed,lod}={})=>typeof fn==='function'?fn({seed,lod}):aritorMesh(AG[fn]({seed,lod})),note};
// the tall trees and the shrubs of Aritor (aritor-plants.js)
// (the stream bank's trestocur has an id of its own: 'aritor-trestocur' is the farm islands', from aritor-boats.js)
for(const k of AP.TALL_KINDS)if(k!=='froughter')ASSETS[k==='trestocur'?'aritor-bank-trestocur':'aritor-'+k]={group:'prop',build:({seed,lod}={})=>AP.plantModel(k,{seed,lod}),note:'Aritor tall tree: '+(k==='trestocur'?'trestocur on the stream bank':k)};
ASSETS['aritor-shrub']={group:'prop',build:({kind='rose',variant,plate}={})=>AP.shaderModel(AP.shrubGeometry(variant===undefined?kind:AP.SHRUBS[variant%AP.SHRUBS.length],{plate})),note:'Aritor shrubs and bushes (kind: '+AP.SHRUBS.join(', ')+')'};
// what grows on Setil Island's farms and stands along their fields (setil-plants.js)
ASSETS['setil-orchard-tree']={group:'prop',build:({kind='gobum',variant,lod=0}={})=>StP.orchardModel({kind:variant===undefined?kind:StP.FRUIT[variant%2],lod}),note:'an orchard tree in fruit on Setil Island (kind: gobum, apple)'};
ASSETS['setil-field-piece']={group:'prop',build:({kind='vine',variant,lod=0}={})=>StP.farmPiece({kind:variant===undefined?kind:Object.keys(StP.FARM)[variant%4],lod}),note:'a length of what stands in rows on Setil Island (kind: vine, hedge, wall, fence)'};
// the barns, stables and yard things of Setil Island (setil-buildings.js)
for(const k of Object.keys(StB.WORKS))ASSETS['setil-'+k]={group:'prop',build:o=>aritorMesh(StB.WORKS[k](o||{})),note:'Setil Island farm building: '+k+' (w, d, h, seed)'};
ASSETS['setil-yard']={group:'prop',build:({kind='stack',variant,seed=1,lod=0}={})=>aritorMesh(StB.YARD[variant===undefined?kind:Object.keys(StB.YARD)[variant%8]]({seed,lod})),note:'Setil Island yard things (kind: '+Object.keys(StB.YARD).join(', ')+')'};
ASSETS['aritor-stables']={group:'prop',build:({n=4,seed=1,lod=0}={})=>aritorMesh(mountYard({n,seed,lod})),note:'the yard in Aritor where mounts are sold: a row of open stalls under tiles, a lettered board and two iron horseshoes, hay, a trough and a lantern (n stalls)'};
// what stands at the places of the side quests (aritor-college.js, aritor-quest.js)
ASSETS['aritor-great-gadoscope']={group:'prop',build:({lod=0}={})=>aritorMesh(greatScope({lod})),note:'the college roof\'s gadoscope: stone pier, graduated ring, fork and a long drawn tube'};
for(const [id,build,note] of [
  ['aritor-horror-bed',AQ.horrorBed,'kerbed bed of horror blossoms with the hoops for its cloths (w, d, sections)'],
  ['aritor-cloth-pile',AQ.clothPile,'the folded linen covers of the horror bed'],
  ['aritor-gaton-patch',AQ.gatonPatch,'a round patch of gaton flowers (r); they glow in the eclipse'],
  ['aritor-faddras-stand',AQ.faddrasStand,'a stand of faddras stalks; cut: only the stubs'],
  ['aritor-pod-bed',AQ.podBed,'the small bed where the seed pods of a new island are set'],
  ['aritor-set-pod',AQ.setPod,'one seed pod, set and sprouting'],
  ['aritor-island-root',AQ.newRoot,'a young root growing out of an island\'s rim'],
  ['aritor-rope-bridge',AQ.ropeBridge,'hanging plank bridge between two islands (d, w, sag)'],
  ['aritor-young-island',AQ.youngIsland,'a floating island in its first year (r)'],
  ['aritor-ordus-basket',AIS.ordusBasket,'a basket heaped with ordus fruit (ripe 0..2)'],
])ASSETS[id]={group:'prop',build:(o={})=>aritorMesh(build(o)),note};
// the player's own hands (docs/hands.md)
ASSETS['player-hand']={group:'character',build:({pose='grip',variant,...o}={})=>classicHandModel({...o,pose:variant===undefined?pose:['grip','cup','rest','open'][variant%4]}),note:'the classic crawler\'s hand in its sleeve, wrist at the origin, fingers toward +x (pose: grip, cup, rest, open; side, skin, sleeve, cuff)'};
ASSETS['own-arms']={group:'character',build:(o={})=>{const a=createOwnArms({body:'man',...o});a.ready.then(ok=>{if(ok)a.pose({l:{at:[0.2,-0.3,0.42],dir:[0,1,0.2]},r:{at:[-0.2,-0.3,0.42],dir:[0,1,0.2]}})});return a.group},note:'the arms of a lifelike character as they see them, from the eye at the origin looking toward +z (a recipe of shared-person.js); fills in when its body has loaded'};
