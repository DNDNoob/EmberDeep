# The island

A strange-door room (`src/door-rooms/island.js`) drawn by its own renderer in `src/island/`. Everything is generated at load
time from a fixed seed: no bitmaps, no model files.

## Files

| File | What it does |
| --- | --- |
| `room.js` | The visit: walking, the door, the sundial, sounds, snapshots, Mob Archive sightings |
| `world.js` | Builds and draws one island (`createIsland`), the quality table, the change of hour |
| `terrain-gen.js` | The landform: coast, reef, peak, erosion, then the composed places (`DOOR`, `POOL`, `FALL`, `LOOKOUT`, paths) |
| `terrain.js`, `textures.js` | The ground mesh and its material layers |
| `sky.js` | Atmosphere, ray-marched clouds baked to a panorama, stars, sky light |
| `light.js` | Sun shadows in four cascades, sky light, haze, up to 12 warm lamps; shared shader code (`LIGHT`) |
| `ocean.js`, `shorewaves.js` | Wave spectrum, breakers, refraction, reflection, foam, night glow |
| `falls.js` | Waterfall, pool splash, mist |
| `scatter.js`, `plants.js` | Where things grow, and the instanced plants with three levels of detail, grass included |
| `props.js`, `fauna.js`, `isles.js` | Door, jetty, shelter and so on; animals; the islands on the horizon |
| `post.js` | Ambient occlusion, light shafts, temporal anti-aliasing, bloom, exposure, color grade |

Models are in the catalog: `src/assets/tropical.js`, `island-props.js`, `island-life.js`.

## Frame order

Shadows, sky, land and props, ambient occlusion, then water and falls over a copy of the scene, then `post.finish`.
`W.render` restores tone mapping and auto clear before it returns, because the game shares the WebGL renderer.

## Things to know

- **Hours.** `HOURS` in `room.js` lists sun elevation and azimuth. `W.setHour` bakes a sky at once (loading); `W.goHour` bakes
  a few tiles each frame, then blends over five seconds.
- **Quality.** `QUALITY` in `world.js` has Low, Medium and High. On High the room times a few frames before it opens and calls
  `plants.reach(k)` to keep detailed plants out to a greater distance when the graphics card is fast.
- **Depth.** Add land after erosion in the "composed places" loop, and only where it applies. A `smax` against a constant raises
  the whole sea floor.
- **Shaders in templates.** Every material includes `LIGHT` for sun, sky, shadow and haze, so a new one matches the rest.
- **Testing.** `__game.previewRoom('island', 7)`, then `__game.ROOMS.state().test.hour(i)` and `.test.put(x, z, yaw, pitch)`.
