# The HUD and achievements

## The panel registry (`src/hud/`)

Everything the game redraws each frame while you play a floor is a **panel**: one file in `src/hud/`, registered in `src/hud/index.js`.
`drawHUD()` in `src/game.js` is only `drawHudPanels(HUD_CTX)`, a loop over the registry in `order`. It never draws inline.

| id | order | what it draws |
| --- | --- | --- |
| `depth` | 10 | floor name, depth line, score, seed |
| `hearts` | 20 | the hearts |
| `meters` | 30 | torch and stamina bars |
| `shards` | 40 | shards toward the seal |
| `weapon` | 50 | flashes, pickaxe, weapon in hand; the `hasweapon`, `haunted-combat`, `haspick` body classes |
| `pet` | 60 | the zombie moose line, RIDE/DISMOUNT label, `hasmoose` class, spike traps |
| `scout` | 70 | the Turbo 6000 G drone line |
| `keys` | 80 | gate key and ward stone |
| `wallet` | 90 | gems and level |
| `party` | 100 | the multiplayer line |
| `ears` | 105 | who can hear you, while a character is in earshot and the mic is on |
| `fps` | 110 | frame rate and render scale |
| `map` | 200 | the minimap canvas (`drawMap`, the castle and haunted-house variants) |

Messages that appear on events rather than every frame (the `say` toast, the interaction prompt, the achievement toast, the boss card) are
written where the event happens; they are not panels.

### A panel

```js
export default {
  id:'hearts',            // unique
  order:20,               // ascending draw order; leave gaps
  visible:c=>true,        // c is HUD_CTX
  draw(g,c){ g.setHTML('hearts', ...) }   // g is hudG: setText, setHTML, setW (cached DOM writers), body, $
};
```

- `HUD_CTX` (in `src/game.js`) holds live getters for `F`, `P`, `R`, `MP`, `GL`, `state`, `wallet`, `mapBig`, `fpsShown`, `rs`, and the helpers the
  panels call (`maxHp`, `wHeld`, `plLevel`, `mpHudLine`, ...). Add what you need there; panels never import `game.js`.
- Use `g.setText/setHTML/setW` for DOM text so unchanged values cost nothing (they share one cache with `game.js`).
- To add one: copy a small file such as `keys.js`, pick an unused `order`, import it in `src/hud/index.js` and add it to `HUD_PANELS`.
- `node tools/hud_check.mjs` (run by `room_check`) fails on duplicate ids or orders, a panel without `visible` or `draw`, a panel file not
  imported by the index, a panel importing `game.js`, and `drawHUD` growing inline drawing (`setText`, `fillText`, `fillRect`, `classList`, ...).

## Achievements (`src/achievements.js`)

Every achievement is one row `{id, title, desc}` in the table `ACHIEVEMENTS`; the id is what is stored in localStorage
(`emberdeep.ach`), so never rename one. Strange-door rooms declare theirs in their descriptor (`achievements:[...]` in `src/door-rooms/<id>.js`,
`[]` for none) and the table folds them in; achievements that belong to no room go in `OWN` in `src/achievements.js`.

`achieve(id)` in `src/game.js` looks the id up for the toast text (it logs an error for an unknown id); rooms award theirs from `roomEnd` with
`achieveRoom(id)`. `ACH_LINE` is the ordered list of ids shown on the title screen's "Achievements:" line. `hud_check` fails when an
`achieve('x')`/`achieveRoom('x')` call names an id that is not in the table.
