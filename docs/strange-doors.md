# Authoring a strange-door room

Start with a short room brief. Describe what the door hints at, what the
player notices on arrival, what they can do, and how the visit can end.
Decide whether each ending affects the visitor or the whole party.

## No hints

Door rooms normally give no on-screen hints or instructions: no HUD lines,
no spoken tips. Players discover the rule themselves. Add a hint only when a
room is otherwise unsolvable, and keep it cryptic (an image or a sound, not
the answer). Atmospheric sound is fine; a spectator's name label is not a hint.
A label that only names a control where it applies ("Hold X to crouch") is allowed.

## Build the playable version

A room is declared once, in its own file under `src/door-rooms/`. The
registry in `src/door-rooms/index.js` builds `DOOR_KINDS`, the party lists
(`TURN_ROOMS`, `ONCE_ROOMS`), the music map and the fieldwork table from the
descriptors, so there is nothing else to edit for the basics.

1. Copy `src/door-rooms/_template.js` to `src/door-rooms/<id>.js`. It shows a
   minimal descriptor and a builder that uses the shared walker
   (`createRoomWalker`), the shared materials (`src/lib/materials.js`) and the
   asset catalog (`src/assets/`). Fill in `id`, `name`, `look`, the
   `achievements` list (`[]` says the room has none) and `build(ctx)`.
2. Import the descriptor in `src/door-rooms/index.js` and append it to the END
   of `ROOM_DEFS`. Order is part of seeded door rotation, so never reorder or
   remove an entry. Add a leaf and keyhole cue for the new look to `DOOR_LOOKS`
   in `src/game.js` (or reuse an existing look).
   Per-room behavior is a descriptor flag or hook, never a new
   `kind==='<id>'` test in `src/game.js`: read it with `roomDef(kind)`. The
   fields in use are listed in the template. Add a field only when a feature
   reads it, and add it to `KNOWN` in `tools/room_check.mjs`.
   Rooms that must share closure helpers with `createRooms` (galaxy, fall,
   kiln, mirror, theater) are built there and listed in its `INLINE` table;
   a new room should use `build(ctx)` instead.
3. Finish the scene through the room manager. Wire the outcome through
   `roomEnd` in `src/game.js` (award achievements with `achieveRoom(id)`;
   the title and description come from the descriptor) when it changes rewards, health, or depth. For a room that
   supports spectating, send the seed and state that a watcher needs to
   reconstruct the same visit.

### Lobby-only rooms

A room that a lobby station prepares ahead of the visit (the Room Builder door, `src/room-builder/`) sets `lobbyOnly:true` on its descriptor. It never rotates onto a
maze floor (`doorOrder`/`doorPlan`) and is left out of the Door Archive. It is entered with `enterFromLobby(kind,{seed,prepared,back})` in `src/game.js`
(`prepared` reaches the builder as `ctx.prepared`) and `roomClose` returns to the lobby at `back`. Solo only for now.

## Give the room an entrance, an exit, and an achievement

- Give each room a physical entrance and exit by default. Place the
  arrival point by the entrance and make the exit identifiable from
  inside the room. Use a different layout when the room's premise or
  mechanics call for it.
- Give each room at least one achievement tied to an action or outcome
  specific to that room. Check that the intended trigger awards it in
  a real visit through a strange door. Declare it in the descriptor's
  `achievements`; it joins the table in `src/achievements.js` by itself,
  and `roomEnd` awards it with `achieveRoom(id)` (id only; see
  `docs/hud.md`, "Achievements").
- Sign minigames in the room itself. Put the game's name on a cabinet,
  tabletop, marquee, or nearby wall sign so players can discover it by
  walking through the space. Keep the play station physically reachable
  and preserve the player's position when switching back to walking.

## Record a room-only creature in the Mob Archive

A creature that exists only behind a strange door is a Mob Archive
exhibit by default. Add it in the same change as the room. This is not
optional for a new hostile, and it is not implied by `DOOR_KINDS`.

Leave out scenery and hazards that are not an encounter: monolith heads,
kiln stones, the star room, the fall, the still wood, the person
sometimes seen in the mirror, and the zombie-moose mount. Maze creatures
(Shade, Stalker, Wisp, Watcher, Mimic, Wrong Shadow) are recorded in
`src/game.js` and stay ahead of room creatures. Do not add them here.

1. Append a stable id to `ROOM_MOBS` in `src/room-mobs.js`. Keep existing
   ids and their order. New exhibits are added at the end of the hall.
   Each entry is `{name, room}`, and `room` is that creature's
   `DOOR_KINDS` id. List the id in the room descriptor's `mobs` too. Listing it is what adds the case, the save, and
   Encounter replay. Encounter reopens that room with the recorded seed.
2. The first time the player looks at the creature during a live visit,
   call `o.mob?.(id, seed)`. Use `spotted()` from `src/room-mobs.js`:
   in front of the look direction and within range. The maze cone is
   `minDot` 0.52. Call it once. Do not call it while `A.watching` or
   during an archive replay. `createRooms` already drops spectator
   calls. Pass the room seed when the visit depends on it. If you omit
   the seed, the archive uses the seed already stored for that door, so
   the door has to have been opened on a real descent.
3. Add a glass-case model for that id in `roomMobExhibit` in
   `src/room-mob-exhibits.js`. The creature's model lives in `src/assets/creatures.js` with an `ASSETS` entry and the standard `pose(t,{...})` adapter even if only this room uses it (import it from there; see `src/assets/index.js`); the room keeps placement and behavior. Feet near y=0, height under 1.42, width
   under 1.42, and a `userData.pose(time)`. An id with no model is an
   empty case.
4. Append the same id, in the same order, to the expected key list in
   `tools/room_mob_test.mjs` and run it. The size checks already cover
   every `ROOM_MOBS` id.

## Light and detail the room

Rooms registered with the shared manager get FXAA edge smoothing on Medium
and High, plus half-resolution ambient occlusion on High. Opaque,
depth-writing geometry contributes to occlusion. Glass, particles, and
translucent effects stay out of its depth pass, so surfaces behind them
can still contribute. Use the shared renderer and set the room's `bloom`
strength to suit its lighting.

- Give the arrival view one clear focal point. The Glass Kiln uses its
  illuminated cabinet, and the Picture House uses the screen. Place the
  room's strongest light where the player should look first.
- Use softer fill and local light pools to reveal the rest of the space.
  Let light come from visible fixtures when possible. The Mirror Room uses
  warm parlor lamps beyond the pane and cooler light on the player's side.
  Keep interaction targets and exits readable in dim states.
- Give visible surfaces distinct material responses. Use wood grain,
  fabric roughness, restrained glass sheen, and small bevels where light
  should catch an edge. Place furniture legs and prop bases against the
  floor so the shared occlusion pass can shade those contacts.

### A room with a renderer of its own

The island (`src/island/`, see `docs/island.md`) does not use the shared
composer. A room can do the same with these optional pieces:

- `loads:true` on the descriptor keeps the loading screen up until the
  room's `S.ready` promise resolves. Report progress with
  `o.loading?.(part, label)`. If the room was built ahead and is ready, no
  loading screen shows. Until the first `update` it must work in short slices
  and leave the shared camera and renderer as it found them.
- `S.renderFrame(width, height)` draws the whole frame at the drawing
  buffer's size, in place of the shared scene pass and effects.
- `S.ambience` names the ambience key to play, and may change as the
  player walks around.
- `S.placeCamera(cam)` lets a room carry the camera while the player rides
  something: return true once it is placed (the player's figure is drawn),
  false to stay in the eye, undefined when it is not riding. `S.cycleView()`
  answers the camera key meanwhile, with the view's name, and
  `S.poseAvatar(avatar,id)` leans a figure (no id: the player's own).

Restore every renderer setting you change after each frame, and free all
targets, textures and geometry in `onClear`.

## Use the shared movement

Walkable rooms default to the maze controls. Use `createRoomWalker` from
`src/movement.js` for walking, sprinting, jumping, gravity, and shared
stamina and movement modifiers. Feed it the normalized input from
`roomInput()`, use the shared look and camera bob helpers, and size the
scene around the walker. Keep interaction separate from jump.

The walker scales from the maze's 0.62 eye height to the room's eye height
(usually 1.6). Tune the room's spawn, walls, slopes, and ceilings through
the collision and ground callbacks. Keep baseline locomotion in `MOVE`
so changes apply throughout the game. Size required jumps and gaps for
ordinary movement and test routes with low stamina and chill.

Declare an exception in the registry only when the scene needs it.
The galaxy is look-only because there's no floor. The fall is a
cinematic with no movement input. For local effects that change movement
temporarily, follow the mirror's use of the walker's speed multiplier.

## Room controls protocol

Use the shared action names from `src/room-controls.js`. Room logic reads
those actions from `roomInput()` and shows their current device labels
through `o.control(action)`. Controller labels use Xbox names for the
standard button positions. Use a room's `controlMode()` to declare
temporary `table`, `choice`, or `read` focus.

| Intent | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Walk and look | WASD to move, mouse to look. Outside focused activities, ↑/↓ also move and ←/→ turn. | Left stick moves, right stick looks. | Left stick moves, drag to look. |
| Sprint | Shift | LT or left-stick click | Push the movement stick fully. |
| Jump | Space | A | Jump |
| Interact or confirm (`press`) | E or click an eligible control | X | Tap Use or the labeled control. |
| Navigate a choice or board (`nav*`) | Arrow keys | D-pad | Tap the option or tile. |
| Step back (`back`) | Esc | B | Visible Back, Close, or Step away action. |
| Alternate action (`alternate`) | Q | Y | Labeled action button. |
| Additional tool (`tool`) | Z | RB | Labeled action button. |
| Count quick presses (`mash`, only while a room's `mashing()` says so) | F | A | Tap Use |
| Start a ready round (`start`) | Enter | RT | Start round button. |
| Pause | P, or Esc when the mouse is released | Menu | Pause button (top right). |

- Keep walking and looking available at stations. A tabletop or choice
  overlay can reserve arrows and D-pad for selection while the player still
  walks with WASD or the left stick. Let the player step away to disengage.
- Reserve Space and A for jumping, and consume each confirm, back, and
  purchase once per press. Repeat only for an action that benefits from a
  hold, such as a console's soft drop. Leave Tab and focused buttons'
  native keyboard activation available for accessible navigation.
- In a focused activity, Back returns to walking or closes an optional
  overlay. Exiting a room is a separate action at its physical door.
  Use the room's established exit interaction when a passage is meant
  to be walked through.
- Explain any additional action at the station, with the correct keyboard,
  controller, or touch label. Offer an equivalent control on every
  supported input device. A required voice action needs a button fallback.
- Declare look-only or cinematic rooms in the registry. They should only
  show controls the player can use, and spectators should never operate
  the room they are watching.

### Controls

Every binding lives in one table, `ACTIONS` in `src/input.js`: for each
action its keyboard codes, controller buttons, touch button id, on-screen
label per device (keyboard, controller, touch) and the scenes it applies
to. A room declares which actions it uses (through `roomInput()` and
`controlMode()`); it never hard-codes a key or a button index.

- Show labels with `o.control(action)` (or `controlLabel(action)`). It
  follows the device the player used last, so never branch on
  `touch.on` or `pad.id` for a prompt.
- Menu pauses everywhere, so a room must not reuse it. Controller Back
  is free in rooms (on an archive visit it asks to leave). RT starts a round.
- No single press ends a visit or a run. Esc, T and controller Back open the
  "Leave the game?" window (`src/leave-ask.js`, `askLeave` in `src/game.js`);
  only its Exit button goes to the lobby. Esc still closes a room's own
  tabletop or reading view first. `node tools/leave_ask_test.mjs` checks it.
- A new action is one row. The same key in another scene is a separate
  row on purpose (Q is the pickaxe in the maze and Alternate in a room).
- Key handlers skip form fields through `isTypingTarget`; do not test
  `e.target.matches(...)` yourself.
- Rebinding is not built. When it is, a settings screen only needs to edit
  or override rows (`overrideActions`), because nothing else knows a key.
- `node tools/controls_test.mjs` presses every key, button and touch button
  in every scene and diffs the result against `tools/controls_snapshot.json`.
  A deliberate binding change is accepted with `--update`, and the snapshot
  diff in the commit is its review.

### Existing rooms

- The Glass Kiln uses Interact on the aimed machine button. Mouse and
  touch also support hitting the physical control.
- The Mirror Room uses Interact on objects and exits. In its timed choice,
  use left/right and confirm, or select the visible option directly.
  Back closes the optional book.
- Mosquito Outpost uses Interact to operate the table, build a tower
  on a selected snow tile, or open the physical exit when walking.
  Alternate places spikes, Tool pours syrup, and Start launches a round.
  Back returns to walking while a wave continues.
- The Picture House uses the microphone or a held Interact action to
  speak and yell. Walk through an available exit.
- The Whispering Monoliths use ordinary walking through the passage.
  The star room is look-only, and the falling room is cinematic.
- The still wood is ordinary walking. The first pool appears after walking
  1,000 feet and gives one glimpse of the way back. Look into a different
  pool to pin the door, then walk back through it.
  Later walks grow a log cabin (`src/stillwood-cabin.js`, house plan in
  `src/stillwood-cabin-plan.js`) that becomes a locked-in chase through secret
  passages; its shared state travels as the room's `ci`, `cl` and `ch` events.
- The Neon Run is a seated ride. The cart moves by itself; look with the mouse,
  right stick or drag, and use Interact (E, click, X, Fire) to shoot, held to
  keep firing. At the prize counter, Interact steps you out through the exit.
- The little village is ordinary walking. The sun sets about 80 seconds after arrival and a thing comes out of the trees.
  Interact lights a street lamp (it will not step into a pool of light, but can scream a flame out), rings the chapel
  bell (everyone goes indoors) and takes the glass sword from the altar. With the sword, Interact or Alternate swings;
  a low cut takes a leg, a higher one an arm, on the side you are aiming at. Four limbs end it, dawn follows, and the
  gate you arrived by leads home with gems for each survivor. The rules are `src/hamlet-rules.js`; in a shared visit
  the party lead runs them and the others send `lamp`, `bell` and `cut` events, which the lead checks against their pose.
- The blocky island is ordinary walking and jumping (a jump climbs one block). Interact pulls the sword from
  the stump, swings it while you hold it, and at the door you arrived by, facing it, leaves. Whoever holds the
  sword stands blindfolded for a 20 second count before they can move; a tagged player walks only the pen and
  the dock. In a shared visit the host keeps the round (`src/block-isle-rules.js`); the islanders are there only
  when you are the one visitor.

- The carnival is ordinary walking until you start a game or a ride (`src/carnival.js`, games in `src/carnival/`). Interact at the ticket booth or the pigs
  opens a list; Interact at any other stand spends a coin and plays. During a game you stand still: A/D and W/S (or the left stick) aim,
  crawl or climb (the mouse aims too), Interact locks in or, held, winds up a throw or a leap, and Mash (F, A, tapping Use) counts presses. Alternate steps away from anything, keeping what you had won.
  The pie stand sells three pies for a coin; Interact throws one when there is nothing in front of you to use, Alternate throws one anywhere.
  Whoever it hits is cross for a while (`crowd.js`); a friend in a shared visit gets it in the face (the `pie` room event).
  Either gate leads out at any time. The games are rules only in `rules*.js`, `climb.js` and `pusher.js` (no THREE), so `tools/carnival_test.mjs`
  balances them with bots; `stage-*.js` draws them, `layout.js` says where each stand is. To add a stand: a `BOOTHS` row, a `GAMES` row, a stage in
  `STAGES`, its text in `hud.js`, its sounds in `cues.js`, a tent or banner in `grounds.js`. A stand's own workings hide past 36 meters and people past 46.
  Prices are in `purse.js`. The prize shelf is `src/prizes/`: a prize is a row in `index.js`, a model of the same id in `src/assets/prizes.js` (its
  picture is taken from it) and its behavior in `pocket.js`, which runs in the maze and never imports THREE; `view.js` draws it there. A room reaches the
  pocket through `o.prizes` (`count(id)`, `on(id)`, `give(id)`). `tools/prize_test.mjs` uses every prize, alone and with a friend.
  The day (ten minutes, from sunset) and the weather are arithmetic on the visit's clock and seed in `sky.js`; `grounds.js` lights the place with it and
  `weather.js` draws what falls. The host's clock is everybody's (the `clock` room event), so friends share one sky and one wheel. `S.ground.hold(T, kind)`
  holds the hour and the weather for a picture. Lit materials are swapped for twins that get wet and hold snow (`dress`), so build before it is called.
  Rides are rows in `rides.js`; `riding.js` puts you in a seat (Interact at the gate, Alternate to get off early). From the top of Cloud Peak, Interact
  jumps off in a wingsuit: rules in `wingsuit.js`, what you see in `flying.js`.
  With friends in the visit, a stand first asks whether to play alone or against them. `match.js` has the list of games that can be played so (`DUELS`),
  what each player tells the others ten times a second, and the host's desk; `versus.js` draws the rivals where the computer's would be. A new stand
  needs a `DUELS` row and, if it is not played at a counter, a `spot` in `versus.js`. The winner gets 5 tickets for each friend beaten.
  The go-karts are `src/kart/`: `track.js` is the road, `race.js` how karts drive (both without THREE), `world.js` the scenery. The paddock
  (`PADDOCK` in `layout.js`, `kart-paddock` in the asset catalog) has a counter, whose screen is `garage.js`, and a gate to the track. A race costs a race
  ticket, one coin at the counter. `shop.js` lists the ten upgrades, the ten items and the fifty wearables with their prices in tickets, and
  `normalizeKit` is what a purse keeps of them; `look.js` is the paint job, the tracksuit and what is worn. An upgrade is a `mod` that `race.js` reads. What
  an item does is `items.js` (no THREE), what it looks like `effects.js`. A new wearable needs a row in `WEARS` and a model under the same id in
  `src/assets/kart-wear.js`. Up/W drives, A/D steers, holding Jump or Sprint in a bend drifts and letting go gives a boost in three sizes, Interact uses
  the picked item, Tool picks another, Crouch or the camera key changes the view, Alternate twice leaves. First pays 30 tickets, second 12, third 6.
  A kart has a license plate (`plate` in the look). One plate glitches the course for everybody in the visit: `matrix.js` says which, and draws it. Whoever
  is racing gets the whole frame written in characters (`createMatrixView`, through `S.renderFrame`); from the midway only the course changes (`matrixSkin`).
  While it is on there is a gap in the hay (`MOUTH` in `deep.js`) and a second road behind it, with the same calls as `track.js`, so `race.js` drives both
  (`wayOf`). It ends in a hall with an elevator (`under.js`, `kart-deep.js`), where the player is on foot again.
  Where that elevator goes is `src/below/`: `plan.js` is the plan of it, the robot's round and the chase (no THREE), `build.js` places the models of
  `src/assets/below.js`, `scenes.js` is what plays behind the six windows, `below.js` the visit. First a dark gallery with one long window. Behind the glass,
  where nobody can go, a robot takes a brain off a shelf, scans it on a plate wired to the whole room (`brainScannerModel`), puts it back where it was and
  goes for another; which one and where it is by now are worked out from the visit's clock (`robotAt`, `pick`), so friends see the same. Then stairs down round a shaft, a window at each of the first six
  landings, with corners of real floors behind them (`o.mazePiece(depth, rows)`, `o.mazeMob(type)`: the maze's own stone and creatures, for any room; the
  room takes the meshes out again before it closes, since their materials are the maze's). The fifth window plays the player's own last death, which
  `src/last-run.js` keeps under the save key `lastDeath`. The sixth shows the stairs themselves, and then what it showed happens: stop and you wake up at
  the paddock, reach the last door and it shuts behind you. The windows, the chase and the elevator are each player's own. The room at the foot is a
  vestibule with a shutter; the game show is behind it. Under here `below.draw` returns the light to see by, and `grounds.js` lends it
  the carnival's lamps, so no shader has to be compiled again. Nobody down there explains anything: no speech, and no sign says what the brains are.
  The five characters are out in the carnival, one to a place, and no other place near them shows
  any of the five: keep it so when you change the clouds, the broken moon, the ring toss, the grandstands or the bumper cars. Never give any of this
  away in the Update Log.
  Players are their own avatars everywhere in the carnival: `driver.js` sits one in a kart, puts the tracksuit on (`avatar.userData.suit`) and hangs hats,
  faces and backs on it (`dress`, also called by `src/rooms.js` through `S.dress` for everyone on foot); `src/carnival/likeness.js` makes the ones the hall of
  mirrors, the cannon and the bumper cars show. Do not stand a crowd figure in for a player.
  In a shared race everybody's own machine drives their own kart, and the first name on the grid drives the computer's. A machine decides
  hits only for the karts it drives, and tells the others (`kart` events `use` and `hit`).
  `tools/carnival_rides_test.mjs` covers all of this.
- **The game show** (`src/show/`), behind the shutter. `rules.js` is the whole of it as a pure state machine (`createShow`, `tick`, `act`, `pack`/`unpack`):
  ten rounds and a tiebreak, the turn going robot 1, player 1, robot 2, player 2 and passing on a wrong letter, tickets by the letter, three hearts
  each. The team that loses a round has the wheel turned over on it: the twenty misfortunes are `trials.js` (ten bosses, ten disasters; rules only,
  `begin` and `step`), drawn by `trial-view.js`, with the bosses' own models from `o.mazeBoss(id)`. `seat.js` is the timed keys in the audience for whoever
  runs out of hearts, `puzzles.js` the phrases (add a row: `[category, PHRASE]`), `lines.js` what the host says.
  `studio.js` builds the set in steps while you are on the stairs, `director.js` is every camera shot (`shot(G,X)`, by phase and time), `hud.js` the HTML, and
  `show.js` runs it all. One contestant's machine leads and sends the state round in the `show` room event, which `cleanMessage` checks on the host; if it
  goes quiet the next in line takes over. Winning pays the tickets and sets `purse.hammer`; losing ends the visit with `{k:'dead'}` and the run with it (not
  in practice or the Archive). With the hammer, the elevator at the foot stops at the gallery and `src/below/window.js` lets you break the lab's glass and climb in.
  `node tools/show_test.mjs` plays 160 shows and every misfortune without a page; `tools/show_room_test.mjs [solo|mp]` plays real ones.
  Winning the High Striker outright plays `moonshot.js` and starts `meteors.js`; both last until the player leaves the room. A fortune
  (`fortunes.js`) is kept in the run by `o.fortune` and comes true on a later floor. This room shows prompts, meters and
  shouted keys on purpose: it is a set of arcade games, an exception to "No hints".
- Aritor (`aritor`, see `docs/aritor.md`) is a whole city, streamed round the player, with its own renderer. Ordinary
  walking and USE only: the door on the beach is the way out, and the dial beside it turns the hour for everyone.
- The island is ordinary walking, with a freestanding door on the beach as
  the way back. Interact works at the door and at one prop.

On high quality a room's scene is drawn again for ambient occlusion. A crowd of small moving models can set `userData.noAO=true` on each model's root to stay out of that pass and save its draw calls.

## Weapons from the maze and a room's own progress

A room can let players use the Blacksmith weapons they own, through these hooks on `o`:

- `o.weapons()` returns `{held, owned, stats(id)}`: the id in hand (`''` for none), the ids owned, and a fresh plain copy
  of a weapon's current numbers (null for one not owned). Scale the numbers to the room, and cap them there.
- `o.equipWeapon(id)` puts an owned weapon in hand, as cycling weapons does.
- `o.weaponXp(amount)` gives the held weapon experience. Nothing is given while watching, previewing or replaying.

A room that keeps progress between visits saves it with `o.save('room.<kind>', value)` and reads it with
`o.load('room.<kind>', fallback)`. Do not save while `A.watching`, `o.archiving()` or `o.previewing()` is true, and read it
in the first `update`, not in `build` (the player may have changed since the room was built ahead).

## Talking with a room's characters

The game gives a room two hooks for open talk (rules: `docs/conversations.md`). Call them as `o.exchange?.(...)` and
`o.onVoice?.(...)`; node tests have neither.

- `o.exchange(opts)` returns `createExchange(opts)` (`src/conversation.js`) with the AI asks (`ask`, `notes`), `speak`
  and `hush` already wired. Pass `memory`, `player`, `scene`, `onLine`, `onState`, `onNotes`, `extra` as usual, and
  `voiceOf(id) -> {speaker, pos:{x,z}}` (no `speaker` means captions only). The room draws its own captions in `onLine`.
- `o.onVoice({near(), hear(words), saying()})` returns `off()`. `near()` lists the people within 5 feet
  (`{id,name,short,aliases,dist (feet),facing,talk,persona}`) and is read a few times a second; the microphone is only
  listened to while it returns somebody. `hear` gets what the player said. `saying()` returns the lines being said now,
  so an open mic doesn't hear the characters. Register on the room's first live update, not in `build()`, and call
  `off()` on dispose. Watchers are not heard. A room with `voiceKey` (the microphone is its own) is never listened to.

## Preloading

Rooms are built ahead of time so walking through a door needs no loading screen (`src/door-preload.js`). While the player is on a
floor, the rooms behind the nearest unused doors (two, or one on Low quality) are built in idle time into a scene of their own
(`ROOMS.preload` in `src/rooms.js`), their shaders are compiled in the background and one frame is drawn off screen. Floors that load
behind a loading screen build them there instead. When the player walks in, `ROOMS.start` adopts the preloaded room if the kind and
seed match, and builds it on the spot otherwise. Rooms that bake scenery first (`warm`) are built once the bake is done.

A new room gets this for free if its `build(ctx)` keeps to its scene:

- Add everything to `group` and change only `ctx.scene` and `ctx.cam`; register cleanup with `onClear`.
- Talk to the player only through `o` (`o.say`, `o.hud`, `o.phoneApp`, `o.roomEvent`, ...): these are held while the room is
  built ahead and passed on when the player walks in. Sounds made during the build are dropped, so start ambience in `update`.
- Put no elements on the page, ask for no microphone and start no timers or network calls in the build; do that on the first
  `update` instead. Read the player's state (gems, hearts, party) when you need it, not once in the build.

A room whose build depends on something that can change before the player walks in (the pixel valley's voxel size, once a run is shared) gives its
state a `stale()` that says so; a stale preload is thrown away and built again.

A room that cannot keep to this sets `preload:false` in its descriptor and is built when the player walks in (the Mosquito
Outpost does, for its panel). `node tools/door_preload_test.mjs` builds every room ahead and checks that it stays quiet and opens
as built.

## Preview and check

Start a solo run and call `__game.previewRoom('mirror', 7)` from the
browser console. Change the ID to select a room and the seed to try a
different variant. Call it again to restart or switch rooms.
`__game.roomLeave()` returns to the maze. The preview uses normal room
input and scene updates, and skips the door-consumption and outcome
effects. Play through an actual door to check those effects and test
spectating in a shared run.

Check that the arrival and main interaction views read clearly on Medium
and High. Revisit lighting changes, including darkened states and the
unlocked exit if applicable. Check Low when glow or contact shadows help
guide the player. For before-and-after captures, use the same seed, camera,
room state, viewport, and quality. Compare frame times under those same
conditions when adding a costly graphics effect.

Before shipping, verify that the main interaction works on keyboard,
controller, and touch, and that the room leaves no lingering HUD, audio,
or controls after exit. Run `node tools/room_check.mjs` (it also runs
`tools/dup_check.mjs` and `tools/floor_check.mjs`), `tools/movement_test.mjs` and
`tools/door_rotation_test.mjs` against a fresh build. Run
`tools/room_controls_test.mjs` when changing bindings or focus,
`tools/room_fxaa_test.mjs` when changing room rendering, and
`tools/room_mob_test.mjs` when adding or changing a room-only creature.
