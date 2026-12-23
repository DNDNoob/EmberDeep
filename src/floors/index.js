// The floor-type registry: one descriptor per kind of floor (arena, archive, castle, haunted, back, forest, cave, dark, rings, glass, meadow, cavern, maze).
// game.js asks floorDef(F.kind) for a hook instead of branching on the kind, so a new floor type is one new file here plus one line below.
// Workflow and the checklist: docs/floors.md. Start from src/floors/_template.js. `node tools/floor_check.mjs` enforces it.
//
// ORDER is the priority order of floorKindAt(depth): the first descriptor whose at(depth) is true wins, and 'maze' is the fallback.
// Never reorder it: the order decides which floor a depth gets when two types would claim it (a boss arena beats everything).
//
// A descriptor declares only the hooks it needs. Everything is optional except kind and label.
//
// Identity
//   kind, label      the F.kind string and the floor-type name shown for a depth ('Stone Maze'); archiveEntry:false keeps a kind out of the Floor Archive
//   at(depth)        true when this kind claims the depth (omit for kinds chosen some other way)
//   bi, biForced     biome index for the floor (default: biomeIx(depth)). biForced beats a look's own biome
//   ix               pins the biome's variant (src/variants.js; default: drawn per floor)
//   title, genTitle  floor name for previews and generated floors (default: the biome's name); genTitle is generated floors only
//   dark, back, forest   look flags copied onto the floor and its previews
//   multilevel       the player can stand above the ground (archive, castle, haunted)    balcony   a raised gallery you can hide above
//   songGlitch       the song glitch (a drifting radio tune) may play here (castle, haunted)
//   noDoors          no strange doors on this floor              noPlace {fizz,critter,troll}   creatures that skip this floor
//   peaceful         a safe floor: no strange doors, traps, wanderers or lurkers, no fake glitches or mimic, and the torch does not burn down
//   askDescend {title,text,go,stay}   stepping on the open exit asks instead of descending at once
//   shardBeam        a column of light over each shard           sky   'forest', 'haunted' or a THREE.Color behind everything
//   daylight {torch}     open air in daylight (light and haze come from air): torch scales the torch light, and glows are drawn solid
//   previewDepth     a depth that shows this floor, for the Floor Archive's preview
//   warmNext(depth,seed)   called while the floor before this one is loaded, to warm up the next one
// Generation (genFloor). The ctx is built by genFloor; hooks must draw from c.rng only where the old code did, so seeds stay stable.
//   generate(seed,ctx)   the whole floor, instead of the maze steps (haunted)
//   layout(c)            returns {g,stx,sty,cells,RL?,exit?,shards?} (exit [x,y] and three shard tiles when the floor places them itself), or null to fall back to the maze. Default: mazeLayout
//   half(depth)          half the floor width in cells (default min(8+depth,20))    cellCount   cell budget for items (default cw*ch)
//   carve(c)             landmark carved before the sanctuary (archive, castle); the result is c.carved afterwards and must have reserved(x,z)/start
//   carveLate(c)/startAt(data)   a second carve after the sanctuary (forest creek)
//   safe                 false: no sanctuary; 'free': scattered 3x3 clear spot; omit: ordinary chamber, placed by safeCell(c) -> {rx,ry}
//   pillars              false: none; function: its own pillar rules; omit: the ordinary scatter
//   ownPillars           the floor's mesh draws F.pillars itself (they are still solid)     fogK   multiplies the fog's thickness
//   spawn(c)             the first creatures; omit for the ordinary mix        yaw   the start yaw
//   gate:false pockets:false rubble:false litter:false sconces:false wallProps:false panels:true oilK sconceDiv noBanners stripBanners stal
//   trapCells(c)         where spike traps may go                              propTypes(special)   the dressing list
//   extend(floor,c)      adds this kind's data to the finished floor and its items
// Runtime (the dispatchers at the bottom of this file read these)
//   physics {has(F), ground, headroom, eyeHeadroom, blocked, cameraBlocked, cameraGround, mobGround, snap}
//   cameraCeiling(F,x,z,y), noClipAt(F,tx,ty), mobBlocked(F,x,z)
// Meshes (buildMesh/installWorldMesh)
//   ceiling(F), topAt(F,x,z,wallH), mesh(F,c), ownsMesh(mesh), disposeMesh(mesh)
//   openSky              nothing overhead: no stone walls or ceilings are built (the floor's scenery stands in for them; collision is
//                        still the grid), and the docked lift shows no cable
//   decorate(F,mesh,{Q,UT})   adds this floor's scenery as children of the world mesh (ownsMesh/disposeMesh free it);
//                        children with userData.landing also show in the lift's view of the floor
//   air(F) -> {amb,fog,density}   ambient light, fog color and fog density instead of the biome's
import arena from './arena.js';
import archive from './archive.js';
import castle from './castle.js';
import haunted from './haunted.js';
import back from './back.js';
import forest from './forest.js';
import glassForest from './glass.js';
import cave from './cave.js';
import cavern from './cavern.js';
import dark from './dark.js';
import rings from './rings.js';
import meadow from './meadow.js';
import maze from './maze.js';
export {mazeLayout} from './maze.js';
export {genHaunted,groundskeeper} from './haunted.js';

export const ORDER=[arena,archive,castle,haunted,back,forest,cave,dark,rings,glassForest,meadow,cavern,maze];
const BY_KIND=new Map(ORDER.map(d=>[d.kind,d]));
export const FLOOR_KINDS=ORDER.map(d=>d.kind);
export const floorDef=kind=>BY_KIND.get(kind)||maze;
export function floorKindAt(depth){for(const d of ORDER)if(d.at&&d.at(depth))return d.kind;return 'maze'}
// the physics hooks of a loaded floor, or null when it has none (a plain floor, or a forest look without a creek)
export function floorPhysics(F){const p=floorDef(F?.kind).physics;return p&&p.has(F)?p:null}
// the descriptor whose mesh this is (a haunted house's mesh frees itself differently), or null
export const meshOwner=mesh=>ORDER.find(d=>d.ownsMesh&&d.ownsMesh(mesh))||null;
// the Floor Archive's entries: the order players already know first, then any kind added later (a boss arena has no entry of its own)
const KNOWN_ORDER=['maze','cave','back','dark','forest','archive','castle','haunted','rings'];
export const FLOOR_LABELS=Object.fromEntries([...KNOWN_ORDER,...FLOOR_KINDS.filter(k=>!KNOWN_ORDER.includes(k)&&BY_KIND.get(k).archiveEntry!==false)].map(k=>[k,BY_KIND.get(k).label]));
// the descriptor that sets a floor's atmosphere (torch reach, ambient light). It follows the floor's own dark/back flags first, so a forest look
// drawn over a dark floor keeps the darkness; otherwise it is the floor's kind
export const atmosphereOf=F=>F.dark?BY_KIND.get('dark'):F.back?BY_KIND.get('back'):floorDef(F.kind);
export const previewDepthOf=kind=>BY_KIND.get(kind)?.previewDepth;
