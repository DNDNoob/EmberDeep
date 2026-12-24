# Floor types

Each kind of floor is one descriptor in `src/floors/<kind>.js`, registered in
`src/floors/index.js`. `game.js` asks `floorDef(F.kind)` for a hook instead of
branching on the kind, so a new floor type is one new file and one line in the
registry. The floor's heavy code (the haunted house, the archive hall, the
castle, the forest, the rings) stays in its own module, and the descriptor adapts
its functions.

## Kinds today

`arena` (boss halls), `archive`, `castle`, `haunted`, `back` (the Humming
Rooms), `forest`, `cave`, `dark`, `rings`, `glass`, `meadow`, `cavern` and `maze`. The order in
`ORDER` is the priority order: `floorKindAt(depth)` returns the first
descriptor whose `at(depth)` is true, and a boss arena beats everything. Never
reorder it, and never change a depth rule that already ships: the seed must give
the same floor at the same depth.

## Adding a floor type

1. Copy `src/floors/_template.js` to `src/floors/<kind>.js`. The file name is the
   kind.
2. Fill in `kind`, `label` (American English), `at(depth)` and `previewDepth`.
   Add only the hooks you need. The full list, with arguments, is the header of
   `src/floors/index.js`.
3. Import it in `src/floors/index.js` and put it in `ORDER` before `maze`.
4. If the player walks on uneven ground, under low ceilings or past scenery,
   declare `physics` (`has`, `ground`, `headroom`, `blocked`). The player, mobs,
   the eye and the camera all read it. A flat floor needs none.
5. Keep generation deterministic: draw from the `rng` the hook is given, in the
   same order every time, and give any extra stream its own seed string such as
   `seedStr+'#cellar'+depth`.
6. Add the floor to the Floor Archive by giving it a `label`, and add an Update
   Log post in `src/news.js` (spoiler-free, see AGENTS.md).
7. Run `node tools/floor_check.mjs`, then `tools/floor_variety_test.mjs` (pinned
   layouts for the first floors) and the test for your floor against a fresh
   `npm run build`.

## What not to do

- No `F.haunted?...:F.castle?...` chains and no `kind==='cave'` tests in
  `src/game.js`. `tools/floor_check.mjs` fails on them. Add a hook or a flag to
  the descriptor instead.
- No copies of a floor's helpers. If two floors need the same code, move it to
  `src/lib/` first.
- A hook should guard its own data (`F.castle?...`). A look drawn in the menu or
  on a passing floor carries a kind but not the floor's data.

## Whole-floor meshes are drawn in chunks

The world mesh and the decor cover the whole floor, and each point light's shadow is a cube of six views. `chunkMesh` (`src/lib/chunks.js`) sorts such a mesh's triangles by 8x8-tile square and hangs one culled child per square on it, so each view draws only what it can see. The parent keeps the full geometry (the lift's view of the floor clones it) but is not drawn. `game.js` calls it for every world mesh and the decor, so a new floor type needs nothing; a vertex shader that moves such a mesh more than 0.25 needs a larger `pad`. `node tools/chunks_test.mjs` checks it.

## Still in `game.js`

These are single-floor features that read the floor's own data and are not
chains, so they stay for now: the castle ladders and hatches, the haunted house
doors and the groundskeeper, the rings turning, wading in the creek, and the
forest group and castle valley that `installWorldMesh` owns. Mob path-finding
across haunted doors, forest roots and the archive aisle (see `ALLOW` in
`tools/floor_check.mjs`) is the next hook to add (`mobEdge`). Music and ambience
already have their own tables keyed by `F.kind` (`src/music.js`,
`src/ambience.js`).
