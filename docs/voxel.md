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
| `chem/rules.js` | reactions by rule, solutions, breaking down with heat, tarnish |
| `grid.js` | typed arrays (material, flags, life timer, temperature), the active set, dirty chunks, carving, the support pass |
| `sim.js` | the cellular automaton: falling, flowing, rising, reacting, heating, melting, burning out |
| `mesh.js` | 16³ chunk meshes: visible faces, greedy merging, corner shading, per-voxel speckle |
| `raycast.js` | DDA ray from the eye: cell, face normal, material, distance |
| `collide.js` | ground, walls, ceiling and wading depth for `createRoomWalker` |
| `bodies.js` | falling pieces: grouping, mass, rigid motion, contacts, impact, back into voxels (see "Falling in one piece") |
| `ops.js` | what players do to the world: carving, voxels in flight, setting down, throwing, scooping, and who did it |
| `share.js` | one world for the players in a room (see "Playing together") |
| `water.js` | porosity of every material, and a vessel losing what is in it through its walls (see "Water") |
| `daylight.js` | the clock, the sun and moon, the colors of the sky (see "Day and night") |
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

## Reactions by rule

`chem/rules.js` gives every material with a formula (or an alloy recipe) its **classes** from its composition, so estimated compounds react too.
`sim.js` asks it about a pair only when the hand-made table has no row: **hand-made reactions win**. A pair is worked out once and remembered, "nothing"
included (`rulePair`); classes are computed the first time a material is looked at (`chemOf`). Vapors, mixes, slag, radioactive and fleeting materials,
rocks and soils have none.

| class | what it is | with | becomes |
| --- | --- | --- | --- |
| soluble salt, alkali or barium hydroxide, acid, ammonia, sugar and the like | textbook solubility: Na, K, Li, Rb, Cs and ammonium salts, nitrates, acetates; halides but Ag, Pb, Hg, Au, Pt; sulfates but Ba, Sr, Pb, Ca, Ag | water | a tinted **solution** (`aq:<substance>`, salt's is the old `brine`) and air; boiled (105 °C) it leaves the substance and a puff of steam (a dissolved gas just goes) |
| water-reactive metal (alloys and estimates with 30% or more alkali or alkaline earth; the elements keep their hand rules) | | water or a solution | hydroxide and hydrogen |
| hydride (s-block, Mg, Al) | | water or a solution | hydroxide and hydrogen |
| alkali or alkaline earth oxide | | water or a solution | hydroxide |
| acidic oxide (SO2, SO3, NO2, N2O5, P2O5, P2O3, B2O3, SeO2) | | water; a hydroxide or ammonia (CO2 too) | its acid; a salt |
| acid (the listed ones, and estimates of hydrogen + a nonmetal + oxygen); it must be liquid, gas or dissolved | | hydroxide or ammonia / carbonate / metal oxide / metal above hydrogen | salt and water / salt and CO2 / salt and water / salt and hydrogen |
| metal in solution (a salt of one metal) | a metal above it in the activity series | | the metal comes out (and drops), the other goes into solution |
| metal oxide of a metal at or below manganese | carbon (charcoal, coal, graphite, carbon monoxide) at 900 °C, glowing coal at 780 °C | | the metal and CO2 (hematite keeps its hand rows) |
| flame-burning fuel | fire or an ember | | its oxide (CO2, SO2, P2O5, B2O3, quartz, steam, a metal oxide) and fire |

Heat also **breaks down** carbonates (to the oxide and CO2: 350 °C, alkaline earths 850 °C), hydroxides (oxide and steam: 220 / 550 °C), alkali
bicarbonates (200 °C) and crystals holding water (120 °C). Alkali carbonates and hydroxides melt instead. A handbook melting point or a hand-written
`breaks` wins; an estimated compound's guessed melting point does not (`thermalOf`).

**Tarnish** (`tarnishOf`): bare Na, K, Rb, Cs, Li, Ba, Sr, Ca, Mg, La, Ce, Nd, Al, Pb, Cu and Ag slowly grow a skin where air touches them, faster the
more reactive, and only where the skin is a solid. It is far too slow for the active set, so the sim remembers up to 2000 such voxels it has seen and
looks at them once a second; the rest of the world stays asleep. Iron and steel rust in water by their hand rows.

A colored solution is a hair lighter than water so it rises to where it can be seen (only liquid faces against air are drawn). Real ones are denser.

**What does not balance.** One voxel becomes one voxel: a salt and a water make one voxel of solution, a neutralization gives one voxel of salt and one
of water whatever the formulas say, a burning voxel gives at most one of oxide, and in reduction and displacement the spare anion simply goes. A salt's
formula is balanced by charge, taking the metal's charge from what it came out of (Fe2O3 gives iron(III) salts), else a usual one. A mixed oxide gives
up only the metals carbon can take. Products come from `combine()` and solutions add at most one material per substance, so nothing grows without
end (and `ID_LIMIT` still caps it).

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

## More compounds

`chem/more-compounds.js` holds 426 more compounds (oxides, sulfides, halides, nitrides, carbides, hydrides, hydroxides, carbonates, sulfates, nitrates,
phosphates, minerals, acids, simple organics) and 37 alloy ranges, one row each. `compounds.js` adds them after the elements, so earlier material ids
do not move. Each formula is what that bare atom ratio stands for.

Melting points, boiling points and densities were compared by script with the `chemicals` Python package (1.5.2; a scratch environment, not a
dependency). 693 values agree; 159 it does not have; 15 differ and the handbook value was kept, because the package's looks wrong or belongs to another
form (PbO and Bi2O3 densities, NiS density, hydrogen chloride's melting point and the like). `-` means the substance breaks down first, has no single
value, or nothing confirmed one. Explosives, weapons and their listed precursors, drugs and notorious poisons have no entry (carbon monoxide does, as
the everyday product of poor burning); those compositions get the generic estimate.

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
takes the aimed one back, arrows / D-pad turn the piece by quarter turns. Pads: MAKE, MOLD, CLEAR and the starter shapes BLADE, CLUB, AXE, PICK,
SHOVEL, BOWL, with a HANDLE ON/OFF pad (off: a starter is its head alone, for a mold of just the head; a bowl is always whole). A starter has its head in the selected supply and its handle in wood, if enough wood is carried. The board shows chop, crack, dig,
weight and toughness. A
block costs a sixteenth of a handful and gives the same back. The brown floor is the grip end: **the lowest layer of the piece is where it is
held**. MAKE refuses pieces that are not all joined face to face.

An object is only its blocks. `stats(cells)` computes everything, with no list of known items:

- **weight**: density x volume (a block is 0.125 L); heavier swings slower;
- **power** (the force of a swing): weight, times how well the best material in the top two layers bites, more if those are thin. Stone keeps an
  edge; a metal's bite goes by its scratch hardness, so tin is poor. Metal is the upgrade, on a tool: tin < copper < stone <= bronze < iron < steel
  in seconds to cut and in how much one tool gets through (bronze work-hardens, `HARDENS`; soft metals dull, `SOFT_DULL`; a head denser than
  rock hits harder and is no slower to swing, `ROCK_HEFT`);
- **chop, crack, dig**: what the shape is good for (see "Hardness and tools");
- **reach** from height, **radius** of a blow from the width of the end;
- **toughness** (how much wear it takes): each layer between the grip and the working end carries the sum of its blocks' strength (material times
  cross-section), divided by the lever against it (more the farther below the end). The weakest layer is the limit, so a one-block stick snaps long
  before a thick one and trimmings off the load path change nothing. Blocks weaker than the stuff at that point (`weak`) chip off one at a time
  (`wear`). 0 (mud, sand) crumbles the moment it is made; a neck of brittle stuff shatters. A casting (`solid` blocks) has no joints and carries
  twice as much (`SOLID_BONUS`);
- **heat**: flammable blocks catch near a fire and burn away from the far end; blocks melt or boil at their material's point (nothing under 65 °C, so
  ice keeps in the hand and melts by the forge); water at the tip puts a burning one out;
- **hollow**: empty cells with no way out sideways or down (`cavity`) hold a liquid: Interact on a liquid scoops, Interact again pours.

The workbench CLUB is the CLUB starter in wood.

**Back into the world.** Alternate with an object in hand sets it down if you look at the top of something within 2.4 m, and throws it otherwise (it tumbles as a body and lies down where it stops).
`layOut(cells,vs,handful)` lays it along the way you face. The volume is kept, not the picture: each material becomes as many **whole** voxels as its
supply fills at the current voxel size, placed where its blocks fall on the coarser grid, and the remainder goes back into the pouch. So nothing is made
or lost, and a blade is about 3 voxels at 0.25 m, 8 at 0.125 m and 17 at 0.1 m. An object too small for one voxel stays in hand. Vessels scoop whole
voxels too (at least one, so a tiny cup may hold a little over its size at coarse resolution).

Every change to the world goes through `share.act` (`share.js`), which carries it out with `ops.js` here or asks the visit's leader to; the pack and
shaper methods change only your own supplies.

## Hardness and tools

Three different numbers, on purpose (`hardness.js`):

| number | what it is | from |
| --- | --- | --- |
| `m.hardness` | swings' worth of work in one voxel | the grip (`chem/bonds.js`) |
| `mohs(id)` | scratch hardness, 0 to 10: what can break it, and what it can break | a table of handbook (or Mohs-like) figures; else an estimate from bond, grip and melting point |
| `strength(id)` | load a block carries before it snaps (0: holds no shape) | a table; else by grip, or melting point for a metal |

`breakKind(id)` sorts every material into `dig` (loose ground and grains), `weak` (leaves, chalk), `wood` (fibers: needs an edge), `hard` (rock,
crystal, glass, metal: needs a point), `fluid` or `never`.

`tools.js` decides each swing (`bite(stats, id, {thin, loose})`); the room and the leader of a shared visit run the same function.

- **Bare hands** take `dig` and `weak` stuff, anything lying loose, and thin wood. They never take a trunk, standing rock, ore, metal or glass.
  *Thin* is measured where you hit: the smallest of the three cross-sections through the voxel (within 0.45 m) is at most `THIN` (0.13 m2), and no
  neighbor is part of something thick (`thinWood`).
- **A tool** is only an object's stats. `chop`, `crack` and `dig` (0 to 1, `uses()` in `objects.js`) come from the blocks: an edge sticking out to
  one side of the grip with weight behind it chops; a narrow point cracks; a broad thin flat face in line with the grip digs. Nothing is looked up
  by name.
- **Too soft a head is a dull knock**: a head much softer than the target (`mohs`, plus `TOUGH_EDGE` for metal, which gives where stone would
  chip) does nothing: a sound, a few chips, no progress. So does a swing that would need more than `HOPELESS` (40) repeats. Tin cannot break
  granite; bronze, iron, steel and stone can.
- **Shovel**: a broad face also takes a wider bite of loose ground (`reachOf`).
- **Wear** (`wearOf`): harder targets and softer heads use a thing up faster; liquids do not wear it.
- **Breaking** (`snap`): at the slimmest layer below the head. The stump stays in your hand and the head drops as a part: pick it up (Interact)
  and put it back on the bench (Alternate) to give it a new handle. Brittle things shatter instead.

A fresh valley always has fallen branches and loose cobbles (`STICKS`, `COBBLES` in `src/pixel-valley.js`), so bare hands can reach a stone axe or
pick; `voxel_test` proves it on several seeds and all three voxel sizes.

## Molds (`mold.js`)

A clay bank lies beside the pond. MOLD on the bench wraps the shape in clay: laid on its flattest side, a floor under it and a wall around, open
at the top. The pattern blocks come back to the pouch; only the clay is spent. A shape more than 8 blocks across or 9 deep has no room for clay
(a dull knock). A hollow piece of pure clay made by hand is a mold too.

- **Fire it**: `FIRE_TIME` (6 s) at `FIRE_AT` (500 °C) or hotter, held near a flame, embers or the forge bed, or set down there. It turns into
  `terracotta`.
- **Fill it**: Interact on molten metal or molten glass with it in hand. Unfired, or for a melt that freezes above `MOLD_MELTS` (1750 °C), it
  steams and cracks. A partial melt gives a partial casting (the lower part of the shape).
- **Set**: `SET_TIME` (7 s) in air; then Interact knocks the casting out into your hand. In water it sets in 1 s but the mold cracks, and a glass
  casting shatters with it.
- **Wear**: a mold has `CASTINGS` (8) in it; `strain()` takes 1 to 3 per casting, more for a hotter melt. Then it cracks.
- **The casting** is one solid piece (`solid` blocks, twice as tough as the same shape stacked). With it in hand, Alternate on the bench sets it
  down whole, high in the volume, so a handle can be built under or beside it.

Molds, castings and broken-off heads set down in the world stay as things (at most six, not turned into voxels) until picked up, by anyone in the
visit: the leader decides who gets it (`take`, `share.js`). `itemName` (`objects.js`) calls a mold `Clay mold` or `Fired mold`, a head
`Iron axe head` (or pick, shovel), a snapped wooden haft `Broken handle`. A dig in the clay bank gives twice the clay it takes out (`gives`;
clay a player put down gives back just what it was). Achievement `pixelCast` for the first casting.

## Water

`porosity(id)` (0 to 1) follows from the bond and grip, with a few materials named (`water.js`): metals, glass, porcelain, ice and obsidian 0; rock and
limestone under `SEEP_MIN` (0.02); wood and fired clay a little; unfired clay a lot; soil, sand, gravel and leaves nearly all.

- **Vessels** (held or set down; in the pouch nothing leaks). `leak()` adds up the porosity of the wet faces (the liquid fills the cavity from the
  bottom) times `LEAK`, so it slows as the level falls. `weep()` moves that into `obj.seep` until it makes whole voxels, which drip to the ground,
  so none is lost on the way. A full 1.1 handful bowl: glass or iron never, stone about half an hour or more, wood about 6 minutes, fired clay about
  6.5, leaves under 20 s. Unfired clay softens: after `SOFTEN` (20 s) of holding water it slumps to mud and lets go of the rest. Molten stuff never
  leaks. Alternate on the ground stands a vessel there, like a mold.
- **In the grid** water against something with porosity of at least `SEEP_MIN`, with open air behind it (up to `SEEP_WALL`, 0.3 m), moves through
  now and then. Tighter things, so the pond's stone bed and shore, never let any through.
- **Drying.** By day, wet voxels with open air above them and nothing solid anywhere overhead dry: water boils away unseen, a solution leaves what
  was in it (salt from brine), mud turns to dirt and wet sand to sand. Water deeper than 0.25 m (or 2 voxels), or joined at its level to such water,
  or in a sheet over `POOL_CAP` voxels, is a pond and is left alone. Faster at noon and with a fire close by; never at night. An open cup dries very
  slowly (`EVAPORATE`).
- **Cost.** Like tarnish, both are lists the sim fills from what it visits (`damp`, `seeps`, capped) and looks at once a second. None of it keeps
  anything in the active set.

## Day and night

A day and night take `DAY` (600 s) and you arrive at 8 in the morning (`daylight.js`; the sun is up from 5:30 to 19:30). `skyAt(hour)` gives the sky's
colors, the fog, the light from above (sun by day, moon by night) and the fills; the `voxel-sky` model draws the gradient, stars, sun and moon. The
room only changes colors, strengths and positions of lights it always has: hemisphere, one directional from above, one from behind, the forge's and the
door's lamps, and one lamp that goes to whatever else glows (a melt in your hand or lying by, else burning voxels near you). No shader is rebuilt, and
there are no cast shadows. In a shared visit the clock is the leader's (`share.clock`; `tm` in `snap` and `w`, at least every 4 s).

## Grid and support

Index = `x + sx*(z + sz*y)`, so sorted indices run bottom-up. `set()` writes and wakes; `fill()` plus `recount()` is for building a world.

Flags: `LOOSE` (came loose: falls like rubble), `THROWN` (placed by the player). After something breaks, `settle()` floods the solids near the break
that do not stand on an unbroken column, measures each one's path back to support (up is free; sideways and down cost a step; moving from a firm
material onto a weaker one starts the count again), and marks `LOOSE` whatever is farther than its `bond`. The flood is capped, and anything past the
cap is assumed to hold. `unsupported(seeds)` answers the same question without changing anything, for world building.

## Falling in one piece

`src/voxel/bodies.js` (data only) takes what the support pass turns loose. `createBodies(G)` sets `G.onLoose`, which `settle()` calls with the fresh
indices. Face-joined groups of solids that hold together (every solid grip but `packed`; soil, sand and mud never do) leave the grid as one **body**.
These still crumble voxel by voxel, as before: a group under 4 voxels or 0.02 m3, leaves with no wood, anything past the body cap (10, 6 on low
quality) or over the size cap (40000 voxels, 12000 on low).

- **Motion**: mass and center of mass from the materials, a full inertia tensor, impulse contacts at up to 500 outer corners against the grid, at most
  24 sub-steps a frame with speed held to what they can follow (no tunneling). A tall piece tips about an edge of its foot, away from whoever cut it
  (within 6 m and 1.5 s), otherwise toward its overhang; a ledge is given a small dip at its free end; a slab cut free all round just drops.
  `pushOut` moves a player out of a falling piece; bodies do not hurt.
- **Coming to rest** (still, rocking in place, or after 9 s): the body is resampled into the grid with exactly as many voxels of each material as it
  had. Cells already taken are never overwritten (the spare voxels go to the nearest open ones), liquid in the way is moved up and out, and each
  face-joined part drops until something is under it. Near square-on orientations are squared up first. Voxels carry their temperature and timer.
- **Impact**: glass, ice, salt and other brittle pieces shatter into loose voxels above 2.5 m/s. Above 3 m/s leaves are shaken loose; above 4 wood may
  snap where it struck; above 4.5 hard rock chips.
- **SETTLED** (grid flag): voxels that came to rest as a piece hold each other up, so anything under any one of them supports all of it. Dig that away
  and it falls again as one. This is what keeps a fallen tree from being found unsupported the moment it lands.
- **Leaves** joined to wood or to held leaves stay up however far out they are (only world building still trims them to their reach), so a tree goes
  down with its crown.
- **Heat**: nothing burns, melts or reacts while it is in the air. Flags, temperature and life timers come down with it, so a burning ember in a piece
  carries on where it lands. Molten material is a liquid and is never part of a piece.
- **Made things** thrown by the player are bodies of their own 5 cm blocks (`spawn`), so they tumble; at rest the room lays them down as voxels along
  the way they were pointing.
- **For sharing**: `claim` (freshly unsupported), `spawn`, `step` and the `events` list (`fall`, `impact`, `shatter`, `rest`) are the only ways in and
  out. The same grid, inputs and step sizes give the same result.

A piece is drawn as one mesh per bucket, built by the chunk mesher from the positions its voxels had (`chunks.piece`), so its colors do not change.
The frame a big tree comes loose and the frame it lands cost a few tens of milliseconds at 0.1 m; in between, well under a millisecond.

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

## Playing together

In a shared game the friends who walk through one door share one valley (`share.js`; `ops.js` holds every change a player makes, for solo and shared
alike). Wire format: docs/multiplayer.md, "A shared voxel world". Tests: `node tools/voxel_share_test.mjs` (worker threads, each with its own
material ids) and `node tools/pixel_world_mp_test.mjs` (two real pages).

- **One leader.** The visit's lead (the door party's first member) runs the sim, the support pass, the rigid pieces and the voxels in flight. Everyone
  else sends **actions** (carve, throw voxels, set down, throw an object, scoop, a flame) and applies what comes back. The leader checks that the actor
  is where they say and within reach, and answers with what they actually got, so two players on one block never double it. Your own digging shows at
  once and the answer puts it right.
- **One grid.** A shared visit is always 0.125 m, whatever the graphics setting (a preloaded room built at another size is built again).
- **Changes** go out as batches of changed cells about 8 times a second, only while something changes, at most about 3 KB each; the rest waits. Falling
  pieces go out as their voxels once, then position and turn, and are smoothed on the other side.
- **A piece that lands** (or bursts) leaves the followers' screens once the cells it left have been sent, however busy the rest of the world is.
  `bodies.js` records them (`b.laid`), and they go ahead of any backlog in up to about 12 KB at once (`LAND_BYTES`; more is split over batches).
- **Materials travel by name**, never by id: a combination's name is its composition (`x:F6Na3Fe1`), so it is made again on arrival.
- **Joining late** (or watching a friend after you have fallen) gets the difference from the seeded world, in parts if large.
- **The leader leaving**: the next in line carries on from their copy. Whatever can move is woken and temperatures start again from the materials' own.
  Voxels in flight are landed first when the leader walks out; if they simply drop off the network, what was in flight and up to an eighth of a second
  of changes are lost. When everyone has left, the valley is rebuilt from the seed, like other rooms.
- **Tools and molds**: a carve carries the blocks of the tool in hand, and the leader works out from them what it takes. Each player's own
  machine runs the heating, filling and setting of their molds; filling is a `scoop` the leader checks. Friends see held and set-down molds with
  their glow and fill (the `hold` message).
- **The time of day** and everything the sun dries or water seeps through is the leader's; each player's own machine leaks their vessels.
- **Yours alone**: the pouch, the shaping bench and the crucible are each player's own (sharing them was not needed for seeing each other's world).
  Friends do see what you hold.
- **Achievements** go to whoever did it: the thrower for Mud Pie and Running Metal (the nearest recent throw), the cutter for Look Out Below.
- **No answer** from the leader for 8 s (an older version of the game): you play your own copy until one comes.
- Measured (bytes to one friend): digging about 1 KB/s, a burning tree about 1.5 KB/s with peaks near 15 KB/s, a felled tree about 3 KB/s (a big one
  about 12 KB/s, 32 KB/s in its worst second), joining after both about 16 KB once. A landed piece goes within 0.1 s of the leader's.

## TODO

- The leader's browser runs the shared world: if their tab is hidden, falling and flowing stop for everyone until it is back (digging still answers).
- A follower's copy has no temperatures, so a thing held near hot voxels (not flames, embers or the forge) feels less heat there than for the leader.
- The leader does not check a friend's pouch: a modified game could throw matter it never had (within a rate limit).
- Nothing is saved: the valley is rebuilt from the seed on every visit.
- A set-down thing lives with whoever set it down (their machine warms and cools it): if they leave before it is picked up, it is gone.
- Made things are not saved. A thrown object lands on the facing the thrower had.
- A held object's heat is felt at one point ahead of you, by distance, with no shadowing by walls.
