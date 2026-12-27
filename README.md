# Door Simulator

A procedural maze explorer that runs in the browser. Play it at https://dndnoob.github.io/EmberDeep/

- `index.html` is the whole game in one file, rendered with Three.js (bundled inline, no network needed).
- `classic.html` is the earlier hand-written WebGL2 renderer, kept as a fallback.
- `src/game.js` is the source. `npm install` then `npm run build` rebuilds `index.html`.
- Player-facing changes also get a post at the top of `src/news.js` (the lobby Update Log); see `AGENTS.md`.
- New players start aboard the ship. Add `?intro=1` to replay the tutorial or `?intro=0` to open the lobby directly.
- The title lobby looks out through an observation window. The stars drift, and three worlds move on their own orbits, so the station feels as if it is really traveling.

## Playing with friends

Click **Host for friends** on the title screen. The invite link is copied for you (it is also in the pause menu). Friends open the link, type a name, and press **Join**. Everyone plays the same maze and sees each other.

- No server: browsers find each other through free public relays, then connect directly (WebRTC, via [Trystero](https://github.com/dmotz/trystero)). `src/net.js` is the connection; the game side is the multiplayer section of `src/game.js`.
- The host's browser runs the creatures. If the host leaves, everyone else keeps playing alone.
- Shards and gate keys count for the whole team. Anyone reaching the open seal takes everyone down. A player who falls watches a friend and comes back on the next floor; if everyone falls, the host can start again for the room.
- Add `&net=local` to a room link to test with two tabs on one computer without any network.

## Accounts and cloud saves

Signing in is optional. On the Settings terminal, **Sign in with Google** keeps your progress (gems, upgrades, records, archives, appearance and name tag) on your account, so it follows you to any device. Device settings such as graphics, look speed and volumes stay on each device.

- First sign-in uploads this device's progress. Signing in on a device that already has different progress asks which save to keep.
- While signed in, progress uploads a few seconds after it changes. A newer save made on another device loads (with a quick reload) the next time you open the game in the lobby.
- Developers: `src/account.js` holds the sign-in and sync; it loads the Firebase SDK from Google's CDN only when needed, so `index.html` still runs offline. Firebase project: `ember-deep` (console.firebase.google.com). Saves live in Firestore at `players/<uid>`. `firebase/firestore.rules` holds the security rules; publish them in the Firebase console (Firestore > Rules) when they change. Sign-in only works on authorized domains (dndnoob.github.io and localhost); add others under Authentication > Settings > Authorized domains. `node tools/account_test.mjs` checks the sync logic.

## Save files

The Settings terminal lists up to five save files, with New game, Load and Delete (src/saves.js). The game only reads and writes the live `emberdeep.<key>` progress keys; the files not being played wait in `emberdeep.saves` as copies of those keys, and switching files swaps them and reloads the page. The player's name and look are shared by every file. Because `emberdeep.saves` is a progress key, signed-in players get every save file on their account. Switching is only offered in the lobby outside a shared game. Tests: `node tools/saves_test.mjs`.

## Chat, voice and the mimic

- **Text chat:** press Enter (or T) in a shared game. On a phone, use the CHAT button.
- **Voice chat:** set Microphone to Push to talk (hold C, or the TALK button) or Open mic, either on the title screen or in the pause menu. Characters standing close hear you too. The host decides whether voices fade with distance and get muffled behind walls.
- **The mimic:** while your mic is live, your browser cuts what you say into short clips and shares them with the room. The host's game sends out a creature that wears one player's look and name tag and plays their clips near someone else. If it reaches you, its chest splits open. A flash bomb drives it off, and the minimap never shows it, so check where your friend really is. The host can turn it off.
- Clips live only in the browsers in the room and are gone when you leave. `docs/mimic-brain.md` describes the optional local-AI line picker.

## Strange doors
See [Authoring a strange-door room](docs/strange-doors.md) for the room starter workflow and shared movement rules.

Strange doors are set into the maze walls. Face one and press E (or OPEN / X) to enter. The room registry in `src/rooms.js` links each door to its scene.

- **A door full of stars:** you float over a little solar system until its sun collapses into a black hole, eats the planets and throws you back out, one to three floors deeper. In a shared game the whole party is thrown down together, and fallen players rise as on any descent.
- **The glass kiln:** a glass box of falling ember stones. Burn four full rows to open the way out, for gems and a heart. Ash rises from the bottom every 16 seconds; if the box fills, you die.
- **A door with no floor:** you are shoved through and fall.
- **A mirror:** you stand in a dark back room and watch a lit parlor with three people through a big pane. It takes a while to see that you are behind the glass. Then something comes in, kills them, turns and starts smashing through to you. A can of pepper spray rolls up to your foot: spray the monster and it breaks through faster and eats you, or suck your thumb and hope the bad things go away (you spray yourself, it only rages while you look at it, and it wanders off). Looking away slows it. Surviving pays a few gems.
- **The whispering monoliths:** three floating stone heads fall silent, turn, and scream. When they vanish, follow the faint star path and walk through its door to land at the current maze's exit seal. The normal shard requirement still applies.
- **A door into the still wood:** the forest does not end. The door you came through stays directly behind you, out of sight, and turns when you turn. A still pond shows that door when you look down into it. Seeing the reflection holds the door in place; while you can see the door, or its reflection, it will not move. Turn and walk back through it. Look away from both and it slips behind you again.
- **A door into a little village:** a half-timbered hamlet in a bowl of wooded hills, at golden hour. The villagers go about their evening, the sun goes down, and something comes out of the trees. Nothing tells you what to do about it. Some of what you find in the village helps; look around before dark. Walking back out through the gate early leaves the village to the night. Spoilers for how it works are in the source (`src/hamlet-rules.js`).
- **A door in red and white stripes:** a carnival with a ticket booth, twenty-nine games to play for tickets, a pie stand, clowns, crowds, a big wheel and two coasters to ride, and a go-kart course over the fence. At the paddock you buy race tickets, pick a tracksuit, paint your own kart (colors and a pixel emblem), and spend carnival tickets on ten upgrades, ten items to use in a race and fifty things to wear; then you race three laps. Day turns to night there and the weather changes. Friends can play most stands against each other, side by side. Walk out of either gate whenever you like. Everyone keeps their own coins and tickets. The tickets buy prizes at either booth: things to wear, things to throw, a pet, something for your bunk room, and a tonic that lasts. In the maze, K uses the prize on top of your pocket, L changes which one that is, and the bag (I) has them all.
- **Mosquito Outpost** is a walkable arcade. Approach the table and press E or X to play, or step away with Esc or B while the round keeps running. The progress bar shows how far the leading enemy has reached and turns red at halfway. The same moose returns with Canada goose escorts across three increasingly difficult rounds. Towers cost three gems and go on snow squares. Spikes cost five gems and go on path squares, and a trap already bought from the Keeper is used first. Maple syrup costs three gems and slows enemies that cross it during the round. Press Z or RB on a controller to pour it on a selected path square. Survive each round to earn gems and clear all three to see the defeated moose rise as a rideable zombie. In the maze, press R or D-pad up to mount or dismount. Riding increases speed by 25% and protects you from maze spike traps. Press G or D-pad down to release the moose and divert pursuers. It keeps running until those enemies take all three hearts. On touch, use RIDE and LURE.
- The keyhole is the only hint: cold blue light, warm amber light, pale silver shimmer, or nothing.
- While someone is inside a room their friends cannot see them and creatures ignore them. A used door is boarded up for everyone, including players who join later.


## Floor types and looks

Floors move through seven types, one after another, with a Humming Rooms floor every fourth depth: **The Old Stonework**, **Mossgrown Halls**, **The Frostvault**, **Cinder Warrens**, **The Bone Galleries** (an ossuary of stacked skulls and long bones between stone piers, brick vault overhead), **The Rustworks** (riveted iron plate, pipes, diamond plate and grating) and **The Glimmer Veins** (dark slate shot through with glowing crystal).

Every type also has four looks, picked per floor from the run seed (so friends in a shared game see the same one) and nudged by a little random colour and noise so no two floors match exactly: Stonework is plain, flooded, crumbling or sooty; Moss is plain, overgrown, dripping wet or pale lichen; Frost is plain, deep ice, snow-dusted or black ice; Cinder is plain, ashen, molten or obsidian; Humming Rooms are yellow, faded green, salmon or water-stained; Bone is plain, damp and mossy, chalk white or smoke-blackened; Rust is plain, verdigris, oily wet or flaking paint; Glimmer is teal, violet, amber or dim. The arrival message names the look, for example `Depth 6: The Bone Galleries (chalk white)`.

**The Dark Forest** replaces every other cavern floor (depths 7, 15, 23 and so on). There is no ceiling at all, only pitch-black sky: look up and you see the dark undersides of pine boughs and then nothing. The maze walls are living undergrowth: a dense core of needles and leaves, with pines, bushes and thorny brambles growing out of it, old iron lanterns hung on posts instead of wall torches, stumps and thick trunks where the pillars were, and ferns, fallen logs and pale mushrooms on the ground. Its four looks are pine, thicket (brambles and bushes), deadwood (bare grey trees, no glow) and mossy (wet, with fireflies and glowing mushrooms). Try it with `?depth=7`.

- **Jump to a floor:** open the game with `?depth=N` (1 to 40) to start new runs at that depth without having reached it. The saved deepest-depth record is not raised by loading.
- Developers: `src/forest.js` makes the forest from math (core wall faces, instanced pines, bushes, brambles, ferns, logs; placement uses its own dice from `seed#forest#depth`). `tools/forest_test.mjs` checks it. `src/variants.js` holds the look tables and `pickVariant`. The surface shaders in `src/textures.js` switch on `VAR` (0 to 3), and `SURFS.get(layer, {v, seed, tint})` builds one. In the console, `__game.genFloor(seed, depth, {bi, ix})` or `__game.loadFloor(depth, {bi, ix})` forces a biome and look.

## Ambient sound

Every kind of floor has its own faint background sound: dripping water on the moss floors, wind in the frost, embers in the warrens. It goes quiet in the menus, strange-door rooms and the fall.

- Developers: `src/ambience.js` holds the soundscapes. Give a new floor type sound with `registerAmbience('Biome Name', {beds, shots})` (or register under its `F.kind`); the header comment there has an example.

## Things that look like bugs (they are not)

From depth 2, every minute or two, something goes wrong on purpose. It only happens on your own screen, and never while a creature is hunting you.

- **A hang:** the picture freezes and the sound sticks on one buzzing note, then lets go into a sunny park full of people. You can walk around for a few seconds before the buzz pulls you back to the maze. From depth 11, a second later you are back in the same spot in the park, but now it is burning and everyone is screaming and running. When it is over, the way you came may be walled up, you may be facing the other way, or something pale is standing ahead. In a shared game the world keeps going while you are in the park: you stand still in the maze and nothing can hurt you until you are back.
- **Rubber-banding:** "Reconnecting…" and you are snapped back a few steps. Another time you are snapped forward somewhere you have never been, and your footsteps carry on behind you. In a shared game it says it is reconnecting to *you*, your friends see a frozen copy of you left standing where you were, and sometimes a friend in front of you rewinds and walks the last two seconds again.
- **A lying HUD:** the wrong depth, a fourth shard, a garbled message, or a chat line from someone who is not in your game (in a shared game, it is from you).
- **A T-posing figure:** arms straight out, lit from nowhere, sliding toward you in jerky steps. Look away and it is gone.
- **A wall that never loaded:** a gap showing a grey floor that goes on forever and one lit doorway. Walk up and the wall pops back in.
- **Falling through the floor** (depth 3 and deeper): you sink under the maze, fall toward a dark grid, and wake at the start of the floor, with the map showing only the path you walked.
- **A hall that loops** (the Humming Rooms only): you are quietly put back at the start of a long hall. On the third pass a light is dead. On the fourth, something is standing at the far end.
- **A child singing** (the Haunted House and the Abandoned Castle only): down the hall, a small voice, a little late, as if the stone is repeating it. A child is standing there. Get close, or look away, and the child and the song are both gone.
- **A wall that is not there:** a small chance, once each time you slam into a wall at a full sprint, that the stone takes you. You are held inside it and cannot breathe, and then you are pushed through into the open cell beyond. It never opens a locked gate. In a shared game the others cannot see you for the rest of that floor. You can still see them and hear them.

From depth 2, some floors also hide a neighbor whose shadow is wrong. It wears a cartographer's or a delver's face and wanders. It does not hunt unless you look at it for too long. The shadow on the floor is a different, worse shape.

For testing, `__game.glitch('freeze' | 'rubber' | 'rubberfwd' | 'replay' | 'hud' | 'tpose' | 'hole' | 'fall' | 'loop' | 'clip' | 'song')` in the console forces one. `__game.glitch('burn')` forces the depth-11 hang (the park, then the park burning) on any floor. `node tools/glitch_park_test.mjs` checks the park headless; `node tools/glitch_check.mjs` checks the glitch registry (`docs/glitches.md`).

### Adding a glitch

Each glitch is one descriptor file in `src/glitches/` (see `docs/glitches.md`). Add the in-game effect and its Glitch Archive display in the same change.

1. Give the glitch a stable ID. Use it for the file name `src/glitches/<id>.js`, the test hook, the discovery record and the clip name, so existing discoveries keep their displays. Start from a small descriptor (`src/glitches/hud.js`) and register it in `src/glitches/index.js`; the Archive catalog (`src/glitch-catalog.js`) is derived from that list.
2. Write the effect in the descriptor (`start`, and `tick`, `draw`, `end`, `net` as needed). `src/game.js` only schedules; it never branches on a glitch ID.
3. Add a looping TV animation as the descriptor's `archive.animation(f)`. Design it around the glitch's distinctive moment and check that it reads at TV size.
4. Capture the effect during gameplay and save a short WebM as `src/art/glitches/<id>.webm`, named in `archive.clip`. The standalone build embeds each descriptor's clip.
5. Run `node tools/glitch_check.mjs` (also part of `node tools/room_check.mjs`): it fails when a glitch lacks its animation or clip.
6. Build the game and check the display in the lobby. The undiscovered TV shows **Awaiting Signal**. Once discovered, it loops the animation, plays the clip on Use, and resumes the loop when the clip ends. Check that the player can keep walking throughout.

## Movement

One movement system drives the maze and every strange-door room: `src/movement.js`.

- The tunables are in `MOVE` (walk 2.7, sprint 4.3, jump 3.5, gravity 11, air control 7, stamina, turn rates, mouse and touch look, pitch limits, footstep and bob numbers). They are in maze units (eye height 0.62). To change how the whole game moves, change them there.
- `stepMove(body, dt, intent, world)` is the one step function. The maze calls it from `update()` in `src/game.js`; rooms call it through `createRoomWalker`. A room is in human scale (eye 1.6), so the walker multiplies every length, speed and gravity by `scale = eye / 0.62` (about 2.58). Walking and jumping then take the same time and feel the same relative to your height as in the maze. Do not retune per room.
- Stamina, boots, lungs and the cold slowdown are shared: `game.js` passes the player's stamina and modifiers to rooms in the options of `createRooms`.
- `roomInput()` in `game.js` gives every room the maze bindings: WASD / arrows move and turn, Space / pad A / touch JUMP jumps, Shift / pad sprint sprints. `press` (click, E, Enter, pad X, touch action) is separate from jump.

A new room that walks needs only this (see the kiln and mirror for full examples):

```js
const WK=createRoomWalker({o, eye:1.6, x:0, z:5, collide:b=>{/* push b.x, b.z out of walls */}, groundAt, ceilingAt, speedMul});
// every frame
lookStep(S,dt,inp.lx,inp.ly);                       // shared turning and pitch
WK.step(dt,inp,S.yaw);                              // walk, sprint, jump, sounds
eyeY = 1.6 + WK.b.y + bobY(WK.b,WK.scale);          // camera height
```

`groundAt(x,z)` gives floor height (a ledge, a slope), `ceilingAt(x,z)` the highest the body may rise, `speedMul()` a room's own slowdown.

Declaring an exception: `MODES` next to `KINDS` in `createRooms` (`src/rooms.js`). A room that is not listed walks. `'look'` allows turning only (galaxy: floating), `'none'` allows no control (fall: a cinematic). Give every exception a one-line reason. `tools/movement_test.mjs` checks the maze numbers, that rooms match the maze in eye-heights, and the exceptions.

## Fabrication terminal

The lobby's **3D Fabricator** stands in the workshop off the west hall (`src/lobby-plan.js` holds the floor plan of that side of the lobby). Enter a decorative prop prompt at the printer's control screen. The print head moves while the job runs, and the finished prop appears on the bed. Choose **Preview in bay** and aim at an open spot in front of the printer. Use the **Size** slider or the **− / +** keys to resize. **Auto size** restores the starting size estimated from the description. Press **R** to rotate, **E** to place, or **Esc** to cancel. The placement controls also work with touch. In a shared room, the host validates the prop's size and position and synchronizes both with players who join later. Props carry per-vertex colors from their text recipe or reference views. Older saved meshes use a neutral material and their original scale.

On a WebGPU computer, enable **Run AI on this computer**, open the Fabricator and choose **Text only**. The browser downloads and caches the planner weights on first use. Once loaded, it plans and bakes text props locally. Short prompts ask for four visible parts, their shapes, a color and mounting faces in one constrained answer. Shared geometry rules fit the parts together and apply dimensions, offsets, repetitions and cuts. A failed inference does not start another model call on the server.

For the optional service, build with `npm run build`, then run `npm run fabrication` and open the printed address. Start Ollama and pull `qwen2.5-coder:1.5b` before starting the server. The default Ollama address is `http://127.0.0.1:11434`. Set `FABRICATION_OLLAMA_URL` to another loopback address or `FABRICATION_TEXT_MODEL` to another installed model under 1 GB.

**Automatic** and **Text only** use procedural shapes for mugs, pines, balls, and bushes. Basketballs get panel seams, and bushes get an overlapping, textured canopy. These props work without Ollama. Other text-only prompts use the local model. Automatic can also use the image provider when the local model is unavailable. Model planning time is separate from SDF bake time.

For open-ended text prompts, EmberDeep makes one local model call to get the parts and their placements. Short prompts can use physical noun definitions from the bundled [Princeton WordNet 3.0](https://wordnet.princeton.edu/) lexicon. The planner attaches parts to their surfaces, expands repeated parts, and cuts openings before baking the SDF at resolution 72. See the [WordNet license](tools/fabrication-data/WORDNET-LICENSE.txt).

Text prompts can also describe curved stems, right-angle ends, and pieces attached at a bend's tip. Left and right are relative to the front of the prop.
Straight and bent tubes can have continuous open passages, colored rims, and recessed inserts. A tapered cover can open underneath and retain a closed top.
For prompts that combine several operations, the model returns a compact list of named parts and attachments with end details scoped to individual parts. The same rules can apply to new combinations in one model call.
Prompts that describe how parts relate can use a plan in which the model names each attachment's parent and face. EmberDeep checks the references, snaps parts together, and applies repetitions and cutouts to the chosen parts before baking.
Attachment plans can also express a dimension relative to the parent and shift the joint along the mounting face. If the requested point misses a rounded surface, the compiler tries positions closer to the center.
Describe three cross-sections to shape a continuous body from front to rear. The model sets its overall dimensions and each section’s width, height, and roundness. The existing compiler can add explicitly requested wheel arrangements or a top opening before baking.
Ask for surface details such as upper side windows or lower front panel seams. A single plan places bounded color patches on a rectangular or three-section body, with mirrored details on both sides when requested.
Windows use a shallow beveled inset with a glossy tint, and panel seams follow shallow grooves. The compiler checks for solid backing before cutting the recesses and bakes them at the existing resolution.
Newly fabricated props also carry the projected window-rim and seam outlines. The renderer filters them by their on-screen width and fades their emphasis with distance, while continuing to read earlier prop files.
Ask for wheel arches with a counted wheel layout, a recessed pull on a face, or an open handhold through a top. Cutouts reference the actual mounting face or repeated axles and cut only their named housing. Recessed cuts preserve backing material.

Run `node tools/fabrication-inventory-test.mjs` and `node tools/fabrication-deadline-test.mjs` for deterministic tests. For the WebGPU check, set `FABRICATION_TEST_BROWSER_MODEL=1`, `FABRICATION_TEST_CUTOUTS=1`, `FABRICATION_TEST_ANGLE=d3d11` on Windows, and `SHOTS` to an output folder, then run `node tools/fabrication_test.mjs`. The test blocks the fabrication service and uses a dedicated browser cache. Set `FABRICATION_TEST_SURVEY` to pipe-separated open-ended prompts to capture thumbnails and per-prompt results. Timing begins at Generate after model loading and ends when Preview becomes available. Review the images separately for resemblance.

Use `npm run fabrication -- --demo` to compare text-only results with the cached mug, pine, and lantern turnarounds. For new turnarounds, set `OPENAI_API_KEY` in the server environment. The API key stays on the server. The reference-image path uses FFmpeg on PATH and the bundled `tools/image-to-sdf` folder. Set `EMBERDEEP_SDF_DIR` or `FABRICATION_WEIGHTS` to use another location or checkpoint. Baked meshes are stored in `.fabrication-cache`. Ordinary props use resolution 72. Upright human figures use resolution 108 with finer mesh sampling and fitted face and hand geometry where supported by the outlines. The figure pipeline can mirror profile views when the feet point in the opposite direction from the expected camera.

Run `node tools/fabrication-benchmark.mjs --text-comparison --samples 5` to measure bake times and checkpoint size for the two methods.

The command-line server listens on localhost. For a private multiplayer deployment, put it behind an HTTPS reverse proxy with the public address in `FABRICATION_ORIGIN` and a shared `FABRICATION_PASSWORD`. Sign in as `fabrication` with that password. The game and fabrication API use the same origin.

For room-only sharing from the host PC, set `FABRICATION_SHARE_ORIGIN` to the public HTTPS origin and forward that origin to the loopback guest port, `8788` by default (`FABRICATION_SHARE_PORT`). Open the private host page at `http://127.0.0.1:8787/` and use **Host for friends**. The invite opens EmberDeep on GitHub Pages. After the guest joins, the host shares the Fabricator endpoint with their game and registers their room proof. Keep the private host page, Fabricator server, tunnel, and Ollama running during the session. The guest listener authorizes text jobs and room meshes only for connected members of the host’s room. The host listener and Ollama stay on loopback.

New upright human figures patrol a short route in the bay after placement. The route stays inside the marked area and checks nearby placements for clearance. Shared players see the same route and walking phase. Prompts for statues and figurines create static props. Regenerate saved figures to give them the walking rig.
