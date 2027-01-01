# Multiplayer messages

Players talk over a peer-to-peer room (`src/net.js`, Trystero or a local
BroadcastChannel). One player hosts and runs the creatures and the floor; friends
send what they do and the host answers. Every message is a plain object
`{k:'kind',...fields}`. Each kind is declared in one place, in a feature file in
`src/mp/`, and `src/game.js` has no `switch` on it.

## How a message arrives

1. `net.js` calls `room.onMessage(m,from)`, and `game.js` runs `mpRecv(m,from)`.
2. `mpRecv` finds the sender's peer record, works out four per-message values
   and puts them on the context: `ctx.p` (the sender), `ctx.fromHost` (the sender
   is the room's host), `ctx.inRun` (we are in a run) and `ctx.here` (`m.d` is our
   floor). It keeps a few messages for later while the player rides the lift down
   (`liftQueue`), then calls `handleMessage(m,from,ctx)`.
3. `handleMessage` (`src/mp/registry.js`) looks the kind up, applies the `from`
   rule and `validate`, and calls the handler. An unknown kind is ignored.

## Declaring a message

Add it to the file for its feature (`src/mp/boss.js`, `rings.js`, `research.js`,
...), or start a new file and add one `import './<name>.js';` line to
`src/mp/index.js`. The feature name is the file name:

```js
import {defineMessages} from './registry.js';
defineMessages('rings',{
  ringw:{from:'host',handle(m,from,ctx){
    const {inRun,here,ringsWarn}=ctx;
    if(inRun&&here&&ctx.F.rings)ringsWarn();
  }},
});
```

- `from` (required): `'host'` only the room's host may send it (a snapshot, an
  order or a result the host decided); `'peer'` a request to the host, handled only
  when we are the host; `'any'` no rule here (a broadcast, or a handler that checks
  for itself). A message that fails its rule is dropped without a sound.
- `handle(m,from,ctx)` (required): runs the message. `m` is the wire object,
  `from` the sender's id.
- `validate(m)` (optional): return false to drop a message with a bad shape.
- `liftQueue:true` (optional): while the player rides the shared lift to the
  message's floor, keep it and replay it on landing (floor progress: `got`, `pk`,
  `door`).

Order inside a handler matters as it always did: keep the guards first, then the
side effects.

## What a handler may touch

Handlers never import `game.js`. Everything that lives there (functions, state
objects, the `let` variables) comes through `ctx`, which is `MP_CTX` at the end of
`src/game.js`. Destructure the functions and objects you need at the top of the
handler (`const {say,sfx,MP,R}=ctx`). Variables that game.js reassigns (`F`,
`state`, `RR`, `CG`, ...) are getters, so read them as `ctx.F` and `ctx.state`
each time (and write `ctx.RR=...` where `MP_CTX` has a setter). If you need a new
name, add it to `MP_CTX`. Things that other modules export (`clamp`,
`isResearchType`, ...) are imported directly in the feature file. A handler that
grows large belongs in the feature's own module with the ctx passed in.

## Wire format

The `k` values and fields are the protocol: old and new clients must keep
working together. Never rename a kind or a field. A new field must be optional
and ignored by older clients; a handler must tolerate it missing, and must not
trust any field (check types, ranges and, for the host, that the sender is near
and alive, as the existing handlers do).

## Sending

Senders stay where the feature lives: `mpSend({k:'...',...})` to everyone or
`mpSend(m,id)` to one player. There is no sender table. `tools/mp_check.mjs`
fails if a kind is sent with `mpSend({k:'x',...})` but nobody registered `x`.

## What a character said to a friend (`nsay`)

`{k:'nsay', d, t, i, line, n}` (`src/mp/npcs.js`, from `any`): sent by a player when a maze character answers them out of
their own exchange. `d` floor, `t` the character's type, `i` its index in that floor's NPC list, `line` what it said
(up to 300 characters), `n` the player's name (up to 24). A friend on the same floor who is within about 2.5 tiles with a
clear line of sight gets a caption and hears it spoken; while it plays, their own words to that character wait, so nobody
talks over themself. Every field is checked, and one sender is heard at most once every 1.5 seconds per character. Older
clients don't know the kind and ignore it. Each player's memory of the character stays their own.

## The check

`node tools/mp_check.mjs` (run by `tools/room_check.mjs`, so by CI) lists every
kind with its feature and rule, and fails on: a `switch(m.k)`, an `m.k==='...'`
or a `case` in `mpRecv` in `game.js`; a duplicate kind; a definition without a
handler or with a bad `from`; a feature file that `index.js` does not import, that
defines nothing or that is named differently from its feature; a handler file
importing `game.js`; and a sent kind that is not registered.

## The Room Builder door and shared lobby rooms

The lobby's Room Builder door is shared (`src/mp/room-builder.js`, `src/mp/lobby-room.js`,
`src/room-builder/builder.js`).

- `rbuild` is the door's state, sent by the player who asked for the room and republished every
  4 s so late joiners see it: `{k:'rbuild',st:'idle'|'building'|'ready',q,ph,p,t,name}` plus
  the optional fields `req` (the full request text), `seed` (the planner's seed) and `bid` (a
  build id, `NNNNNN-tag`, newest wins). An old client sends and ignores the extras, and then
  only the door's screen and lamp are shared. With them every other client runs
  `planRoom(req,{seed})` and builds its own copy in step with `p`; planning and building are
  deterministic (no `Math.random`/`Date`), so everyone gets the same room. A copy that is not
  finished when a player walks in is finished behind the loading screen. While a build is
  running, other players' requests are refused ("still building"); a request after `ready`
  replaces the door for everyone, and a player already inside keeps the copy they borrowed
  (`take`/`release`). Messages are ignored while a player is inside (not in the lobby); the
  next republish catches them up.
- `lrp` is where a player stands inside a room the lobby opened:
  `{k:'lrp',room:'<kind>:<seed>',a:[x,y,z,yaw,pitch,eye],look}` about ten times a second
  (`a` is missing while the room still loads), and `{k:'lrp',room,out:1}` when leaving. Receivers
  in the same room draw the sender as a peer avatar (`lobbyRoom.poses` feeds `roomPeers` in
  `rooms.js`); any receiver clears the sender's frozen lobby avatar (`p.hub=null`), which comes
  back with their next `hub` presence after they leave. Any lobby room can use it.

## Door Archive rooms in a shared game

An exhibit in the Door Archive opens for anybody in the lobby, host or guest, and each room has one visit that everybody shares. It is a door party like
those on a floor (`src/door-party.js`), so a room needs nothing special: turns, leaders, shared boards and events work as they do in a maze.
Two things differ, because nobody is on a floor and the host may be anywhere:

- **The keeper.** The first visitor keeps the party's record instead of the host (`doorKeeper()` in `game.js`). When the keeper leaves or drops out, the
  visitor who came in next rebuilds the record from their own `doorVisit` (`inheritDoorParty`) and carries on.
- **Finding it.** A visitor sends `lrp` four times a second with `room:'archive:<kind>'` and `v:{key,keep,in,done}`: the visit's key, whether they keep
  its record, whether they are inside yet, and whether it is over. A player who opens an exhibit asks the friend who keeps an open visit to
  that room; with none, they start one. If two press at the same moment, the lower id keeps the visit. A player who has not discovered the room
  can still follow a friend who is in there.

The visit's `sr` messages carry the key as `av`, go to the keeper, and never touch a floor's doors. `join` `{av,ticket}` is repeated until the keeper
answers `denied` or `admitted`, which has the party (`doorMeta`), `shared`, `rs` (the room's seed) and `dp` (its depth). While `archiveParty()` is set a
player takes no part in any floor: `inRun` is false for every message, and they send no `p`, `m`, `run` or `rv`. An older client ignores all of it.
`tools/archive_party_test.mjs` plays it with three pages. Mob and floor replays are still for a game on your own.

## A shared voxel world

`vox` (`src/mp/voxel.js`) carries the pixel world (`src/voxel/share.js`, docs/voxel.md "Playing together"). It goes straight from one player to the
other concerned (no relay through the host), with `sd` the room's seed, and the room ignores anyone who may not say it: actions and held things only
from members of the visit, world data only from its leader. An older client drops the unknown kind.

| `op` | from | fields |
| --- | --- | --- |
| `hi`, `ping` | follower or watcher | send me the world; I am still listening |
| `do` | member -> leader | `a` (number of the action), `q` `{t:'carve'\|'fling'\|'lay'\|'throw'\|'scoop'\|'spark'\|'take', e:[eye], ...}` (`take`: `owner`, `i` of a set-down thing); a carve may carry `tool:[[block,material,1?]]` (`1`: part of one casting) |
| `ack` | leader -> actor | `a`, `ok`, `give:[[supply,handfuls]]`, `ach`, `n` (scooped), `bid` (thrown body), `cells` (what is really there now), `item` (the thing taken up) |
| `snap` | leader -> one | `n` of `of`, `d`, `c`: the difference from the seeded world; the last part has `bs` (falling pieces) and `bn` (burning); each has `tm` |
| `w` | leader -> listeners | `d`, `c` (changed cells), `bs` (pieces that came loose), `b` `[[id,x,y,z,qx,qy,qz,qw]]`, `be` (gone), `fx` (what to hear and see), `bn`, `give`, `ach`, `tm` (time of day, seconds; also alone every 4 s) |
| `hold` | member -> members | `h`: `{o:[[block,material,1?]],f,l,g,down}` \| `{m:material,part,down}` \| `{down}` \| null; `l` is what is in it, `g` that it glows, `down` up to 6 set-down things `{i,p,y,l,g,o,h,pt,bk,bn,fi,sp,sk,md}` (the last: the whole thing, so it can change hands: wear, part, broken, burning, liquid, drips gathered, soak, mold) |
| `took` | leader -> owner | `i`: somebody else has picked up the thing you set down |

`c` is base64 of runs, each three variable-length integers: cells skipped, cells in the run, `name*8+flags`; `d` lists the material names it uses.
Names only, never material ids: they differ between machines. The `rv` snapshot of a visit to a shared world adds `vl`, the leader's id, so a watcher
knows whom to ask.

## Aritor's street and hunt (`street`)

Not an `m.k` kind: a room event (`o.roomEvent('street',q)` out, `S.partyInput('street',q,id)` in), which `src/door-rooms/aritor.js` passes to the
others and does not keep (an older host drops it, an older client ignores it). Sent only when somebody else is there; a watcher sends none.
`src/aritor/street/party.js` checks every field.

| `op` | fields |
| --- | --- |
| `act` | `act` (`punch`, `sword`, `quarterstaff`, `shoot`, `pocket`, `crouch`, `struck`, `fall`), `arm` |
| `creep` | nothing (told every 1.1 s while bent low), or `on:false` |
| `arrow`, `puff` | `from`, `to` (points), `stays`; `x,y,z,red` |
| `cry` | `text`, `x,z` |
| `folk` | `list` (12 at most, 6 a second; senseless or dead every 2 s) `{id,c,x,z,yaw,clip,state,at?,speed?,up?}` and now and then `k,f,scale,arms`; `c`: since when the sender has them |
| `hit`, `hitdone` | `id,dmg,arm,behind,to`; `id,down,dead,first,to` |
| `picked`, `taken` | `key` |
| `dead` | `list` of `[place,day,count]` (on a death, to a newcomer and every 20 s) |
| `herd` | `h` (haunt), `list` of `[i,x,z,yaw,clip,v,hp?,dead?]`, 4 a second from the smaller id |
| `was` | `key`, `s:{x,y,z,yaw,hp,dead,kind}`: a beast no herd tells of |
| `beast`, `beasthit` | `key,dmg,from,rank,to`; `key,killed,wild,kind,xp,to` |

## Testing with two pages

`?net=local` swaps Trystero for a `BroadcastChannel` (`src/net.js`), so two pages of one
browser context join the same game with no network. Host with the Host button, then open the
second page with `&room=<code>`. `tools/room_builder_mp_test.mjs` is a worked example.

Multiplayer behavior is covered by the two-page tests: `boss_mp_test`,
`host_rejoin_test`, `lift_multiplayer_test`, `rings_mp_test`,
`stillwood_glimpse_test`, `door_party_keys_test`, `neon_party_test`,
`shared_terminal_test`, `archive_party_test`, `room_builder_mp_test`, `pixel_world_mp_test`.
