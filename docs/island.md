# The island

A strange-door room (`src/door-rooms/island.js`) drawn by its own renderer in `src/island/`. Everything is generated at load
time from a fixed seed: no bitmaps, no model files.

## Files

| File | What it does |
| --- | --- |
| `room.js` | The visit: walking, gliding, the door, the sundial, sounds, snapshots, Mob Archive sightings |
| `world.js` | Builds and draws one island (`createIsland`), the quality table, the change of hour |
| `terrain-gen.js` | The landform: coast, reef, peak, erosion, then the composed places (`DOOR`, `POOL`, `FALL`, `LOOKOUT`, paths) |
| `cave-gen.js` | The hollow volcano as a distance field: tunnels, grotto, crystal pocket, throat with its winding ledge, crater; its walls, dripstone and light map |
| `cave.js` | Draws all that: rock, crystals, glow-worms, lake, lava, sparks, bats, steam |
| `land.js`, `land-worker.js` | Runs `terrain-gen.js` and `cave-gen.js` in a worker (inlined by `build.mjs`), or in slices on the page |
| `footing.js`, `glide.js` | Where a person can stand, inside and out; how the glider flies. Pure math |
| `terrain.js`, `textures.js` | The ground mesh and its material layers |
| `sky.js` | Atmosphere, ray-marched clouds baked to a panorama, stars, sky light |
| `light.js` | Sun shadows in four cascades, sky light, haze, up to 12 warm lamps; shared shader code (`LIGHT`) |
| `ocean.js`, `shorewaves.js` | Wave spectrum, breakers, refraction, reflection, foam, night glow |
| `falls.js` | Waterfall, pool splash, mist |
| `scatter.js`, `plants.js` | Where things grow, and the instanced plants with three levels of detail, grass included |
| `props.js`, `isles.js` | Door, jetty, shelter, glider and so on; the islands on the horizon |
| `fauna.js`, `herds.js` | Animals on paths worked out in the shader (terns, fish, turtles, rays, macaws, butterflies); animals moved on the CPU because they react or take turns (whales, dolphins, crabs, fowl) |
| `post.js` | Ambient occlusion, light shafts, temporal anti-aliasing, bloom, exposure, color grade |

Models are in the catalog: `src/assets/tropical.js`, `island-props.js`, `island-life.js`, `island-fauna.js`, `island-cave.js`.

## Frame order

Shadows, sky, land and props, ambient occlusion, then water and falls over a copy of the scene, then `post.finish`.
`W.render` restores tone mapping and auto clear before it returns, because the game shares the WebGL renderer.

## Things to know

- **Hours.** `HOURS` in `room.js` lists sun elevation and azimuth. `W.setHour` bakes a sky at once (loading); `W.goHour` bakes
  a few tiles each frame, then blends over five seconds.
- **Moving clouds.** The clouds are a panorama of their own, painted a few tiles a frame for where they will be some seconds later,
  and slid along by the wind in between using their height. `sky.drift(dt)` does this all the time.
- **Two floors at one spot.** The land is a height map, so the hollow under it is separate: `cave.d(x,y,z)` is negative where
  there is air. `footing.js` decides which floor counts from the height of the feet. The ground is not drawn where `caveHole`
  (GLSL) or `holeAt` (JS) says so; the two must stay the same.
- **Light in the hollow.** `lightVolume` spreads light from lava, crystals, glow-worms and the openings over a 2 m lattice once.
  Anything drawn in there reads it with `caveGlow(p, dir)`; its alpha is how much open sky reaches the spot.
- **Quiet start.** The room is built ahead of time while the player is on the floor: small slices in idle time, shaders compiled
  first, each mesh drawn once on its own (`W.warm`). `W.begin`/`W.end` borrow the renderer and hand it back at every pause.
- **Quality.** `QUALITY` in `world.js` has Low, Medium and High. On High the room times a few frames before it opens and calls
  `plants.reach(k)` to keep detailed plants out to a greater distance when the graphics card is fast.
- **Depth.** Add land after erosion in the "composed places" loop, and only where it applies. A `smax` against a constant raises
  the whole sea floor.
- **Shaders in templates.** Every material includes `LIGHT` for sun, sky, shadow and haze, so a new one matches the rest.
- **Testing.** `__game.previewRoom('island', 7)`, then `__game.ROOMS.state().test.hour(i)` and `.test.put(x, z, yaw, pitch, y)`
  (`y` picks the cave floor instead of the hill above it), and `.test.launch()` for the glider.

## Getting ready without a hitch

- A shader for a full-screen pass is built differently for the screen and for a picture. Set a render target before `compileAsync`, or the prepared shader is thrown away and built again, blocking, on first use.
- Give each material its own small shader and compile one at a time. One shader holding all ten ground layers took the driver about 5 seconds.
- Wait for `settled(renderer)` (`gpu.js`) before asking the card a question such as `gl.getParameter` or a readback.
- Measure with a cold shader cache on a real card: a warm cache and a software renderer both hide these stalls.
