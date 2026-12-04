// Starter for a new floor type. Copy to src/floors/<kind>.js, rename, then register it in src/floors/index.js (docs/floors.md has the steps).
// This file is NOT registered: tools/floor_check.mjs only checks that it still loads and uses known hooks.
//
// A descriptor declares only the hooks it needs; src/floors/index.js lists them all. This one is a plain maze floor with a name,
// a depth rule, its own biome and a little extra dressing, which is all many floor types need.
// Shared helpers (src/lib/rng.js: mulberry32, hashStr) are imported, never pasted; see "Reuse, don't copy" in AGENTS.md.

export default {
  kind:'cellar',                    // the F.kind string: one lowercase word, same as the file name
  label:'The Old Cellar',           // the floor-type name shown in the Floor Archive and on the map
  // At least one depth must claim the floor, and its place in ORDER (src/floors/index.js) decides ties. A floor's depth rule must not
  // move an existing floor to another depth: check with `node tools/floor_check.mjs` and the pinned layouts in tools/floor_variety_test.mjs.
  at:depth=>depth>=40&&depth%8===0,
  previewDepth:40,                  // a depth that shows this floor, for the Floor Archive preview
  bi:0,                             // a biome from BIOMES (src/game.js); omit to follow the usual biome rotation
  // Layout: omit to start from the braided maze every floor shares. A custom layout returns {g,stx,sty,cells}; draw only from c.rng,
  // and in the same order every time, because the seed must always give the same floor.
  // layout:c=>({g:..., stx:1, sty:1, cells:[...]}),
  oilK:1.2,                         // a few of the simple knobs: more oil on the floor (see the hook list for the rest)
  // A landmark carved before the sanctuary, and the data it adds to the finished floor:
  // carve:({g,W,seedStr,depth})=>carveCellar(g,W,mulberry32(hashStr(seedStr+'#cellar'+depth))),   // result needs reserved(x,z) and start
  // extend:(floor,{carved,items,sconces,B})=>{floor.cellar=carved},
  // Moving through it: a floor whose ground is not flat declares physics. has(F) says the floor carries the data.
  // physics:{has:F=>!!F.cellar,ground:(F,x,z,y,t)=>0,headroom:(F,x,z,y,r)=>Infinity,blocked:(F,x,z,y,h,r)=>false},
};
