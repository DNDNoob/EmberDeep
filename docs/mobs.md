# Creatures

A maze creature (a shade, a troll, and in time the rest) is one descriptor in `src/mobs/<id>.js`, registered in
`src/mobs/index.js`. `game.js` asks `mobDef(s.type)` for its look and its brain instead of chaining
`else if(s.type===9)buildTroll(...)`, so a new creature is one new file and one line in the registry. Animation math
that more than one creature needs lives in `src/lib/anim.js`.

## Creatures on the registry today

Every maze creature: `shade` (type 0), `stalker` (1), `watcher` (3), `fizz` (4), `granny` (5), `librarian` (7), `slug` (8), `troll` (9)
and `spider` (10). The NPCs still use the old `buildX` functions in `src/game.js` (the player forms and avatars moved: see "Player forms and avatars" below), and the creatures
that live in their own files (the Still Wood rootwalker and honey runner, the Obera and Aurelia wildlife) are unchanged. They move over
one at a time; nothing breaks while they wait.

Which creatures have their own `tick` (they own their whole turn in the update loop): `fizz`, `granny`, `slug`, `spider`, `troll`. The shade,
the stalker and the librarian share the ordinary maze-mob brain in `game.js` (it is the default branch of the update loop, with archive-aware
targets for the librarian), and the watcher's behavior (`watcher()` / `banish()`, which read the camera) stays there too, so those have a look and
no tick. The slug and spider have no `hp` because `wMaxHp` scales them by their own rules (a flat 2, and `SPI.hp(level)`).

## A descriptor

The fields are listed at the top of `src/mobs/index.js`.

- `type` is the number in `F.shades[].type`, and `id` is the id in `src/mob-research.js`. `tools/mob_check.mjs` fails
  if the two do not match a row there.
- `draw(s, t, ex, ez, ctx, opts)` emits the body for one frame. `s` is the mob, `t` the clock, `(ex, ez)` what it looks at.
  The maze rebuilds every creature from primitives each frame, so keep the draw order fixed.
- `model(...)` is optional: the bare body, for callers that want it without the extras `draw` adds. The boss trial, the
  hall trial and the Mob Archive use the shade's `model`.
- `tick(s, dt, ctx)` is optional: one update step of behavior. A creature with a tick owns its whole turn in the update
  loop; one without it uses the ordinary maze-mob brain in `game.js`.
- `hp` (before depth scaling) and `gems` feed `wMaxHp` and the gem drop.
- `mapColor` (a `#rrggbb` string) is the creature's dot on the minimap; leave it out for the default red-when-hunting / purple dot.
- `clientTick(s,dt,ctx)` runs on every client (host and guests) each frame for each live creature of the type, while the player is in play: the
  troll's footsteps and club boom. `ctx.tone`, `ctx.noise`, `ctx.shake(v)` and `ctx.MP` reach the audio, the camera shake and the network flags.
- `pose: 'standard'` (not used yet) marks a creature the Mob Archive may drive through the standard pose signature.

Per-creature constants that other game code reads (`TROLL`, `SPI`, `SLUG`, `FIZZ`, `GRAN`) live in the creature's file and are re-exported from
`src/mobs/index.js`; `game.js` imports them from there.

`ctx` is `MOB_CTX` in `src/game.js`. It carries the draw primitives (`seg`, `ball`, `slab`, `limb`, `subF`, `fpt`, `rYaw`,
`rX`, `rZ`, `m3`, `spr`), live getters for the game state a creature reads (`F`, `P`, `R`), `TG` and `MD` (the targets and
the distance field, set by the loop before a tick) and the helpers behavior needs (`los`, `mazeStep`, `mpNearest`, ...).
Creature files import from `src/lib/` only, never from `game.js`. If a creature needs something new from the game, add it to
`MOB_CTX` rather than importing around it.

## What stays in `game.js`

Anything that touches the player, the camera or the audio, because those are game state, not creature state: the troll's
placement (`trollPlace`), the club hit (`trollClubbed`), the thud and roar, and the every-client footsteps
(`trollThud`, `trollRoar`). They reach the descriptor through `ctx` (`ctx.clubbed`, `ctx.thud`, `ctx.roar`). Behavior shared by
several creatures also stays: the shade's brain is the default branch of the update loop, shared with the stalker, the
librarian and the potion monsters.

## Animation helpers (`src/lib/anim.js`)

Pure functions of explicit numbers, distilled from the math the creatures already ran, so adopting one does not change a
vertex. Check it before writing a sine.

- `walkPhase(s, rate, stunned)`: advance the walk cycle stored on the creature, frozen while stunned.
- `sway(phase, amp, freq, off)`: `sin(phase*freq+off)*amp`. Legs and arms swing on the walk phase, cloth ripples and hovers on `t`.
- `bob(phase, amp, freq, off)`: the same with an absolute value, a walker's body rising on each footfall.
- `cycle(t, period)`, `mixArr(p, q, k)`, `windStrike(ph, split, a, b)`: a looping wind-up and strike (the troll on a wall).
- `rampWhile(s, key, on, step)`: a per-frame ramp that eases a raise in and resets when it ends (the troll's club).
- `angDiff(a, b)` and `turnToward(a, b, k)`: head and body turns by at most `k` radians.

- `blink(t,rate,ph,closed,shut)`: eyes shut for a moment on a slow loop; the lid scale to hand `face()` (granny).

- `hop(phase,amp,mv,freq)`: `|cos(phase*freq)|*amp*mv`, the body rising on each footfall, written with a cosine (player forms and avatars).
- `gait(spd,top)` and `stride(phase,freq,mv)`: the 0 to 1 gait from a speed, and the leg swing scaled by it (player forms).

Breathing is still written inline in the keeper. When you migrate it, extract the helper here (using its own numbers as arguments), do not write a second copy.

## The standard pose signature (catalog models)

Models in `src/assets/creatures.js` animate through `model.userData.pose(...)`. The convention is

```js
pose(t, {speed, state, attack, fallen, ...extra})
```

`t` is seconds. `speed` is 0 to 1 gait (the old `run`, `pace`, `gait` or `slow`), `state` a mode the model defines, `attack` and
`fallen` are 0 to 1, and `extra` is anything else under the name it always had (`hop`, `rage`, `carrying`, `strike`, `dive`,
`flying`). An option you leave out takes the model's default. The old positional form `pose(t, a, b, ...)` still works at
every call site: each builder ends with `return adaptPose(root, [...names])`, listing the option name of each positional
argument in the old order (the moose's `pose(t, gait, fallen)` is `['speed', 'fallen']`). Write new models with options in
mind, and keep the ranger's `pose(t, {stride, ...})` style. `tools/mob_check.mjs` checks that both forms agree on every model.

## Player forms and avatars

Bodies the player wears are not maze creatures, so they have their own registries. **Forms** (`src/forms/`): the pug, rat, plague rat,
hedgehog and baby that the wheel, potions and transformations turn you into. One descriptor per body (`form` is what `wofForm()` returns,
`id`, `draw(p,t,self,ctx)` returning `{torch}`), registered in `src/forms/index.js`; `game.js` calls `drawForm(p,t,form,self,FORM_CTX)` and
`formOf(p)` and never defines a `buildHedgehog`-style function. Same rules as creatures: import from `src/lib/` only (take game state from
`FORM_CTX`), use `hop`/`gait`/`stride`/`sway` from `src/lib/anim.js`, and `tools/mob_check.mjs` checks the registry and that every form draws.

**Avatars** (`src/avatars/`): the Delver every player is drawn with (`player.js`: `draw(p,t,rev,et,ctx)` returns `{torch}`; `head.js` and `maw.js`
are its head, cloak trim and the Mimic's maw), and the glitch's T-pose figure (`tpose.js`), registered in `src/avatars/index.js` and reached as
`avatarDef('player').draw(...)` (`drawPlayer` in `game.js`). `rigs.js` holds the animated meshes built around the Delver: `localAvatar` (the player
or a peer in a door room), `hubVisitor` (a lobby visitor) and `mirrorPortrait`. Their ctx is `AVATAR_CTX` (primitives, `AV`, `ID3`, the run clock
`time()`, `heldWeapon`, the forms ctx, and `exhibitModel`, `EYE`, `localPose()`, `meId()`, `localColor()`, `look()` for the rigs). Emotes stay in
`src/emotes.js`: `player.js` calls `emotePose(id, time-t0)` and poses the body, so a dance is the same for everyone. Still in `game.js`, because
they are game state or scene wiring and not a body: `localAvatarPose`/`mazeAvatar` (they read the player, the effects and the emote state),
`poseLurkShadow` (it moves the Lurk's shadow mesh, not an avatar), and the glitch that spawns the T-pose figures.

**Creatures in their own files.** The Rootwalker's model (`rootwalkerModel`) is now in `src/assets/creatures.js` with an `ASSETS` entry (`rootwalker`),
because both Still Wood and the Mob Archive build it; its behavior stays in `src/stillwood-rootwalker.js`. It takes `pose(t,pace,strike,awake)` or
`pose(t,{pace,strike,awake})` like every catalog model. The honey runner, queen and bees (`src/stillwood-honey.js`) and the Aurelia wildlife
(`src/aurelia-wildlife.js`) already build catalog models and only steer them. The Obera jungle animals are catalog models too (`prismwingModel`, `grazerModel`;
ASSETS `prismwing`, `sailback`, `lanternback`) with `pose(t,{flap,rate,phase})` and `pose(t,{speed,phase})`; `src/obera-wildlife.js` keeps only their
placement and loop paths. They are not Mob Archive exhibits. The rule: every new model goes in `src/assets/` with an `ASSETS` entry and the
standard pose adapter from the start, even if one scene uses it.

## Adding a creature

1. Copy `src/mobs/_template.js` to `src/mobs/<id>.js`. The file name is the id.
2. Give it a `type` and `id` that match a row in `src/mob-research.js` (a new creature also needs the Mob Archive entry and
   the research rows, see `docs/strange-doors.md`).
3. Fill in `draw` (and `tick` if it has its own brain), using `ctx` and `src/lib/anim.js`.
4. Import it in `src/mobs/index.js` and add it to `MOB_DEFS`.
5. Run `node tools/mob_check.mjs` and `node tools/room_check.mjs`, rebuild, and check the creature in the Mob Archive.

## What not to do

- No new `buildX` function and no `else if(s.type===N)` draw or tick branch in `src/game.js`; `tools/mob_check.mjs` fails on
  them for a registered creature.
- No copies of `angDiff` or `turnToward` (`tools/dup_check.mjs`).
- No imports of `game.js` from a descriptor.
