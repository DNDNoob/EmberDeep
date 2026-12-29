# The shared NPC bodies

Rigged, skinned people that 3D NPCs are dressed on, so everyone in the game comes from the same process and matches. This is the trial
for replacing the five separate ways NPCs are made today (the SDF kit, per-frame primitives, the batched toy people, the ranger's
primitives and the Wheel's toy person). There are two so far, on one skeleton: the man (Teb, the lamp seller) and the woman (Ossi, the
spice seller). The rest of the market moves over once they look right, then the other rooms.

## What ships

| File | Who | Triangles | Size |
|---|---|---|---|
| `models/npc-man.glb` | old man: robe, striped stole, sash with a brass lamp, turban, full beard | 114k | 2.2 MB |
| `models/npc-woman.glb` | middle-aged woman: robe, apron, sash, head wrap with a loose end, braid, jewelry | 96k | 1.9 MB |
| `models/npc-man-far.glb`, `npc-woman-far.glb` | the same two from 6 m off: no expressions, 512 px color maps only | 14k each | 0.5 and 0.4 MB |

They load at runtime next to `index.html` (like `music/` and `voice/`), so the page itself stays small.

- **Skeleton:** MPFB's `game_engine` rig (Unreal-style names) plus `eye_l` and `eye_r`, so one set of motions drives both. It stands in
  MPFB's A-pose; the game lowers the arms when it dresses a person.
- **Head:** the whole of Google's GNM head: its own eyelids, eyes, teeth and tongue. The faces are samples from GNM, not real people
  (`tools/npc-base/gnm-woman-identity.json`, `gnm-old-man-identity.json`); `people/age.py` then adds the old man's years (eye bags, hollow
  cheeks and temples, a heavier brow, longer ears). The morphs `mouthOpen`, `smile`, `blink`, `browsUp` and `pucker` are GNM's expression
  shapes. A smile's lips are kept together by undoing the parting that comes with it.
- **Clothes:** robe, tunic, skirt, apron or stole, sash tails and the woman's loose wrap end are draped by Blender's cloth simulation while
  the arms come down to the game's relaxed stance, then taken back to the rest pose through the bones, so they hang as simulated. The game
  gets the coarse mesh and the fine mesh's folds as a normal map.
- **Wound, strung and strapped on:** head wrap (each turn laid over the last, over a closed crown), sash, woven trims, beads, coins and
  hoops, the lamp, belt pouches, slippers.
- **Hair:** a combed cap at the temples and nape with locks over it; the woman's braid and lashes; the man's beard, mustache and brows, about
  1,200 locks that grow from the skin, hang, and are pushed off the skin and clothes. A lock carries normals from the beard's whole round
  shape, so it lights as one soft mass. Where the beard grows and how long is `people/beardline.py`.
- **Textures** are painted in numpy by where each texel sits on the finished figure (pores, wrinkles, age spots, the woman's brows hair by
  hair, worn and dusty cloth). Cloth, skin and white hair are painted at 0.8 of white, so the recipe's color times 1.25 tints them.

## Aritea and Ezonai

Two people from Andrew's novel on the same skeleton and head system, built in `tools/npc-base/ari/`: `models/npc-aritea.glb` and
`models/npc-ezonai.glb`, each with its `-far` copy. `sharedPersonModel({body:'aritea'})` and `body:'ezonai'` show them. No room uses them yet.

- `people.py` holds what differs between them: body numbers, hair, eye and skin colors, dyes, hairline. `NPC=aritea|ezonai` picks one.
- `reuse.py` runs the stages in `../people` with named changes, and stops if a change no longer matches, so an edit there can't slip past unseen.
- `fit_face.py` finds each face: the likeliest head from GNM's sampler whose eyes, nose, mouth and outline fall on points read off a
  reference picture. The answer is in `aritea.json` and `ezonai.json`, so the pictures are not needed to rebuild.
- `young.py` then takes a few years off that head, since GNM's sampler makes grown faces: larger eyes, a shorter middle and lower face, a
  slimmer nose, a slimmer jaw and lower face, and a soft curve from cheek to chin. How much of each is in `people.py`.
- `s3_cloth.py` drapes her gown and skirt, and his tunic, its tail and the trousers. Under her gown is only a plain dress form.
- `s4_wear.py` adds collar, belts, lacing, cuffs, slippers and boots; `s4h_hair.py` a full head of hair (a cap on the scalp, then locks:
  long and straight for her, coiled for him) and her circlet.
- `s5_paint.py` paints in real colors, so the game tints only the skin. The trees, blossoms and storybook hem on her skirt are drawn in code.
- `GNM_HEAD_NPZ=... GNM_REPO=... PY=python tools/npc-base/ari/build.sh aritea|ezonai WORK_DIR` builds one person.

## Aritor's crowd

The common people of Aritor (carters, porters, vendors, farmhands) are lifelike, and each is drawn as richly as their distance deserves:

| Level | Who | What it is | Triangles |
|---|---|---|---|
| full | the nearest, at most `full` of them (`src/aritor/config.js`: 6 on High, 2 on Medium, 2 on Low), inside 8 m | the shared 3D person: own face, strands of hair, moving eyes and mouth | 90k to 160k |
| light | everyone else inside 22 m | one mesh and two 1024 px pictures taken from the full person, with the same nine ways a face can differ | 6k to 8k |
| simple | the rest, to the edge of the crowd | one mesh painted per vertex | about 800 |

- `src/crowd/levels.js` decides who is what (pure arithmetic; `node tools/crowd_test.mjs`). A full copy is dressed a few meters early and unseen, so
  stepping closer never waits, and every change melts over a third of a second in a pattern of dots.
- **Shaders:** a full person takes a dozen large ones. `crowd-person.js` has them compiled in the background (`compile`, `W.compile` in
  `src/aritor/world.js`) before anyone is shown in full; one person of each body is made ready behind the loading screen (`prime`, then `primed` once `W.warm` is
  through: they must be in the scene until then). It keeps one material of each kind for as long as the crowd is there: three.js drops a
  shader with its last material, and building them again each time somebody came near froze the game for seconds.
- `src/assets/crowd-person.js` draws them. The light and simple levels are one instanced draw for each body, posed in the vertex shader from the
  shared person's own motion baked into a picture of bones when the file loads, so a change of level keeps its step.
- `src/assets/aritor-people.js` is who they are: `PEOPLES` (skin, hair and face of each people of Ari, from Andrew's book and what he has decided
  since), who is met where, the dyes, and `aritorLook(seed)`. Every level takes its colors from the same look.
- `src/island/standard.js` gives ordinary three.js materials the island's light, so people stand in the same sun, shadow and haze as the street.
- Four bodies so far, built in `tools/npc-base/aritor/` from the stages of `../ari` with named changes (`stage.py`): `carter`, `merchant`, `weaver` and
  `matron`. `faces.py` samples their faces from GNM; `s7_crowd.py` makes both light copies out of the finished person. Cloth and hair are painted pale
  and dyed in the game. `GNM_HEAD_NPZ=... GNM_REPO=... PY=python tools/npc-base/aritor/build.sh carter WORK_DIR` builds one.
- **Cost**, counted by `node tools/aritor_crowd.mjs` in a market square with 79 people (all passes, one frame): they add 7 draw calls and
  0.47M triangles with nobody full, 78 and 0.83M with a cap of 4, 135 and 1.18M with 6, 153 and 1.14M with 8. The stretch of city around them is 193
  and 2.87M. Moving everyone takes under 1 ms of the processor a frame, and dressing a newcomer about 10 ms, at most one a frame.
  The full bodies' pictures take about 305 MB of graphics memory for all four, however many people wear them; the light copies' 45 MB.
- **Not measured: speed on a real graphics card.** The caps are an estimate until `node tools/aritor_crowd.mjs --gpu` has run on a gaming PC.
- **Who has a body** is one table, `LIFELIKE` in `src/aritor/life.js`: a kind named there is drawn by the crowd whatever it is doing. Everyone is
  an old figure until the files have loaded, or where they can't.
- **Children, guards, robes and gowns are made at load time** from the four shipped bodies (`src/assets/aritor-bodies.js`, no more downloads;
  they share the pictures and the skeleton). A child is a rest-pose reshaping (bone stretches and a face warp; the head's size is per person), an
  outfit is cloth pushed out from the body's own surface plus modeled pieces skinned to its bones, and stripes are painted by the shader. The
  same file gives long skirts extra bones so they bend when their wearer sits or kneels.
- **What they do** is `src/assets/person-acts.js`: sitting, drinking, the trades of the street and how a load is carried, as turns of the shared
  skeleton's bones over its own motion. (`scold`, `beg`, `plead`, `crutch` and the rider's and driver's seats are among them; a cane is planted
  with the opposite foot and only the old and the lame carry one.) The full person poses them live; the light copies bake them into the same picture of bones as the walk.
  A crowd person says `act` (with its clock `at`) and `carry`.
  Where hands and feet have to be at a place (a sword that must meet another, a foot that must not slide) an act calls `A.limbs(P)`
  (`person-limbs.js`), which solves legs and arms for it; `only` bakes an act for the bodies that use it, `exact` leaves its last frames alone.
- **What they hold** (`src/assets/held-things.js`) is the old figures' basket, sack, mug, broom, hammer, book, lute, bread, stick, bucket and net,
  fitted to each body in the pose that uses it: a mesh on the bone for the full person, one more draw a body for everyone else. No shadow.
- Indoors they take the room's own light (`ROOM_GLSL`, `islandLit`'s `inside`), as the figures do.

## In the game

`src/assets/shared-person.js` loads a body once, dresses a copy per person from a recipe (`body`, colors, `smile`, `scale`) and poses the
bones each frame with the market person's API, `pose(t,{speed,talk,attack,armUp})`, plus blinking, wandering eyes and a moving mouth. Until
the files arrive, and anywhere they can't load (the Node checks, a page opened from disk), the person shows as the market person in the
same colors. The catalog row is `shared-person` in `src/assets/index.js`; the desert market's `person()` takes `model:'shared-person'`.

- **Light:** a small painted environment map stands in for the glow of the open street in front of a stall, because the market's own lights
  leave a face under an awning almost black. Skin lets a little red light past a shadow's edge.
- **Cost:** the light copies hang on the same bones and take over from 6 m (`FAR`). The parts of a person share one skeleton, and each person
  is skipped when out of view. With both sellers standing in the market, all passes counted (color, ambient occlusion, shadow): about 420k
  triangles and 118 draw calls with one of them 2 m away, 100k and 132 from 15 m, against 206k and 104 at any distance for the first
  shared body. A person's textures take about 115 MB of graphics memory. A real graphics card's frame time has not been measured.

## Rebuilding them

Everything comes from MPFB 2 (the MakeHuman plugin for Blender, https://github.com/makehumancommunity/mpfb2), whose body, targets and helper
geometry are CC0, and Google's GNM Head model (https://github.com/google/GNM, Apache License 2.0). MakeHuman's separate asset packs are not used.

1. Python 3.13 with `pip install bpy==5.3.1 pillow numpy scipy` (Blender as a Python module, no Blender app needed).
2. Put MPFB 2's `src/mpfb` folder at `~/.config/blender/5.3/extensions/user_default/mpfb` (the build enables it as the extension
   `bl_ext.user_default.mpfb`).
3. Get GNM's model file (about 53 MB) and a checkout of its repository, for its small sampler networks:
   `curl -L -o gnm_head.npz https://huggingface.co/google/gnm-v3/resolve/main/v3_0/gnm_head.npz`
4. Build a person; each needs a work folder of their own and about 6 minutes:

```
NPC=teb GNM_HEAD_NPZ=.../gnm_head.npz GNM_REPO=.../GNM PY=python tools/npc-base/people/build.sh WORK_DIR
```

`people/who.py` holds what differs from person to person and fits in a table (`NPC=ossi`, the default, or `NPC=teb`); what doesn't is a branch
in the stage that makes it. The stages (`s1_body.py` to `s6_export.py`) keep their results in `WORK_DIR/w`, so one can be run again alone.
Every body is scaled so its neck stands at one height, which the clothes are cut for; the recipe's `scale` gives a person their height back.
`people/pack.sh` compresses a file for the web. The game finds meshes, materials and bones by name and tints the materials, so nothing
there may join or rename them.

## Next steps

- More faces, hair styles and garments (vests, trousers, boots) from the same stages, so no two people match.
- Cloth that moves: today the folds are fixed, and the skirt is skinned to the hips and thighs.
- Move the other market folk, then the rest of the game's NPCs, onto these bodies and into the catalog as `shared-person` recipes.
