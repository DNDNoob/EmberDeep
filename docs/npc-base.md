# The shared NPC body

One rigged, skinned human body that 3D NPCs are dressed and shaped from, so every person in the game comes from the same base and
matches. It is the trial for replacing the five separate ways NPCs are made today (the SDF kit, per-frame primitives, the batched
toy people, the ranger's primitives and the Wheel's toy person). Ossi, the spice merchant in the desert market, is the first person
on it; the rest of the market moves over once Ossi looks right, then the other rooms.

## What ships

- `models/npc-base.glb`, about 1.6 MB, loaded at runtime next to `index.html` (like `music/` and `voice/`), so the page itself stays small.
  - Body: about 20k triangles (skin, eyes, teeth, mouth), one 2048 px skin detail map (near white; the recipe's skin color tints it),
    a 2048 px skin normal map (pores, fine lines on the forehead) and an eye map. The skin map carries color zones (warm nose,
    cheeks and ears, darker skin around the eyes) and ambient occlusion baked in Cycles from the finished parts, so the creases,
    the shade under the turban and the beard, and the collar read without real-time shadows.
  - Clothes share one 512 px tiled weave (a near-white color map and a normal map); the recipe's colors tint each material.
    Their UVs are in meters around the body (one tile is 6 cm), so the weave is the same size everywhere.
  - Robe (with sash and a darker hem and cuffs, material `trim`), apron, head wrap and wound turban bands (`Wrap`, `Turban`):
    separate meshes on the same skeleton, so a recipe can leave the apron or the wrap off. The skirt hangs from the pelvis with a
    little of each thigh, so it doesn't split when the person walks.
  - Hair below the wrap and a trimmed beard (`Hair`, `Beard`): four stacked shells each over the skin, alpha-clipped against a
    256 px tuft texture (materials `hair0..3`, `beard0..3`, the inner ones darker). Every material keeps distinct settings,
    because the compressor merges identical materials and the game colors them by name.
  - Skeleton: MPFB's `game_engine` rig, 53 bones with Unreal-style names (`pelvis`, `spine_01..03`, `neck_01`, `head`, `clavicle_l`,
    `upperarm_l`, `lowerarm_l`, `hand_l`, the fingers, `thigh_l`, `calf_l`, `foot_l`, `ball_l`, and the same with `_r`).
    It stands in MPFB's A-pose; the game lowers the arms when it dresses a person.
  - Morphs on every mesh, so the clothes follow the body: `heavy`, `thin`, `muscular`, `old`, `african`, `asian`, `caucasian`
    (face shape only), `noseBroad`, `noseLong`, `jawStrong`, `cheeksFull`, and the expressions `mouthOpen`, `smile`, `blink`, `browsUp`.
  - Compressed with meshopt (`EXT_meshopt_compression`, `KHR_mesh_quantization`) and WebP textures; three's `MeshoptDecoder` reads it.
- `src/assets/shared-person.js`: loads the file once, dresses a copy per person from a recipe (colors, which garments, shape morphs,
  seeded so no two faces match), lowers the arms, and poses the bones each frame with the market person's API,
  `pose(t,{speed,talk,attack,armUp})`, plus blinking and a moving mouth while talking. Until the file arrives, and anywhere it
  can't load (the Node checks, a page opened from disk), the person shows as the market person in the same colors.
- Catalog row `shared-person` in `src/assets/index.js`. A scene uses it like any catalog model; the desert market's `person()`
  takes `model:'shared-person'`.

## Rebuilding the body

Everything comes from MPFB 2 (the MakeHuman plugin for Blender, https://github.com/makehumancommunity/mpfb2), whose body, targets
and helper geometry are CC0. MakeHuman's separate asset packs (skins, hair, clothes) are not used: the skin is painted from MPFB's
UV masks and the clothes are built from its helper geometry.

1. Python 3.13 with `pip install bpy==5.3.1 pillow numpy` (Blender as a Python module, no Blender app needed).
2. Put MPFB 2's `src/mpfb` folder at `~/.config/blender/5.3/extensions/user_default/mpfb` (the build enables it as the extension
   `bl_ext.user_default.mpfb`).
3. From any folder except MPFB's own (its `types.py` hides Python's), build and preview:
   ```
   python -I tools/npc-base/build_base.py out/base-male.glb
   python -I tools/npc-base/render.py -- out face
   python -I tools/npc-base/render.py -- out body
   ```
4. Compress it for the web (about 20 MB down to about 1.6 MB):
   ```
   npx @gltf-transform/cli@4 optimize out/base-male.glb models/npc-base.glb --compress meshopt --texture-compress webp \
     --texture-size 2048 --simplify false --join false --instance false --palette false --flatten false
   ```
   `--join`, `--palette` and `--flatten` stay off: the game finds the meshes, materials and bones by name and tints the materials.

### Google's GNM head (optional)

With `GNM_HEAD_NPZ` set, the build gives the head the shape of a head from Google's GNM Head model
(https://github.com/google/GNM, Apache License 2.0). `tools/npc-base/gnm-head-identity.json` holds the chosen head's 253 identity
numbers (made with GNM's own sampler: male, Middle Eastern). `tools/npc-base/gnm_head.py` lines GNM's head up with MPFB's by 13
landmarks, warps MPFB's face onto it, then pulls the skin onto GNM's surface along the normals. The eyelid rims, the lips and the
nostrils keep the warp only (their openings don't line up closely enough to project), the skull under the wrap keeps MPFB's shape
so the turban sits as before, and the neck blends back into the body. Every morph keeps its own change on top, and the skin,
beard and hair follow the new shape. The model file (about 53 MB) is not in the repository:

```
curl -L -o gnm_head.npz https://huggingface.co/google/gnm-v3/resolve/main/v3_0/gnm_head.npz
GNM_HEAD_NPZ=$PWD/gnm_head.npz python -I tools/npc-base/build_base.py out/base-male.glb
```

Without it the build makes MPFB's own head, as before.

The skin has a roughness map (oilier forehead and nose, glossier lips, drier cheeks, rougher pores; glTF's green channel), a lower
specular level, faint red and blue blotches and darker pores in its color, and creases baked into its normal map: crow's feet, the
crease under the lower lid and the fold from the nose to the mouth. The creases are placed from a bake of where each texel sits on
the finished head. Hair and beard are eight shells over a texture of clumped hairs lying down the skin, tiled every 1.6 cm. Each shell vertex carries a
density in its color's alpha (the attribute `hair_density`; Cycles keeps `density` for smoke) that thins the hair toward the patch's
edge; the build moves it to `COLOR_0` after export, where the game multiplies the texture's alpha by it before the cutoff. The
mustache is shorter and hangs over the lip. The eyebrows are shells too (hairs lying across, 4 mm long) over a fainter painted brow. The hair doesn't take part in the skin's AO bake, and `render.py` allows 64 transparent
bounces, or the stacked shells render black. `render.py` also takes `face34` and `profile` for side views.

The build's main dials are at the top of `build_base.py`: `BASE` (MPFB's macros for the shared figure) and `STATES` (which macros,
targets and expression units become morphs).

## Next steps

- A female base from the same build (`gender` 0) with the same skeleton and morph names, so recipes and poses work on both.
- Longer hair styles (hair cards), and more garments (vests, trousers, boots) from MPFB's helper geometry or hand-made in Blender.
- A real cloth look needs folds that move: today the folds are sculpted in and the skirt is skinned to the hips and thighs.
- Move the other market folk, then the rest of the game's NPCs, onto the base and into the catalog as `shared-person` recipes.
