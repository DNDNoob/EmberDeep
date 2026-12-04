// The asset catalog: every reusable model, one row each. CHECK THIS BEFORE MAKING A MODEL (see "Reuse, don't copy" in AGENTS.md).
//   id    -> {group:'creature'|'prop'|'character', build:(opts)=>..., note:'one line'}
//   build is exactly how the scenes already build it:
//     creature   build() returns a THREE.Group, with userData.pose(...) where it animates (feet near y=0, units in meters)
//     prop       build({variant=0,seed=0}) returns a model or a Promise of {near,far} BufferGeometry for natureMaterial()
//     character  build() returns the model (ranger, groundskeeper: a THREE.Group; keeper: the baked NPC recipe parts, posed by src/characters/keeper.js)
// New reusable models go in creatures.js / props.js / characters.js in this folder and get a row here. tools/asset_gallery.mjs draws the table;
// tools/dup_check.mjs fails when a file outside src/assets/ imports one of these builders from anywhere else.
import * as C from './creatures.js';
import * as P from './props.js';
import * as H from './characters.js';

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
  'honey-loot': {group:'prop',build:()=>C.honeyLootModel(),note:'red shirt, honey jar and bee-eye glasses'},
  // characters (characters.js)
  ranger: {group: 'character', build: () => H.rangerModel(), note: 'park ranger in primitives; overlook, maze companion, Mob Archive'},
  groundskeeper: {group: 'character', build: () => H.groundskeeperModel(), note: 'the haunted house Groundskeeper: merged green-coat guard with glowing eyes; pose(t,{state,x,z,face}); Mob Archive'},
  keeper: {group: 'character', build: () => H.bakeRecipe(H.KEEPER), note: 'the Keeper: sculpted NPC recipe, baked by the NPC kit, posed in game.js'},
};

export const listAssets = (group) => Object.entries(ASSETS).filter(([, a]) => !group || a.group === group).map(([id, a]) => ({id, group: a.group, note: a.note}));
