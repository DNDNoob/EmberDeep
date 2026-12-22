# Voxel worlds (`src/voxel/`)

A destructible world made of small cubes. Each voxel is a material; what it does depends on that material and on its neighbors. The engine knows
nothing about any room: the first scene using it is the strange door `pixelWorld` (`src/door-rooms/pixelWorld.js`, world and recipes in
`src/pixel-valley.js`). `node tools/voxel_test.mjs` tests the engine headless and prints timings.

| file | what it does |
| --- | --- |
| `materials.js` | `MATERIALS` (one row per material) and `REACTIONS` (one row per pair rule). Data only. |
| `grid.js` | typed arrays (material, flags, life timer), the active set, dirty chunks, carving, the support pass |
| `sim.js` | the cellular automaton: falling, flowing, rising, reacting, burning out |
| `mesh.js` | 16³ chunk meshes: visible faces, greedy merging, corner shading, per-voxel speckle |
| `raycast.js` | DDA ray from the eye: cell, face normal, material, distance |
| `collide.js` | ground, walls, ceiling and wading depth for `createRoomWalker` |
| `pixeltext.js` | a 3x5 pixel font for signs |

## Materials

A material id is its row number (a byte in the grid), so **append rows, never reorder**. Fields: `color` / `top` / `jitter`, `phase`
(`solid`, `powder`, `liquid`, `gas`), `density` (what sinks through what), `hardness` (swings to break; `Infinity` is permanent and always counts as
support), `bond` (meters a solid reaches sideways from its support), `slide` (how readily a loose piece tumbles sideways, so how flat piles are),
`flammable`, `yields` (the supply you get), `life` and `expire` (short-lived voxels), `glow` and `clear` (drawn unlit / see-through).

Now: air, stone, dirt, grass, sand, wood, leaf, water, mud, ash, fire, steam, gravel, wetSand, ember (burning wood), bedrock, doorframe, doorleaf,
doorknob. `flammable` is descriptive; what actually burns is decided by the reaction rows.

## Reactions

`R(id, a, b, [aBecomes, bBecomes], ratePerSecond, {spread})`, checked between a voxel and its six neighbors in either order. `spread` marks a flame
front: its rate scales with voxel size so fire crosses meters at a similar pace at every resolution, and a voxel with water against it will not catch.
Now: water+dirt or grass → mud (water used up), water+sand → wet sand, water+ash → mud, fire+wood → ember, fire+leaf → fire, ember+wood → ember,
ember+leaf → fire, fire+water → steam, ember+water → wood (quenched), fire or ember + mud → dirt (dries), fire+wet sand → sand. Steam rises and some
of it condenses back to water. Ember burns out to ash. The sim reports each reaction in `sim.events` with both voxels' flags.

## Grid and support

Index = `x + sx*(z + sz*y)`, so sorted indices run bottom-up. `set()` writes and wakes; `fill()` plus `recount()` is for building a world.

Flags: `LOOSE` (came loose: falls like rubble), `THROWN` (placed by the player). After something breaks, `settle()` floods the solids near the break
that do not stand on an unbroken column, measures each one's path back to support (up is free; sideways and down cost a step; moving from a firm
material onto a weaker one starts the count again), and marks `LOOSE` whatever is farther than its `bond`. The flood is capped, and anything past the
cap is assumed to hold. `unsupported(seeds)` answers the same question without changing anything, for world building.

## Sim

Only the **active set** is visited (cells that changed or border a change), bottom-up, at `clamp(3.2 / voxelSize, 12, 32)` ticks a second with a cap on
cells per tick; the rest waits. A settled world costs nothing. Liquids look up to about 1.2 m for a drop and wander a limited number of steps to fill
dents, then rest.

## Meshing

Three meshes per chunk at most (solid, see-through, glowing). Only dirty chunks are rebuilt, nearest first, within a few milliseconds a frame. Equal
faces merge when their corner shading is even; the per-voxel color speckle is computed in the shader from the position, so merging keeps the pixel look.

## Resolution

The world has a fixed size in meters; `voxelSize()` in `src/pixel-valley.js` picks 0.25 m (Low), 0.125 m (Medium) or 0.1 m (High). Add
`?pixels=0.2` to the address to force a size (0.08 to 0.5). Anything sized for play (carve radius, handfuls, reach) is in meters, so it feels the same at
every size.

## Using it in another scene

```js
const G=createGrid({sx,sy,sz,vs,ox,oy,oz});   // then fill it and G.recount()
const sim=createSim(G), body=createVoxelBody(G), chunks=createChunkRenderer(G,group);
chunks.all();                                  // first build
// each frame:  sim.update(dt); chunks.update(5,cam.position);
// dig:         const hit=raycast(G,eye,dir,3.5);  const got=G.carve(...hit.point,0.22,power);
// leave:       chunks.dispose();
```

## TODO

- World edits are not sent to other players or watchers: `snap()` carries only position and view. A shared world needs the edit list (carves,
  placements) relayed with a fixed sim seed, or chunk diffs.
- Nothing is saved: the valley is rebuilt from the seed on every visit.
- Liquids have no pressure through U-bends; loose solids fall voxel by voxel, not as one rigid piece.
- Sim and meshing run on the main thread; finer voxels would want a worker.
