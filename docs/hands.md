# The player's hands

There are two kinds, one for each kind of body. A lifelike hand never goes on a classic body, or the other way round.

| | Ari (lifelike characters) | everywhere else (the Delver) |
|---|---|---|
| made of | the arms of the player's own body, cut from the same `models/npc-*.glb` | four sculpted poses in `src/assets/classic-hand-data.js`, baked from that body's hand |
| files | `src/assets/own-arms.js`, `src/aritor/held-hands.js` | `src/assets/classic-hand.js` |
| skin, build, clothes | the character's recipe: body, age, skin, robe or shirt | skin, cloak and trim from the mirror (`avatarColors`) |
| grip | the arm bends to the thing and each finger closes until it touches | the hand is turned so that its grip lies along the thing |

## Ari
- `sharedArms(recipe)` in `shared-person.js` gives only the arm part of the two meshes with a rig of their own. It costs two draws and about 14,000 triangles, once, for the player alone.
- `createOwnArms(recipe,{age})` poses it. `pose({l,r})`: each hand `{at,dir,r,back,elbow,hook,...}` in the eye's frame (x to the left, y up, z ahead). The shoulder stays with the body until a reach is too long for the arm.
- `createHeldHands` (`held-hands.js`) knows how each weapon is held (`GRIPS`). For a new weapon add a row: where each hand is on it, and how thick it is there.
- The hands are there as soon as the body has loaded; until then the old fist stands in.
- `mendHands` in `shared-person.js` closes a small gap by the thumb in the body files, for everyone who wears them.

## The Delver and everything else
- `handShape(pose,side,lod)`, `placeHand` and `ctx.hand` (`emitHand` in `src/game.js`) put a hand into the maze's character buffers. Seen from their own eyes it is lod 0, on a friend lod 1.
- A maze weapon says where it is held with `hold(D)` (`docs/items.md`).
- In a scene of its own: `handOn({at,dir,along,me:o.avatarColors?.()})` is a hand in its sleeve closed round something at `at` that runs along `dir`. The carnival's hands are `gloveModel` in `carnival-booths.js`.
- A room that seats the player at a wheel or a bar sets `act.grip`, the way that runs, on the pose it holds them in (`src/kart/driver.js`).
- Not theirs: the pug, rat, hedgehog and baby have paws of their own (`src/forms/`), and the blocky rooms keep blocky hands.
- To bake the poses again: `node tools/classic_hand_bake.mjs` (it needs a browser).
