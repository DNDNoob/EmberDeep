# Sound effects

Every sound effect is a **named entry in one table**. The synth (`tone`, `noise`, the audio graph they play on) is one module, `src/sfx.js`,
and the table is `src/sfx/`, one file per feature. Any feature reuses a sound by name, and the volumes stay consistent because they live next to each
other. `node tools/sfx_check.mjs` (also run by `tools/room_check.mjs` and CI) enforces it.

```js
import {sfx} from './sfx.js';
sfx('pick');                 // a fixed sound
sfx('trollRoar',{v:0.6});    // a sound that reads options: here a volume scale from the distance
```

From a room (`o` in `src/rooms.js` and the room files) use `o.snd('name',opts)`; it honors the room's mute (a watcher hears nothing) like `o.tone`.
Items, bosses, mobs and glitches import `sfx` from `src/sfx.js` directly (it is not `game.js`). `sfx` in the game contexts (`X.sfx`, `ctx.sfx`) is the same function.

## The synth

`src/sfx.js` owns the primitives. `game.js` builds the audio context once and hands it over (`bindAudio(ac,sfxBus,noiseBuf)` in `initAudio`); until then every call is a
silent no-op. Everything plays on the **sfx bus**, so the "Effects" volume slider covers it. Two primitives:

| call | meaning |
| --- | --- |
| `tone(freq,dur,type,vol,when,slide,pan)` | one oscillator: Hz, seconds, `sine`/`square`/`sawtooth`/`triangle`, peak gain (default 0.2), delay in seconds, Hz added by the end (exponential slide), pan -1..1 |
| `noise(dur,vol,freq,q,when)` | a burst of band-passed noise: seconds, peak gain, centre Hz, Q (default 1), delay in seconds |

A sound that needs a bit of game state reads it from `env` (`play.env.back()` is the Humming Rooms); `game.js` sets it with `setSfxEnv`. Keep that list short.
`src/ambience.js` (the beds) and `src/music.js` (the soundtrack) are separate systems and are not part of this table.

## Adding a sound

1. Pick the feature file in `src/sfx/` (`ui`, `player`, `combat`, `mobs`, `bosses`, `items`, `glitches`, `rooms`, `lift`, `ship`, `world`). A new feature with several sounds
   gets its own file: export a table, import it in `src/sfx/index.js` and add it to `SOUND_GROUPS`.
2. Add the entry. A fixed sound is a list of steps, `t(...)` for a tone and `n(...)` for noise, with the same arguments as the primitives:
   ```js
   gem:[t(1320,0.12,'triangle',0.12),t(1760,0.16,'triangle',0.1,0.06)],
   ```
   A sound with parameters is a function over the primitives and an options object. It keeps its `Math.random()` calls where they are, so the sound is the same every time you
   call it with the same options:
   ```js
   trollRoar:({tone,noise},{v})=>{tone(85,0.7,'sawtooth',0.14*v,0,-20);tone(62,0.8,'sawtooth',0.12*v,0.05,-15);noise(0.6,0.12*v,700,0.6)},
   ```
3. Names are unique across the whole folder, camelCase, and describe the event, not the sound (`gem`, `kilnWin`, not `chirp2`). Never rename a name that data refers to
   (a creature's `sound:'growl'` in `src/mob-research.js`).
4. Play it: `sfx('name')`, or `o.snd('name')` in a room. Do not write a new inline run of `tone(...);noise(...)` calls; `sfx_check` fails on it.
5. Run `node tools/sfx_check.mjs`. It also fails on an unknown name in any `sfx('...')`, `o.snd('...')` or `sound:'...'` literal, on a duplicate name, and on a step with a
   volume outside 0-1.

A single `tone()` whose pitch or volume comes from the game (a pitch from speed, a volume from distance) may stay a primitive call; import it from `./sfx.js`.
Reach for a parameterized entry when the same shape is played from two places or has two calls.

## Volume guide

Levels are peak gains on the sfx bus. Stay near these so the effects balance without a mix pass:

| use | gain |
| --- | --- |
| UI ticks, pickups, a faint hum | 0.04 to 0.15 |
| footsteps, small impacts, a creature's call | 0.1 to 0.3 |
| a hit, a slam, a scare | 0.3 to 0.5 |
| a boss event, an explosion, the loudest thing in the game | 0.5 to 1 (noise bursts mostly; a tone rarely goes above 0.55) |

Scale a sound by distance with an option (`{v}` or `{k}`, 0..1) rather than a second copy of the entry.

## Not in the table

`src/glitch-park.js` synthesizes its crowd on its own graph. A few single `tone()` / `noise()` calls with pitch or volume computed from the game (wheel clacks, the talk blip,
footsteps by surface) stay where they are, calling the primitives from `src/sfx.js`.
