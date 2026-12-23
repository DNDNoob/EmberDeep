# Voxel worlds (`src/voxel/`)

A destructible world made of small cubes. Each voxel is a material; what it does depends on that material and on its neighbors. The engine knows
nothing about any room: the first scene using it is the strange door `pixelWorld` (`src/door-rooms/pixelWorld.js`, world and recipes in
`src/pixel-valley.js`). `node tools/voxel_test.mjs` tests the engine headless and prints timings.

| file | what it does |
| --- | --- |
| `materials.js` | the material and reaction tables, `register`, `registerSubstance`, `registerPhases`, `addReaction` |
| `chem/bonds.js` | what a bond and a grip mean, and `derive`, which turns them into engine properties |
| `chem/compounds.js` | substances (minerals, rocks, metals, gases, made things) and the entry for every element |
| `chem/elements.js` | the periodic table, all 118, data only, and where each sits on the wall chart |
| `chem/combine.js` | any combination of elements -> a material, known or estimated; `atomsOf` a handful |
| `grid.js` | typed arrays (material, flags, life timer, temperature), the active set, dirty chunks, carving, the support pass |
| `sim.js` | the cellular automaton: falling, flowing, rising, reacting, heating, melting, burning out |
| `mesh.js` | 16³ chunk meshes: visible faces, greedy merging, corner shading, per-voxel speckle |
| `raycast.js` | DDA ray from the eye: cell, face normal, material, distance |
| `collide.js` | ground, walls, ceiling and wading depth for `createRoomWalker` |
| `objects.js` | made things: shape and materials -> weight, digging power, toughness, heat, hollow; volume aiming; turning; back into voxels |
| `pixeltext.js` | a 5 pixel tall font for signs, mostly 3 wide, with a wider N, M and W (`keepCase` for element symbols: CO is not Co) |

## Bonds and grip

A voxel is a chunk of material, not an atom, so two things matter:

- the **bond** inside it (`network`, `metallic`, `ionic`, `molecular`, `hydrogen`, `film`, `loose`, `none`): what melting, boiling, burning and reacting go with;
- the **grip** between it and its neighbors (`adamant`, `interlocked`, `welded`, `soft`, `fiber`, `fused`, `crystal`, `foliage`, `waxy`, `packed`, `contact`, `damp`, `film`): what digging, collapsing and flowing go with.

`hardness`, `bond` (reach), `slide` and whether it is a powder follow from the grip; the phase follows from the melting and boiling points. Granite is
silicate crystals grown into each other (interlocked). Mud is the same kind of mineral grain held apart by water (film), so it slumps. Do not hand-set
what these already decide.

## Materials

A material id is its index in `MATERIALS` (16 bits in the grid). The hand-made rows come first in a fixed order (**append, never reorder**), then every
substance of `compounds.js` with its molten and vapor forms; only `combine.js` adds more while the game runs. `register(name,def)` returns the existing
id for a name already taken. Fields are listed at the top of `materials.js`.

## Heat and phases

Each cell has a temperature. Heat sources (flames, embers, the forge bed) drive their neighbors toward their own temperature; warm cells share heat and
lose it to the air, and a cell back at room temperature goes to sleep. A material may name `up:{at,to}` (melts, boils, breaks down), `down:{at,to}`
(condenses, freezes) and `ignite`. A melt freezes a little below its melting point. Nothing gets hot enough to melt above 2600 °C or boil above 2100 °C,
so those forms are never registered. Loose gases disperse after a few seconds.

## Reactions

`R(id, a, b, [aBecomes, bBecomes], ratePerSecond, {spread, minT, heat, wick})`, checked between a voxel and its six neighbors in either order. `spread`
marks a flame front: its rate scales with voxel size, and a voxel with water against it will not catch. They cover mud and wet sand, fire in plant
matter, quenching, rust, salt dissolving, slaking lime, burning hydrogen and methane, smelting hematite with charcoal, and the school demonstrations of
metals in water (lithium fizzes, sodium pops into flame, potassium, rubidium and cesium burn; calcium, strontium and barium bubble slowly). Water
standing on mud works its way down into dry soil (`wick`).

## The elements

`chem/elements.js` holds Z, symbol, name, atomic mass, density, melting and boiling points, Pauling electronegativity, family, common oxidation states
and color. `null` means not known or not defined; `estimated` names the values that are predicted (`d` density, `m` melt, `b` boil). Never fill a gap
with a made-up number.

It was checked row by row against the `mendeleev` Python package (1.4.0; installed in a scratch environment, not a dependency). Deliberate differences:

- Gas densities are at 0 °C (the package's are at 25 °C).
- Mass: a mass number for Tc, Pm, Lr, Sg, Bh, Mt, Rg and Mc (IUPAC's longest-lived isotope), where the package differs.
- Phosphorus (white, 44 / 281), sulfur (115), selenium (gray, 221) and tin (white, 232): the package lists several allotropes and no single value.
- Carbon and arsenic have no melting or boiling point here: they pass straight to vapor at 1 atm.
- Tungsten melts at 3422 (package 3414). Krypton's electronegativity 3.0 is in the usual Pauling tables; the package has none.

Densities predicted for elements from 100 up differ widely between sources; the package's are used and flagged.

`compounds.js` gives every element a substance, reusing hydrogen, graphite (carbon), nitrogen, oxygen, aluminum, sulfur, iron, copper, zinc, tin and
gold. Metals are metallic (alkali metals soft enough to cut), B to Te make networks, other nonmetals make molecules, noble gases do not bond. Gases are
faint, mercury and bromine flow, several radioactive elements glow faintly, and from element 104 up the lump vanishes after a few seconds.

## Any combination

`combine({H:2,O:1})` reduces the ratio and returns `{name,id,label,formula,bondType,bond,phase,density,melt,boil,color,known,mix}`.

- **Known** (`known:true`): one element; a formula marked `canon` in `compounds.js`; or an alloy whose atom fractions fall in a substance's `alloy` range.
- **Estimated** (`known:false`): everything else. The bond comes from the families and the electronegativity difference; grip, melting and boiling
  points, density, color and flammability come from the bond and the elements. These are rules of thumb so a voxel behaves plausibly, **not chemistry
  data**. Names are generic ("Sodium iron fluoride", "Iron-copper alloy", "Organic compound").
- **Mix** (`mix:true`): helium, neon, argon and oganesson bond with nothing, krypton, xenon and radon only with oxygen or fluorine. The result is a loose
  heap (or gas) of the ingredients.

A combination is registered once per reduced composition (melt and vapor too), so it is the same material in any order and after a room is rebuilt. Ids
are 16-bit: past `ID_LIMIT` (60000) new combinations come out as one shared "slag", so a long session cannot run out. Ids of combinations depend on
the order a session made them, so **do not save or send them**; send the composition instead.

`atomsOf(name)` is what one handful puts in a crucible: one atom of an element, one formula unit of a compound, an alloy scaled to about a dozen atoms,
or `null` for rocks, soils and other blends.

## The valley's chart and crucible

`src/pixel-valley.js` (`createCrucible`) and `src/door-rooms/pixelWorld.js`; models `voxel-element-table` and `voxel-crucible` in the asset catalog.
Interact on a cell of the chart takes a handful of that element. Interact on the crucible puts the carried handful in (40 atoms at most); its slate has
FUSE and EMPTY to Interact with. Fusing needs two handfuls or more and gives the same number back as the result; EMPTY returns what went in. Everything
is aimed in the world, so it works with the one Interact action on keyboard, controller and touch, and walking is never taken away.

## The pouch

`createPack` (`src/pixel-valley.js`) holds supplies in handfuls (`selected` is the one thrown, built with and put in the crucible) and made objects
(`holding` is the one in your hand). Tool opens the pouch, a tray in front of you (`voxel-pouch`), six to a page; arrows / D-pad move, Interact or
Tool takes, Back closes. The cursor opens on what you held before, so Tool twice swaps back. While it is open the room's control mode is `table`, so
releasing a captured mouse closes it instead of pausing. Touch has ◀ ▶ Take Close buttons.

## Made things (`objects.js`)

The shaping bench (`voxel-shaping-bench`, `createShaper`) is a 10x10x10 volume of blocks. Alternate adds a block of the selected supply, Interact
takes the aimed one back, arrows / D-pad turn the piece by quarter turns. Pads: MAKE, CLEAR and the starter shapes BLADE, CLUB, PICK, BOWL. A
block costs a sixteenth of a handful and gives the same back. The brown floor is the grip end: **the lowest layer of the piece is where it is
held**. MAKE refuses pieces that are not all joined face to face.

An object is only its blocks. `stats(cells)` computes everything, with no list of known items:

- **weight**: density x volume (a block is 0.125 L); heavier swings slower;
- **power** (digging damage per swing): weight, times the hardness of the best material in the top two layers, more if those are thin;
- **reach** from height, **radius** of a blow from the width of the end;
- **toughness** (blows it lasts): the weakest grip in the piece (welded 90, interlocked 30, fiber 14, fused and crystal 3, packed, contact and film 0),
  a little more with a thicker neck. 0 crumbles the moment it is made; brittle ones shatter with glass-like bits;
- **heat**: flammable blocks catch near a fire and burn away from the far end; blocks melt or boil at their material's point (nothing under 65 °C, so
  ice keeps in the hand and melts by the forge); water at the tip puts a burning one out;
- **hollow**: empty cells with no way out sideways or down (`cavity`) hold a liquid: Interact on a liquid scoops, Interact again pours.

The workbench CLUB is the CLUB starter in wood.

**Back into the world.** Alternate with an object in hand sets it down if you look at the top of something within 2.4 m, and throws it otherwise.
`layOut(cells,vs,handful)` lays it along the way you face. The volume is kept, not the picture: each material becomes as many **whole** voxels as its
supply fills at the current voxel size, placed where its blocks fall on the coarser grid, and the remainder goes back into the pouch. So nothing is made
or lost, and a blade is about 3 voxels at 0.25 m, 8 at 0.125 m and 17 at 0.1 m. An object too small for one voxel stays in hand. Vessels scoop whole
voxels too (at least one, so a tiny cup may hold a little over its size at coarse resolution).

Every change to the world or the pack goes through a few functions in `pixelWorld.js` (`carve`, `place`, `makePiece`, `throwIt`) and the pack and
shaper methods: that is where sharing them with other players would hook in.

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
- Made things are not saved and not sent to other players. An object that is thrown keeps flying as blocks only visually; it lands on the facing you have then.
- A held object's heat is felt at one point ahead of you, by distance, with no shadowing by walls.
- Estimated compounds have no reactions of their own; an alkali metal inside a compound does not fizz.
- Liquids have no pressure through U-bends; loose solids fall voxel by voxel, not as one rigid piece.
- Sim and meshing run on the main thread; finer voxels would want a worker.
