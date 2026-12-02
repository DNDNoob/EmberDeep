# Procedural art guide for Door Simulator

Every surface, creature and character in Door Simulator is made from math at load time or in a shader. No photos, no painted textures, no downloaded models. This guide is the house style for building new areas and characters that way. It borrows its toolbox from [Abyssal Garden](https://github.com/Noniv/abyssal-garden) (MIT), an underwater scene in which everything is generated: terrain, two million kelp leaves, corals, fish and a stone whale tail.

Before writing a helper, shape or shader chunk, read "Reuse, don't copy" in `AGENTS.md`: import the shared version instead of pasting it.

## The core idea

Describe a shape as a **signed distance field (SDF)**, a function that says how far a point is from the surface (negative inside). Shapes combine with simple math. Turn the field into triangles once, at load time. Add detail with **noise**, and finish it in the **shader** with lighting tricks. Seed everything, so one seed always gives the same world, which also keeps multiplayer in sync.

```
idea → SDF (primitives + smooth-min + noise) → mesh (surface nets, once) → pose/instance → shader (palette, rim, subsurface, glow) → fog/bloom
```

## 1. Shapes: SDFs and smooth blending

- Start from a few primitives: sphere, ellipsoid, capsule, round cone, box.
- Join them with **smooth-min** `smin(a, b, k)` instead of overlapping separate meshes. This is what turns a "pile of capsules" into one skin with natural joints: a neck that flows into shoulders, a nose that grows out of a face.
- Carve with **smooth-max** (eye sockets, tunnels, arches, cracks).
- Keep `k` (blend radius) proportional to the part: about 0.01 m on a face, 0.05 m on a torso, 2-3 m on terrain.
- Lay out big things by hand with a few numbers (Abyssal Garden places its mesas, arches and holes as short arrays), then let noise do the rest. A designer-readable list of centres and radii beats a fully random generator.

## 2. Detail: noise

- **fbm** (stacked value or simplex noise) for soft lumps, cloth folds, erosion.
- **Worley / cellular** noise for cracks, scales, pits, cobbles, cells.
- **Domain warping** (feed noise into the position before sampling more noise) for anything organic or alien. It is the cheapest way to stop things looking like math.
- **Ridged noise** `1 - |n|` for veins, wrinkles and rock strata.
- Bake detail into geometry when it changes the silhouette (robe folds, beard locks, rock overhangs); keep it in the shader when it only changes colour or roughness (skin mottling, wood grain, rust).

## 3. Meshing

- **Naive surface nets** on a voxel grid (one vertex per cell that crosses the surface, quads between them). It is short, robust and gives smooth, evenly spaced triangles. Normals come from the SDF gradient (central differences).
- Size the grid to the smallest feature (about 5 mm for a face, 2-3 mm for fingers, 1 cm for a robe), then **simplify** (`simplify()` in sculpt.js, quadric edge collapse) to a triangle budget. Uniform grids waste triangles on flat areas; the simplifier keeps them where the shape bends.
- Make the far LOD by simplifying the near mesh further, not by re-meshing.
- Cull triangles that are hidden inside another part (hair inside the skull, cloth under a trim band, the torso inside the skirt) before simplifying.
- Bake ambient occlusion per vertex from the SDF (`flatten(..., {ao})`): forms read under flat torch light even at Q0.
- Cache meshes. Sculpting happens once at load or on first use, never per frame.

## 4. Characters

- Sculpt each **rigid part** (head, torso, hands, beard) as its own SDF mesh and keep posing those parts with the existing frame system in `src/game.js` (`subF`, `emit`). This keeps every animation (breathing, head tracking, blinking, talking) and avoids skinning.
- Eyes come from the kit's eye rig (eyeball, iris cap, upper lid that rotates to blink, lower lid), not from scaled spheres: a scaled sphere blink looks googly.
- Characters are recipes for the NPC kit: see `docs/npc-kit.md`.
- Silhouette first: the character must read from 10 m away in a dark corridor. Then the face. Then the small stuff.
- Secondary motion comes from math in time: sway `sin(t*f + phase(position))`, stronger towards the tips (hair, beard, hems, tentacles), as Abyssal Garden does for its leaves.
- Creatures follow the same recipe. Abyssal Garden builds its mantas from a parametric grid (span to outline via power and gaussian curves) and its whale tail from smooth-min capsules. Use parametric surfaces for flat, finned or winged shapes and SDFs for blobby or bony ones.

## 5. Surfaces and shading

- Colour from **palettes**, not textures: per-material base colours, varied by a hash of position, plus the cosine palette `a + b*cos(2π(c*t + d))` for anything iridescent or magical.
- **Fresnel rim** `pow(1 - n·v, 3)` to separate shapes from dark backgrounds. Essential in a game lit mostly by torches.
- **Fake subsurface** for skin, leaves, wax and fungus: let a little light through when back-lit and warm up the shadow edge (wrap lighting).
- **Triplanar** sampling of a baked noise texture at a few scales for large world surfaces, so there are no UV seams.
- Keep the material-id system in `paintedMaterial` (one id per surface type) and add ids rather than one-off shaders.

### Materials

Plain three.js materials (props, rooms, lamps, glass) come from `src/lib/materials.js`: `stone`, `wood`, `metal`, `cloth`, `painted` (vertex colors), `lamp` (emissive, lit), `glow` (unlit MeshBasic) and `glass` (`glass({basic:true,...})` for the flat pane, otherwise the rim-and-streak glass). Call them with the same options you would give the three.js constructor; identical options share one instance. Pass `unique:true` for anything you change at runtime (color, opacity, emissive, map) or that its room disposes. Textured materials are never shared. Any `onBeforeCompile` material needs a `customProgramCacheKey`. Read the file header before adding a family.

## 6. Atmosphere

- Fog with real in-scattering (`(1 - exp(-a*d)) / a`) tinted per area, so depth reads through colour.
- Bloom from an HDR target for lanterns, runes and eyes.
- Light shafts and caustics where an area has a strong light source.
- Each area gets one dominant light colour and one accent; everything else is near neutral.

## 7. Performance budget (target: GTX 1660 Ti laptop, also phones on low)

- Instance anything that repeats (moss, pebbles, mushrooms, bones) and cull by a coarse grid; merge neighbouring visible cells into one draw.
- Sculpted characters are posed on the GPU (static geometry per part, one model matrix per frame group, see `docs/npc-kit.md`), so their cost is triangles and draw calls (8 for the Keeper), not CPU per vertex. Props still drawn through `CH` are posed on the CPU: keep those to a few thousand vertices. Sculpting runs at load, in slices of a few ms per tick (`bakeRecipeIdle`).
- Every effect needs a low-quality path (`Q === 0` stays Lambert, no extras).
- Abyssal Garden adapts resolution from GPU timings; worth copying if frame times become a problem.

## 8. Wall art, posters and murals

Any 2D wall art (murals, posters, paintings, signs with pictures) is generated at load time as lightweight pixel art. Never ship bitmaps: no WebP, PNG or JPG in the bundle, and no base64 image strings in `build.mjs`.

**Recipe**

- A 192x108 canvas for 16:9 wall pieces. Scale other aspect ratios to a similar pixel count.
- A hand-picked palette of 16-24 colours.
- A procedural background: seeded PRNG, value noise, ordered (Bayer) dithering, and polygons for stars, trees and mountains.
- The main subject as a palette-indexed RLE sprite string drawn over the background.
- Export a `drawX(w = 192)` function that returns a canvas. Cache that canvas at module level so re-entering a room does not regenerate it.
- Display it with `THREE.CanvasTexture`, `NearestFilter` for mag and min, `generateMipmaps = false`, `colorSpace = SRGBColorSpace`. Dispose the texture when the room clears.

**Style.** Keep a textured, painterly pixel look: quantise the reference to the palette and clean up lightly. Avoid flat cel-shaded redraws; Andrew tested those and preferred them less.

**Budget.** About 10-15 KB of raw JS per piece.

**Pipeline.** `tools/pixel-art/` turns a reference image into the module (see its README). `src/art/uncle-sam.js` and `src/art/canadian-ranger.js` are the worked examples, used in `src/moose-arcade.js`.

## Nature props (trees, rocks, plants, flowers)

`src/nature.js` bakes ten seeded SDF props: `oak`, `fir`, `snag` (trees, 4-7 m), `boulder`, `slab`, `mossrock` (0.6-2.5 m), `shrub`, `succulent` (0.3-1.2 m), `tulip`, `daisy` (0.2-0.8 m). Same (kind, seed, opts) always gives the same mesh, so seed from the floor seed plus a placement index, e.g. `getProp('oak', hash(floorSeed + ':oak:' + i))`.

```js
import {getProp, natureMaterial, NATURE_KINDS} from './nature.js';
const mat = natureMaterial({Q, UT});                 // one shared material; UT = {value: seconds} drives the sway; Q===0 is plain Lambert
const p = await getProp('fir', seed, {palette: {leaf: '#3a4a46', bark: '#2a2826'}});  // optional palette override (dark-forest greys)
const im = new THREE.InstancedMesh(p.near, mat, n);  // p.far for distant instances; origin is the base centre on y=0, metres
```

- `getProp` checks IndexedDB (key `nature-<kind>-<seed>[-<opts>]:<kit hash>`, newest kit version only) then bakes in ~8 ms slices. `bakePropGen` is the generator form for your own scheduling, `bakeProp` the sync one. `opts.size` (metres) rescales rocks, shrub, succulent and flowers.
- Attributes: `color` (linear: region colour x mottling x baked AO), `aSw` sway weight (0 at rock and trunk base, 1 at tips), `aLf` leaf/petal mask (Q>0 rim and fake subsurface use it). Palette keys per kind are in the `PAL_*` tables; each gets seeded hue jitter.
- Budgets (near / far triangles): trees 6800 / 1400, boulders 2400 / 480, plants and flowers 2400 / 480. Bake time is roughly 100-500 ms per prop (rocks fastest, trees and flower clumps slowest); spread it with `getProp` or `bakePropGen`.
- Thin parts (flower stems and heads, fir tiers) are separate small parts at their own cell size; their far LOD is re-sculpted coarser (slightly inflated) because thin sheets cannot be simplified far enough.
- `node tools/nature_test.mjs` checks determinism, budgets, NaNs and bounds. `node tools/nature_shot.mjs` renders the gallery (`src/nature-gallery.js`, not in index.html) to `shots/nature/`.

## Checklist for a new area or character

1. Write the shape as a short list of hand-placed primitives.
2. Blend with smooth-min, carve with smooth-max.
3. Add noise detail: geometry for silhouette, shader for colour.
4. Mesh once with surface nets; two LODs.
5. Assign material ids; add rim and subsurface where it helps.
6. Animate with time-based math on frames or vertices.
7. Seed it from the floor seed.
8. Screenshot near and far, then on low quality.
9. Any wall art or poster is a load-time pixel-art generator (section 8), never a bitmap.
