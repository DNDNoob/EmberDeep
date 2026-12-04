# Glitches

A glitch is a fake bug: something that looks wrong on your own screen and never costs a life. Each one is **one descriptor file** in
`src/glitches/`, registered in `src/glitches/index.js`. `src/game.js` only schedules them (when one may start, which one, how long until
the next, and what the other players hear) and loops over the registry. It never branches on a glitch id and holds no effect code.
`node tools/glitch_check.mjs` (also run by `tools/room_check.mjs` and CI) enforces it.

| id | name | what the player sees | picked by the director |
| --- | --- | --- | --- |
| `freeze` | Frozen Frame | the game hangs and lets go into the sunny park (`src/glitch-park.js`); from floor 11, a second visit, burning | yes (3) |
| `rubber` | Rubber Band | snapped back like a lag spike; friends see a copy of you left behind | yes (3) |
| `rubberfwd` | Fast Forward | the second rubber band, snapped forward (same logic as `rubber`) | no, `rubber` alternates into it |
| `replay` | Player Rewind | a friend in front of you rewinds two seconds and walks it again | yes (2), shared games only |
| `hud` | Corrupted HUD | the HUD lies: wrong depth, wrong shards, a garbled toast, a chat line from nobody | yes (4, twice per floor) |
| `tpose` | Rigid Figure | a stiff figure, arms out, always turned to you; look away and it is gone | yes (2) |
| `hole` | Unloaded Wall | a wall that never loaded, with a lit doorway far behind it | yes (2.5) |
| `fall` | Falling Through the World | out of the underside of the maze, down a void, to a giant baby | yes (1), from depth 3 |
| `loop` | Repeating Hall | a long hall that quietly puts you back at its start | no, the Back Rooms start it themselves |
| `clip` | Passed Through a Wall | held in the stone after a full-speed run, then pushed through | no, the sprint impact starts it |

`__game.glitch('<id>')` in the console forces one. The Frozen Frame also answers to `park` (the plain hang) and `burn` (the burning
floor-11 version on any floor); those are `alias` entries, not ids.

## A descriptor

```js
export default {
  id:'tpose',                 // stable: it is the Archive discovery key, the test hook and the clip name. Never rename it.
  name:'Rigid Figure',        // the Glitch Archive title (American English, player-facing)
  alias:['park'],             // optional console hooks that start this glitch
  start(ctx,{k,forced}){...}, // begin the effect; return true if it started, false if there is no good place right now
  tick(ctx,dt,chasing){...},  // every frame while the world runs
  late(ctx,dt){...},          // after every tick (copies and rewinds age here)
  draw(ctx,t,ex,ez,fwx,fwz){...}, // submit sprites/figures with the other players
  busy(ctx){...},             // true while the effect is running: the director waits for every glitch to be idle
  prep(ctx){...},             // build heavy things while nobody is looking
  look(ctx,dyaw,dpitch){...}, // return true to take over mouse/touch look (the park, the fall)
  end(ctx){...},              // floor change or title: tear everything down, whatever stage it is in
  restore(ctx,snapshot){...}, // replay an Archive record instead of rolling a new one (return undefined if the snapshot is not yours)
  record(ctx,k){...},         // what the Archive stores: {id,data}; `false` if start() records it itself
  net:{rb(ctx,m,p){...}},     // handlers for {k:'gl',w:'rb'} messages from other players (wire format unchanged)
  order:{tick:3,draw:1},      // where this hook sits among the others when they touch the same state (default: registry order)
  director:{order:3,weight:2,max:1,when:ctx=>true}, // omit if the scheduler never picks it
  api:{...},                  // extra methods src/game.js's frame loop calls directly (the park and the fall build)
  archive:{
    animation(f){...},        // f={ctx,width,height,tick}: one frame of the looping CRT drawing, plain canvas 2D
    clip:'src/art/glitches/tpose.webm', // the gameplay clip the build embeds
  },
};
```

Only `id`, `name`, `start` and `archive` are required. The glitch state lives in the shared `GL` object (`ctx.GL`) so that the HUD panels and
`src/game.js` can read `GL.fall`, `GL.hudOv`, `GL.park` and the rest, exactly as before the registry.

## The ctx

Descriptors never import `src/game.js`. They reach the game through `GLITCH_CTX`, built next to the scheduler in `src/game.js`: the player
`P`, the run `R`, `MP`, `F` (live getter), `scene`, `camera`, `renderer`, the sound helpers (`tone`, `noise`, `sfx`), `say`, `chatLine`,
`blocked`, `solidAt`, `los`, `onTileChange`, `mpSend`, `mpAlive`, `remember`, `encounterSnapshot`, the avatar drawers (`drawTpose`, `drawPlayer`),
and so on. Live `let` variables are getters (`ctx.state`, `ctx.ac`, `ctx.muted`, `ctx.Q`). A glitch that needs another name adds it to
`GLITCH_CTX`. Shared maze-cell helpers live in `src/glitches/util.js` (`glOpen`, `glTrapAt`) and TV drawing helpers in `src/glitches/art.js`
(`corridor`, `drift28`). A model or material that another scene could use belongs in `src/assets/` or `src/lib/`, not here.

## The scheduler (what stays in `src/game.js`)

- `glTick` keeps the short memory of where you have been (`GL.hist`, peers' `GL.peerH`), walks the hooks in order (`prep`, `tick`, `late`) and
  runs the **director**: when `glCalm` says the moment is right (nothing hunting, no glitch busy, feet on the ground) and the countdown ends,
  it picks among the descriptors that have a `director`, by `weight`, never more than `max` (default 1) per floor.
- `glStart(k,forced,snapshot)` resolves an id or alias with `glitchDef`, calls `restore` or `start`, and records the discovery in the Archive.
- `glRecv` hands `{k:'gl'}` messages to the `net` handler that names the `w` field. The message itself is declared in `src/mp/glitch.js`.
- `glReset` calls every `end` on a floor change.

## Adding a glitch

1. Copy a small descriptor (`hud.js` or `tpose.js`) to `src/glitches/<id>.js` and write `start` and whatever hooks it needs.
2. Append it to `GLITCHES` in `src/glitches/index.js`. Append, never reorder: the order is the Archive's order.
3. Give it a looping `archive.animation` and record `src/art/glitches/<id>.webm` (see README.md "Adding a glitch").
4. If the scheduler may pick it, add `director`. If it needs a game name, add it to `GLITCH_CTX`.
5. Add a post to `src/news.js` (spoiler-free), run `node tools/glitch_check.mjs`, `node tools/room_check.mjs`, then `npm run build`.

## Checks

`node tools/glitch_check.mjs` fails when: a glitch has no `start`, no `archive.animation` or no clip (a missing, empty or non-WebM file);
ids, names or aliases repeat; the catalog (`src/glitch-catalog.js`, a re-export of the registry) disagrees with the registry; a file in
`src/glitches/` is not registered or imports `game.js`; the Archive hall branches on a glitch id; `src/game.js` branches on a glitch id,
defines an effect function again, builds scene objects in the glitch section, or the glitch section grows past about 170 lines.
