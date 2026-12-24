# Aritor (door room `aritor`)

The full-size city of Aritor on Koran Lake: a strange-door room with a renderer of its own in `src/aritor/`, built from the island's pieces
(`docs/island.md`) and streamed around the player. No bitmaps, no model files: the city is one seeded plan, and everything drawn comes from it.

## World frame

Meters. x east, y up, **z south** (north is -z), as on the island: azimuth 0 = -z, 90 = +x. y 0 is the lake at mean level.
The traced map is 4 m a pixel, 1850 x 1725: `x=(px-1070)*4`, `z=(py-760)*4`. So x runs -4280..3120 and z -3040..3860.
The plan's grid covers a square: `WORLD={x0:-4352,z0:-3584,size:7680}` (60 x 60 chunks of 128 m, 1920 x 1920 cells of 4 m).
Outside the square everything is lake or backdrop.

## Files

| File | What it does |
| --- | --- |
| `config.js` | Every number somebody may want to change: world frame, quality table, palette, opening date, hours |
| `agravosk-system.js` | The orbits: `skyAt(t)`, dates, eclipses, tide. Pure |
| `hours.js` | The dial: turns a step count into a date and the state of the sky (`skyState(step)`) |
| `map.js` | The traced map: coast, ring road, avenues, stream, wall, landmarks, districts. Data only |
| `plan.js` | Heights, distance to shore, streets, squares, building lots, lanterns, trees, colliders, all from `map.js` and a seed. Pure |
| `plan-worker.js`, `plan-load.js` | Runs the plan in a worker (inlined by `build.mjs`), or in slices on the page |
| `ground.js` | The land: the island's clip grid over the plan's height map, with paving, grass, sand, cliffs |
| `material.js` | The one material every building, landmark and prop is drawn with, its instanced version and its shadow version |
| `houses.js` | Ordinary buildings: detailed ones for near chunks, instanced ones for everything farther |
| `stream.js` | Which chunk is at which level, what to build next, within a time budget. Pure logic plus callbacks |
| `places.js` | Puts landmarks, squares, bridges, quays, boats and farm islands from `src/assets/aritor-*.js` where the plan says |
| `life.js` | People, carts, animals, boats: what moves. The common people are lifelike and swap detail by distance (`docs/npc-base.md`, "Aritor's crowd") |
| `world.js` | `createAritor()` prepares it all step by step; `render()` draws a frame |
| `city.js` | `createCity()`: plan, world, houses, trees, stream, places and life as one object; `build` in slices, `update`, `render`, `warm`, `setHour`/`goHour`, `dispose` |
| `walk.js` | Where one may walk (`createWalk(P)`) and the ring-road tally (`createRing(P)`). Pure |
| `room.js` | The visit: walking, door, dial, date, sounds, Mob Archive |

Models: `src/assets/aritor-kit.js` (the mesh builder), `aritor-landmarks.js`, `aritor-props.js`, `aritor-boats.js`, `aritor-life.js`.

## The plan object

`buildPlan(seed,{tick}) -> P` (pure, no THREE, no DOM; typed arrays transferable from the worker; `planQueries(P)` adds the functions back).

- Grids, 1920 x 1920, index `j*N+i`, sample at the cell center (`x=x0+(i+0.5)*4`):
  `height` Float32 (m; lake bed negative, at least -30 offshore), `shore` Float32 (signed distance to the waterline, land positive, m),
  `cover` Uint8 x4 (r paving kind weight: 0 none .. 255 paved; g garden/grass; b woods floor; a cliff rock),
  `road` Uint8 x2 (r closeness to a main road: 255 on it, falling to 0 over 24 m past its edge; g 255 marble plaza), `glow` Uint8 (faddras light pooled on the ground, from every lantern).
- `heightAt(x,z)`, `shoreAt(x,z)`, `coverAt(x,z)`: bilinear, exactly as the GPU filters the same texture. **What is walked on is what is drawn.**
- `lots`: Float32Array, stride 12: `x,z,y(ground, lowest corner),w(along the street),d(depth),yaw,floors,style,seed(0..1),district,chunk,flags`.
  The front (door) faces local -z turned by yaw. `style` 0 common plaster, 1 stone, 2 noble marble, 3 slum timber, 4 warehouse, 5 villa, 6 ministry tower, 7 workshop.
  `lotsOf[chunk] = [start,count]`: lots are sorted by chunk. chunk = `cj*60+ci`.
- `places`: named landmarks `{id,x,z,y,yaw,...}`: palace, barbitseum, library, college buildings, tega, oboras, gate, wall towers and segments, bell towers, square, mosaic, door, dial, spring, waterfall, bridges, quays, wells, fountains, markets, schools.
- `lanterns` (Float32 x,y,z,yaw), `trees` (x,y,z,scale,kind,seed), `props` per chunk (`{kind,x,y,z,yaw,seed}`), `isles` (farm islands), `boats` (routes).
- `decks`: walkable tops above the ground: `{x,z,yaw,w,d,y0,y1,rail}`, y0 at local -z and y1 at +z (a ramp or stairs when they differ).
- `solids`: `{x,z,yaw,w,d,top}` oriented boxes, or `{x,z,r,top}` posts, hashed by chunk in `solidsOf(chunk)`; lots are solids too.
- `ring`: the center line of Gado's Thoroughfare as points with cumulated length, for the achievement and the carts.

## The climb, the cliffs and the gardens

- The palace stands at y 80 on the bay cliffs. `map.js` `RISE` gives the climb: the ground falls from the forecourt (y 70) and from every high cliff top
  inland at `grade`, capped near the harbor (`quay`). Main roads stay under 7%. Banks steeper than about 18% near the palace get trees, not streets or lots.
- A cliff face is a ramp across the exact shore distance with noise on it, so it follows the coast, not the 4 m grid. `ground.js` pushes
  buttresses out of it (outward only; the material is still read at the unmoved place) and paints the beds, which fade out before they could
  draw as stripes. Steep rock takes no shadow-map shadow (the map's unbroken face cuts teeth into it).
- **The view from the door:** `plan.js` `over(x,z,r)` is the height a thing may reach inside the opening from the arrival beach, as wide at
  every distance as the palace's 400 m looks from there (6.2 degrees). Inside it unbuilt ground is turf, lots lose floors or are left out,
  trees are kept small and no lantern stands in front of the palace from the door; the woods path runs beside the line of sight. A new tall
  thing must stay out of it (the plan test casts rays across the whole width).

## The mesh format

Everything solid, from a palace to a bucket, is a `BufferGeometry` with an index and:
`position` (3), `normal` (3), `uv` (2, **meters** along the surface), `color` (3, linear albedo),
`mt` (4): x material id, y parameter, z seed 0..1, w ambient shade 0..1;
`fc` (4): windows: x bay width in m (0 = none), y floor height, z wall height, w kind (0 plain, 1 shuttered, 2 arched, 3 tall palace, 4 slit, 5 shopfront below).
On a windowed wall uv starts at the wall's lower left corner seen from outside.

Material ids: 0 plaster, 1 cut stone, 2 marble, 3 roof tile, 4 timber, 5 gadinium (pale gold metal), 6 cloth (y = how far wind moves it), 7 dark glass,
8 faddras (glows red), 9 still or circling water, 10 leaves (y = wind), 11 lead or slate roof, 12 rough rock, 13 wiver (bluish metal), 14 skin/hide, 15 painted.

## Distance

- **Near** (chunk level 2): `houses.near(chunk)` builds one merged mesh; props, people, colliders live here.
- **Mid and far** (levels 1 and 0): every lot is an instance in a tile mesh, always loaded. The vertex shader reads the chunk's level from a 60 x 60 texture and
  collapses instances whose chunk is drawn nearer, so nothing can overlap, vanish or pop in at the horizon.
- Only near chunks and landmarks cast shadows. Farther streets are shaded by a rule: the lower part of a wall darkens as the sun sinks.

## Light at night

Lantern light on ground and walls comes from the plan's `glow` texture (fading with height above ground), scaled by `uGlowK`; the twelve nearest lanterns are real lamps.
Lanterns have pull-down shades: `shade` 0..1 lowers the shade and dims that light near an eclipse, when faddras burns too bright.

## Hours and dates

`skyState(step)`: a visit starts at step 0 = Sunset, the 18th of Sufin, 3853. Steps go Sunset, Dusk, Night, Eclipse, Midday, Late afternoon, then around again.
Eclipse moves the calendar to the 16th of the next winter month whose eclipse is seen by day; Midday after it is the 16th of the next summer month.
A party shares the step count, so everyone has the same date and hour. There are no stars: the system sits behind a black veil.

## The visit

The room is `aritor` (`src/door-rooms/aritor.js`, the marble door with three rings; in the world it is the Door Between). `loads:true`,
`preload:false`; `warm` builds the plan while the door sits on a floor. The crawler arrives on the north beach beside the door, facing west into
the sunset, and leaves by walking back through it. The line in `FOREWORD` shows while the dark lifts, then the date floats up
(`announce(..., {drift,hold,fade})`), and again whenever the dial turns the day over.

- **Walking** (`walk.js`): ground is the higher of the land and any deck. A step is allowed only if the ground changes by at most 0.55 m, the spot
  is a deck or gentle land no deeper than 0.9 m, nothing solid holds you, and it is east of the West Wall. The rule reads the same both ways, so
  the way you came is always open. The jambs, dial, statue and boulders get colliders here.
- **The dial:** its count of steps is the party's hour (`hostEvent`, kept in `room.shared` for late comers). It only goes forward.
- **Achievement** `aritorRing`: every 50 m stretch of Gado's Thoroughfare visited on foot, within the road, in one visit.
- **Sound:** `aritor-*` soundscapes in `src/ambience.js`, `aritor*` one-shots in `src/sfx/rooms.js`.

Check it with `node tools/aritor_room_test.mjs` (`--node` for the walking half alone, a few seconds; the browser half needs a built `index.html`).
