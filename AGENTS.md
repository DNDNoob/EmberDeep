# Shared-world interaction

Keep screens, consoles, and props usable from the player’s position in the shared scene. Preserve the player’s camera and movement during use, and allow them to walk away to disengage. Use proximity and world-space targeting to determine what they can interact with. Show shared terminal contents and selections in the world. For personal settings, identify the logged-on player on the screen and apply shared terminal changes only to that player's local settings.

When adding a glitch, ship its Glitch Archive animation and gameplay clip in the same change. Follow the [glitch design guide](README.md#adding-a-glitch).

For any wall art (murals, posters, paintings, signs with pictures), follow "Wall art, posters and murals" in `docs/procedural-art.md`: generate pixel art at load time; never ship bitmaps.

Strange-door rooms follow `docs/strange-doors.md`. A room is one descriptor file in `src/door-rooms/` (start from `_template.js`, append it to `ROOM_DEFS` in `src/door-rooms/index.js`); never add a `kind==='<id>'` branch to `src/game.js`. `node tools/room_check.mjs` must pass. A creature that exists only in a door room is a Mob Archive exhibit in that same change: append it to `ROOM_MOBS`, list it in the descriptor's `mobs`, call `o.mob` once when the player spots it on a live visit, and give it a glass-case model. `DOOR_KINDS` alone does not record it. Door rooms give no hints by default (see "No hints" in that doc).

## Reuse, don't copy

- Before writing a model, material, shader chunk or helper, check the shared modules: `src/lib/` (`math.js`, `rng.js`, `glsl.js`, `materials.js`, `anim.js`), `src/sculpt.js` (SDF shapes and mesher), `src/nature.js` (nature props), `src/npc_kit.js` (characters), `src/assets/` (models) and `src/movement.js`.
- Materials: `src/lib/materials.js` has the shared factories (`stone`, `wood`, `metal`, `cloth`, `painted`, `lamp`, `glow`, `glass`) with a cache; read its header for the cache/dispose rule (`unique:true` for anything you mutate).
- Models: `src/assets/` is the asset catalog. Check `src/assets/index.js` (`ASSETS`, `listAssets()`) before making any model. New reusable models go in `src/assets/` (`creatures.js`, `props.js`, `characters.js`) and get an `ASSETS` entry; never import a model from another room's file. Every new model (creature, animal, prop, character) goes in `src/assets/` with an `ASSETS` entry and the standard `pose(t,{...})` adapter (`adaptPose`) from the start, even if only one scene uses it: the goal is a modular, reusable library. The scene or room file keeps only placement, paths and behavior (see `src/obera-wildlife.js`). A door-room-only creature goes in the catalog too and still follows the Mob Archive rule above. `node tools/asset_gallery.mjs` draws the catalog as a contact sheet.
- Import, never paste. If you need a variant, add an option or parameter to the shared version instead of forking a copy.
- Room and door files may import from shared modules but must not become the home of something another scene uses. Models never live in a room or scene file; they go to `src/assets/` when first written. `tools/dup_check.mjs` fails on a new file outside `src/assets/` that assigns `userData.pose`.
- Floor types (arena, archive, castle, haunted, back, forest, cave, dark, rings, maze) are one descriptor each in `src/floors/`; see `docs/floors.md`. Start from `_template.js`, register it in `src/floors/index.js`, and never add `F.<kind>?` chains or `kind==='<floor>'` tests to `src/game.js`. `node tools/floor_check.mjs` (also run by `room_check`) enforces it.
- Creatures: a maze creature's look and brain are one descriptor in `src/mobs/` (start from `_template.js`, register it in `src/mobs/index.js`, see `docs/mobs.md`); `game.js` reaches it through `mobDef(s.type)`, never a new `buildX` or `s.type===N` branch. Walk cycles, swings, bobs, strike timing and head turns come from `src/lib/anim.js`, and catalog models take `pose(t,{speed,state,attack,fallen,...})`. The bodies a player wears (pug, rat, hedgehog, baby) are descriptors in `src/forms/` (`drawForm`) and the avatars (the Delver, the T-pose figure and the rigs) are in `src/avatars/` (`avatarDef`); see `docs/mobs.md` "Player forms and avatars". The NPCs (the Keeper, Ilse, Brakk, Pat, the salesman, the gremlin, the tickle monster, the Brewer, the Smith) and the Groundskeeper are one descriptor each in `src/characters/` (`characterDef`, `drawNpc`; the Groundskeeper's model is a catalog asset); see `docs/mobs.md` "NPCs and the Keeper". Never add a `buildNpc`-style function to `src/game.js`. `node tools/mob_check.mjs` (also run by `room_check`) enforces it.
- Multiplayer messages: every message kind (`m.k`) is declared in one feature file in `src/mp/` with `defineMessages` (`from`, `handle`), and `mpRecv` in `src/game.js` only dispatches; never add a `switch(m.k)`, `case` or `m.k==='x'` there. Keep the wire format (kinds, fields) unchanged for old clients, and read game.js things through `ctx` (`MP_CTX`). See `docs/multiplayer.md`; `node tools/mp_check.mjs` enforces it.
- Input: keys, controller buttons, touch buttons and their on-screen labels live in the `ACTIONS` table in `src/input.js`. Add a row and read it with `actionPressed`/`padMatch`/`controlLabel`; never hard-code `e.code`, a button index or a `touch.on?'USE':pad.id?'X':'E'` ternary. `node tools/controls_test.mjs` must pass (see "Controls" in `docs/strange-doors.md`).
- `node tools/dup_check.mjs` must pass. It fails on local copies of helpers that already live in `src/lib/` or `src/sculpt.js`, and on importing a catalog model from outside `src/assets/`; extend its table when you add a shared helper.
- Checks: `room_check` (which includes `floor_check`, `mob_check`, `mp_check`, `hud_check` and `dup_check`) and a fresh-`index.html` check run automatically on every push and PR via GitHub Actions (`.github/workflows/checks.yml`); a copy-paste or stale build shows as a failed check.
- HUD: the panels drawn each frame (hearts, meters, shards, weapon, moose line, keys, wallet, party line, fps, the minimap) are one file each in `src/hud/` with `{id,order,visible(ctx),draw(g,ctx)}`, registered in `src/hud/index.js`; `drawHUD` in `src/game.js` only loops over them and reads the game through `HUD_CTX`, so never add `setText`/`fillText`/`classList` drawing to it. Every achievement is one row in `src/achievements.js` (room ones come from their descriptor) and `achieve(id)` takes only the id. See `docs/hud.md`; `node tools/hud_check.mjs` (also run by `room_check`) enforces it.
- `src/classic.js` is the frozen legacy fallback renderer. It is exempt from all of this; don't touch it.

## Update Log (player-facing changes)

Every change a player can notice (new door, floor, creature, item, room, sound, setting, lobby feature, notable bug fix) must add a post at the top of `src/news.js` in the same commit/PR as the change. Rules:

- Newest first: prepend the new post. `date` is the day the change lands (`YYYY-MM-DD`).
- Short title; 1-3 sentence body in a friendly player voice.
- Spoiler-free: tease, never reveal what a strange door, glitch, scare, trap, secret or easter egg does, where it is, or how to trigger it.
- No code names, file names, PR numbers or agent names.
- Group small fixes into one post. Pure refactors, tests and tooling need no post.
- Then rebuild `index.html` (`npm run build`).

## Spelling

All player-facing text (UI, signs, stencils, terminal screens, Update Log posts, door/creature descriptions, NPC lines) uses American English spelling: color, center, gray, armor, authorized, realize, meter, favorite, traveled, defense.
