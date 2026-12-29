# The lifelike head

The mirror in the bunk room and on the ship has two tabs. **Classic** is the look the game has always had. **Lifelike** is a realistic face
the player shapes with sliders. It is a first version: only the player's own mirror shows it. Rooms, the maze and friends still draw the
Classic look.

## Where things are

- `src/player-face.js`: what can be changed (`FACE_FIELDS`, `FACE_PAGES`), the skin, hair and eye colors, the random face, and the save. No
  three.js in it.
- `src/face-tab.js`: the Lifelike page on the control screen, and when things load.
- `src/face-studio.js`: the picture in the glass. The head stands in a little scene of its own with portrait light and is drawn to a render
  target (912 by 800, 4x antialiasing, at most 40 times a second, and only near the mirror with the tab open).
- `src/assets/lifelike-head.js`: the head itself (catalog entry `lifelike-head`): reading the files, shaping, materials.
- `src/bunk-vanity.js` still owns the mirror and the Classic page.

## The save

`emberdeep.face` holds `{style:'classic'|'lifelike', face:'1AgJ...'}`. The Classic look keeps `emberdeep.appearance`, unchanged, and that is
still all that goes to other players. A face is a version letter and one letter a field (28 fields, so 29 letters), short enough to send with
the player's presence later. Add fields at the end of `FACE_FIELDS`, and colors at the end of `SKIN_TONES`, `HAIR_COLORS` and `EYE_COLORS`:
a saved code holds their places in the lists. The last field is `ears` (Round, Pointed): the tips are drawn up in code
(`src/assets/lifelike-head.js`), not from `head.bin`, and a code saved before it simply reads as Round. The colors after White (teal to
sunflower), Crimson skin and the eyes after Gray are there for the peoples of Ari (`docs/aritor.md` "The threshold"). The key is shared by all save files (`SHARED_KEYS` in `src/saves.js`) and syncs with
the account like any other progress key.

## The files (models/lifelike/)

| File | Holds |
| --- | --- |
| `head.bin` | mesh, 33 shapes (18 sliders, 12 starting faces, age, blink, smile), lashes, jacket |
| `hair-<style>.bin` | one hairstyle or beard each, fetched when first worn (the rest follow quietly once the mirror is up) |
| `skin.webp` | neutral skin color; the tone is the material's color |
| `relief.webp` | pores and grain |
| `stubble.webp` | single short hairs, for stubble and buzz cuts |
| `masks.webp` | freckles, brows, beard area, scalp area, age lines, lips |

About 1.6 MB for the first face, 2.4 MB with every hairstyle. Nothing is fetched until the player looks at the tab, or if they chose
Lifelike before.

`head.bin` stores only the left half of each shape; the right is its mirror image. A face is worked out on the CPU when it changes (a few
milliseconds), so a finished head is one plain mesh per part: nothing extra runs per frame, and a room of different faces would share
nothing but textures. Hair, lashes and jacket each follow the three nearest points of the head. Hair and beards cast nothing into the
shadow map (thin locks came out as stripes on the face); the shade under them is worked out per point of skin and jacket when the face
changes (`hairShade`). The same locks dress the full-length person in Aritor (`src/assets/figure-hair.js`).

## The sliders

Google's GNM head (https://github.com/google/GNM, Apache 2.0) has 170 numbers for the shape of a head, and none means anything alone.
`tools/lifelike/shapes.py` samples 4,000 heads with Google's own sampler and measures each (jaw width, nose length...). A slider is the most
natural change of those 170 numbers that moves its own measure while the others hold still and the rest of the head moves as little as it
can. `RANGE` in `faces.py` is how far each goes, in standard deviations. Age is our own: soft tissue that sags a little, plus painted folds.
All samples are adults, and the ranges stay inside what the 4,000 heads show.

## Rebuilding

```
pip install bpy==5.3.1 numpy scipy pillow                 # Python 3.13; bpy only for ray casting
git clone https://github.com/google/GNM
curl -LO https://huggingface.co/google/gnm-v4/resolve/main/v4_0/gnm_head.npz
curl -LO https://huggingface.co/google/gnm-v4/resolve/main/v4_0/gnm_body.npz
GNM_REPO=$PWD/GNM GNM_HEAD_NPZ=$PWD/gnm_head.npz GNM_BODY_NPZ=$PWD/gnm_body.npz python tools/lifelike/build.py models/lifelike
```

About two and a half minutes; add `geometry` to skip the textures (25 seconds), or set `PAINT_N=1024` for quick, smaller ones.

`node tools/lifelike_test.mjs` checks the save codes, the pages and the packed files. With `--browser` it also opens the tab in the game.

## Next steps

- A body: GNM Body v4 (still a preview) has the same head on it, a skeleton and hands, so a face made here fits it as it is.
- Rooms and multiplayer: send the face code with presence, draw a simpler head from a few meters away (the hair is most of the triangles).
- More hair, clothes, tattoos, glasses and scars.
